import type { Question, QuestionType } from "../content/types";
import { SECTION_BY_ID } from "../content/sections";
import { shuffle } from "./random";

export type QuizMode = "mixed" | "mcq" | "open" | "code" | "mistakes";

export const MODE_LABELS: Record<QuizMode, string> = {
  mixed: "Mješovito",
  mcq: "Samo ponuđeni",
  open: "Samo pisanje",
  code: "Samo kod",
  mistakes: "Greške",
};

export const TYPE_LABELS: Record<QuestionType, string> = {
  mcq: "Ponuđeni odgovori",
  open: "Pisani odgovor",
  code: "Kod",
};

export type TypeCounts = Partial<Record<QuestionType, number>>;

// Koliko pitanja kojeg tipa ide u kviz
export function targetCounts(mode: Exclude<QuizMode, "mistakes">, sectionIds: string[]): TypeCounts {
  const anyCode = sectionIds.some((id) => SECTION_BY_ID[id]?.hasCode);
  switch (mode) {
    case "mixed":
      return anyCode ? { mcq: 30, open: 10, code: 10 } : { mcq: 35, open: 15 };
    case "mcq":
      return { mcq: 20 };
    case "open":
      return { open: 10 };
    case "code":
      return { code: 10 };
  }
}

// Raspodjela `total` mjesta na sekcije proporcionalno broju dostupnih pitanja
// (metoda najvećeg ostatka), uz bar 1 po sekciji kad ima mjesta.
export function allocate(available: Record<string, number>, total: number): Record<string, number> {
  const ids = Object.keys(available).filter((id) => available[id] > 0);
  const result: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  const sum = ids.reduce((s, id) => s + available[id], 0);
  let remaining = Math.min(total, sum);
  if (remaining === 0) return result;

  // Svaka sekcija dobije bar 1 ako ima dovoljno mjesta
  if (remaining >= ids.length) {
    for (const id of ids) {
      result[id] = 1;
      remaining--;
    }
  }

  const capacity = (id: string) => available[id] - result[id];
  while (remaining > 0) {
    const open = ids.filter((id) => capacity(id) > 0);
    const openSum = open.reduce((s, id) => s + capacity(id), 0);
    const shares = open.map((id) => ({ id, exact: (capacity(id) / openSum) * remaining }));
    let given = 0;
    for (const s of shares) {
      const n = Math.min(Math.floor(s.exact), capacity(s.id));
      result[s.id] += n;
      given += n;
    }
    remaining -= given;
    // Ostatak dijelimo po najvećem decimalnom dijelu
    const byRemainder = shares
      .filter((s) => capacity(s.id) > 0)
      .sort((a, b) => (b.exact % 1) - (a.exact % 1));
    for (const s of byRemainder) {
      if (remaining === 0) break;
      result[s.id] += 1;
      remaining--;
    }
  }
  return result;
}

// Iz grupe pitanja izaberi `n`, prvo ona koja si najrjeđe vidio
function pickLeastSeen(pool: Question[], n: number, seen: Record<string, number>, rng: () => number) {
  return shuffle(pool, rng)
    .sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0))
    .slice(0, n);
}

export interface BuildOptions {
  mode: Exclude<QuizMode, "mistakes">;
  sectionIds: string[];
  bank: Question[];
  seen?: Record<string, number>;
  rng?: () => number;
}

export function buildQuiz({ mode, sectionIds, bank, seen = {}, rng = Math.random }: BuildOptions): Question[] {
  const counts = targetCounts(mode, sectionIds);
  const inSections = bank.filter((q) => sectionIds.includes(q.sectionId));
  const picked: Record<QuestionType, Question[]> = { mcq: [], open: [], code: [] };
  let shortfall = 0;

  for (const type of ["code", "open", "mcq"] as QuestionType[]) {
    const wanted = (counts[type] ?? 0) + (type === "mcq" && mode === "mixed" ? shortfall : 0);
    if (wanted === 0) continue;
    const ofType = inSections.filter((q) => q.type === type);
    const available: Record<string, number> = {};
    for (const q of ofType) available[q.sectionId] = (available[q.sectionId] ?? 0) + 1;
    const plan = allocate(available, wanted);
    let got = 0;
    for (const [sectionId, n] of Object.entries(plan)) {
      const chosen = pickLeastSeen(ofType.filter((q) => q.sectionId === sectionId), n, seen, rng);
      picked[type].push(...chosen);
      got += chosen.length;
    }
    // U mješovitom modu nedostajuća pitanja (npr. malo kod zadataka) popuni ponuđenima
    if (mode === "mixed" && type !== "mcq") shortfall += wanted - got;
  }

  return orderByType(picked, rng);
}

// Uvijek isti redoslijed: prvo ponuđeni, pa pisani, pa kod (izmiješano unutar grupe)
const TYPE_ORDER: QuestionType[] = ["mcq", "open", "code"];

function orderByType(groups: Record<QuestionType, Question[]>, rng: () => number): Question[] {
  return TYPE_ORDER.flatMap((t) => shuffle(groups[t], rng));
}

// Kviz od grešaka: do 20 pitanja, ona s najviše promašaja prva
export function buildMistakesQuiz(
  mistakes: { questionId: string; missCount: number }[],
  bankById: Record<string, Question>,
  rng: () => number = Math.random
): Question[] {
  const chosen = [...mistakes]
    .filter((m) => bankById[m.questionId])
    .sort((a, b) => b.missCount - a.missCount)
    .slice(0, 20)
    .map((m) => bankById[m.questionId]);
  const groups: Record<QuestionType, Question[]> = { mcq: [], open: [], code: [] };
  for (const q of chosen) groups[q.type].push(q);
  return orderByType(groups, rng);
}
