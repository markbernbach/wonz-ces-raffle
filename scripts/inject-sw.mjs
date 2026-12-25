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
];

const source = `const CACHE = "wonz-ces-raffle-v10";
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

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.pathname.endsWith("/sw.js")) {
    event.respondWith(fetch(request));
    return;
  }
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          if (request.mode === "navigate") return caches.match(fallbackFor(request));
          return caches.match(request);
        });
    }),
  );
});
`;

await writeFile(join(dist, "sw.js"), source);
console.log(`Injected service worker with ${precache.length} precache entries`);
