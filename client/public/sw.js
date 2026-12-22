// Minimalni service worker: Chrome ga traži da bi stranicu priznao kao aplikaciju.
// Namjerno NIŠTA ne kešira, pa uvijek dobiješ najnoviju verziju aplikacije.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const OFFLINE_PAGE = `<!doctype html>
<html lang="bs">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Kvizko – nema konekcije</title>
</head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a">
  <div style="max-width:22rem;padding:24px;text-align:center">
    <h1 style="font-size:1.25rem;margin:0 0 8px">Nema internet konekcije.</h1>
    <p style="margin:0 0 20px;color:#475569">Provjeri vezu i pokušaj ponovo.</p>
    <button onclick="location.reload()" style="min-height:48px;padding:0 24px;border:0;border-radius:12px;background:#4f46e5;color:#fff;font-size:1rem;font-weight:600">Pokušaj ponovo</button>
  </div>
</body>
</html>`;

self.addEventListener("fetch", (event) => {
  // Samo otvaranje stranice dobija offline ekran. API pozivi (/api/...) i ostali fajlovi
  // idu normalno na mrežu, pa aplikacija sama pokaže svoju poruku o grešci.
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () => new Response(OFFLINE_PAGE, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } })
    )
  );
});
