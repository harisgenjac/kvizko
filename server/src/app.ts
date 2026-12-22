import express from "express";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.js";
import usersRouter from "./routes/users.js";
import quizzesRouter from "./routes/quizzes.js";
import { requireAuth } from "./auth.js";
import { config } from "./config.js";
import { errorHandler, notFound } from "./errors.js";

export const app = express();

// Iza proxyja (npr. Vercel) prava IP adresa je u X-Forwarded-For; bitno za rate limit prijave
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
