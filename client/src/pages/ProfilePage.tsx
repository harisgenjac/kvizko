import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError, type User } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { useUser } from "../context/UserContext";
import { Button, ConfirmDialog, ErrorBox, Spinner } from "../components/ui";

const AVATARS: Record<string, string> = { Haris: "👨‍💻", Tester: "🧪" };
const LOGIN_FORM_ID = "kvizko-login";

export default function ProfilePage() {
  const { data: users, error, isLoading, reload } = useAsync(() => api.users(), []);
  const { selectUser } = useUser();
  const navigate = useNavigate();

  // Profil koji čeka lozinku (otvoren bottom sheet)
  const [pending, setPending] = useState<User | null>(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function login(u: User, pwd?: string) {
    setIsSubmitting(true);
    setLoginError(null);
    try {
      const loggedIn = await api.login(u.id, pwd);
      selectUser(loggedIn);
      navigate("/", { replace: true });
    } catch (e) {
      setLoginError(e instanceof ApiError && e.status === 401 ? "Pogrešna lozinka" : (e as Error).message);
      if (u.hasPassword) setPassword("");
    } finally {
      setIsSubmitting(false);
    }
  }

  function choose(u: User) {
    if (isSubmitting) return;
    setLoginError(null);
    if (u.hasPassword) {
      setPassword("");
      setShowPassword(false);
      setPending(u);
    } else {
      login(u);
    }
  }

  function closeSheet() {
    setPending(null);
    setPassword("");
    setLoginError(null);
  }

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
      {loginError && !pending && <ErrorBox message={loginError} />}

      <div className="grid gap-4">
        {users?.map((u) => (
          <button
            key={u.id}
            onClick={() => choose(u)}
            disabled={isSubmitting}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition active:scale-[0.98] hover:border-indigo-400 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900"
          >
            <span className="grid size-14 place-items-center rounded-2xl bg-indigo-50 text-3xl dark:bg-indigo-950">
              {AVATARS[u.name] ?? "🙂"}
            </span>
            <span className="flex-1">
              <span className="block text-lg font-semibold">{u.name}</span>
              <span className="text-sm text-slate-500 dark:text-slate-400">
                {u.hasPassword ? "Zaštićeno lozinkom" : "Napredak i historija se čuvaju u bazi"}
              </span>
            </span>
            {u.hasPassword && <span aria-label="Zaštićeno lozinkom" className="text-xl">🔒</span>}
          </button>
        ))}
      </div>

      <ConfirmDialog
        open={pending !== null}
        title={`Prijava: ${pending?.name ?? ""}`}
        onClose={closeSheet}
        actions={
          <>
            <Button type="submit" form={LOGIN_FORM_ID} size="lg" block disabled={isSubmitting || !password}>
              {isSubmitting ? "Prijavljivanje..." : "Prijavi se"}
            </Button>
            <Button variant="ghost" block onClick={closeSheet}>
              Odustani
            </Button>
          </>
        }
      >
        <form
          id={LOGIN_FORM_ID}
          onSubmit={(e) => {
            e.preventDefault();
            if (pending && password) login(pending, password);
          }}
        >
          {/* Skriveno ime pomaže upravitelju lozinki da zna za koji profil je lozinka */}
          <input type="text" name="username" autoComplete="username" value={pending?.name ?? ""} readOnly hidden />
          <label htmlFor="kvizko-password" className="mb-1.5 block text-sm font-medium">
            Lozinka
          </label>
          <div className="relative">
            <input
              id="kvizko-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setLoginError(null);
              }}
              aria-invalid={loginError ? true : undefined}
              aria-describedby={loginError ? "kvizko-password-error" : undefined}
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white py-2 pr-20 pl-3 text-base text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 aria-[invalid=true]:border-rose-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Sakrij lozinku" : "Prikaži lozinku"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 my-auto mr-1 min-h-10 rounded-lg px-3 text-sm font-medium text-indigo-600 hover:bg-slate-100 dark:text-indigo-300 dark:hover:bg-slate-800"
            >
              {showPassword ? "Sakrij" : "Prikaži"}
            </button>
          </div>
          {loginError && (
            <p id="kvizko-password-error" role="alert" className="mt-2 text-sm font-medium text-rose-600 dark:text-rose-400">
              {loginError}
            </p>
          )}
        </form>
      </ConfirmDialog>
    </div>
  );
}
