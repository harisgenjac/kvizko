import pg from "pg";
import { config } from "../config.js";
import { pgConfig } from "./connection.js";

// Jedan pool za cijelu aplikaciju (lekcija 6.7).
// Na Vercelu svaka instanca funkcije ima svoj pool, pa ga držimo malim; Neon pooler (PgBouncer)
// dijeli prave konekcije na bazu. Lokalno ostaje kao prije (bez SSL-a, do 10 konekcija).
export const pool = new pg.Pool(
  pgConfig(config.databaseUrl, {
    max: config.isServerless ? 3 : 10,
    idleTimeoutMillis: config.isServerless ? 10_000 : 30_000,
    connectionTimeoutMillis: 10_000,
  })
);

// Neon zatvara neaktivne konekcije; bez ovoga bi greška na besposlenoj konekciji srušila proces
pool.on("error", (err) => {
  console.error("Postgres pool greška (konekcija se ponovo otvara po potrebi):", err.message);
});

// NUMERIC vraća string po defaultu; score želimo kao broj
pg.types.setTypeParser(1700, (value) => Number(value));
