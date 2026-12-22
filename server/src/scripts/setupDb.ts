// Pravi bazu (ako ne postoji), tabele i profile.
// Sigurno je pokrenuti više puta: nikad ne briše podatke.
// Radi lokalno i na Neonu: ako baza već postoji (Neon je pravi sam), CREATE DATABASE se ne pokušava.
import fs from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { config } from "../config.js";
import { describeDb, pgConfig } from "../db/connection.js";

const dbDir = path.join(import.meta.dirname, "..", "db");

// Spoji se direktno na ciljnu bazu. Ako je nema (3D000), napravi je preko baze "postgres".
async function connectOrCreate(): Promise<pg.Client> {
  const client = new pg.Client(pgConfig(config.databaseUrl));
  try {
    await client.connect();
    console.log(`✓ Baza ${describeDb(config.databaseUrl)} postoji`);
    return client;
  } catch (err) {
    await client.end().catch(() => {});
    if ((err as { code?: string }).code !== "3D000") throw err;
  }

  const url = new URL(config.databaseUrl);
  const dbName = url.pathname.slice(1);
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) throw new Error(`Neispravno ime baze: ${dbName}`);
  url.pathname = "/postgres";
  const admin = new pg.Client(pgConfig(url.toString()));
  try {
    await admin.connect();
    await admin.query(`CREATE DATABASE ${dbName}`);
    console.log(`✓ Napravljena baza "${dbName}"`);
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "42P04") {
      console.log(`✓ Baza "${dbName}" već postoji`); // napravio ju je neko u međuvremenu
    } else if (code === "42501") {
      throw new Error(`Baza "${dbName}" ne postoji, a korisnik nema dozvolu da je napravi. Napravi je ručno (npr. u Neon konzoli).`);
    } else {
      throw err;
    }
  } finally {
    await admin.end().catch(() => {});
  }

  const client2 = new pg.Client(pgConfig(config.databaseUrl));
  await client2.connect();
  return client2;
}

async function main() {
  const client = await connectOrCreate();
  try {
    await client.query(await fs.readFile(path.join(dbDir, "schema.sql"), "utf-8"));
    console.log("✓ Tabele su spremne");
    await client.query(await fs.readFile(path.join(dbDir, "seed.sql"), "utf-8"));
    const { rows } = await client.query("SELECT id, name FROM users ORDER BY id");
    console.log("✓ Profili:", rows.map((r) => `${r.name} (id ${r.id})`).join(", "));
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("✗ Postavljanje baze nije uspjelo:", err.message);
  console.error("  Provjeri DATABASE_URL (korisnik, lozinka, host, port) i da baza radi.");
  process.exit(1);
});
