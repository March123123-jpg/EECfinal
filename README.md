# Heat Risk Dashboard

Two pieces:

- **`frontend/`** — your React dashboard (unchanged, exactly as provided), built with Vite.
- **`backend/`** — a small Node.js WebSocket server that streams simulated zone
  readings (`device_code`, `temperature_c`, `humidity_pct`, `risk_level`,
  `wbgt`, `recommendation`) — the exact shape the dashboard expects. Swap
  `readSensors()` in `backend/server.js` for your real sensor feed whenever
  you're ready; nothing else needs to change.

---

## 1. Run it locally

**Terminal 1 — backend:**
```bash
cd backend
npm install
npm start
# -> Heat Risk backend listening on http://localhost:8000
# -> WebSocket endpoint: ws://localhost:8000/ws
```

**Terminal 2 — frontend:**
```bash
cd frontend
npm install
npm run dev
# -> open the printed http://localhost:5173 URL
```

`frontend/.env.local` already points at `ws://localhost:8000/ws`, so the two
just work together — the dashboard should go "LIVE" within a few seconds and
zone cards will start appearing.

---

## 2. Put it online (public access)

You need to host the two pieces separately: the backend needs a host that
keeps a process running (for the WebSocket), the frontend is static and can
go anywhere.

### Backend (WebSocket server)
Any Node host with a persistent process works — **Render, Fly.io, Railway**
are the easiest free/cheap options. A `Dockerfile` is included, so any of
them can build it directly.

Example with **Render**:
1. Push this repo to GitHub.
2. Render → New → Web Service → point at `backend/`.
3. Environment: Docker (uses the included `Dockerfile`), or Node with
   Build command `npm install`, Start command `npm start`.
4. Once deployed you'll get a URL like `https://heat-risk-backend.onrender.com`.
   Your WebSocket endpoint is `wss://heat-risk-backend.onrender.com/ws`
   (note: `wss://`, not `ws://`, once it's served over HTTPS).

### Frontend (static site)
**Vercel, Netlify, or GitHub Pages** all work well for a Vite app.

1. Before building, edit `frontend/.env.production` and set `VITE_WS_URL` to
   the public `wss://` URL from your backend deploy.
2. Build and deploy:
   ```bash
   cd frontend
   npm run build     # outputs to frontend/dist
   ```
   - **Vercel**: `vercel --prod` (framework preset: Vite, build command
     `npm run build`, output dir `dist`).
   - **Netlify**: drag-and-drop the `dist/` folder in the Netlify dashboard,
     or connect the repo with build command `npm run build`, publish
     directory `dist`.

Once both are deployed, anyone can open your frontend URL and it will
connect to your public backend automatically.

---

## Notes

- **Mixed content**: if your frontend is served over `https://`, the browser
  will block a `ws://` (non-secure) connection — your backend host must serve
  `wss://`. Render/Fly/Railway all do this automatically once your service is
  live on their `https` domain.
- **CORS/origin**: this `ws` server doesn't restrict origins, so it'll accept
  connections from any frontend domain. Lock this down in `server.js` if you
  need to.
- **Real sensors**: replace the body of `readSensors()` in `backend/server.js`
  with your actual ingest logic (MQTT subscription, DB poll, REST call to a
  gateway, etc.) — the WebSocket broadcast loop and message shape can stay
  exactly as they are.
