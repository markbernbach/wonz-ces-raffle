import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));

function editionRoutes(): Plugin {
  const rewrite = (url?: string) => {
    if (!url) return url;
    const [path, query] = url.split("?");
    const suffix = query ? `?${query}` : "";
    if (path === "/intl" || path === "/cn") return `${path}/${suffix}`;
    return url;
  };
  return {
    name: "edition-routes",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const nextUrl = rewrite(req.url);
        if (nextUrl !== req.url && req.url && !req.url.endsWith("/")) {
          res.statusCode = 302;
          res.setHeader("Location", nextUrl ?? "/");
          res.end();
          return;
        }
        req.url = nextUrl;
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const nextUrl = rewrite(req.url);
        if (nextUrl !== req.url && req.url && !req.url.endsWith("/")) {
          res.statusCode = 302;
          res.setHeader("Location", nextUrl ?? "/");
          res.end();
          return;
        }
        req.url = nextUrl;
        next();
      });
    },
  };
}

export default defineConfig({
  appType: "mpa",
  base: "./",
  plugins: [editionRoutes()],
  publicDir: "public",
  server: {
    host: "127.0.0.1",
    port: 4173,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
  },
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: `${root}index.html`,
        intl: `${root}intl/index.html`,
        cn: `${root}cn/index.html`,
      },
    },
  },
});
