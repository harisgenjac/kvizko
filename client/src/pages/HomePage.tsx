import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { useCurrentUser } from "../context/UserContext";
import { AVAILABLE_LESSONS, LESSON_BY_ID } from "../content";
import { SECTION_BY_ID } from "../content/sections";
import { MODE_LABELS } from "../lib/quizBuilder";
import { barColor, formatDate, scoreColor, sectionNames } from "../lib/format";
import { Card, ErrorBox, LinkButton, ProgressBar, Spinner } from "../components/ui";

export default function HomePage() {
  const user = useCurrentUser();
  const { data, error, isLoading, reload } = useAsync(() => api.dashboard(user.id), [user.id]);

  if (isLoading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error ?? "Nema podataka"} onRetry={reload} />;

  const { activeQuiz, lastQuiz, weakSections, totals } = data;

  // Sljedeća lekcija za čitanje: ona poslije zadnje pročitane
  const lastIdx = data.lastReadLesson ? AVAILABLE_LESSONS.findIndex((l) => l.id === data.lastReadLesson) : -1;
  const nextLesson = AVAILABLE_LESSONS[lastIdx + 1] ?? AVAILABLE_LESSONS[0];
  const lastLesson = data.lastReadLesson ? LESSON_BY_ID[data.lastReadLesson] : null;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Zdravo, {user.name} 👋</h1>

      {activeQuiz && (
        <Link
          to={`/kviz/${activeQuiz.id}`}
          className="block rounded-2xl bg-indigo-600 p-4 text-white shadow-lg shadow-indigo-500/25 active:scale-[0.99]"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-indigo-200">Kviz u toku</p>
              <p className="mt-0.5 text-lg font-bold">▶ Nastavi kviz</p>
              <p className="text-sm text-indigo-100">
                {MODE_LABELS[activeQuiz.mode]} · {sectionNames(activeQuiz.sections)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold">
                {activeQuiz.answered}/{activeQuiz.total}
              </p>
            </div>
          </div>
          <ProgressBar value={(activeQuiz.answered / activeQuiz.total) * 100} className="mt-3" trackClass="bg-indigo-900/40" colorClass="bg-amber-300" />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3">
        <LinkButton to="/kviz" block className="min-h-14 text-base">📝 Novi kviz</LinkButton>
        <LinkButton to={nextLesson ? `/docs/${nextLesson.id}` : "/docs"} variant="secondary" block className="min-h-14 text-base">
          📖 Čitaj
        </LinkButton>
      </div>

      {nextLesson && (
        <Card>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {lastLesson ? "Sljedeće za čitanje" : "Počni čitati"}
          </p>
          <Link to={`/docs/${nextLesson.id}`} className="mt-1 block">
            <p className="font-semibold">
              {nextLesson.id} {nextLesson.title}
            </p>
            <p className="text-sm text-slate-500">{nextLesson.section.title}</p>
          </Link>
        </Card>
      )}

      <div className="grid grid-cols-3 gap-3">
        <Card className="p-3 text-center">
          <p className="text-2xl font-bold">{totals.quizzesFinished}</p>
          <p className="text-xs text-slate-500">kvizova</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-2xl font-bold">{totals.questionsAnswered}</p>
          <p className="text-xs text-slate-500">odgovora</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-2xl font-bold">{totals.lessonsRead}</p>
          <p className="text-xs text-slate-500">lekcija</p>
        </Card>
      </div>

      {lastQuiz && (
        <Link to={`/kviz/${lastQuiz.id}/rezultat`} className="block">
          <Card>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Zadnji kviz</p>
            <div className="mt-1 flex items-center justify-between">
              <div>
                <p className="font-semibold">{sectionNames(lastQuiz.sections)}</p>
                <p className="text-sm text-slate-500">
                  {MODE_LABELS[lastQuiz.mode]} · {lastQuiz.total} pitanja · {formatDate(lastQuiz.finishedAt)}
                </p>
              </div>
              <p className={`text-2xl font-bold ${scoreColor(lastQuiz.score)}`}>{Math.round(lastQuiz.score)}%</p>
            </div>
          </Card>
        </Link>
      )}

      {weakSections.length > 0 && (
        <Card>
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">Najslabije sekcije</p>
          <div className="space-y-3">
            {weakSections.map((s) => (
              <div key={s.sectionId}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{SECTION_BY_ID[s.sectionId]?.title ?? s.sectionId}</span>
                  <span className="font-semibold">{Math.round(s.pct)}%</span>
                </div>
                <ProgressBar value={s.pct} colorClass={barColor(s.pct)} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {totals.quizzesFinished === 0 && !activeQuiz && (
        <Card className="text-sm text-slate-600 dark:text-slate-300">
          Još nemaš urađen nijedan kviz. Pročitaj neku lekciju pa probaj kviz. Statistika i slabe sekcije pojavit će se ovdje.
        </Card>
      )}
    </div>
  );
}
