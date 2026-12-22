import clsx from "clsx";
import { useNavigate } from "react-router-dom";
import { useSettings, type Theme } from "../context/SettingsContext";
import { useCurrentUser, useUser } from "../context/UserContext";
import { CodeBlock } from "../components/CodeBlock";
import { Button, Card, PageTitle } from "../components/ui";
import { InstallCard } from "../components/InstallCard";

const THEMES: { id: Theme; label: string }[] = [
  { id: "system", label: "📱 Sistem" },
  { id: "light", label: "☀️ Svijetla" },
  { id: "dark", label: "🌙 Tamna" },
];

export default function SettingsPage() {
  const user = useCurrentUser();
  const { logout } = useUser();
  const navigate = useNavigate();
  const { theme, setTheme, codeFontSize, setCodeFontSize } = useSettings();

  return (
    <div className="space-y-4">
      <PageTitle>Postavke</PageTitle>

      <Card>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Profil</p>
        <div className="flex items-center justify-between">
          <p className="text-lg font-semibold">{user.name}</p>
          <Button variant="secondary" onClick={async () => { await logout().catch(() => {}); navigate("/profil", { replace: true }); }}>Promijeni profil</Button>
        </div>
      </Card>

      <Card>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Tema</p>
        <div className="grid grid-cols-3 gap-2">
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => setTheme(t.id)}
              className={clsx(
                "min-h-12 rounded-xl border-2 text-sm font-medium",
                theme === t.id ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50" : "border-slate-200 dark:border-slate-700"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Veličina slova u editoru: {codeFontSize}px</p>
        <input
          type="range"
          min={12}
          max={20}
          value={codeFontSize}
          onChange={(e) => setCodeFontSize(Number(e.target.value))}
          className="w-full accent-indigo-600"
        />
        <div style={{ fontSize: codeFontSize }}>
          <CodeBlock code={"const total = items.reduce((sum, n) => sum + n, 0);"} language="javascript" />
        </div>
      </Card>

      <InstallCard />

      <Card className="text-sm text-slate-600 dark:text-slate-300">
        <p className="font-semibold text-slate-900 dark:text-white">O podacima</p>
        <p className="mt-1">
          Sav napredak (kvizovi, odgovori, pročitane lekcije) čuva se u Postgres bazi na laptopu. Iz aplikacije se ne može obrisati.
          Telefon pamti samo prijavu (kolačić sesije, 30 dana) i ove postavke.
        </p>
      </Card>
    </div>
  );
}
