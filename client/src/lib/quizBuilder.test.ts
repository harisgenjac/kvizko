import { describe, expect, it } from "vitest";
import { allocate, buildQuiz, targetCounts } from "./quizBuilder";
import { mulberry32, optionOrder } from "./random";
import type { Question } from "../content/types";

function fakeBank(sectionId: string, counts: { mcq: number; open: number; code: number }): Question[] {
  const out: Question[] = [];
  const base = { sectionId, lessonId: "1.1", prompt: "?", explanation: "!" };
  for (let i = 0; i < counts.mcq; i++) out.push({ ...base, id: `${sectionId}-m-${i}`, type: "mcq", options: ["a", "b", "c", "d"], correct: 0 });
  for (let i = 0; i < counts.open; i++) out.push({ ...base, id: `${sectionId}-o-${i}`, type: "open", answer: "x", keyPoints: [] });
  for (let i = 0; i < counts.code; i++) out.push({ ...base, id: `${sectionId}-c-${i}`, type: "code", solution: "x", keyPoints: [] });
  return out;
}

describe("targetCounts", () => {
  it("mješovito sa kodom je 30/10/10", () => {
    expect(targetCounts("mixed", ["js"])).toEqual({ mcq: 30, open: 10, code: 10 });
  });
  it("mješovito bez koda je 35/15", () => {
    expect(targetCounts("mixed", ["git"])).toEqual({ mcq: 35, open: 15 });
  });
  it("pojedinačni modovi", () => {
    expect(targetCounts("mcq", ["js"])).toEqual({ mcq: 20 });
    expect(targetCounts("open", ["js"])).toEqual({ open: 10 });
    expect(targetCounts("code", ["js"])).toEqual({ code: 10 });
  });
});

describe("allocate", () => {
  it("dijeli proporcionalno i daje tačan zbir", () => {
    const r = allocate({ a: 40, b: 20 }, 30);
    expect(r.a + r.b).toBe(30);
    expect(r.a).toBe(20);
    expect(r.b).toBe(10);
  });
  it("svaka sekcija dobije bar 1", () => {
    const r = allocate({ a: 100, b: 1, c: 1 }, 10);
    expect(r.b).toBe(1);
    expect(r.c).toBe(1);
    expect(r.a).toBe(8);
  });
  it("ne daje više nego što ima", () => {
    const r = allocate({ a: 3, b: 2 }, 50);
    expect(r).toEqual({ a: 3, b: 2 });
  });
});

describe("buildQuiz", () => {
  const bank = [...fakeBank("js", { mcq: 40, open: 15, code: 12 }), ...fakeBank("ts", { mcq: 40, open: 15, code: 12 })];

  it("mješoviti kviz za jednu sekciju ima 50 pitanja bez duplikata", () => {
    const q = buildQuiz({ mode: "mixed", sectionIds: ["js"], bank, rng: mulberry32(1) });
    expect(q).toHaveLength(50);
    expect(new Set(q.map((x) => x.id)).size).toBe(50);
    expect(q.filter((x) => x.type === "mcq")).toHaveLength(30);
    expect(q.filter((x) => x.type === "open")).toHaveLength(10);
    expect(q.filter((x) => x.type === "code")).toHaveLength(10);
    expect(q.every((x) => x.sectionId === "js")).toBe(true);
  });

  it("redoslijed je uvijek: ponuđeni, pisani, kod", () => {
    const q = buildQuiz({ mode: "mixed", sectionIds: ["js", "ts"], bank, rng: mulberry32(9) });
    const types = q.map((x) => x.type);
    expect(types.slice(0, 30).every((t) => t === "mcq")).toBe(true);
    expect(types.slice(30, 40).every((t) => t === "open")).toBe(true);
    expect(types.slice(40).every((t) => t === "code")).toBe(true);
  });

  it("spojene sekcije dijele pitanja", () => {
    const q = buildQuiz({ mode: "mixed", sectionIds: ["js", "ts"], bank, rng: mulberry32(2) });
    expect(q).toHaveLength(50);
    expect(q.filter((x) => x.sectionId === "js").length).toBe(25);
  });

  it("prvo bira najrjeđe viđena pitanja", () => {
    const seen = Object.fromEntries(bank.filter((x) => x.type === "mcq" && x.sectionId === "js").slice(0, 20).map((x) => [x.id, 5]));
    const q = buildQuiz({ mode: "mcq", sectionIds: ["js"], bank, seen, rng: mulberry32(3) });
    expect(q).toHaveLength(20);
    expect(q.every((x) => !seen[x.id])).toBe(true);
  });

  it("manjak kod pitanja se u mješovitom popuni ponuđenima", () => {
    const small = fakeBank("js", { mcq: 50, open: 10, code: 3 });
    const q = buildQuiz({ mode: "mixed", sectionIds: ["js"], bank: small, rng: mulberry32(4) });
    expect(q).toHaveLength(50);
    expect(q.filter((x) => x.type === "code")).toHaveLength(3);
    expect(q.filter((x) => x.type === "mcq")).toHaveLength(37);
  });
});

describe("optionOrder", () => {
  it("je stabilan za isti kviz i pitanje", () => {
    expect(optionOrder(7, "js-mcq-001", 4)).toEqual(optionOrder(7, "js-mcq-001", 4));
    expect([...optionOrder(7, "js-mcq-001", 4)].sort()).toEqual([0, 1, 2, 3]);
  });
});
