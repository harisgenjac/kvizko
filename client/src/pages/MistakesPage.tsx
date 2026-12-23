import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { QUESTION_BY_ID } from "../content";
import { SECTION_BY_ID } from "../content/sections";
import { api, ApiError } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { buildMistakesQuiz, TYPE_LABELS } from "../lib/quizBuilder";
import { useCurrentUser } from "../context/UserContext";
import { DifficultyBadge } from "../components/DifficultyBadge";
import { Markdown } from "../components/Markdown";
import { Badge, Button, Card, ConfirmDialog, ErrorBox, PageTitle, Spinner } from "../components/ui";

export default function MistakesPage() {
  const user = useCurrentUser();
  const navigate = useNavigate();
  const { data, error, isLoading, reload } = useAsync(() => api.mistakes(user.id), [user.id]);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [needReplace, setNeedReplace] = useState(false);

  if (isLoading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error ?? "Greška"} onRetry={reload} />;

  const list = data.filter((m) => QUESTION_BY_ID[m.questionId]);

  async function start(replaceActive = false) {
    setStarting(true);
    setStartError(null);
    try {
      const questions = buildMistakesQuiz(list, QUESTION_BY_ID);
      const quiz = await api.createQuiz(user.id, {
        mode: "mistakes",
        sections: [...new Set(questions.map((q) => q.sectionId))],
        questions: questions.map((q) => ({ id: q.id, sectionId: q.sectionId, type: q.type })),
        replaceActive,
      });
      navigate(`/kviz/${quiz.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setNeedReplace(true);
      else setStartError(e instanceof Error ? e.message : "Greška");
    } finally {
      setStarting(false);
    }
  }

  return (
    <div>
      <PageTitle subtitle="Pitanja koja si pogriješio ili djelimično znao. Pitanje izlazi s liste kad ga dvaput odgovoriš tačno.">
        Greške
      </PageTitle>

      {list.length === 0 ? (
        <Card className="py-10 text-center">
          <p className="text-4xl">🎉</p>
          <p className="mt-2 font-semibold">Nema grešaka za vježbanje</p>
          <p className="text-sm text-slate-500">Kad pogriješiš u kvizu, pitanje se pojavi ovdje.</p>
        </Card>
      ) : (
        <>
          <Button block size="lg" onClick={() => start()} disabled={starting}>
            🔁 Vježbaj greške ({Math.min(list.length, 20)} pitanja)
          </Button>
          {startError && <div className="mt-3"><ErrorBox message={startError} /></div>}
          <ConfirmDialog
            open={needReplace}
            title="Već imaš kviz u toku"
            onClose={() => setNeedReplace(false)}
            actions={
              <>
                <Button size="lg" variant="danger" disabled={starting} onClick={() => { setNeedReplace(false); start(true); }}>
                  Prekini ga i vježbaj greške
                </Button>
                <Button size="lg" variant="ghost" onClick={() => setNeedReplace(false)}>Odustani</Button>
              </>
            }
          >
            Istovremeno može biti samo jedan kviz u toku. Ako ga prekineš, neće imati konačan rezultat, ali već odgovorena pitanja ostaju u statistici.
          </ConfirmDialog>
          <div className="mt-5 space-y-2">
            {list.map((m) => {
              const q = QUESTION_BY_ID[m.questionId];
              return (
                <Card key={m.questionId} className="p-3">
                  <div className="mb-1 flex flex-wrap gap-1.5">
                    <Badge>{SECTION_BY_ID[m.sectionId]?.short}</Badge>
                    <Badge>{TYPE_LABELS[q.type]}</Badge>
                    <DifficultyBadge questionId={q.id} />
                    <Badge className="bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">promašeno {m.missCount}×</Badge>
                    {m.correctSince > 0 && <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">još 1 tačno</Badge>}
                  </div>
                  <Markdown compact>{q.prompt}</Markdown>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
