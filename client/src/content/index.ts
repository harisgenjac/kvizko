// Registar sadržaja: spaja metapodatke sekcija s lekcijama (.md) i pitanjima.
import type { LessonMeta, Question, SectionMeta } from "./types";
import { SECTIONS } from "./sections";

// Vite učita sve .md fajlove kao tekst pri buildu
const lessonFiles = import.meta.glob("./lessons/*/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const lessonTexts: Record<string, string> = {};
for (const [path, text] of Object.entries(lessonFiles)) {
  const id = path.split("/").pop()!.replace(/\.md$/, "");
  lessonTexts[id] = text;
}

// Sve banke pitanja: svaki fajl u questions/ ima "export default" niz pitanja
const questionFiles = import.meta.glob("./questions/*.ts", { eager: true, import: "default" }) as Record<string, Question[] | undefined>;

export const ALL_QUESTIONS: Question[] = Object.values(questionFiles).flatMap((list) => list ?? []);

export const QUESTION_BY_ID: Record<string, Question> = Object.fromEntries(
  ALL_QUESTIONS.map((q) => [q.id, q])
);

export function getLessonText(lessonId: string): string | undefined {
  return lessonTexts[lessonId];
}

export function isLessonAvailable(lessonId: string) {
  return lessonId in lessonTexts;
}

export interface LessonRef extends LessonMeta {
  section: SectionMeta;
}

// Sve dostupne lekcije redom (za "Prethodna / Sljedeća")
export const AVAILABLE_LESSONS: LessonRef[] = SECTIONS.flatMap((section) =>
  section.lessons.filter((l) => isLessonAvailable(l.id)).map((l) => ({ ...l, section }))
);

export const LESSON_BY_ID: Record<string, LessonRef> = Object.fromEntries(
  SECTIONS.flatMap((section) => section.lessons.map((l) => [l.id, { ...l, section }]))
);

export function questionsForSection(sectionId: string) {
  return ALL_QUESTIONS.filter((q) => q.sectionId === sectionId);
}

export function sectionHasQuestions(sectionId: string) {
  return ALL_QUESTIONS.some((q) => q.sectionId === sectionId);
}

export function sectionHasLessons(section: SectionMeta) {
  return section.lessons.some((l) => isLessonAvailable(l.id));
}
