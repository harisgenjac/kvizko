import { SECTION_BY_ID } from "../content/sections";

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("bs-BA", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function sectionNames(ids: string[]) {
  return ids.map((id) => SECTION_BY_ID[id]?.short ?? id).join(", ");
}

export function scoreColor(pct: number) {
  if (pct >= 80) return "text-emerald-600 dark:text-emerald-400";
  if (pct >= 50) return "text-amber-600 dark:text-amber-400";
  return "text-rose-600 dark:text-rose-400";
}

export function barColor(pct: number) {
  if (pct >= 80) return "bg-emerald-500";
  if (pct >= 50) return "bg-amber-500";
  return "bg-rose-500";
}
