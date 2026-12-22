// Pravi pg konfiguraciju iz connection stringa: lokalno bez SSL-a, Neon (i svaki URL sa sslmode) preko SSL-a.
// Koriste je server (pool.ts) i skripte (setupDb, copyData), pa se SSL pravila ne ponavljaju.
import type pg from "pg";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

// Svaki host osim localhosta ide preko SSL-a; za Postgres u lokalnoj mreži bez SSL-a dodaj ?sslmode=disable.
// sslmode i channel_binding iz URL-a sklanjamo i SSL postavljamo sami, jer pg za
// sslmode=require (Neon ga stavlja u URL) ispisuje upozorenje i svakako radi kao verify-full.
export function pgConfig(connectionString: string, extra: pg.PoolConfig = {}): pg.PoolConfig {
  const url = new URL(connectionString);
  const sslmode = url.searchParams.get("sslmode");
  url.searchParams.delete("sslmode");
  url.searchParams.delete("channel_binding");

  const sslRequired = sslmode === "require" || sslmode === "verify-ca" || sslmode === "verify-full";
  const useSsl = sslmode !== "disable" && (sslRequired || !LOCAL_HOSTS.has(url.hostname));

  return {
    ...extra,
    connectionString: url.toString(),
    // rejectUnauthorized: true = provjera certifikata i imena servera (kao sslmode=verify-full)
    ssl: useSsl ? { rejectUnauthorized: true } : false,
  };
}

// Za ispis u skriptama: samo host i baza, nikad korisnik ni lozinka
export function describeDb(connectionString: string) {
  const url = new URL(connectionString);
  return `${url.hostname}/${url.pathname.slice(1)}`;
}
