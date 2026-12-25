/** Resolve the deployed app root from this module URL so GitHub Pages subpaths work. */
export function appRootUrl(): URL {
  const moduleUrl = new URL(import.meta.url);
  if (moduleUrl.pathname.includes("/assets/") || moduleUrl.pathname.includes("/src/")) {
    return new URL("..", moduleUrl);
  }
  return new URL(".", moduleUrl);
}

export function assetUrl(path: string): string {
  return new URL(path.replace(/^\.\//, "").replace(/^\//, ""), appRootUrl()).href;
}

export function registerAppWorker(): void {
  if (!("serviceWorker" in navigator)) return;
  let refreshing = false;
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || refreshing) return;
    refreshing = true;
    window.location.reload();
  });
  const register = () => {
    const root = appRootUrl();
    const scope = root.pathname.endsWith("/") ? root.pathname : `${root.pathname}/`;
    void navigator.serviceWorker
      .register(new URL("sw.js", root), { scope })
      .then((registration) => registration.update())
      .catch(() => undefined);
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register);
}
