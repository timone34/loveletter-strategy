import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // "@/..." means "web/src/...", so imports don't need ../../.. (also set in tsconfig.json and tsconfig.app.json)
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    proxy: {
      // the game server: uvicorn server:app --port 8000
      "/ws": { target: "http://localhost:8000", ws: true },
      "/api": "http://localhost:8000",
    },
  },
});
