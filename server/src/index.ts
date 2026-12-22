import { config } from "./config.js";
import { app } from "./app.js";
import { pool } from "./db/pool.js";

async function start() {
  try {
    await pool.query("SELECT 1");
  } catch (err) {
    console.error("✗ Ne mogu se spojiti na bazu:", (err as Error).message);
    console.error("  Da li Postgres radi i da li si pokrenuo 'npm run db:setup'?");
    process.exit(1);
  }
  app.listen(config.port, () => {
    console.log(`✓ Kvizko API radi na http://localhost:${config.port}`);
  });
}

start();
