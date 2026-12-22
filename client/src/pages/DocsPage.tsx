import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { PARTS, SECTIONS } from "../content/sections";
import { AVAILABLE_LESSONS, getLessonText, isLessonAvailable, sectionHasLessons } from "../content";
import { api } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { useCurrentUser } from "../context/UserContext";
import { Badge, PageTitle, ProgressBar } from "../components/ui";

// Ukloni markdown oznake za pretragu i isječak
function plain(md: string) {
  return md.replace(/```[\s\S]*?```/g, " ").replace(/[#>*`|_-]/g, " ").replace(/\s+/g, " ");
}

export default function DocsPage() {
  const user = useCurrentUser();
  const { data: read = [] } = useAsync(() => api.readLessons(user.id), [user.id]);
  const readSet = new Set(read);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(() => SECTIONS.find(sectionHasLessons)?.id ?? null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return AVAILABLE_LESSONS.flatMap((lesson) => {
      const text = plain(getLessonText(lesson.id) ?? "");
      const inTitle = lesson.title.toLowerCase().includes(q);
      const idx = text.toLowerCase().indexOf(q);
      if (!inTitle && idx === -1) return [];
      const start = Math.max(0, idx - 40);
      const snippet = idx === -1 ? "" : (start > 0 ? "…" : "") + text.slice(start, idx + q.length + 60) + "…";
      return [{ lesson, snippet, score: inTitle ? 0 : 1 }];
    }).sort((a, b) => a.score - b.score);
  }, [query]);

  return (
    <div>
      <PageTitle subtitle="Lekcije s objašnjenjima, primjerima i čestim greškama">Dokumentacija</PageTitle>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="🔍 Pretraži lekcije (npr. reduce, await)"
        className="mb-4 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-900"
      />

      {query.trim().length >= 2 ? (
        <div className="space-y-2">
          {results.length === 0 && <p className="py-6 text-center text-sm text-slate-500">Ništa nije pronađeno.</p>}
          {results.map(({ lesson, snippet }) => (
            <Link
              key={lesson.id}
              to={`/docs/${lesson.id}`}
              className="block rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="font-semibold">
                {lesson.id} {lesson.title}
              </p>
              <p className="text-xs text-slate-500">{lesson.section.title}</p>
              {snippet && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{snippet}</p>}
            </Link>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {[1, 2, 3, 4].map((part) => (
            <section key={part}>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{PARTS[part]}</h2>
              <div className="space-y-2">
                {SECTIONS.filter((s) => s.part === part).map((section) => {
                  const available = sectionHasLessons(section);
                  const lessons = section.lessons.filter((l) => isLessonAvailable(l.id));
                  const done = lessons.filter((l) => readSet.has(l.id)).length;
                  const isOpen = open === section.id && available;
                  return (
                    <div key={section.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                      <button
                        disabled={!available}
                        onClick={() => setOpen(isOpen ? null : section.id)}
                        className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left disabled:opacity-50"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-sm font-bold dark:bg-slate-800">
                          {section.number}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{section.title}</span>
                          {available ? (
                            <span className="mt-1 flex items-center gap-2">
                              <ProgressBar value={(done / lessons.length) * 100} className="h-1.5 max-w-32" />
                              <span className="text-xs text-slate-500">
                                {done}/{lessons.length}
                              </span>
                            </span>
                          ) : (
                            <Badge className="mt-1 bg-slate-100 text-slate-500 dark:bg-slate-800">Uskoro</Badge>
                          )}
                        </span>
                        {available && <span className={clsx("text-slate-400 transition", isOpen && "rotate-90")}>›</span>}
                      </button>
                      {isOpen && (
                        <ul className="border-t border-slate-100 dark:border-slate-800">
                          {lessons.map((l) => (
                            <li key={l.id}>
                              <Link
                                to={`/docs/${l.id}`}
                                className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60"
                              >
                                <span
                                  className={clsx(
                                    "grid size-6 shrink-0 place-items-center rounded-full text-xs",
                                    readSet.has(l.id)
                                      ? "bg-emerald-500 text-white"
                                      : "border border-slate-300 text-transparent dark:border-slate-600"
                                  )}
                                >
                                  ✓
                                </span>
                                <span className="w-9 shrink-0 font-mono text-xs text-slate-500">{l.id.endsWith(".g") ? "📚" : l.id}</span>
                                <span className="flex-1">{l.title}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
