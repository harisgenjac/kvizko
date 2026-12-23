import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import type { Runnable } from "../content/runnable";
import { buildJob, startRun, type RunEntry } from "../runner/runCode";
import { Button } from "./ui";
import { CodeBlock } from "./CodeBlock";

const ENTRY_CLS: Record<RunEntry["kind"], string> = {
  log: "text-slate-200",
  table: "text-slate-200",
  result: "text-slate-200",
  warn: "text-amber-300",
  limit: "text-amber-300",
  timeout: "text-amber-300",
  error: "text-rose-300",
  throw: "text-rose-300",
  failed: "text-rose-300",
};

// Dugme "Pokreni" i ispis ispod editora. Samo izvršava kod: ne ocjenjuje i ne mijenja napredak.
export function RunPanel({ code, runnable, isTypeScript }: { code: string; runnable: Runnable; isTypeScript: boolean }) {
  const [entries, setEntries] = useState<RunEntry[] | null>(null);
  const [running, setRunning] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const mounted = useRef(true);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopRef.current?.();
    };
  }, []);

  // Pokaži ispis ako je ispod vidljivog dijela (scroll-mb: donja traka s dugmadima)
  useEffect(() => {
    if (entries && !running) panelRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [entries, running]);

  async function run() {
    setRunning(true);
    setEntries([]);
    const add = (entry: RunEntry) => setEntries((prev) => [...(prev ?? []), entry]);
    try {
      const job = await buildJob(code, runnable, isTypeScript);
      if (!mounted.current) return;
      stopRef.current = startRun(job, add, () => setRunning(false));
    } catch (e) {
      if (!mounted.current) return;
      add(
        e instanceof SyntaxError
          ? { kind: "error", text: `SyntaxError: ${e.message}` }
          : { kind: "failed", text: "Pokretanje nije uspjelo. Provjeri internet vezu i pokušaj ponovo." }
      );
      setRunning(false);
    }
  }

  return (
    <div className="mt-2">
      <div className="flex items-center gap-3">
        <Button variant="secondary" onClick={run} disabled={running || code.trim() === ""} className="shrink-0">
          {running ? "Izvršavam..." : "▶ Pokreni"}
        </Button>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {isTypeScript ? "Tipovi se ne provjeravaju, samo se uklone. " : ""}Pokretanje ne utiče na ocjenu.
        </p>
      </div>

      {entries && (
        <div ref={panelRef} className="mt-2 scroll-mb-32 overflow-hidden rounded-xl bg-[#282c34] shadow-sm">
          <p className="border-b border-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Ispis</p>
          <div aria-live="polite" className="max-h-[45dvh] space-y-1 overflow-auto px-3 py-2 font-mono text-[13px] leading-normal">
            {entries.map((e, i) => (
              <pre key={i} className={clsx("font-mono", e.kind === "table" ? "w-max" : "whitespace-pre-wrap [overflow-wrap:anywhere]", ENTRY_CLS[e.kind])}>
                {e.label !== undefined && <span className="text-sky-300">{e.label} <span className="text-slate-400">→</span> </span>}
                {e.text}
              </pre>
            ))}
            {entries.length === 0 && (
              <p className="font-sans text-slate-400">{running ? "Izvršavam..." : "Nema ispisa. Dodaj console.log(...) da vidiš vrijednost."}</p>
            )}
          </div>
        </div>
      )}

      {runnable.setup && (
        <details className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          <summary className="flex min-h-11 cursor-pointer items-center">▸ Podaci dostupni pri pokretanju</summary>
          <CodeBlock code={runnable.setup} language="javascript" />
        </details>
      )}
    </div>
  );
}
