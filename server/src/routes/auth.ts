import { Router } from "express";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import * as repo from "../db/repo.js";
import { endSession, sessionUser, startSession } from "../auth.js";
import { AppError, NotFoundError } from "../errors.js";

const router = Router();

// Najviše 10 pokušaja prijave u 15 minuta po IP adresi
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Previše pokušaja prijave. Pokušaj ponovo za 15 minuta." },
});

const loginSchema = z.object({
  userId: z.number().int().positive(),
  password: z.string().max(200).optional(),
});

router.post("/login", loginLimiter, async (req, res) => {
  const { userId, password } = loginSchema.parse(req.body);
  const user = await repo.findUserWithHash(userId);
  if (!user) throw new NotFoundError("Korisnik");

  // Profil s lozinkom: lozinka je obavezna i mora odgovarati hashu
  if (user.passwordHash) {
    const ok = password ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!ok) throw new AppError(401, "Pogrešna lozinka");
  }

  startSession(res, user.id, user.passwordHash);
  const { passwordHash: _hash, ...publicUser } = user;
  res.json(publicUser);
});

router.post("/logout", (_req, res) => {
  endSession(res);
  res.status(204).end();
});

router.get("/me", async (req, res) => {
  const user = await sessionUser(req);
  if (!user) throw new AppError(401, "Nisi prijavljen");
  res.json(user);
});

export default router;
