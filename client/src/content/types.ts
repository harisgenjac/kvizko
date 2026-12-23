export type QuestionType = "mcq" | "open" | "code";
export type Difficulty = "easy" | "medium" | "hard"; // samo open i code, vidi difficulty.ts
export type CodeLang = "javascript" | "typescript" | "tsx" | "sql" | "html" | "css" | "bash" | "json" | "yaml";

export interface LessonMeta {
  id: string; // npr. "1.5" (fajl: lessons/<sectionId>/1.5.md)
  title: string;
}

export interface SectionMeta {
  id: string; // npr. "js"
  number: number; // broj sekcije iz dokumenata (1–17)
  part: 1 | 2 | 3 | 4;
  title: string;
  short: string; // kratko ime za čipove
  hasCode: boolean; // ima li kod zadatke
  codeLang?: CodeLang;
  lessons: LessonMeta[];
}

interface BaseQuestion {
  id: string; // stalni id, npr. "js-mcq-014" (nikad ga ne mijenjaj: veže se za statistiku)
  sectionId: string;
  lessonId: string; // lekcija u kojoj je objašnjenje
  prompt: string; // markdown (može `inline kod`)
  code?: string; // opcionalni blok koda uz pitanje
  lang?: CodeLang; // jezik koda ako se razlikuje od jezika sekcije (npr. html u CSS sekciji)
  explanation: string; // zašto je odgovor tačan (markdown)
}

export interface McqQuestion extends BaseQuestion {
  type: "mcq";
  options: string[]; // 4 opcije, markdown
  correct: number; // indeks tačne opcije
}

export interface OpenQuestion extends BaseQuestion {
  type: "open";
  answer: string; // uzorni odgovor (markdown)
  keyPoints: string[]; // šta odgovor treba sadržavati
}

export interface CodeQuestion extends BaseQuestion {
  type: "code";
  starter?: string; // početni kod u editoru
  solution: string; // uzorno rješenje
  keyPoints: string[];
}

export type Question = McqQuestion | OpenQuestion | CodeQuestion;
