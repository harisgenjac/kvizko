import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Nedostaje environment varijabla: ${name}. Kopiraj server/.env.example u server/.env i popuni je.`
    );
  }
  return value;
}

function jwtSecret(): string {
  const value = required("JWT_SECRET");
  // Placeholder iz .env.example je javan (na GitHubu), pa se ne smije koristiti
  if (value.length < 32 || value.startsWith("PROMIJENI_ME")) {
    throw new Error(
      "JWT_SECRET nije postavljen ili je prekratak (treba bar 32 nasumična znaka). Napravi novi: " +
        `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
    );
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: required("DATABASE_URL"),
  jwtSecret: jwtSecret(),
  // Vercel postavlja VERCEL=1 u svakoj funkciji; lokalno (npm run dev) nije postavljen
  isServerless: process.env.VERCEL === "1",
  // Produkcija = HTTPS: secure kolačić i trust proxy. Lokalno ostaje false.
  isProduction: process.env.NODE_ENV === "production" || process.env.VERCEL === "1",
};
