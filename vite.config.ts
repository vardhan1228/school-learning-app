import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// The portal's pages (dist/*.html) link their shared files as site/app.js, site/style.css…
// This adds ?v=<content hash> to each link, so the files can be cached for a year (public/_headers)
// and a changed file still loads at once.
function versionPortalFiles(): Plugin {
  return {
    name: "version-portal-files",
    apply: "build",
    closeBundle() {
      const dist = "dist";
      const hash = new Map<string, string>();
      const versionOf = (file: string) => {
        if (!hash.has(file)) hash.set(file, createHash("sha256").update(readFileSync(join(dist, "site", file))).digest("hex").slice(0, 10));
        return hash.get(file)!;
      };
      for (const page of readdirSync(dist).filter((f) => f.endsWith(".html") && f !== "app.html")) {
        const path = join(dist, page);
        const html = readFileSync(path, "utf8").replace(/(["'(])site\/([\w.-]+\.(?:js|css|webp|png|jpg|svg))(?=["')])/g, (_, q, file) => `${q}site/${file}?v=${versionOf(file)}`);
        writeFileSync(path, html);
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), versionPortalFiles()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // The React app's page is app.html; the school portal's pages (index.html, login.html,
    // parent.html, …) are plain files in public/ and are copied as they are.
    rollupOptions: { input: "app.html" },
  },
  // `npm run dev:ui` talks to a `wrangler dev` running on 8787.
  server: { proxy: { "/api": "http://localhost:8787" } },
});
