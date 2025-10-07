self.addEventListener("install", e => {
  e.waitUntil(
    caches.open("chimp-cache").then(cache =>
      cache.addAll(["index.html", "style.css", "script.js", "sounds/correct.mp3", "sounds/wrong.mp3"])
    )
  );
});

self.addEventListener("fetch", e => {
  e.respondWith(
    caches.match(e.request).then(res => res || fetch(e.request))
  );
});

