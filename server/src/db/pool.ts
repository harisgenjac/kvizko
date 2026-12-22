import pg from "pg";
import { config } from "../config.js";

// Jedan pool za cijelu aplikaciju (lekcija 6.7)
export const pool = new pg.Pool({ connectionString: config.databaseUrl });

// NUMERIC vraća string po defaultu; score želimo kao broj
pg.types.setTypeParser(1700, (value) => Number(value));
