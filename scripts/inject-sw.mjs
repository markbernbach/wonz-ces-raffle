import { createHash } from "node:crypto";
import { copyFile, readdir, stat, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

async function walk(dir) {
  const entries = await readdir(dir);
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry);
    const info = await stat(full);
    if (info.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

const dist = new URL("../dist", import.meta.url).pathname;
await copyFile(new URL("../public/.nojekyll", import.meta.url), join(dist, ".nojekyll"));
const files = await walk(dist);
const precache = [
  ...new Set([
    "./",
    "./index.html",
    "./intl/",
    "./intl/index.html",
    "./cn/",
    "./cn/index.html",
    "./404.html",
    ...files
      .map((file) => `./${relative(dist, file).split("\\").join("/")}`)
      .filter((path) => path !== "./sw.js"),
  ]),
].sort();
const cacheHash = createHash("sha256").update(precache.join("\n")).digest("hex").slice(0, 8);
const cacheName = `wonz-ces-raffle-v11-${cacheHash}`;

const source = `const CACHE = ${JSON.stringify(cacheName)};
const PRECACHE = ${JSON.stringify(precache, null, 2)};
const ROOT = new URL("./", self.location.href);

function resolvePath(path) {
  return new URL(path, ROOT).href;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map(resolvePath))).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  );
});

function fallbackFor(request) {
  const path = new URL(request.url).pathname;
  const rootPath = ROOT.pathname;
  const relative = path.startsWith(rootPath) ? path.slice(rootPath.length) : path.replace(/^\\//, "");
  if (relative === "cn" || relative.startsWith("cn/")) return resolvePath("./cn/index.html");
  if (relative === "intl" || relative.startsWith("intl/")) return resolvePath("./intl/index.html");
  return resolvePath("./index.html");
}

function isNavigationRequest(request) {
  if (request.mode === "navigate") return true;
  const path = new URL(request.url).pathname;
  return path.endsWith(".html") || path.endsWith("/");
}

function isCacheFirstRequest(request) {
  const path = new URL(request.url).pathname;
  if (path.includes("/assets/")) return true;
  return /\\.(?:png|jpe?g|webp|gif|svg|ico|woff2?|ttf|otf|mp3|mp4|webm)$/i.test(path);
}

async function putCache(request, response) {
  if (!response || !response.ok) return;
  const cache = await caches.open(CACHE);
  await cache.put(request, response.clone());
}

async function networkFirst(request) {
  try {
    const response = await fetch(request, { cache: "no-cache" });
    await putCache(request, response);
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (isNavigationRequest(request)) {
      const fallback = await caches.match(fallbackFor(request));
      if (fallback) return fallback;
    }
    throw error;
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  await putCache(request, response);
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.pathname.endsWith("/sw.js")) {
    event.respondWith(fetch(request, { cache: "no-cache" }));
    return;
  }
  if (isNavigationRequest(request) || !isCacheFirstRequest(request)) {
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(cacheFirst(request));
});
`;

await writeFile(join(dist, "sw.js"), source);
console.log(`Injected service worker ${cacheName} with ${precache.length} precache entries`);
