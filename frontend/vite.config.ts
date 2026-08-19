import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true, // allows access from other devices on your LAN, and is required by most container/cloud dev environments
  },
  preview: {
    port: 4173,
    host: true,
  },
});
