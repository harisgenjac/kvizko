import { createContext, useContext, useEffect, useState } from "react";
import { api, setUnauthorizedHandler, type User } from "../lib/api";

// Ko je prijavljen zna samo server (httpOnly kolačić sesije). Pri pokretanju pitamo /api/auth/me.
// Stari ključ iz vremena kad se profil pamtio u telefonu; više se ne koristi.
const LEGACY_STORAGE_KEY = "kvizko.user";

type UserContextValue = {
  user: User | null;
  isChecking: boolean; // još čekamo odgovor /auth/me
  selectUser: (user: User) => void; // poslije uspješne prijave
  clearUser: () => void;
  logout: () => Promise<void>;
};

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    try { localStorage.removeItem(LEGACY_STORAGE_KEY); } catch { /* nije bitno */ }
    let ignore = false;
    api
      .me()
      .then((u) => { if (!ignore) setUser(u); })
      .catch(() => { if (!ignore) setUser(null); })
      .finally(() => { if (!ignore) setIsChecking(false); });
    // Bilo koji 401 iz API-ja (istekla sesija, promijenjena lozinka) vraća na izbor profila
    setUnauthorizedHandler(() => setUser(null));
    return () => {
      ignore = true;
      setUnauthorizedHandler(null);
    };
  }, []);

  function selectUser(u: User) {
    setUser(u);
  }

  function clearUser() {
    setUser(null);
  }

  async function logout() {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  }

  return (
    <UserContext.Provider value={{ user, isChecking, selectUser, clearUser, logout }}>{children}</UserContext.Provider>
  );
}

export function useUser() {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser mora biti unutar UserProvider");
  return ctx;
}

// Za stranice iza izbora profila: korisnik sigurno postoji
export function useCurrentUser(): User {
  const { user } = useUser();
  if (!user) throw new Error("Nema izabranog profila");
  return user;
}
