// Minimalni service worker: Chrome ga traži da bi stranicu priznao kao aplikaciju.
// Namjerno NIŠTA ne kešira, pa uvijek dobiješ najnoviju verziju s laptopa.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          "<h2 style='font-family:sans-serif;padding:24px'>Kvizko nije dostupan.<br><small>Da li je laptop upaljen i pokrenut <code>npm run dev</code>, i jesi li na istoj Wi-Fi mreži?</small></h2>",
          { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
        )
    )
  );
});
