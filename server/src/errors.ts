import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export class NotFoundError extends AppError {
  constructor(what = "Resurs") {
    super(404, `${what} nije pronađen`);
  }
}

export function notFound(req: Request, res: Response) {
  res.status(404).json({ message: `Ruta ${req.method} ${req.path} ne postoji` });
}

// Centralni error handler: tačno 4 parametra (lekcija 5.7)
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ message: err.message });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({ message: "Neispravni podaci", errors: err.flatten().fieldErrors });
  }
  console.error(err);
  res.status(500).json({ message: "Greška na serveru" });
}
