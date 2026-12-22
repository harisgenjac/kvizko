import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { PARTS, SECTIONS, SECTION_BY_ID } from "../content/sections";
import { ALL_QUESTIONS, sectionHasQuestions } from "../content";
import { api, ApiError } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { buildQuiz, MODE_LABELS, targetCounts, type QuizMode } from "../lib/quizBuilder";
import { sectionNames } from "../lib/format";
import { useCurrentUser } from "../context/UserContext";
import { Button, ConfirmDialog, ErrorBox, PageTitle } from "../components/ui";

type SetupMode = Exclude<QuizMode, "mistakes">;

const MODES: { id: SetupMode; icon: string; desc: string }[] = [
  { id: "mixed", icon: "🎯", desc: "Sve vrste pitanja" },
  { id: "mcq", icon: "🔘", desc: "Ponuđeni odgovori" },
  { id: "open", icon: "✍️", desc: "Pišeš odgovor" },
  { id: "code", icon: "💻", desc: "Pišeš kod" },
];

function countsLabel(mode: SetupMode, sectionIds: string[]) {
  const c = targetCounts(mode, sectionIds.length ? sectionIds : ["js"]);
  const parts = [];
  if (c.mcq) parts.push(`${c.mcq} ponuđenih`);
  if (c.open) parts.push(`${c.open} pisanih`);
  if (c.code) parts.push(`${c.code} kod`);
  const total = (c.mcq ?? 0) + (c.open ?? 0) + (c.code ?? 0);
  return `${total} pitanja: ${parts.join(" + ")}`;
}

export default function QuizSetupPage() {
  const user = useCurrentUser();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselected = searchParams.get("sekcija");
  const { data: active, reload: reloadActive } = useAsync(() => api.activeQuiz(user.id), [user.id]);

  const [mode, setMode] = useState<SetupMode>("mixed");
  const [selected, setSelected] = useState<string[]>(() =>
    preselected && sectionHasQuestions(preselected) ? [preselected] : []
  );
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const isSelectable = (id: string) => sectionHasQuestions(id) && (mode !== "code" || SECTION_BY_ID[id].hasCode);
  const validSelected = selected.filter(isSelectable);

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function togglePart(part: number) {
    const ids = SECTIONS.filter((s) => s.part === part && isSelectable(s.id)).map((s) => s.id);
    const allIn = ids.every((id) => selected.includes(id));
    setSelected((prev) => (allIn ? prev.filter((id) => !ids.includes(id)) : [...new Set([...prev, ...ids])]));
  }

  async function start(replaceActive = false) {
    setError(null);
    setStarting(true);
    try {
      const stats = await api.questionStats(user.id);
      const seen = Object.fromEntries(stats.map((s) => [s.questionId, s.seen]));
      const questions = buildQuiz({ mode, sectionIds: validSelected, bank: ALL_QUESTIONS, seen });
      if (questions.length === 0) {
        setError("Za izabrane sekcije još nema pitanja ovog tipa.");
        return;
      }
      const quiz = await api.createQuiz(user.id, {
        mode,
        sections: validSelected,
        questions: questions.map((q) => ({ id: q.id, sectionId: q.sectionId, type: q.type })),
        replaceActive,
      });
      navigate(`/kviz/${quiz.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        reloadActive();
        setConfirmReplace(true);
      }
      else setError(e instanceof Error ? e.message : "Kviz nije pokrenut");
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="pb-24">
      <PageTitle subtitle="Izaberi vrstu kviza i sekcije">Novi kviz</PageTitle>

      {active && (
        <Link to={`/kviz/${active.id}`} className="mb-4 block rounded-2xl border border-indigo-300 bg-indigo-50 p-4 dark:border-indigo-800 dark:bg-indigo-950/50">
          <p className="font-semibold text-indigo-800 dark:text-indigo-200">▶ Imaš kviz u toku ({active.answered}/{active.total})</p>
          <p className="text-sm text-indigo-700 dark:text-indigo-300">{sectionNames(active.sections)} · dodirni za nastavak</p>
        </Link>
      )}

      <h2 className="mb-2 text-sm font-semibold text-slate-500">Vrsta kviza</h2>
      <div className="mb-6 grid grid-cols-2 gap-3">
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={clsx(
              "rounded-2xl border-2 p-3 text-left transition",
              mode === m.id
                ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            )}
          >
            <span className="text-2xl">{m.icon}</span>
            <span className="mt-1 block font-semibold">{MODE_LABELS[m.id]}</span>
            <span className="block text-xs text-slate-500">{m.desc}</span>
          </button>
        ))}
      </div>

      <h2 className="mb-2 text-sm font-semibold text-slate-500">Sekcije</h2>
      <div className="space-y-5">
        {[1, 2, 3, 4].map((part) => {
          const sections = SECTIONS.filter((s) => s.part === part);
          const selectable = sections.filter((s) => isSelectable(s.id));
          const allIn = selectable.length > 0 && selectable.every((s) => selected.includes(s.id));
          return (
            <div key={part}>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{PARTS[part]}</span>
                {selectable.length > 0 && (
                  <button onClick={() => togglePart(part)} className="min-h-9 px-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    {allIn ? "Poništi" : "Označi sve"}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {sections.map((s) => {
                  const can = isSelectable(s.id);
                  const on = can && selected.includes(s.id);
                  const count = ALL_QUESTIONS.filter((q) => q.sectionId === s.id).length;
                  return (
                    <button
                      key={s.id}
                      disabled={!can}
                      onClick={() => toggle(s.id)}
                      className={clsx(
                        "min-h-11 rounded-full border px-4 text-sm font-medium transition",
                        on
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200",
                        !can && "opacity-40"
                      )}
                    >
                      {on && "✓ "}
                      {s.short}
                      {count === 0 && <span className="ml-1 text-xs">(uskoro)</span>}
                      {count > 0 && mode === "code" && !s.hasCode && <span className="ml-1 text-xs">(bez koda)</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {error && <div className="mt-4"><ErrorBox message={error} /></div>}

      <ConfirmDialog
        open={confirmReplace}
        title="Već imaš kviz u toku"
        onClose={() => setConfirmReplace(false)}
        actions={
          <>
            {active && (
              <Button size="lg" onClick={() => navigate(`/kviz/${active.id}`)}>
                Nastavi započeti kviz ({active.answered}/{active.total})
              </Button>
            )}
            <Button size="lg" variant="danger" disabled={starting} onClick={() => { setConfirmReplace(false); start(true); }}>
              Prekini ga i počni novi
            </Button>
            <Button size="lg" variant="ghost" onClick={() => setConfirmReplace(false)}>Odustani</Button>
          </>
        }
      >
        Istovremeno može biti samo jedan kviz u toku
        {active ? ` (${sectionNames(active.sections)}, odgovoreno ${active.answered} od ${active.total})` : ""}. Ako ga prekineš, neće imati
        konačan rezultat, ali već odgovorena pitanja ostaju u statistici i greškama.
      </ConfirmDialog>

      <div style={{ bottom: "calc(4rem + env(safe-area-inset-bottom))" }} className="fixed inset-x-0 z-20 border-t border-slate-200 bg-white/95 p-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto max-w-2xl">
          <Button block size="lg" disabled={validSelected.length === 0 || starting} onClick={() => (active ? setConfirmReplace(true) : start())}>
            {starting ? "Pripremam..." : validSelected.length === 0 ? "Izaberi bar jednu sekciju" : `Kreni · ${countsLabel(mode, validSelected)}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
