const CACHE_NAME = "soc-shuati-v16";
const PRECACHE = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./data/b1_geo_manifest.js",
  "./data/b1_his_manifest.js",
  "./data/b2_geo_manifest.js",
  "./data/b2_his_manifest.js",
  "./data/b3_geo_manifest.js",
  "./data/b3_his_manifest.js",
  "./data/b4_geo_manifest.js",
  "./data/b4_his_manifest.js",
  "./data/b6_geo_manifest.js",
  "./data/b6_his_manifest.js",
  "./data/geo_manifest.js",
  "./data/his_manifest.js",
  "../site-ai.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: "reload" })))));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || !event.request.url.startsWith(self.location.origin)) return;
  // 網頁與程式：有網路先抓新版，離線才用快取
  const u = new URL(event.request.url);
  if (event.request.mode === "navigate" || /\.(html|js|css)$/.test(u.pathname) || u.pathname.endsWith("/")) {
    if (!/\/data\//.test(u.pathname)) {
      event.respondWith(
        fetch(event.request, { cache: "no-cache" })
          .then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
            }
            return res;
          })
          .catch(() => caches.match(event.request))
      );
      return;
    }
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetched = fetch(event.request)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetched;
    })
  );
});
