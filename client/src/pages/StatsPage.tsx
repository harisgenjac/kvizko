import { Link } from "react-router-dom";
import { SECTION_BY_ID } from "../content/sections";
import { api } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { MODE_LABELS, TYPE_LABELS } from "../lib/quizBuilder";
import { barColor, formatDate, scoreColor, sectionNames } from "../lib/format";
import { useCurrentUser } from "../context/UserContext";
import { Card, ErrorBox, PageTitle, ProgressBar, Spinner } from "../components/ui";

export default function StatsPage() {
  const user = useCurrentUser();
  const { data, error, isLoading, reload } = useAsync(() => api.stats(user.id), [user.id]);

  if (isLoading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error ?? "Greška"} onRetry={reload} />;

  const { totals, types, sections, history } = data;
  // Zadnjih 20 kvizova, od najstarijeg ka najnovijem, za mini grafikon
  const trend = [...history].slice(0, 20).reverse();

  return (
    <div className="space-y-4">
      <PageTitle subtitle={`Profil: ${user.name}`}>Statistika</PageTitle>

      <div className="grid grid-cols-2 gap-3">
        <Card className="text-center">
          <p className="text-3xl font-bold">{totals.quizzesFinished}</p>
          <p className="text-xs text-slate-500">završenih kvizova</p>
        </Card>
        <Card className="text-center">
          <p className={`text-3xl font-bold ${totals.avgScore !== null ? scoreColor(totals.avgScore) : ""}`}>
            {totals.avgScore !== null ? `${Math.round(totals.avgScore)}%` : "–"}
          </p>
          <p className="text-xs text-slate-500">prosjek</p>
        </Card>
        <Card className="text-center">
          <p className="text-3xl font-bold">{totals.questionsAnswered}</p>
          <p className="text-xs text-slate-500">odgovorenih pitanja</p>
        </Card>
        <Card className="text-center">
          <p className="text-3xl font-bold">{totals.lessonsRead}</p>
          <p className="text-xs text-slate-500">pročitanih lekcija</p>
        </Card>
      </div>

      {trend.length > 1 && (
        <Card>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Napredak (zadnji kvizovi)</p>
          <div className="flex h-32 items-end gap-1">
            {trend.map((q) => (
              <Link key={q.id} to={`/kviz/${q.id}/rezultat`} className="flex h-full flex-1 flex-col justify-end" title={`${Math.round(q.score)}%`}>
                <div className={`w-full rounded-t ${barColor(q.score)}`} style={{ height: `${Math.max(4, q.score)}%` }} />
              </Link>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-slate-400">
            <span>starije</span>
            <span>novije</span>
          </div>
        </Card>
      )}

      {types.length > 0 && (
        <Card>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Po vrsti pitanja</p>
          <div className="space-y-3">
            {types.map((t) => (
              <div key={t.type}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{TYPE_LABELS[t.type]} <span className="text-slate-400">({t.answered})</span></span>
                  <span className="font-semibold">{Math.round(t.pct)}%</span>
                </div>
                <ProgressBar value={t.pct} colorClass={barColor(t.pct)} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {sections.length > 0 && (
        <Card>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Po sekciji</p>
          <div className="space-y-3">
            {sections.map((s) => (
              <div key={s.sectionId}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{SECTION_BY_ID[s.sectionId]?.title ?? s.sectionId} <span className="text-slate-400">({s.answered})</span></span>
                  <span className="font-semibold">{Math.round(s.pct)}%</span>
                </div>
                <ProgressBar value={s.pct} colorClass={barColor(s.pct)} />
              </div>
            ))}
          </div>
        </Card>
      )}

      <div>
        <h2 className="mb-2 font-semibold">Historija kvizova</h2>
        {history.length === 0 ? (
          <Card className="text-sm text-slate-500">Još nema završenih kvizova.</Card>
        ) : (
          <div className="space-y-2">
            {history.map((q) => (
              <Link key={q.id} to={`/kviz/${q.id}/rezultat`} className="block">
                <Card className="flex items-center justify-between p-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{sectionNames(q.sections)}</p>
                    <p className="text-xs text-slate-500">
                      {MODE_LABELS[q.mode]} · {q.total} pitanja · {formatDate(q.finishedAt)}
                    </p>
                  </div>
                  <p className={`ml-3 text-xl font-bold ${scoreColor(q.score)}`}>{Math.round(q.score)}%</p>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
