import { createContext, useContext, useState } from "react";
import type { User } from "../lib/api";

// Telefon pamti samo KOJI profil je izabran. Sav napredak je u bazi.
const STORAGE_KEY = "kvizko.user";

type UserContextValue = {
  user: User | null;
  selectUser: (user: User) => void;
  clearUser: () => void;
};

const UserContext = createContext<UserContextValue | null>(null);

function loadUser(): User | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(loadUser);

  function selectUser(u: User) {
    setUser(u);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(u)); } catch { /* nije bitno */ }
  }

  function clearUser() {
    setUser(null);
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* nije bitno */ }
  }

  return <UserContext.Provider value={{ user, selectUser, clearUser }}>{children}</UserContext.Provider>;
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
