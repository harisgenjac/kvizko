import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import * as repo from "../db/repo.js";
import { AppError } from "../errors.js";
import { requireAuth } from "../auth.js";

const router = Router();

// Javno: lista profila za ekran izbora (id, name, hasPassword)
router.get("/", async (_req, res) => {
  res.json(await repo.listUsers());
});

// Middleware: :userId mora biti prijavljeni korisnik (requireAuth je već provjerio da postoji)
function ownUserOnly(req: Request, res: Response, next: NextFunction) {
  const userId = Number(req.params.userId);
  if (!Number.isInteger(userId)) throw new AppError(400, "Neispravan id korisnika");
  if (userId !== res.locals.sessionUserId) throw new AppError(403, "Nemaš pristup tuđem profilu");
  res.locals.userId = userId;
  next();
}

router.use("/:userId", requireAuth, ownUserOnly);

router.get("/:userId/dashboard", async (_req, res) => {
  const userId: number = res.locals.userId;
  const [activeQuiz, lastQuiz, sections, totals, readLessons] = await Promise.all([
    repo.findActiveQuiz(userId),
    repo.lastFinishedQuiz(userId),
    repo.sectionStats(userId),
    repo.totals(userId),
    repo.readLessons(userId),
  ]);
  res.json({
    activeQuiz,
    lastQuiz,
    // najslabije sekcije s bar 5 odgovora
    weakSections: sections.filter((s) => s.answered >= 5).slice(0, 3),
    totals,
    lastReadLesson: readLessons.at(-1) ?? null,
  });
});

router.get("/:userId/lessons", async (_req, res) => {
  res.json(await repo.readLessons(res.locals.userId));
});

router.put("/:userId/lessons/:lessonId", async (req, res) => {
  const lessonId = String(req.params.lessonId);
  if (!/^[\w.-]{1,50}$/.test(lessonId)) throw new AppError(400, "Neispravan id lekcije");
  await repo.markLessonRead(res.locals.userId, lessonId);
  res.status(204).end();
});

router.get("/:userId/stats", async (_req, res) => {
  const userId: number = res.locals.userId;
  const [sections, types, history, totals] = await Promise.all([
    repo.sectionStats(userId),
    repo.typeStats(userId),
    repo.quizHistory(userId),
    repo.totals(userId),
  ]);
  res.json({ sections, types, history, totals });
});

router.get("/:userId/question-stats", async (_req, res) => {
  res.json(await repo.questionStats(res.locals.userId));
});

router.get("/:userId/mistakes", async (_req, res) => {
  res.json(await repo.mistakes(res.locals.userId));
});

router.get("/:userId/quizzes/active", async (_req, res) => {
  res.json(await repo.findActiveQuiz(res.locals.userId));
});

const createQuizSchema = z.object({
  mode: z.enum(["mixed", "mcq", "open", "code", "mistakes"]),
  sections: z.array(z.string().regex(/^[a-z0-9-]{1,20}$/)).min(1).max(30),
  questions: z
    .array(
      z.object({
        id: z.string().regex(/^[\w-]{1,50}$/),
        sectionId: z.string().regex(/^[a-z0-9-]{1,20}$/),
        type: z.enum(["mcq", "open", "code"]),
      })
    )
    .min(1)
    .max(60),
  replaceActive: z.boolean().optional(),
});

router.post("/:userId/quizzes", async (req, res) => {
  const body = createQuizSchema.parse(req.body);
  try {
    const id = await repo.createQuiz(
      res.locals.userId,
      body.mode,
      body.sections,
      body.questions,
      body.replaceActive ?? false
    );
    res.status(201).json(await repo.findQuiz(id));
  } catch (err: any) {
    if (err.code === "23505") {
      throw new AppError(409, "Već imaš kviz u toku. Završi ga ili ga zamijeni novim.");
    }
    throw err;
  }
});

export default router;
