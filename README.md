# Kvizko

A mobile-first full-stack study app with lessons and quizzes for web development (JavaScript, TypeScript, React, Node/Express, PostgreSQL and more).

## Features

- **Lesson reader** with search, "read" tracking and a glossary per section
- **Quizzes** with multiple-choice, written and code answers; written and code answers are **self-graded** against a model solution
- **Mixed quizzes** across one or more sections, with instant feedback and explanations
- **Mistakes review**: a quiz built from questions you got wrong
- **Stats and history** per section, question type and quiz
- **Resume an unfinished quiz**: every answer and draft is saved as you go
- **Multiple profiles** with an optional password (bcrypt, JWT in an httpOnly cookie)
- **Installable as a PWA** on your phone
- No delete endpoints: progress can't be lost from the app

**Content:** 17 sections, 118 lessons, 1,750 questions. The content is currently in **Bosnian**.

## Tech stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · React Router · CodeMirror · Express 5 · PostgreSQL (pg) · Zod · Vitest. Hosted on **Vercel** (frontend + API) and **Neon** (Postgres).

## Getting started (local)

**Prerequisites:** Node.js 20.11+ and PostgreSQL.

```bash
npm run install:all                      # installs root, server and client packages
cp server/.env.example server/.env       # Windows: copy server\.env.example server\.env
# edit server/.env: set DATABASE_URL and JWT_SECRET
npm run db:setup                         # creates the database, tables and profiles (safe to re-run)
npm run dev                              # API on :3000, app on http://localhost:5173
```

To set or change a profile password, run `npm run user:password` in a terminal (interactive, hidden input).

## Environment variables

Set in `server/.env` locally, and in the Vercel project settings in production.

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string (Neon pooled string in production) |
| `JWT_SECRET` | yes | Random secret (32+ chars) that signs the session cookie |
| `PORT` | no | Local API port, default `3000` (not used on Vercel) |

## Deployment

- **Vercel** serves the built frontend and runs the Express API as a single function (`/api/*`, region `fra1`), configured in `vercel.json`.
- **Neon** hosts PostgreSQL. Data is moved from a local database with `npm run db:copy`.
- Vercel needs only `DATABASE_URL` and `JWT_SECRET`.

Step-by-step guide: [docs/DEPLOY.md](docs/DEPLOY.md).

## Project structure

```
kvizko/
├── client/     React app (pages, components, lessons as Markdown, question bank)
├── server/     Express API, SQL schema and queries, auth, DB scripts
├── api/        Vercel function entry: exports the Express app
└── docs/       Deployment guide
```

## Scripts

Run from the repo root.

| Script | What it does |
|---|---|
| `npm run install:all` | Install all packages |
| `npm run dev` | Start API and app together |
| `npm run db:setup` | Create tables and profiles (additive, never deletes data) |
| `npm run user:password` | Set or change a profile password |
| `npm run db:copy` | Copy all data to another database (`db:copy:dry-run` to preview) |
| `npm test` | Run tests (question bank and quiz logic) |
| `npm run build` | Production build of server and client |
