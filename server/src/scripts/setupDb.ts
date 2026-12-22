// Pravi bazu (ako ne postoji), tabele i profile.
// Sigurno je pokrenuti više puta: nikad ne briše podatke.
import fs from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { config } from "../config.js";

const dbDir = path.join(import.meta.dirname, "..", "db");

async function ensureDatabase() {
  const url = new URL(config.databaseUrl);
  const dbName = url.pathname.slice(1);
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) throw new Error(`Neispravno ime baze: ${dbName}`);

  // Spoji se na podrazumijevanu bazu "postgres" da bi mogao napraviti novu
  url.pathname = "/postgres";
  const admin = new pg.Client({ connectionString: url.toString() });
  await admin.connect();
  const { rowCount } = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (!rowCount) {
    await admin.query(`CREATE DATABASE ${dbName}`);
    console.log(`✓ Napravljena baza "${dbName}"`);
  } else {
    console.log(`✓ Baza "${dbName}" već postoji`);
  }
  await admin.end();
}

async function main() {
  await ensureDatabase();
  const client = new pg.Client({ connectionString: config.databaseUrl });
  await client.connect();
  await client.query(await fs.readFile(path.join(dbDir, "schema.sql"), "utf-8"));
  console.log("✓ Tabele su spremne");
  await client.query(await fs.readFile(path.join(dbDir, "seed.sql"), "utf-8"));
  const { rows } = await client.query("SELECT id, name FROM users ORDER BY id");
  console.log("✓ Profili:", rows.map((r) => r.name).join(", "));
  await client.end();
}

main().catch((err) => {
  console.error("✗ Postavljanje baze nije uspjelo:", err.message);
  console.error("  Provjeri DATABASE_URL u server/.env (korisnik, lozinka, port) i da Postgres radi.");
  process.exit(1);
});
