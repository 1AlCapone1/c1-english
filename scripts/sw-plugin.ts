import type { Plugin } from "vite";
import { readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";

/**
 * Generates sw.js at build time with the list of every built file, so the installed app
 * (PWA on the phone) works fully offline from the first start.
 */
export function serviceWorker(): Plugin {
  return {
    name: "c1-service-worker",
    apply: "build",
    generateBundle(_opts, bundle) {
      const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => statSync(`${dir}/${n}`).isDirectory() ? walk(`${dir}/${n}`) : [`${dir}/${n}`]);
      const pub = walk("public").map((f) => f.slice("public/".length));
      const files = [...new Set(["./", "index.html", ...Object.keys(bundle), ...pub])].filter((f) => !f.endsWith(".map") && f !== "sw.js");
      const version = createHash("sha1").update(files.join("|")).digest("hex").slice(0, 10);
      this.emitFile({ type: "asset", fileName: "sw.js", source: SW.replace("__VERSION__", version).replace("__FILES__", JSON.stringify(files)) });
    },
  };
}

const SW = `// generated at build time – do not edit
const CACHE = "c1-__VERSION__";
const FILES = __FILES__;
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("c1-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // the page itself: newest version when online, cached copy offline
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put("index.html", copy)); return r; })
      .catch(() => caches.match("index.html", { ignoreSearch: true, ignoreVary: true })));
    return;
  }
  // fonts (Google) and app files: cache first, then network (and keep a copy)
  if (url.origin === location.origin || /fonts\\.(googleapis|gstatic)\\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req, { ignoreSearch: url.origin === location.origin, ignoreVary: true }).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok || r.type === "opaque") { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return r;
    })));
  }
});
`;
