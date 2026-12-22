# Deploying Kvizko (Vercel + Neon)

One Vercel project serves the frontend (`client/dist`) and runs the Express API as a single function (`/api/*`, region `fra1` / Frankfurt). The database is PostgreSQL on Neon. Local development (`npm run dev` with a local Postgres) is unaffected.

## Safety notes

- **Never commit a connection string** or put it in any tracked file. Only `server/.env` (gitignored) may hold local values.
- Use the **direct** Neon connection string for `db:setup`, `db:copy` and `user:password` from your machine, and the **pooled** one for Vercel.
- Connection strings set with `$env:...` live only in that terminal. **Close the terminal** (or remove the variables) when you are done.
- Commands below are for **PowerShell**. If `npm` fails with "running scripts is disabled on this system", use `npm.cmd` instead.

## 1. Create the Neon project

1. At [neon.tech](https://neon.tech), create a project in region **AWS Europe Central 1 (Frankfurt)**, close to the Vercel function.
2. In the **Connect** dialog, copy two connection strings for the `neondb` database:
   - **Pooled** (host contains `-pooler`): used on Vercel as `DATABASE_URL`.
   - **Direct** (connection pooling turned off): used from your machine in steps 2 and 3.

## 2. Create the tables on Neon

From the repo root, with the **direct** string:

```powershell
$env:DATABASE_URL = "postgresql://...neon.tech/neondb?sslmode=require"
npm run db:setup
Remove-Item Env:DATABASE_URL
```

This creates the tables and the default profiles. It skips `CREATE DATABASE` because `neondb` already exists, never drops anything, and is safe to re-run.

## 3. Copy your local data to Neon

The source is only read. The script stops before writing if the target already has quizzes, answers or read lessons, or if its profiles don't match the source by id and name.

```powershell
$env:SOURCE_DATABASE_URL = "postgres://postgres:YOUR_PASSWORD@localhost:5432/kvizko"
$env:TARGET_DATABASE_URL = "postgresql://...neon.tech/neondb?sslmode=require"   # direct string
npm run db:copy:dry-run     # preview: row counts per table, writes nothing
npm run db:copy             # copies everything in one transaction
Remove-Item Env:SOURCE_DATABASE_URL, Env:TARGET_DATABASE_URL
```

It copies `users` (including password hashes), `lesson_progress`, `quiz_sessions` and `quiz_answers` with the same ids, then resets the id sequences so new rows continue after the copied ones. If anything fails, nothing is written. Connection strings and password hashes are never printed.

## 4. Create the Vercel project

1. At [vercel.com](https://vercel.com): **Add New → Project** and import the GitHub repository.
2. Leave **Root Directory** empty (repo root). Framework, install, build and output settings come from `vercel.json`; don't override them.
3. Add these **Environment Variables** (Production, and Preview if you use it):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | Neon **pooled** connection string |
   | `JWT_SECRET` | A **new** random secret, not your local one |

   Generate a secret with:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

   `NODE_ENV` and `VERCEL` are set by Vercel; `PORT` isn't needed.

## 5. Deploy and check

1. Click **Deploy**. After that, every push to `main` deploys automatically.
2. Open `https://<your-project>.vercel.app/api/health`. It should return `{"ok":true}`.
3. Open `https://<your-project>.vercel.app`. You should see the profile screen. Log in once; sessions from local development don't carry over (different `JWT_SECRET`).

In production the session cookie is `Secure` (HTTPS only) and the login rate limiter uses the real client IP behind Vercel's proxy.

## 6. Install on your phone

1. Open `https://<your-project>.vercel.app` in **Chrome** on your phone.
2. Menu ⋮ → **Install app** (or **Add to Home screen**) → **Install**.
3. Kvizko now opens like an app, without the address bar.

If you added an older local-network version to your home screen before, remove that shortcut.

## Changing a password in production

Set `DATABASE_URL` to the Neon **direct** string and run the password script in a real terminal:

```powershell
$env:DATABASE_URL = "postgresql://...neon.tech/neondb?sslmode=require"
npm run user:password
Remove-Item Env:DATABASE_URL
```

Changing a password logs that profile out on every device.

## Known limitations

- The login rate limit (10 attempts per 15 minutes per IP) is kept in memory per function instance. It still slows down guessing, but it is not a strict global limit.
