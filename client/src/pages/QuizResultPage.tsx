import { useState } from "react";
import { useParams } from "react-router-dom";
import clsx from "clsx";
import { QUESTION_BY_ID } from "../content";
import { SECTION_BY_ID } from "../content/sections";
import type { QuestionType } from "../content/types";
import { api, type QuizAnswer } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { MODE_LABELS, TYPE_LABELS } from "../lib/quizBuilder";
import { barColor, formatDate, scoreColor, sectionNames } from "../lib/format";
import { Markdown } from "../components/Markdown";
import { CodeBlock } from "../components/CodeBlock";
import { CopyButton } from "../components/CopyButton";
import { DifficultyBadge } from "../components/DifficultyBadge";
import { Card, ErrorBox, LinkButton, ProgressBar, Spinner } from "../components/ui";

const POINTS = { correct: 1, partial: 0.5, wrong: 0 } as const;

function pct(answers: QuizAnswer[]) {
  if (answers.length === 0) return 0;
  const sum = answers.reduce((s, a) => s + (a.result ? POINTS[a.result] : 0), 0);
  return (sum / answers.length) * 100;
}

export default function QuizResultPage() {
  const quizId = Number(useParams().quizId);
  const { data: quiz, error, isLoading, reload } = useAsync(() => api.quiz(quizId), [quizId]);
  const [openId, setOpenId] = useState<number | null>(null);

  if (isLoading) return <Spinner />;
  if (error || !quiz) return <ErrorBox message={error ?? "Kviz nije pronađen"} onRetry={reload} />;

  const score = quiz.score ?? pct(quiz.answers);
  const types = (["mcq", "open", "code"] as QuestionType[]).filter((t) => quiz.answers.some((a) => a.type === t));
  const sections = [...new Set(quiz.answers.map((a) => a.sectionId))];
  const missed = quiz.answers.filter((a) => a.result === "wrong" || a.result === "partial");
  const correct = quiz.answers.filter((a) => a.result === "correct").length;

  return (
    <div className="space-y-4">
      <Card className="text-center">
        <p className="text-sm text-slate-500">
          {MODE_LABELS[quiz.mode]} · {sectionNames(quiz.sections)}
        </p>
        <p className={clsx("my-2 text-6xl font-bold", scoreColor(score))}>{Math.round(score)}%</p>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {correct} tačno · {quiz.answers.filter((a) => a.result === "partial").length} djelimično ·{" "}
          {quiz.answers.filter((a) => a.result === "wrong").length} netačno
        </p>
        {quiz.finishedAt && <p className="mt-1 text-xs text-slate-400">{formatDate(quiz.finishedAt)}</p>}
      </Card>

      <Card>
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Po vrsti pitanja</p>
        <div className="space-y-3">
          {types.map((t) => {
            const list = quiz.answers.filter((a) => a.type === t);
            const p = pct(list);
            return (
              <div key={t}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{TYPE_LABELS[t]} ({list.length})</span>
                  <span className="font-semibold">{Math.round(p)}%</span>
                </div>
                <ProgressBar value={p} colorClass={barColor(p)} />
              </div>
            );
          })}
        </div>
      </Card>

      {sections.length > 1 && (
        <Card>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Po sekciji</p>
          <div className="space-y-3">
            {sections.map((sid) => {
              const list = quiz.answers.filter((a) => a.sectionId === sid);
              const p = pct(list);
              return (
                <div key={sid}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{SECTION_BY_ID[sid]?.title ?? sid}</span>
                    <span className="font-semibold">{Math.round(p)}%</span>
                  </div>
                  <ProgressBar value={p} colorClass={barColor(p)} />
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3">
        <LinkButton to="/kviz" block>📝 Novi kviz</LinkButton>
        <LinkButton to="/greske" variant="secondary" block>🔁 Vježbaj greške</LinkButton>
      </div>

      {missed.length > 0 && (
        <div>
          <h2 className="mb-2 mt-2 font-semibold">Greške u ovom kvizu ({missed.length})</h2>
          <div className="space-y-2">
            {missed.map((a) => {
              const q = QUESTION_BY_ID[a.questionId];
              if (!q) return null;
              const isOpen = openId === a.position;
              const lang = q.lang ?? SECTION_BY_ID[q.sectionId]?.codeLang ?? "javascript";
              return (
                <Card key={a.position} className="p-0">
                  <button onClick={() => setOpenId(isOpen ? null : a.position)} className="flex w-full items-start gap-3 p-4 text-left">
                    <span>{a.result === "wrong" ? "❌" : "🟡"}</span>
                    <div className="min-w-0 flex-1">
                      <Markdown compact>{q.prompt}</Markdown>
                      {q.type !== "mcq" && <div className="mt-1.5"><DifficultyBadge questionId={q.id} /></div>}
                    </div>
                    <span className={clsx("text-slate-400 transition", isOpen && "rotate-90")}>›</span>
                  </button>
                  {isOpen && (
                    <div className="space-y-3 border-t border-slate-100 p-4 dark:border-slate-800">
                      {q.code && <CodeBlock code={q.code} language={lang} />}
                      {q.type === "mcq" ? (
                        <div className="space-y-2 text-sm">
                          {a.answerText !== null && a.answerText !== "" && (
                            <div className="rounded-xl border border-rose-200 p-2 dark:border-rose-900">
                              <p className="text-xs font-semibold uppercase text-rose-600">Tvoj odgovor</p>
                              <Markdown compact>{q.options[Number(a.answerText)]}</Markdown>
                            </div>
                          )}
                          <div className="rounded-xl border border-emerald-200 p-2 dark:border-emerald-900">
                            <p className="text-xs font-semibold uppercase text-emerald-600">Tačan odgovor</p>
                            <Markdown compact>{q.options[q.correct]}</Markdown>
                          </div>
                        </div>
                      ) : (
                        <>
                          {a.answerText && (
                            <div>
                              <div className="mb-1 flex items-center justify-between text-slate-500 dark:text-slate-400">
                                <p className="text-xs font-semibold uppercase">Tvoj odgovor</p>
                                {/* CodeBlock već ima svoje dugme */}
                                {q.type !== "code" && <CopyButton text={a.answerText} />}
                              </div>
                              {q.type === "code" ? <CodeBlock code={a.answerText} language={lang} /> : <p className="whitespace-pre-wrap text-sm">{a.answerText}</p>}
                            </div>
                          )}
                          <div>
                            <p className="mb-1 text-xs font-semibold uppercase text-emerald-600">Uzorno</p>
                            {q.type === "code" ? <CodeBlock code={q.solution} language={lang} /> : <Markdown compact>{q.answer}</Markdown>}
                          </div>
                        </>
                      )}
                      <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                        <Markdown compact>{q.explanation}</Markdown>
                      </div>
                      <LinkButton to={`/docs/${q.lessonId}`} variant="ghost" className="px-0">📖 Lekcija {q.lessonId}</LinkButton>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
