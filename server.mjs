import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { pipeline } from "node:stream";
import { createBrotliCompress, createGzip, constants as zlibConstants } from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)));
const DIST = join(ROOT, "dist");
const PUBLIC = join(ROOT, "public");
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "127.0.0.1";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
  ".map": "application/json; charset=utf-8",
};

const ROUTES = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/oura", "oura.html"],
  ["/oura/", "oura.html"],
  ["/oura.html", "oura.html"],
  ["/shopify", "shopify.html"],
  ["/shopify/", "shopify.html"],
  ["/shopify.html", "shopify.html"],
  ["/favicon.svg", "favicon.svg"],
  ["/favicon.ico", "favicon.svg"],
]);

function siteRoot() {
  return existsSync(join(DIST, "index.html")) ? DIST : ROOT;
}

function safeJoin(root, requestPath) {
  const decoded = decodeURIComponent(requestPath.split("?")[0]);
  const relative = normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, "");
  const resolved = resolve(root, `.${relative.startsWith("/") ? relative : `/${relative}`}`);
  if (resolved !== root && !resolved.startsWith(root + sep)) {
    return null;
  }
  return resolved;
}

function resolveFile(urlPath) {
  const root = siteRoot();
  const mapped = ROUTES.get(urlPath);
  if (mapped) {
    if (mapped === "favicon.svg") {
      const distIcon = join(DIST, "favicon.svg");
      if (existsSync(distIcon)) return distIcon;
      return join(PUBLIC, "favicon.svg");
    }
    if (mapped === "index.html") {
      const distIndex = join(DIST, "index.html");
      if (existsSync(distIndex)) return distIndex;
      return join(ROOT, "index.html");
    }
    const distFile = join(DIST, mapped);
    if (existsSync(distFile)) return distFile;
    return join(PUBLIC, mapped);
  }

  const candidate = safeJoin(root, urlPath);
  if (candidate && existsSync(candidate) && statSync(candidate).isFile()) {
    return candidate;
  }

  if (root === ROOT) {
    const publicCandidate = safeJoin(PUBLIC, urlPath);
    if (publicCandidate && existsSync(publicCandidate) && statSync(publicCandidate).isFile()) {
      return publicCandidate;
    }
    const srcCandidate = safeJoin(ROOT, urlPath);
    if (srcCandidate && existsSync(srcCandidate) && statSync(srcCandidate).isFile()) {
      return srcCandidate;
    }
  }

  return null;
}

function negotiateEncoding(acceptEncoding = "") {
  const value = acceptEncoding.toLowerCase();
  if (value.includes("br")) return "br";
  if (value.includes("gzip")) return "gzip";
  return null;
}

function sendFile(req, res, filePath) {
  const ext = extname(filePath).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const stat = statSync(filePath);
  const encoding = negotiateEncoding(req.headers["accept-encoding"]);
  const headers = {
    "Content-Type": type,
    "Cache-Control": "no-cache",
    "Last-Modified": stat.mtime.toUTCString(),
    ETag: `"${stat.size.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}"`,
    Vary: "Accept-Encoding",
  };

  if (req.method === "HEAD") {
    headers["Content-Length"] = String(stat.size);
    res.writeHead(200, headers);
    res.end();
    return;
  }

  if (encoding === "br") {
    headers["Content-Encoding"] = "br";
    res.writeHead(200, headers);
    pipeline(
      createReadStream(filePath),
      createBrotliCompress({
        params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 5 },
      }),
      res,
      () => {},
    );
    return;
  }

  if (encoding === "gzip") {
    headers["Content-Encoding"] = "gzip";
    res.writeHead(200, headers);
    pipeline(createReadStream(filePath), createGzip({ level: 6 }), res, () => {});
    return;
  }

  headers["Content-Length"] = String(stat.size);
  res.writeHead(200, headers);
  pipeline(createReadStream(filePath), res, () => {});
}

const server = createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
    return;
  }

  const urlPath = (req.url || "/").split("?")[0] || "/";
  const filePath = resolveFile(urlPath);
  if (!filePath) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  sendFile(req, res, filePath);
});

server.listen(PORT, HOST, () => {
  console.log(`WONZ preview listening on http://${HOST}:${PORT}`);
});
