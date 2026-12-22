// Kopira sve podatke iz jedne baze u drugu (npr. lokalna -> Neon): npm run db:copy
// Probni prolaz bez upisa: npm run db:copy:dry-run (isto što i --dry-run)
//
//   SOURCE_DATABASE_URL  odakle se čita (samo čitanje, READ ONLY transakcija)
//   TARGET_DATABASE_URL  gdje se piše (mora imati tabele: prvo npm run db:setup na njoj)
//
// Sigurnost: ako cilj već ima kvizove, odgovore ili pročitane lekcije, ili profile koji se
// ne poklapaju (id + ime) s izvorom, skripta staje prije bilo kakvog pisanja. Sve upise radi
// u jednoj transakciji: ili se kopira sve, ili ništa. Connection stringovi i hashevi lozinki
// se nikad ne ispisuju.
import "dotenv/config";
import pg from "pg";
import { describeDb, pgConfig } from "../db/connection.js";

const DRY_RUN = process.argv.includes("--dry-run");

// Redoslijed je bitan zbog stranih ključeva
const TABLES = [
  { name: "users", columns: ["id", "name", "created_at", "password_hash"], orderBy: "id", serial: true },
  {
    name: "quiz_sessions",
    columns: ["id", "user_id", "mode", "sections", "current_index", "status", "score", "started_at", "finished_at"],
    orderBy: "id",
    serial: true,
  },
  {
    name: "quiz_answers",
    columns: ["id", "session_id", "position", "question_id", "section_id", "type", "answer_text", "draft", "result", "answered_at"],
    orderBy: "id",
    serial: true,
  },
  { name: "lesson_progress", columns: ["user_id", "lesson_id", "read_at"], orderBy: "user_id, lesson_id", serial: false },
] as const;

type Row = Record<string, unknown>;

// Vremena i NUMERIC čitamo kao tekst, da se kopiraju tačno (mikrosekunde, decimale) bez pretvaranja u JS
const RAW_TEXT_OIDS = new Set([1082, 1114, 1184, 1700]); // date, timestamp, timestamptz, numeric
const rawTypes = {
  getTypeParser: ((oid: number, format?: "text" | "binary") =>
    RAW_TEXT_OIDS.has(oid) ? (value: string) => value : pg.types.getTypeParser(oid, format)) as typeof pg.types.getTypeParser,
};

function requiredUrl(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Nedostaje ${name}. Postavi je prije pokretanja (vidi README, "Deploy").`);
  try {
    new URL(value);
  } catch {
    throw new Error(`${name} nije ispravan connection string.`);
  }
  return value;
}

function sameDatabase(a: string, b: string) {
  const ua = new URL(a);
  const ub = new URL(b);
  return ua.hostname === ub.hostname && (ua.port || "5432") === (ub.port || "5432") && ua.pathname === ub.pathname;
}

async function main() {
  const sourceUrl = requiredUrl("SOURCE_DATABASE_URL");
  const targetUrl = requiredUrl("TARGET_DATABASE_URL");
  if (sameDatabase(sourceUrl, targetUrl)) throw new Error("Izvor i cilj su ista baza. Ništa nije kopirano.");

  console.log(`Izvor: ${describeDb(sourceUrl)} (samo čitanje)`);
  console.log(`Cilj:  ${describeDb(targetUrl)}${DRY_RUN ? " (--dry-run: ništa se ne upisuje)" : ""}`);

  // ---------- 1. Čitanje izvora (jedan konzistentan snimak, samo čitanje) ----------
  const source = new pg.Client({ ...pgConfig(sourceUrl), types: rawTypes });
  await source.connect();
  const data: Record<string, Row[]> = {};
  try {
    await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    for (const t of TABLES) {
      const { rows } = await source.query(`SELECT ${t.columns.join(", ")} FROM ${t.name} ORDER BY ${t.orderBy}`);
      data[t.name] = rows;
    }
    await source.query("COMMIT");
  } finally {
    await source.end();
  }

  console.log("\nU izvoru:");
  for (const t of TABLES) console.log(`  ${t.name.padEnd(16)} ${String(data[t.name].length).padStart(6)} redova`);
  const withPassword = data.users.filter((u) => u.password_hash).map((u) => u.name);
  console.log(`  (profili s lozinkom: ${withPassword.length ? withPassword.join(", ") : "nijedan"}; hash se kopira, ne ispisuje)`);

  // ---------- 2. Provjere cilja (prije bilo kakvog pisanja) ----------
  const target = new pg.Client({ ...pgConfig(targetUrl), types: rawTypes });
  await target.connect();
  try {
    for (const t of TABLES) {
      const { rows } = await target.query("SELECT to_regclass($1) AS t", [`public.${t.name}`]);
      if (!rows[0].t) throw new Error(`Cilj nema tabelu "${t.name}". Prvo pokreni npm run db:setup s DATABASE_URL cilja.`);
    }
    const { rows: hashCol } = await target.query(
      `SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'password_hash'`
    );
    if (!hashCol.length) throw new Error("Cilj nema kolonu users.password_hash. Prvo pokreni npm run db:setup na cilju.");

    const { rows: [counts] } = await target.query(
      `SELECT (SELECT COUNT(*)::int FROM quiz_sessions) AS sessions,
              (SELECT COUNT(*)::int FROM quiz_answers) AS answers,
              (SELECT COUNT(*)::int FROM lesson_progress) AS lessons`
    );
    if (counts.sessions > 0 || counts.answers > 0) {
      throw new Error(
        `Cilj već ima podatke (kvizova: ${counts.sessions}, odgovora: ${counts.answers}). ` +
          "Kopiranje je zaustavljeno da se ništa ne pomiješa ni prepiše."
      );
    }
    if (counts.lessons > 0) {
      throw new Error(`Cilj već ima pročitane lekcije (${counts.lessons}). Kopiranje je zaustavljeno.`);
    }

    // Profili u cilju (od db:setup) moraju imati isti id i ime kao u izvoru
    const { rows: targetUsers } = await target.query("SELECT id, name FROM users ORDER BY id");
    const sourceById = new Map(data.users.map((u) => [Number(u.id), String(u.name)]));
    for (const u of targetUsers) {
      const sourceName = sourceById.get(Number(u.id));
      if (sourceName !== u.name) {
        throw new Error(
          `Profil u cilju (id ${u.id}, "${u.name}") se ne poklapa s izvorom ` +
            `(${sourceName === undefined ? `nema id ${u.id}` : `id ${u.id} je "${sourceName}"`}). Kopiranje je zaustavljeno.`
        );
      }
    }
    const matched = targetUsers.length;
    console.log(`\nCilj je spreman: prazan, profila koji se poklapaju: ${matched}.`);

    console.log(DRY_RUN ? "\nBilo bi kopirano:" : "\nKopiram:");
    console.log(`  users            ${String(data.users.length - matched).padStart(6)} novih + ${matched} postojećih (dobijaju lozinku i datum iz izvora)`);
    for (const t of TABLES.slice(1)) console.log(`  ${t.name.padEnd(16)} ${String(data[t.name].length).padStart(6)} redova`);

    if (DRY_RUN) {
      console.log("\n--dry-run: ništa nije upisano.");
      return;
    }

    // ---------- 3. Upis: sve u jednoj transakciji ----------
    await target.query("BEGIN");
    try {
      for (const t of TABLES) {
        const cols = t.columns.join(", ");
        // json_populate_recordset pretvara JSON redove u tačne tipove kolona (text[], timestamptz, numeric...)
        const conflict =
          t.name === "users"
            ? "ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash, created_at = EXCLUDED.created_at"
            : "";
        await target.query(
          `INSERT INTO ${t.name} (${cols}) SELECT ${cols} FROM json_populate_recordset(NULL::${t.name}, $1::json) ${conflict}`,
          [JSON.stringify(data[t.name])]
        );
      }

      // Sekvence nastavljaju nakon najvećeg kopiranog id-a
      for (const t of TABLES.filter((x) => x.serial)) {
        await target.query(
          `SELECT setval(pg_get_serial_sequence('${t.name}', 'id'),
                         COALESCE((SELECT MAX(id) FROM ${t.name}), 1),
                         (SELECT MAX(id) FROM ${t.name}) IS NOT NULL)`
        );
      }

      // Provjera prije COMMIT-a: cilj mora imati tačno isto koliko i izvor
      for (const t of TABLES) {
        const { rows } = await target.query(`SELECT COUNT(*)::int AS n FROM ${t.name}`);
        if (rows[0].n !== data[t.name].length) {
          throw new Error(`Provjera nije prošla za ${t.name}: cilj ${rows[0].n}, izvor ${data[t.name].length}.`);
        }
      }
      await target.query("COMMIT");
    } catch (err) {
      await target.query("ROLLBACK").catch(() => {});
      throw err;
    }

    console.log("\n✓ Kopiranje završeno (jedna transakcija). Brojevi redova u cilju odgovaraju izvoru.");
  } finally {
    await target.end();
  }
}

main().catch((err) => {
  // Samo poruka greške: pg poruke ne sadrže lozinku, a connection string se ne ispisuje
  console.error("\n✗", (err as Error).message);
  console.error("  Ništa nije upisano u cilj.");
  process.exit(1);
});
