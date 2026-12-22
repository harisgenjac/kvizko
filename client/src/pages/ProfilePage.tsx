import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { useUser } from "../context/UserContext";
import { ErrorBox, Spinner } from "../components/ui";

const AVATARS: Record<string, string> = { Haris: "👨‍💻", Tester: "🧪" };

export default function ProfilePage() {
  const { data: users, error, isLoading, reload } = useAsync(() => api.users(), []);
  const { selectUser } = useUser();
  const navigate = useNavigate();

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-10 text-center">
        <div className="mx-auto mb-4 grid size-20 place-items-center rounded-3xl bg-indigo-600 font-mono text-2xl font-bold text-white shadow-lg shadow-indigo-500/30">
          {"{K}"}
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Kvizko</h1>
        <p className="mt-2 text-slate-500 dark:text-slate-400">Ko vježba danas?</p>
      </div>

      {isLoading && <Spinner />}
      {error && <ErrorBox message={error} onRetry={reload} />}

      <div className="grid gap-4">
        {users?.map((u) => (
          <button
            key={u.id}
            onClick={() => {
              selectUser(u);
              navigate("/", { replace: true });
            }}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition active:scale-[0.98] hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900"
          >
            <span className="grid size-14 place-items-center rounded-2xl bg-indigo-50 text-3xl dark:bg-indigo-950">
              {AVATARS[u.name] ?? "🙂"}
            </span>
            <span>
              <span className="block text-lg font-semibold">{u.name}</span>
              <span className="text-sm text-slate-500 dark:text-slate-400">Napredak i historija se čuvaju u bazi</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
