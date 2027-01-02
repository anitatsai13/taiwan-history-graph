const CACHE_NAME = "taiwan-history-graph-v15";
const PRECACHE = [
  "./",
  "./index.html",
  "./geo-quiz.html",
  "./geo-notes.html",
  "./history-notes.html",
  "./site-ai.js",
  "./manifest.webmanifest",
  "./icons/app-192.png",
  "./icons/app-512.png",
  "./icons/app-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./images/geo-notes/01-taiwan-climate-zones.jpg",
  "./images/geo-notes/02-contour-hemisphere.jpg",
  "./images/geo-notes/03-taiwan-coasts-islands.jpg",
  "./images/geo-notes/04-rainfall-weather.jpg",
  "./images/geo-notes/05-watershed-watercycle.jpg",
  "./images/geo-notes/06-taiwan-rivers-reservoirs.jpg",
  "./images/geo-notes/07-population-fishery.jpg",
  "./images/geo-notes/08-china-topography.jpg",
  "./images/geo-notes/09-china-climate.jpg",
  "./images/geo-notes/10-china-provinces.jpg",
  "./images/geo-notes/11-asia-regions.jpg",
  "./images/geo-notes/12-australia-poles.jpg",
  "./images/geo-notes/13-pacific-islands.jpg",
  "./images/geo-notes/14-world-climate-graphs.jpg",
  "./images/geo-notes/15-northeast-asia-industry.jpg",
  "./images/geo-notes/16-southeast-south-asia.jpg",
  "./images/geo-notes/17-west-asia-north-africa.jpg",
  "./images/geo-notes/18-africa-map.jpg",
  "./images/geo-notes/19-europe-russia-map.jpg",
  "./images/geo-notes/20-americas-map.jpg",
  "./images/geo-notes/21-taiwan-placenames-plains.jpg",
  "./images/geo-quiz/u13_plane.png",
  "./images/geo-quiz/u13_congress.png",
  "./images/geo-quiz/u13_darien.png",
  "./images/geo-quiz/u13_exchange.png",
  "./images/geo-quiz/u14_wine.png",
  "./images/geo-quiz/u14_arctic.png",
  "./images/geo-quiz/u14_svalbard.png",
  "./images/geo-quiz/u14_austronesian.png",
  "./images/geo-quiz/u14_aus_pie.png",
  "./images/geo-quiz/u14_volcano.png"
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
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
