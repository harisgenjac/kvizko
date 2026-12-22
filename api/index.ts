// Vercel funkcija: cijeli Express API (/api/*) kao jedna funkcija.
// vercel.json preusmjerava /api/* ovdje; Express dobije originalnu putanju (npr. /api/users).
// Lokalno se ovaj fajl ne koristi: server sluša preko server/src/index.ts (npm run dev).
import app from "../server/src/app.js";

export default app;
