import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: { outDir: "dist", emptyOutDir: true },
  // `npm run dev:ui` talks to a `wrangler dev` running on 8787.
  server: { proxy: { "/api": "http://localhost:8787" } },
});
