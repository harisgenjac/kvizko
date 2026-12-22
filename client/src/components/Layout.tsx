import clsx from "clsx";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useUser } from "../context/UserContext";

const NAV = [
  { to: "/", label: "Početna", icon: "🏠", end: true },
  { to: "/docs", label: "Docs", icon: "📖", end: false },
  { to: "/kviz", label: "Kviz", icon: "📝", end: false },
  { to: "/greske", label: "Greške", icon: "🔁", end: false },
  { to: "/statistika", label: "Statistika", icon: "📊", end: false },
];

export function Layout() {
  const { user } = useUser();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2 font-bold">
            <span className="grid size-8 place-items-center rounded-lg bg-indigo-600 font-mono text-sm text-white">{"{K}"}</span>
            Kvizko
          </Link>
          <Link
            to="/postavke"
            className="flex min-h-11 items-center gap-2 rounded-full px-3 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Postavke"
          >
            <span className="grid size-7 place-items-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
              {user?.name.slice(0, 1)}
            </span>
            <span>⚙️</span>
          </Link>
        </div>
      </header>

      <main className="pb-nav mx-auto max-w-2xl px-4 pt-4">
        <Outlet />
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  "flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                  isActive ? "text-indigo-600 dark:text-indigo-400" : "text-slate-500 dark:text-slate-400"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className={clsx("text-xl transition", isActive ? "scale-110" : "opacity-70 grayscale")}>{item.icon}</span>
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
