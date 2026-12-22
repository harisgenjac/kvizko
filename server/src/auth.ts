// Sesija: JWT u httpOnly kolačiću (lekcija 10). JavaScript u pregledniku ga ne može pročitati.
import crypto from "node:crypto";
import type { CookieOptions, NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { config } from "./config.js";
import * as repo from "./db/repo.js";
import { AppError } from "./errors.js";

export const SESSION_COOKIE = "kvizko_session";
const SESSION_DAYS = 30;

export const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: config.isProduction,
  path: "/",
};

// Otisak lozinke u tokenu: kad se lozinka postavi ili promijeni, sve stare sesije
// tog profila prestaju važiti. Iz otiska se ne može dobiti ni hash ni lozinka.
function passwordFingerprint(passwordHash: string | null) {
  if (!passwordHash) return "none";
  return crypto.createHmac("sha256", config.jwtSecret).update(passwordHash).digest("base64url").slice(0, 16);
}

export function startSession(res: Response, userId: number, passwordHash: string | null) {
  const token = jwt.sign({ pwv: passwordFingerprint(passwordHash) }, config.jwtSecret, {
    subject: String(userId),
    expiresIn: `${SESSION_DAYS}d`,
    algorithm: "HS256",
  });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 });
}

export function endSession(res: Response) {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
}

// Vrati prijavljenog korisnika ili null (nevažeći/istekao token, obrisan korisnik, promijenjena lozinka)
export async function sessionUser(req: Request) {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== "string" || !token) return null;
  let payload: JwtPayload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] }) as JwtPayload;
  } catch {
    return null;
  }
  const userId = Number(payload.sub);
  if (!Number.isInteger(userId)) return null;
  const user = await repo.findUserWithHash(userId);
  if (!user || payload.pwv !== passwordFingerprint(user.passwordHash)) return null;
  const { passwordHash: _hash, ...publicUser } = user;
  return publicUser;
}

// Middleware: bez važeće sesije 401, inače id korisnika ide u res.locals.sessionUserId
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = await sessionUser(req);
  if (!user) throw new AppError(401, "Prijavi se ponovo");
  res.locals.sessionUserId = user.id;
  next();
}
