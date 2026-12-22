import { Router } from "express";
import { z } from "zod";
import * as repo from "../db/repo.js";
import { AppError, NotFoundError } from "../errors.js";

const router = Router();

function parseId(value: string | string[] | undefined, what: string) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw new AppError(400, `Neispravan ${what}`);
  return n;
}

// Kviz tuđeg profila se ponaša kao da ne postoji (404), da se ne otkrije ni da postoji
async function getOwnQuiz(quizIdParam: string | string[] | undefined, sessionUserId: number) {
  const quiz = await repo.findQuiz(parseId(quizIdParam, "id kviza"));
  if (!quiz || quiz.userId !== sessionUserId) throw new NotFoundError("Kviz");
  return quiz;
}

async function getActiveQuiz(quizIdParam: string | string[] | undefined, sessionUserId: number) {
  const quiz = await getOwnQuiz(quizIdParam, sessionUserId);
  if (quiz.status !== "active") throw new AppError(409, "Kviz više nije aktivan");
  return quiz;
}

router.get("/:quizId", async (req, res) => {
  res.json(await getOwnQuiz(req.params.quizId, res.locals.sessionUserId));
});

// Pamti na kojem si pitanju (za nastavak kviza)
router.patch("/:quizId", async (req, res) => {
  const { currentIndex } = z.object({ currentIndex: z.number().int().min(0) }).parse(req.body);
  const quiz = await getActiveQuiz(req.params.quizId, res.locals.sessionUserId);
  if (currentIndex >= quiz.answers.length) throw new AppError(400, "Indeks je van kviza");
  await repo.setCurrentIndex(quiz.id, currentIndex);
  res.status(204).end();
});

const answerSchema = z
  .object({
    answerText: z.string().max(20000).optional(),
    draft: z.string().max(20000).optional(),
    result: z.enum(["correct", "partial", "wrong"]).optional(),
  })
  .refine((d) => d.answerText !== undefined || d.draft !== undefined || d.result !== undefined, {
    message: "Pošalji bar jedno polje",
  });

router.patch("/:quizId/answers/:position", async (req, res) => {
  const data = answerSchema.parse(req.body);
  const quiz = await getActiveQuiz(req.params.quizId, res.locals.sessionUserId);
  const position = parseId(req.params.position, "redni broj pitanja");
  const existing = await repo.findAnswer(quiz.id, position);
  if (!existing) throw new NotFoundError("Pitanje u kvizu");
  // Ocijenjen odgovor se više ne mijenja
  if (existing.result) throw new AppError(409, "Ovo pitanje je već odgovoreno");
  res.json(await repo.updateAnswer(quiz.id, position, data));
});

router.post("/:quizId/finish", async (req, res) => {
  const quiz = await getActiveQuiz(req.params.quizId, res.locals.sessionUserId);
  const finished = await repo.finishQuiz(quiz.id);
  res.json(finished);
});

router.post("/:quizId/abandon", async (req, res) => {
  const quiz = await getActiveQuiz(req.params.quizId, res.locals.sessionUserId);
  await repo.abandonQuiz(quiz.id);
  res.status(204).end();
});

export default router;
