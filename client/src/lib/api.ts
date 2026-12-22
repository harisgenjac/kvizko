// Svi pozivi prema serveru na jednom mjestu (lekcija 3.10)
import type { QuestionType } from "../content/types";
import type { QuizMode } from "./quizBuilder";

export type Result = "correct" | "partial" | "wrong";

export interface User {
  id: number;
  name: string;
  hasPassword: boolean;
}

export interface QuizAnswer {
  position: number;
  questionId: string;
  sectionId: string;
  type: QuestionType;
  answerText: string | null;
  draft: string | null;
  result: Result | null;
  answeredAt: string | null;
}

export interface Quiz {
  id: number;
  userId: number;
  mode: QuizMode;
  sections: string[];
  currentIndex: number;
  status: "active" | "finished" | "abandoned";
  score: number | null;
  startedAt: string;
  finishedAt: string | null;
  answers: QuizAnswer[];
}

export interface ActiveQuizSummary {
  id: number;
  mode: QuizMode;
  sections: string[];
  currentIndex: number;
  total: number;
  answered: number;
}

export interface SectionStat {
  sectionId: string;
  answered: number;
  pct: number;
  correct: number;
  partial: number;
  wrong: number;
}

export interface Totals {
  quizzesFinished: number;
  lessonsRead: number;
  questionsAnswered: number;
  avgScore: number | null;
}

export interface Dashboard {
  activeQuiz: ActiveQuizSummary | null;
  lastQuiz: { id: number; mode: QuizMode; sections: string[]; score: number; finishedAt: string; total: number } | null;
  weakSections: SectionStat[];
  totals: Totals;
  lastReadLesson: string | null;
}

export interface Stats {
  sections: SectionStat[];
  types: { type: QuestionType; answered: number; pct: number }[];
  history: { id: number; mode: QuizMode; sections: string[]; score: number; startedAt: string; finishedAt: string; total: number }[];
  totals: Totals;
}

export interface Mistake {
  questionId: string;
  sectionId: string;
  type: QuestionType;
  missCount: number;
  lastMissAt: string;
  correctSince: number;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Kad sesija istekne (401), UserContext vrati korisnika na izbor profila
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: options.method ?? "GET",
      headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      credentials: "same-origin", // šalje httpOnly kolačić sesije
    });
  } catch {
    throw new ApiError(0, "Nema veze sa serverom. Da li je server pokrenut na laptopu?");
  }
  if (!res.ok) {
    // 401 na /auth/* (pogrešna lozinka, nema sesije) rješava sama stranica
    if (res.status === 401 && !path.startsWith("/auth/")) onUnauthorized?.();
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.message ?? `Greška ${res.status}`);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  login: (userId: number, password?: string) =>
    request<User>("/auth/login", { method: "POST", body: { userId, password } }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  me: () => request<User>("/auth/me"),
  users: () => request<User[]>("/users"),
  dashboard: (userId: number) => request<Dashboard>(`/users/${userId}/dashboard`),
  readLessons: (userId: number) => request<string[]>(`/users/${userId}/lessons`),
  markLessonRead: (userId: number, lessonId: string) =>
    request<void>(`/users/${userId}/lessons/${encodeURIComponent(lessonId)}`, { method: "PUT" }),
  stats: (userId: number) => request<Stats>(`/users/${userId}/stats`),
  questionStats: (userId: number) =>
    request<{ questionId: string; seen: number; correct: number }[]>(`/users/${userId}/question-stats`),
  mistakes: (userId: number) => request<Mistake[]>(`/users/${userId}/mistakes`),
  activeQuiz: (userId: number) => request<ActiveQuizSummary | null>(`/users/${userId}/quizzes/active`),
  createQuiz: (
    userId: number,
    body: {
      mode: QuizMode;
      sections: string[];
      questions: { id: string; sectionId: string; type: QuestionType }[];
      replaceActive?: boolean;
    }
  ) => request<Quiz>(`/users/${userId}/quizzes`, { method: "POST", body }),
  quiz: (quizId: number) => request<Quiz>(`/quizzes/${quizId}`),
  setCurrentIndex: (quizId: number, currentIndex: number) =>
    request<void>(`/quizzes/${quizId}`, { method: "PATCH", body: { currentIndex } }),
  saveAnswer: (quizId: number, position: number, body: { answerText?: string; draft?: string; result?: Result }) =>
    request<QuizAnswer>(`/quizzes/${quizId}/answers/${position}`, { method: "PATCH", body }),
  finishQuiz: (quizId: number) => request<{ id: number; score: number }>(`/quizzes/${quizId}/finish`, { method: "POST" }),
  abandonQuiz: (quizId: number) => request<void>(`/quizzes/${quizId}/abandon`, { method: "POST" }),
};
