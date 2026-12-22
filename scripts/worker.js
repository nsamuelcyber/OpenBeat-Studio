// The package step supplies a version and a list of same-origin static assets.
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(version).then((cache) => cache.addAll(files)));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith("openbeat-") && name !== version)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    !e.request.url.startsWith(self.registration.scope)
  )
    return;
  e.respondWith(
    caches
      .open(version)
      .then(
        async (cache) =>
          (await cache.match(e.request, {
            ignoreSearch: true,
            ignoreVary: true,
          })) || fetch(e.request),
      ),
  );
});
