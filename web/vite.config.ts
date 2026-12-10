import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// The game server: uvicorn server:app --port 8000. API_URL points elsewhere, e.g. a
// second server on another port: API_URL=http://localhost:8001 npx vite --port 5180
const api = process.env.API_URL ?? "http://localhost:8000";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // "@/..." means "web/src/...", so imports don't need ../../.. (also set in tsconfig.json and tsconfig.app.json)
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    proxy: {
      "/ws": { target: api, ws: true },
      "/api": api,
    },
  },
});
