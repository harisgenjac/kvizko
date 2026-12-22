import type { CodeLang, CodeQuestion, McqQuestion, OpenQuestion } from "./types";

// Pomoćne funkcije: sekcija se upiše jednom, pa su pitanja kraća za pisanje
export function makeHelpers(sectionId: string) {
  return {
    mcq: (q: Omit<McqQuestion, "type" | "sectionId">): McqQuestion => ({ ...q, type: "mcq", sectionId }),
    open: (q: Omit<OpenQuestion, "type" | "sectionId">): OpenQuestion => ({ ...q, type: "open", sectionId }),
    code: (q: Omit<CodeQuestion, "type" | "sectionId">): CodeQuestion => ({ ...q, type: "code", sectionId }),
  };
}

// Kraći zapis za dodatne banke pitanja. Broj n daje stalni id: npr. M(55, ...) → "js-mcq-055".
// Pravilo: postojeće brojeve nikad ne mijenjaj ni ne briši, nova pitanja samo dodaj na kraj.
type Extra = { code?: string; lang?: CodeLang; starter?: string };
export function makeCompact(sectionId: string) {
  const pad = (n: number) => String(n).padStart(3, "0");
  return {
    M: (n: number, lessonId: string, prompt: string, options: string[], correct: number, explanation: string, extra: Extra = {}): McqQuestion =>
      ({ id: `${sectionId}-mcq-${pad(n)}`, type: "mcq", sectionId, lessonId, prompt, options, correct, explanation, ...extra }),
    O: (n: number, lessonId: string, prompt: string, answer: string, keyPoints: string[], explanation: string): OpenQuestion =>
      ({ id: `${sectionId}-open-${pad(n)}`, type: "open", sectionId, lessonId, prompt, answer, keyPoints, explanation }),
    C: (n: number, lessonId: string, prompt: string, solution: string, keyPoints: string[], explanation: string, extra: Extra = {}): CodeQuestion =>
      ({ id: `${sectionId}-code-${pad(n)}`, type: "code", sectionId, lessonId, prompt, solution, keyPoints, explanation, ...extra }),
  };
}
