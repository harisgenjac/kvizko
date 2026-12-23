import { DIFFICULTY } from "../content/difficulty";
import type { Difficulty } from "../content/types";
import { Badge } from "./ui";

const UI: Record<Difficulty, { label: string; cls: string }> = {
  easy: { label: "Lagano", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  medium: { label: "Srednje", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  hard: { label: "Teško", cls: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" },
};

// Težina pitanja; za ponuđene odgovore ne prikazuje ništa (nemaju težinu)
export function DifficultyBadge({ questionId }: { questionId: string }) {
  const difficulty = DIFFICULTY[questionId];
  if (!difficulty) return null;
  return <Badge className={UI[difficulty].cls}>{UI[difficulty].label}</Badge>;
}
