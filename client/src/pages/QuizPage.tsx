import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import clsx from "clsx";
import { QUESTION_BY_ID } from "../content";
import { SECTION_BY_ID } from "../content/sections";
import { RUNNABLE } from "../content/runnable";
import type { CodeQuestion, McqQuestion, OpenQuestion, Question } from "../content/types";
import { api, type Quiz, type QuizAnswer, type Result } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { optionOrder } from "../lib/random";
import { TYPE_LABELS } from "../lib/quizBuilder";
import { Markdown } from "../components/Markdown";
import { CodeBlock } from "../components/CodeBlock";
import { CopyButton } from "../components/CopyButton";
import { RunPanel } from "../components/RunPanel";
import { DifficultyBadge } from "../components/DifficultyBadge";
import { Badge, Button, ConfirmDialog, ErrorBox, ProgressBar, Spinner } from "../components/ui";

// Editor je velik paket, pa se učitava tek kad zatreba
const CodeEditor = lazy(() => import("../components/CodeEditor").then((m) => ({ default: m.CodeEditor })));

const LETTERS = ["A", "B", "C", "D", "E", "F"];

const RESULT_UI: Record<Result, { label: string; cls: string }> = {
  correct: { label: "✅ Tačno", cls: "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800" },
  partial: { label: "🟡 Djelimično", cls: "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800" },
  wrong: { label: "❌ Netačno", cls: "bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800" },
};

export default function QuizPage() {
  const quizId = Number(useParams().quizId);
  const navigate = useNavigate();
  const { data: quiz, error, isLoading, reload, setData } = useAsync(() => api.quiz(quizId), [quizId]);
  const [index, setIndex] = useState<number | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [exitStep, setExitStep] = useState<"closed" | "menu" | "confirmAbandon">("closed");
  const [abandoning, setAbandoning] = useState(false);

  // Početni indeks: tamo gdje si stao
  useEffect(() => {
    if (quiz && index === null) setIndex(Math.min(quiz.currentIndex, quiz.answers.length - 1));
  }, [quiz, index]);

  useEffect(() => { window.scrollTo(0, 0); }, [index]);

  if (isLoading && !quiz) return <Spinner label="Učitavam kviz..." />;
  if (error || !quiz) return <div className="p-4"><ErrorBox message={error ?? "Kviz nije pronađen"} onRetry={reload} /></div>;
  if (quiz.status === "finished") return <Navigate to={`/kviz/${quiz.id}/rezultat`} replace />;
  if (quiz.status === "abandoned") {
    return (
      <div className="mx-auto max-w-md p-6 text-center">
        <p className="mb-4">Ovaj kviz je zamijenjen novim i više nije aktivan.</p>
        <Link to="/" className="font-semibold text-indigo-600">Na početnu</Link>
      </div>
    );
  }
  if (index === null) return <Spinner />;

  const total = quiz.answers.length;
  const answer = quiz.answers[index];
  const question = QUESTION_BY_ID[answer.questionId];
  const answeredCount = quiz.answers.filter((a) => a.result).length;
  const allAnswered = answeredCount === total;

  function goTo(i: number) {
    setIndex(i);
    setShowMap(false);
    api.setCurrentIndex(quizId, i).catch(() => {});
  }

  function onSaved(updated: QuizAnswer) {
    setData((prev) =>
      prev ? { ...prev, answers: prev.answers.map((a) => (a.position === updated.position ? { ...a, ...updated } : a)) } : prev
    );
  }

  function next() {
    if (!quiz) return;
    // idi na sljedeće neodgovoreno pitanje (ili prvo sljedeće)
    const after = quiz.answers.find((a) => a.position > index! && !a.result);
    const before = quiz.answers.find((a) => !a.result);
    const target = after ?? before;
    if (target) goTo(target.position);
  }

  async function finish() {
    setFinishing(true);
    try {
      await api.finishQuiz(quizId);
      navigate(`/kviz/${quizId}/rezultat`, { replace: true });
    } catch (e) {
      alert(e instanceof Error ? e.message : "Greška");
      setFinishing(false);
    }
  }

  async function abandon() {
    setAbandoning(true);
    try {
      await api.abandonQuiz(quizId);
      navigate("/", { replace: true });
    } catch (e) {
      alert(e instanceof Error ? e.message : "Greška");
      setAbandoning(false);
    }
  }

  const nextAction = allAnswered
    ? { label: finishing ? "Završavam..." : "Završi kviz ✓", onClick: finish, disabled: finishing }
    : { label: "Sljedeće →", onClick: next, disabled: false };

  return (
    <div className="min-h-dvh">
      {/* Gornja traka */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto max-w-2xl px-3 pt-1.5 pb-1.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setExitStep("menu")}
              className="grid size-11 place-items-center rounded-full text-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Izađi ili prekini kviz"
            >
              ✕
            </button>
            <button onClick={() => setShowMap((s) => !s)} className="flex-1 text-left">
              <span className="block text-sm font-semibold">
                Pitanje {index + 1} / {total} <span className="text-slate-400">▾</span>
              </span>
              <span className="block text-xs text-slate-500">
                {answeredCount} odgovoreno · {SECTION_BY_ID[answer.sectionId]?.short}
              </span>
            </button>
            {question && (
              <Link
                to={`/docs/${question.lessonId}?kviz=${quizId}`}
                className="flex min-h-11 items-center gap-1 rounded-full bg-slate-100 px-3 text-sm font-medium dark:bg-slate-800"
              >
                📖 {question.lessonId}
              </Link>
            )}
          </div>
          <ProgressBar value={(answeredCount / total) * 100} className="mt-1.5 h-1.5" />
        </div>
        {showMap && <QuestionMap quiz={quiz} current={index} onPick={goTo} />}
      </header>

      <ConfirmDialog
        open={exitStep === "menu"}
        title="Izlaz iz kviza"
        onClose={() => setExitStep("closed")}
        actions={
          <>
            <Button size="lg" onClick={() => navigate("/")}>Izađi i nastavi kasnije</Button>
            <Button size="lg" variant="secondary" onClick={() => setExitStep("closed")}>Ostani u kvizu</Button>
            <Button size="lg" variant="ghost" className="text-rose-600 dark:text-rose-400" onClick={() => setExitStep("confirmAbandon")}>
              Prekini kviz…
            </Button>
          </>
        }
      >
        Napredak je spremljen ({answeredCount}/{total}). Kviz možeš nastaviti kasnije s početne stranice.
      </ConfirmDialog>

      <ConfirmDialog
        open={exitStep === "confirmAbandon"}
        title="Sigurno prekinuti kviz?"
        onClose={() => setExitStep("closed")}
        actions={
          <>
            <Button size="lg" variant="danger" disabled={abandoning} onClick={abandon}>
              {abandoning ? "Prekidam..." : "Da, prekini kviz"}
            </Button>
            <Button size="lg" variant="secondary" onClick={() => setExitStep("closed")}>Ne, nastavi kviz</Button>
          </>
        }
      >
        Kviz se više neće moći nastaviti i neće imati konačan rezultat. Već odgovorena pitanja ({answeredCount}) ostaju u statistici i greškama.
      </ConfirmDialog>

      <main className="mx-auto max-w-2xl px-4 pt-3 pb-40">
        {question ? (
          <QuestionView
            key={`${quizId}-${index}`}
            quizId={quizId}
            answer={answer}
            question={question}
            onSaved={onSaved}
            nextAction={nextAction}
            onBack={index > 0 ? () => goTo(index - 1) : undefined}
          />
        ) : (
          <MissingQuestion quizId={quizId} answer={answer} onSaved={onSaved} nextAction={nextAction} />
        )}
      </main>
    </div>
  );
}

// ---------- Mapa pitanja ----------

function QuestionMap({ quiz, current, onPick }: { quiz: Quiz; current: number; onPick: (i: number) => void }) {
  return (
    <div className="mx-auto max-h-[50vh] max-w-2xl overflow-y-auto border-t border-slate-200 p-3 dark:border-slate-800">
      <div className="grid grid-cols-8 gap-2 sm:grid-cols-10">
        {quiz.answers.map((a) => (
          <button
            key={a.position}
            onClick={() => onPick(a.position)}
            className={clsx(
              "aspect-square rounded-lg text-sm font-semibold",
              a.result === "correct" && "bg-emerald-500 text-white",
              a.result === "partial" && "bg-amber-400 text-white",
              a.result === "wrong" && "bg-rose-500 text-white",
              !a.result && "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
              a.position === current && "ring-2 ring-indigo-600 ring-offset-2 dark:ring-offset-slate-950"
            )}
          >
            {a.position + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- Jedno pitanje ----------

type NextAction = { label: string; onClick: () => void; disabled: boolean };

type ViewProps = {
  quizId: number;
  answer: QuizAnswer;
  question: Question;
  onSaved: (a: QuizAnswer) => void;
  nextAction: NextAction;
  onBack?: () => void;
};

function QuestionView(props: ViewProps) {
  const { question } = props;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <Badge className="bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">{TYPE_LABELS[question.type]}</Badge>
        <Badge>{SECTION_BY_ID[question.sectionId]?.title}</Badge>
        <DifficultyBadge questionId={question.id} />
      </div>
      <Markdown compact className="text-base font-medium text-slate-900 dark:text-white">{question.prompt}</Markdown>
      {question.code && <CodeBlock compact code={question.code} language={question.lang ?? SECTION_BY_ID[question.sectionId]?.codeLang ?? "javascript"} />}
      <div className="mt-3">
        {question.type === "mcq" ? (
          <McqView {...props} question={question} />
        ) : (
          <WrittenView {...props} question={question} />
        )}
      </div>
    </div>
  );
}

function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-2xl gap-2 p-3">{children}</div>
    </div>
  );
}

function BackButton({ onBack }: { onBack?: () => void }) {
  return (
    <Button variant="secondary" size="lg" onClick={onBack} disabled={!onBack} className="w-14 shrink-0 px-0" aria-label="Prethodno pitanje">
      ‹
    </Button>
  );
}

function Explanation({ text }: { text: string }) {
  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Objašnjenje</p>
      <Markdown compact>{text}</Markdown>
    </div>
  );
}

// ---------- Ponuđeni odgovori ----------

function McqView({ quizId, answer, question, onSaved, nextAction, onBack }: ViewProps & { question: McqQuestion }) {
  const order = optionOrder(quizId, question.id, question.options.length);
  const answered = answer.result !== null;
  const chosenSaved = answer.answerText !== null ? Number(answer.answerText) : null;
  const [selected, setSelected] = useState<number | null>(chosenSaved);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    if (selected === null) return;
    setSaving(true);
    setErr(null);
    try {
      const result: Result = selected === question.correct ? "correct" : "wrong";
      onSaved(await api.saveAnswer(quizId, answer.position, { answerText: String(selected), result }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Nije spremljeno");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="space-y-2">
        {order.map((optIdx, displayIdx) => {
          const isChosen = selected === optIdx;
          const isCorrect = optIdx === question.correct;
          return (
            <button
              key={optIdx}
              disabled={answered}
              onClick={() => setSelected(optIdx)}
              className={clsx(
                "flex w-full items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-left transition",
                !answered && isChosen && "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50",
                !answered && !isChosen && "border-slate-200 bg-white active:bg-slate-50 dark:border-slate-800 dark:bg-slate-900",
                answered && isCorrect && "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40",
                answered && isChosen && !isCorrect && "border-rose-500 bg-rose-50 dark:bg-rose-950/40",
                answered && !isChosen && !isCorrect && "border-slate-200 bg-white opacity-60 dark:border-slate-800 dark:bg-slate-900"
              )}
            >
              <span
                className={clsx(
                  "grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold",
                  answered && isCorrect
                    ? "bg-emerald-500 text-white"
                    : answered && isChosen
                      ? "bg-rose-500 text-white"
                      : isChosen
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                )}
              >
                {answered && isCorrect ? "✓" : answered && isChosen ? "✗" : LETTERS[displayIdx]}
              </span>
              <Markdown compact className="min-w-0 flex-1 text-[15px] leading-snug">{question.options[optIdx]}</Markdown>
            </button>
          );
        })}
      </div>

      {answered && (
        <>
          <div className={clsx("mt-4 rounded-2xl border p-3 font-semibold", RESULT_UI[answer.result!].cls)}>
            {RESULT_UI[answer.result!].label}
          </div>
          <Explanation text={question.explanation} />
        </>
      )}
      {err && <p className="mt-3 text-sm text-rose-600">{err}</p>}

      <BottomBar>
        <BackButton onBack={onBack} />
        {answered ? (
          <Button block size="lg" onClick={nextAction.onClick} disabled={nextAction.disabled}>{nextAction.label}</Button>
        ) : (
          <Button block size="lg" onClick={submit} disabled={selected === null || saving}>
            {saving ? "Spremam..." : "Potvrdi"}
          </Button>
        )}
      </BottomBar>
    </>
  );
}

// ---------- Pisani odgovor i kod ----------

function WrittenView({ quizId, answer, question, onSaved, nextAction, onBack }: ViewProps & { question: OpenQuestion | CodeQuestion }) {
  const isCode = question.type === "code";
  const lang = question.lang ?? SECTION_BY_ID[question.sectionId]?.codeLang ?? "javascript";
  const runnable = RUNNABLE[question.id];
  const revealed = answer.answerText !== null;
  const graded = answer.result !== null;
  const [text, setText] = useState(
    answer.answerText ?? answer.draft ?? (isCode ? (question as CodeQuestion).starter ?? "" : "")
  );
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Automatsko spremanje drafta (800 ms nakon zadnjeg kucanja)
  const pendingDraft = useRef<string | null>(null);
  useEffect(() => {
    if (revealed) return;
    if (text === (answer.draft ?? "")) return;
    pendingDraft.current = text;
    const t = setTimeout(() => {
      api.saveAnswer(quizId, answer.position, { draft: text }).catch(() => {});
      pendingDraft.current = null;
    }, 800);
    return () => clearTimeout(t);
  }, [text, revealed, quizId, answer.position, answer.draft]);

  // Ako izađeš prije isteka 800 ms (npr. odeš na lekciju), spremi odmah
  useEffect(() => {
    return () => {
      if (pendingDraft.current !== null) {
        api.saveAnswer(quizId, answer.position, { draft: pendingDraft.current }).catch(() => {});
      }
    };
  }, [quizId, answer.position]);

  async function save(body: { answerText?: string; result?: Result }) {
    setSaving(true);
    setErr(null);
    try {
      pendingDraft.current = null;
      onSaved(await api.saveAnswer(quizId, answer.position, body));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Nije spremljeno");
    } finally {
      setSaving(false);
    }
  }

  const solution = isCode ? (question as CodeQuestion).solution : (question as OpenQuestion).answer;

  return (
    <>
      {/* Stalna visina: polje se ne pomjera kad se dugme pojavi */}
      <div className="flex min-h-11 items-center justify-between text-slate-500 dark:text-slate-400">
        <p className="text-xs font-semibold uppercase tracking-wide">Tvoj odgovor</p>
        <CopyButton text={text} />
      </div>
      {isCode ? (
        <Suspense fallback={<div className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />}>
          <CodeEditor value={text} onChange={setText} lang={lang} readOnly={revealed} placeholder="// tvoj kod" />
        </Suspense>
      ) : (
        <textarea
          ref={autoGrow}
          value={text}
          onChange={(e) => { setText(e.target.value); autoGrow(e.target); }}
          readOnly={revealed}
          rows={3}
          placeholder="Napiši odgovor svojim riječima..."
          className="max-h-[45dvh] w-full resize-none rounded-2xl border border-slate-300 bg-white px-3.5 py-3 text-base leading-relaxed outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 read-only:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:read-only:bg-slate-900/60"
        />
      )}
      {!revealed && <p className="mt-1 text-right text-xs text-slate-400">Odgovor se automatski sprema</p>}
      {runnable && <RunPanel code={text} runnable={runnable} isTypeScript={question.sectionId === "ts"} />}

      {revealed && (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50/60 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
              {isCode ? "Uzorno rješenje" : "Uzorni odgovor"}
            </p>
            {isCode ? <CodeBlock code={solution} language={lang} /> : <Markdown compact>{solution}</Markdown>}
          </div>
          {question.keyPoints.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Tvoj odgovor treba sadržavati</p>
              <ul className="space-y-1.5">
                {question.keyPoints.map((k, i) => (
                  <li key={i} className="flex gap-2 text-[15px]">
                    <span className="text-indigo-500">•</span>
                    <Markdown compact className="flex-1">{k}</Markdown>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Explanation text={question.explanation} />
          {graded && (
            <div className={clsx("rounded-2xl border p-3 font-semibold", RESULT_UI[answer.result!].cls)}>
              Tvoja ocjena: {RESULT_UI[answer.result!].label}
            </div>
          )}
        </div>
      )}
      {err && <p className="mt-3 text-sm text-rose-600">{err}</p>}

      <BottomBar>
        {!revealed && (
          <>
            <BackButton onBack={onBack} />
            <Button variant="secondary" size="lg" disabled={saving} onClick={() => save({ answerText: text, result: "wrong" })} className="shrink-0">
              Ne znam
            </Button>
            <Button block size="lg" disabled={saving || text.trim() === ""} onClick={() => save({ answerText: text })}>
              Prikaži rješenje
            </Button>
          </>
        )}
        {revealed && !graded && (
          <div className="w-full">
            <p className="mb-2 text-center text-xs font-medium text-slate-500">Uporedi s rješenjem i ocijeni se iskreno</p>
            <div className="grid grid-cols-3 gap-2">
              <Button variant="danger" size="lg" disabled={saving} onClick={() => save({ result: "wrong" })} className="flex-col gap-0 py-1.5 leading-tight">
                <span className="text-lg">✗</span>Netačno
              </Button>
              <Button variant="warning" size="lg" disabled={saving} onClick={() => save({ result: "partial" })} className="flex-col gap-0 py-1.5 leading-tight">
                <span className="text-lg">½</span>Djelimično
              </Button>
              <Button variant="success" size="lg" disabled={saving} onClick={() => save({ result: "correct" })} className="flex-col gap-0 py-1.5 leading-tight">
                <span className="text-lg">✓</span>Tačno
              </Button>
            </div>
          </div>
        )}
        {graded && (
          <>
            <BackButton onBack={onBack} />
            <Button block size="lg" onClick={nextAction.onClick} disabled={nextAction.disabled}>{nextAction.label}</Button>
          </>
        )}
      </BottomBar>
    </>
  );
}

// Polje za tekst raste s tekstom (do 45% visine ekrana, pa skrola)
function autoGrow(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight + 2}px`;
}

// Pitanje koje je u međuvremenu uklonjeno iz banke
function MissingQuestion({ quizId, answer, onSaved, nextAction }: { quizId: number; answer: QuizAnswer; onSaved: (a: QuizAnswer) => void; nextAction: NextAction }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <p>Ovo pitanje ({answer.questionId}) više ne postoji u banci pitanja. Preskoči ga, a računat će se kao tačno.</p>
      <BottomBar>
        {answer.result ? (
          <Button block size="lg" onClick={nextAction.onClick} disabled={nextAction.disabled}>{nextAction.label}</Button>
        ) : (
          <Button block size="lg" onClick={async () => onSaved(await api.saveAnswer(quizId, answer.position, { answerText: "", result: "correct" }))}>
            Preskoči
          </Button>
        )}
      </BottomBar>
    </div>
  );
}
