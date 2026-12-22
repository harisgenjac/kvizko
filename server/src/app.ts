import express from "express";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.js";
import usersRouter from "./routes/users.js";
import quizzesRouter from "./routes/quizzes.js";
import { requireAuth } from "./auth.js";
import { config } from "./config.js";
import { errorHandler, notFound } from "./errors.js";

// Ovdje nema app.listen: lokalno sluša src/index.ts, a na Vercelu app izvozi api/index.ts.
export const app = express();

// Na Vercelu je prava IP adresa klijenta u X-Forwarded-For (postavlja je Vercel), pa vjerujemo
// jednom proxyju; bez toga bi rate limit prijave vidio IP Vercela umjesto telefona.
// Lokalno nema proxyja, pa se zaglavlje ne uzima u obzir (ne može se lažirati).
if (config.isProduction) app.set("trust proxy", 1);

app.use(express.json({ limit: "200kb" }));
app.use(cookieParser());

// Javno: health check, prijava/odjava i lista profila (GET /api/users)
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter); // rute /:userId/... same traže sesiju
app.use("/api/quizzes", requireAuth, quizzesRouter);

// Namjerno nema nijedne DELETE rute: podaci se iz aplikacije ne mogu obrisati.

app.use(notFound);
app.use(errorHandler);

export default app;
