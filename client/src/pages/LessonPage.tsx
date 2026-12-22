import { useEffect, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { AVAILABLE_LESSONS, getLessonText, LESSON_BY_ID, sectionHasQuestions } from "../content";
import { api } from "../lib/api";
import { useCurrentUser } from "../context/UserContext";
import { Markdown } from "../components/Markdown";
import { Button, LinkButton } from "../components/ui";

export default function LessonPage() {
  const { lessonId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const fromQuiz = searchParams.get("kviz");
  const user = useCurrentUser();
  const lesson = LESSON_BY_ID[lessonId];
  const text = getLessonText(lessonId);
  const [isRead, setIsRead] = useState(false);
  const [saving, setSaving] = useState(false);

  // Na vrh stranice pri promjeni lekcije + provjeri je li pročitana
  useEffect(() => {
    window.scrollTo(0, 0);
    let ignore = false;
    setIsRead(false);
    api.readLessons(user.id).then((ids) => { if (!ignore) setIsRead(ids.includes(lessonId)); }).catch(() => {});
    return () => { ignore = true; };
  }, [lessonId, user.id]);

  if (!lesson || !text) return <Navigate to="/docs" replace />;

  const idx = AVAILABLE_LESSONS.findIndex((l) => l.id === lessonId);
  const prev = AVAILABLE_LESSONS[idx - 1];
  const next = AVAILABLE_LESSONS[idx + 1];

  async function markRead() {
    setSaving(true);
    try {
      await api.markLessonRead(user.id, lessonId);
      setIsRead(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <article>
      {fromQuiz && (
        <Link
          to={`/kviz/${fromQuiz}`}
          className="sticky top-16 z-10 mb-4 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 font-semibold text-white shadow-lg"
        >
          ← Nazad na kviz
        </Link>
      )}

      <nav className="mb-2 text-xs text-slate-500">
        <Link to="/docs" className="hover:underline">Docs</Link> › {lesson.section.number}. {lesson.section.title}
      </nav>

      <Markdown>{text}</Markdown>

      <div className="mt-8 space-y-3 border-t border-slate-200 pt-6 dark:border-slate-800">
        {isRead ? (
          <p className="rounded-xl bg-emerald-50 py-3 text-center font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            ✓ Pročitano
          </p>
        ) : (
          <Button block size="lg" variant="success" onClick={markRead} disabled={saving}>
            ✓ Označi kao pročitano
          </Button>
        )}

        {sectionHasQuestions(lesson.section.id) && !fromQuiz && (
          <LinkButton to={`/kviz?sekcija=${lesson.section.id}`} variant="secondary" block>
            📝 Kviz: {lesson.section.title}
          </LinkButton>
        )}

        <div className="grid grid-cols-2 gap-3">
          {prev ? (
            <Link to={`/docs/${prev.id}${fromQuiz ? `?kviz=${fromQuiz}` : ""}`} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
              <span className="text-xs text-slate-500">← Prethodna</span>
              <span className="block font-medium">{prev.title}</span>
            </Link>
          ) : <span />}
          {next ? (
            <Link to={`/docs/${next.id}${fromQuiz ? `?kviz=${fromQuiz}` : ""}`} className="rounded-xl border border-slate-200 p-3 text-right text-sm dark:border-slate-800">
              <span className="text-xs text-slate-500">Sljedeća →</span>
              <span className="block font-medium">{next.title}</span>
            </Link>
          ) : <span />}
        </div>
      </div>
    </article>
  );
}
