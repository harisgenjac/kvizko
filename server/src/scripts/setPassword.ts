// Postavi ili promijeni lozinku profila: npm run user:password
// Lozinka se upisuje samo ovdje (skriveno), nikad kao argument komande,
// i nigdje se ne ispisuje niti sprema; u bazu ide samo bcrypt hash.
import readline from "node:readline";
import { Writable } from "node:stream";
import bcrypt from "bcryptjs";
import { pool } from "../db/pool.js";
import * as repo from "../db/repo.js";

const MIN_LENGTH = 8;
const BCRYPT_COST = 12;

// Izlaz koji se može "utišati" dok se kuca lozinka (ništa se ne ispisuje, ni zvjezdice)
let muted = false;
const output = new Writable({
  write(chunk, encoding, callback) {
    if (!muted) process.stdout.write(chunk, encoding);
    callback();
  },
});

const rl = readline.createInterface({ input: process.stdin, output, terminal: true });

function ask(question: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(question);
    muted = hidden;
    rl.question("", (answer) => {
      muted = false;
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function main() {
  if (!process.stdin.isTTY) {
    throw new Error("Pokreni skriptu u terminalu (lozinka se upisuje ručno, ne preko pipe-a).");
  }

  const name = (await ask("Ime profila: ")).trim();
  const user = await repo.findUserByName(name);
  if (!user) throw new Error(`Profil "${name}" ne postoji.`);

  const password = await ask(`Nova lozinka za ${user.name} (najmanje ${MIN_LENGTH} znakova): `, true);
  if (password.length < MIN_LENGTH) throw new Error(`Lozinka mora imati najmanje ${MIN_LENGTH} znakova.`);
  const repeated = await ask("Ponovi lozinku: ", true);
  if (password !== repeated) throw new Error("Lozinke se ne poklapaju.");

  const hash = await bcrypt.hash(password, BCRYPT_COST);
  await repo.setPasswordHash(user.id, hash);
  console.log(`✓ Lozinka za profil "${user.name}" je postavljena. Stare prijave tog profila više ne važe.`);
}

main()
  .catch((err) => {
    console.error("✗", (err as Error).message);
    process.exitCode = 1;
  })
  .finally(async () => {
    rl.close();
    await pool.end();
  });
