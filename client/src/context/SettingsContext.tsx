import { createContext, useContext, useEffect, useState } from "react";

export type Theme = "system" | "light" | "dark";

type Settings = {
  theme: Theme;
  setTheme: (t: Theme) => void;
  codeFontSize: number;
  setCodeFontSize: (n: number) => void;
};

const SettingsContext = createContext<Settings | null>(null);

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try { localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value)); } catch { /* */ }
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    try { return (localStorage.getItem("kvizko.theme") as Theme) || "system"; } catch { return "system"; }
  });
  const [codeFontSize, setCodeFontSizeState] = useState<number>(() => read("kvizko.codeFontSize", 14));

  // Primijeni temu na <html class="dark">
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  const value: Settings = {
    theme,
    setTheme: (t) => { setThemeState(t); write("kvizko.theme", t); },
    codeFontSize,
    setCodeFontSize: (n) => { setCodeFontSizeState(n); write("kvizko.codeFontSize", n); },
  };

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings mora biti unutar SettingsProvider");
  return ctx;
}

export function useIsDark() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.classList.contains("dark")));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return dark;
}
