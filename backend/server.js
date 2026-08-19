// Minimal WebSocket backend for the Heat Risk Dashboard.
//
// It broadcasts simulated sensor readings for a few industrial zones every
// few seconds, in the exact shape the frontend expects:
//   { device_code, temperature_c, humidity_pct, risk_level, wbgt, recommendation }
//
// Swap `readSensors()` out for your real sensor/ingest pipeline (MQTT, a
// database poll, a REST call to your sensor gateway, etc.) — everything else
// (the WS server, health check, broadcast loop) can stay as-is.

import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "http";

const PORT = process.env.PORT || 8000;
const BROADCAST_INTERVAL_MS = 3000;

const ZONES = ["Zone-A", "Zone-B", "Zone-C", "Zone-D"];

// Simple in-memory state per zone, so readings drift realistically instead
// of jumping around randomly each tick.
const state = new Map(
  ZONES.map((zone) => [
    zone,
    { temperature_c: 32 + Math.random() * 4, humidity_pct: 55 + Math.random() * 15 },
  ]),
);

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Simplified WBGT approximation (outdoor, sun-exposed) for demo purposes.
// Real deployments should use a proper WBGT sensor or formula (ISO 7243).
function estimateWbgt(tempC, humidityPct) {
  const wbgt = 0.567 * tempC + 0.393 * (humidityPct / 100) * 6.105 *
    Math.exp((17.27 * tempC) / (237.7 + tempC)) * 0.1 + 3.94;
  return Math.round(wbgt * 10) / 10;
}

function riskFromWbgt(wbgt) {
  if (wbgt < 27) return { level: "safe", advice: "สภาพอากาศปกติ ทำงานได้ตามปกติ" };
  if (wbgt < 29) return { level: "caution", advice: "ดื่มน้ำให้เพียงพอ พักเป็นระยะ" };
  if (wbgt < 31) return { level: "warn", advice: "ลดกิจกรรมหนัก เพิ่มรอบพัก 15 นาที/ชม." };
  if (wbgt < 33) return { level: "danger", advice: "หยุดงานกลางแจ้งที่ใช้แรงมาก ย้ายเข้าที่ร่ม" };
  return { level: "extreme", advice: "หยุดกิจกรรมกลางแจ้งทั้งหมดทันที" };
}

function readSensors() {
  return ZONES.map((zone) => {
    const prev = state.get(zone);
    const temperature_c = clamp(
      prev.temperature_c + (Math.random() - 0.5) * 0.8,
      26,
      42,
    );
    const humidity_pct = clamp(
      prev.humidity_pct + (Math.random() - 0.5) * 3,
      35,
      95,
    );
    state.set(zone, { temperature_c, humidity_pct });

    const wbgt = estimateWbgt(temperature_c, humidity_pct);
    const { level, advice } = riskFromWbgt(wbgt);

    return {
      device_code: zone,
      temperature_c: Math.round(temperature_c * 10) / 10,
      humidity_pct: Math.round(humidity_pct),
      risk_level: level,
      wbgt,
      recommendation: advice,
    };
  });
}

const httpServer = createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok" }));
    return;
  }
  res.writeHead(404);
  res.end();
});

const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

wss.on("connection", (ws) => {
  console.log(`Client connected (${wss.clients.size} total)`);
  // Send an immediate snapshot so the UI populates right away.
  for (const reading of readSensors()) {
    ws.send(JSON.stringify(reading));
  }
  ws.on("close", () => console.log(`Client disconnected (${wss.clients.size} total)`));
});

setInterval(() => {
  const readings = readSensors();
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      for (const reading of readings) {
        client.send(JSON.stringify(reading));
      }
    }
  }
}, BROADCAST_INTERVAL_MS);

httpServer.listen(PORT, () => {
  console.log(`Heat Risk backend listening on http://localhost:${PORT}`);
  console.log(`WebSocket endpoint: ws://localhost:${PORT}/ws`);
});
