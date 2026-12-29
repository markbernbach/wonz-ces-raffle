import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

const DIRECT_ROUTES = {
  "/oura": "/oura.html",
  "/oura/": "/oura.html",
  "/shopify": "/shopify.html",
  "/shopify/": "/shopify.html",
};

function rewriteDirectRoutes(req, _res, next) {
  const url = req.url ?? "";
  const path = url.split("?")[0];
  const mapped = DIRECT_ROUTES[path];
  if (mapped) {
    const query = url.includes("?") ? url.slice(url.indexOf("?")) : "";
    req.url = mapped + query;
  }
  next();
}

function directHtmlRoutes() {
  return {
    name: "direct-html-routes",
    configureServer(server) {
      server.middlewares.use(rewriteDirectRoutes);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewriteDirectRoutes);
    },
    closeBundle() {
      const dist = resolve("dist");
      mkdirSync(resolve(dist, "oura"), { recursive: true });
      mkdirSync(resolve(dist, "shopify"), { recursive: true });
      copyFileSync(resolve(dist, "oura.html"), resolve(dist, "oura/index.html"));
      copyFileSync(resolve(dist, "shopify.html"), resolve(dist, "shopify/index.html"));
    },
  };
}

export default defineConfig({
  appType: "mpa",
  plugins: [directHtmlRoutes()],
  server: {
    host: "127.0.0.1",
    port: 4173,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
  },
  build: {
    assetsInlineLimit: 0,
  },
});
