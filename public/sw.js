const cacheName = "aho-offline-v1";
const offline = "/offline.html";
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.add(offline)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key=>key.startsWith("aho-offline-") && key!==cacheName).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch", event => {
  if (event.request.mode!=="navigate" || event.request.method!=="GET") return;
  const url=new URL(event.request.url);
  if (url.origin!==self.location.origin || !["/","/about","/amenities","/havens","/contact","/faq","/events","/experiences","/offers","/gallery"].includes(url.pathname)) return;
  event.respondWith(fetch(event.request).catch(()=>caches.match(offline).then(response=>response || Response.error())));
});
