import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { copyText } from "../lib/clipboard";

const LABELS = { idle: "Kopiraj", copied: "Kopirano ✓", failed: "Nije uspjelo" };

// Boju teksta nasljeđuje od roditelja, pa isto izgleda na tamnoj i svijetloj podlozi
export function CopyButton({ text, className }: { text: string; className?: string }) {
  const [status, setStatus] = useState<keyof typeof LABELS>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  if (text.trim() === "") return null;

  async function copy() {
    const ok = await copyText(text);
    clearTimeout(timer.current);
    setStatus(ok ? "copied" : "failed");
    timer.current = setTimeout(() => setStatus("idle"), 2000);
  }

  return (
    <button
      type="button"
      // editor ne gubi fokus (tastatura ostaje otvorena)
      onMouseDown={(e) => e.preventDefault()}
      onClick={copy}
      aria-live="polite"
      className={clsx("min-h-11 min-w-20 shrink-0 rounded-lg px-3 text-xs font-medium hover:bg-slate-500/20 active:bg-slate-500/30", className)}
    >
      {LABELS[status]}
    </button>
  );
}
