// Keeps one public page for when there is no connection. Never stores figures.
const CACHE = "horizon-offline-1";
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([OFFLINE, "/icons/icon-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE)));
  } else if (new URL(event.request.url).pathname === "/icons/icon-192.png") {
    event.respondWith(fetch(event.request).catch(() => caches.match("/icons/icon-192.png")));
  }
});

self.addEventListener("push", (event) => {
  const { body = "" } = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification("Horizon", { body, icon: "/icons/icon-192.png", tag: "horizon" }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/open"));
});
