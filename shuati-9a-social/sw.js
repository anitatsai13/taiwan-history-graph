const CACHE_NAME = "soc-shuati-v13";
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
  event.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(PRECACHE)));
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
