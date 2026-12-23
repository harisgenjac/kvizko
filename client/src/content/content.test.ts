// Provjerava da su sva pitanja ispravno napisana (Zod šema + pravila).
// Pokreni s: npm test
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { ALL_QUESTIONS } from "./index";
import { DIFFICULTY } from "./difficulty";
import { SECTIONS, SECTION_BY_ID } from "./sections";
import type { Question } from "./types";

const ALL: Question[] = ALL_QUESTIONS;

const base = {
  id: z.string().regex(/^[a-z0-9-]+-(mcq|open|code)-\d{3}$/),
  sectionId: z.string(),
  lessonId: z.string(),
  prompt: z.string().min(5),
  code: z.string().optional(),
  lang: z.enum(["javascript", "typescript", "tsx", "sql", "html", "css", "bash", "json", "yaml"]).optional(),
  explanation: z.string().min(10),
};

const questionSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("mcq"), options: z.array(z.string().min(1)).length(4), correct: z.number().int().min(0).max(3) }),
  z.object({ ...base, type: z.literal("open"), answer: z.string().min(10), keyPoints: z.array(z.string()).min(1) }),
  z.object({ ...base, type: z.literal("code"), starter: z.string().optional(), solution: z.string().min(5), keyPoints: z.array(z.string()).min(1) }),
]);

describe("banka pitanja", () => {
  it("svako pitanje odgovara šemi", () => {
    for (const q of ALL) {
      const r = questionSchema.safeParse(q);
      expect(r.success, `${q.id}: ${r.success ? "" : JSON.stringify(r.error.issues)}`).toBe(true);
    }
  });

  it("id-evi su jedinstveni i tip u id-u odgovara tipu", () => {
    const ids = ALL.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of ALL) expect(q.id.includes(`-${q.type}-`), q.id).toBe(true);
  });

  it("sekcija i lekcija postoje", () => {
    for (const q of ALL) {
      const section = SECTION_BY_ID[q.sectionId];
      expect(section, q.id).toBeDefined();
      expect(section.lessons.some((l) => l.id === q.lessonId), `${q.id} → ${q.lessonId}`).toBe(true);
    }
  });

  it("svako open i code pitanje ima težinu, a mcq nema", () => {
    for (const q of ALL) {
      if (q.type === "mcq") expect(DIFFICULTY, q.id).not.toHaveProperty(q.id);
      else expect(["easy", "medium", "hard"], q.id).toContain(DIFFICULTY[q.id]);
    }
  });

  it("mapa težina nema id-eve koji ne postoje", () => {
    const ids = new Set(ALL.map((q) => q.id));
    expect(Object.keys(DIFFICULTY).filter((id) => !ids.has(id))).toEqual([]);
  });

  it("opcije u jednom pitanju se ne ponavljaju", () => {
    for (const q of ALL) {
      if (q.type === "mcq") expect(new Set(q.options).size, q.id).toBe(4);
    }
  });

  it("svaka sekcija s pitanjima ima dovoljno za kviz od 50", () => {
    const withQuestions = SECTIONS.filter((s) => ALL.some((q) => q.sectionId === s.id));
    for (const s of withQuestions) {
      const qs = ALL.filter((q) => q.sectionId === s.id);
      const count = (t: string) => qs.filter((q) => q.type === t).length;
      if (s.hasCode) {
        expect(count("mcq"), `${s.id} mcq`).toBeGreaterThanOrEqual(60);
        expect(count("open"), `${s.id} open`).toBeGreaterThanOrEqual(15);
        expect(count("code"), `${s.id} code`).toBeGreaterThanOrEqual(15);
      } else {
        expect(count("mcq"), `${s.id} mcq`).toBeGreaterThanOrEqual(45);
        expect(count("open"), `${s.id} open`).toBeGreaterThanOrEqual(15);
        expect(count("code"), `${s.id} ne smije imati kod`).toBe(0);
      }
    }
  });

  it("svaka lekcija na koju pitanje upućuje ima .md fajl", () => {
    for (const q of ALL) {
      const file = path.join(import.meta.dirname, "lessons", q.sectionId, `${q.lessonId}.md`);
      expect(fs.existsSync(file), file).toBe(true);
    }
  });
});
