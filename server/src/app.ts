import express from "express";
import usersRouter from "./routes/users.js";
import quizzesRouter from "./routes/quizzes.js";
import { errorHandler, notFound } from "./errors.js";

export const app = express();

app.use(express.json({ limit: "200kb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/users", usersRouter);
app.use("/api/quizzes", quizzesRouter);

// Namjerno nema nijedne DELETE rute: podaci se iz aplikacije ne mogu obrisati.

app.use(notFound);
app.use(errorHandler);
