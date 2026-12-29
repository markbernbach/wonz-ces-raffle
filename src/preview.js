const STYLES = {
  oura: {
    src: "/oura.html",
    direct: "/oura",
    title: "WONZ Preview · Oura Style",
  },
  shopify: {
    src: "/shopify.html",
    direct: "/shopify",
    title: "WONZ Preview · Shopify Editions",
  },
};

const iframe = document.getElementById("preview");
const switcher = document.getElementById("switcher");
const directLink = document.getElementById("direct-link");
const collapseBtn = document.getElementById("collapse-btn");
const expandBtn = document.getElementById("expand-btn");
const tabs = [...document.querySelectorAll(".tab")];

function readStyle() {
  const value = new URLSearchParams(window.location.search).get("style");
  return value === "shopify" ? "shopify" : "oura";
}

function writeStyle(style, { replace = false } = {}) {
  const url = new URL(window.location.href);
  url.searchParams.set("style", style);
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (replace) {
    history.replaceState({ style }, "", next);
  } else {
    history.pushState({ style }, "", next);
  }
}

function previewSrc(path) {
  const version = encodeURIComponent(
    document.querySelector('script[type="module"]')?.getAttribute("src") || "1",
  );
  return `${path}?v=${version}`;
}

function applyStyle(style, { updateHistory = false, replace = false } = {}) {
  const config = STYLES[style] ?? STYLES.oura;
  if (currentStyle !== style) {
    lastStamp = null;
  }
  currentStyle = style;
  const nextSrc = previewSrc(config.src);
  if (iframe.getAttribute("src") !== nextSrc) {
    iframe.setAttribute("src", nextSrc);
  }
  document.title = config.title;
  directLink.setAttribute("href", config.direct);
  for (const tab of tabs) {
    tab.setAttribute("aria-pressed", String(tab.dataset.style === style));
  }
  if (updateHistory) {
    writeStyle(style, { replace });
  }
}

function setCollapsed(collapsed) {
  switcher.dataset.collapsed = collapsed ? "true" : "false";
}

let currentStyle = readStyle();
let lastStamp = null;

async function refreshIfUpdated() {
  const config = STYLES[currentStyle] ?? STYLES.oura;
  try {
    const response = await fetch(config.src, { method: "HEAD", cache: "no-store" });
    if (!response.ok) return;
    const stamp =
      response.headers.get("etag") ||
      response.headers.get("last-modified") ||
      response.headers.get("content-length");
    if (!stamp) return;
    if (lastStamp && stamp !== lastStamp) {
      iframe.setAttribute("src", `${previewSrc(config.src)}&t=${Date.now()}`);
    }
    lastStamp = stamp;
  } catch {
    // Keep the current preview if a freshness check fails.
  }
}

for (const tab of tabs) {
  tab.addEventListener("click", () => {
    applyStyle(tab.dataset.style, { updateHistory: true });
  });
}

collapseBtn.addEventListener("click", () => setCollapsed(true));
expandBtn.addEventListener("click", () => setCollapsed(false));

window.addEventListener("popstate", () => {
  applyStyle(readStyle());
});

applyStyle(readStyle(), { updateHistory: true, replace: true });
refreshIfUpdated();
setInterval(refreshIfUpdated, 4000);
