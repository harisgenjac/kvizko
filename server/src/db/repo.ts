// Sav SQL je na jednom mjestu. Nema req/res, samo upiti (lekcija 5.8).
import { pool } from "./pool.js";

// Bodovi: tačno = 1, djelimično = 0.5, netačno = 0
const POINTS_SQL = `CASE result WHEN 'correct' THEN 1 WHEN 'partial' THEN 0.5 ELSE 0 END`;

export type QuestionRef = { id: string; sectionId: string; type: "mcq" | "open" | "code" };

// ---------- Korisnici ----------

// Javni oblik korisnika: password_hash se nikad ne vraća, samo da li lozinka postoji
const USER_COLUMNS = `id, name, (password_hash IS NOT NULL) AS "hasPassword"`;

export type PublicUser = { id: number; name: string; hasPassword: boolean };

export async function listUsers(): Promise<PublicUser[]> {
  const { rows } = await pool.query(`SELECT ${USER_COLUMNS} FROM users ORDER BY id`);
  return rows;
}

export async function findUser(id: number): Promise<PublicUser | null> {
  const { rows } = await pool.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

// Samo za prijavu i provjeru sesije: hash nikad ne ide u odgovor
export async function findUserWithHash(id: number) {
  const { rows } = await pool.query(
    `SELECT ${USER_COLUMNS}, password_hash AS "passwordHash" FROM users WHERE id = $1`,
    [id]
  );
  return (rows[0] as (PublicUser & { passwordHash: string | null }) | undefined) ?? null;
}

export async function findUserByName(name: string): Promise<PublicUser | null> {
  const { rows } = await pool.query(`SELECT ${USER_COLUMNS} FROM users WHERE LOWER(name) = LOWER($1)`, [name]);
  return rows[0] ?? null;
}

export async function setPasswordHash(id: number, passwordHash: string) {
  await pool.query("UPDATE users SET password_hash = $2 WHERE id = $1", [id, passwordHash]);
}

// ---------- Lekcije ----------

export async function readLessons(userId: number): Promise<string[]> {
  const { rows } = await pool.query(
    "SELECT lesson_id FROM lesson_progress WHERE user_id = $1 ORDER BY read_at",
    [userId]
  );
  return rows.map((r) => r.lesson_id);
}

export async function markLessonRead(userId: number, lessonId: string) {
  await pool.query(
    `INSERT INTO lesson_progress (user_id, lesson_id) VALUES ($1, $2)
     ON CONFLICT (user_id, lesson_id) DO NOTHING`,
    [userId, lessonId]
  );
}

// ---------- Kvizovi ----------

const SESSION_COLUMNS = `id, mode, sections, current_index AS "currentIndex", status, score,
  started_at AS "startedAt", finished_at AS "finishedAt"`;

export async function findActiveQuiz(userId: number) {
  const { rows } = await pool.query(
    `SELECT s.id, s.mode, s.sections, s.current_index AS "currentIndex",
            COUNT(a.id)::int AS total,
            COUNT(a.result)::int AS answered
     FROM quiz_sessions s
     JOIN quiz_answers a ON a.session_id = s.id
     WHERE s.user_id = $1 AND s.status = 'active'
     GROUP BY s.id`,
    [userId]
  );
  return rows[0] ?? null;
}

export async function createQuiz(
  userId: number,
  mode: string,
  sections: string[],
  questions: QuestionRef[],
  replaceActive: boolean
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (replaceActive) {
      // Stari kviz se ne briše, samo se označi kao napušten
      await client.query(
        "UPDATE quiz_sessions SET status = 'abandoned' WHERE user_id = $1 AND status = 'active'",
        [userId]
      );
    }
    const { rows } = await client.query(
      `INSERT INTO quiz_sessions (user_id, mode, sections) VALUES ($1, $2, $3) RETURNING id`,
      [userId, mode, sections]
    );
    const sessionId: number = rows[0].id;
    // Jedan INSERT za sva pitanja, preko unnest nizova
    await client.query(
      `INSERT INTO quiz_answers (session_id, position, question_id, section_id, type)
       SELECT $1, t.pos - 1, t.qid, t.sid, t.typ
       FROM unnest($2::text[], $3::text[], $4::text[]) WITH ORDINALITY AS t(qid, sid, typ, pos)`,
      [sessionId, questions.map((q) => q.id), questions.map((q) => q.sectionId), questions.map((q) => q.type)]
    );
    await client.query("COMMIT");
    return sessionId;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function findQuiz(quizId: number) {
  const { rows } = await pool.query(
    `SELECT ${SESSION_COLUMNS}, user_id AS "userId" FROM quiz_sessions WHERE id = $1`,
    [quizId]
  );
  const session = rows[0];
  if (!session) return null;
  const answers = await pool.query(
    `SELECT position, question_id AS "questionId", section_id AS "sectionId", type,
            answer_text AS "answerText", draft, result, answered_at AS "answeredAt"
     FROM quiz_answers WHERE session_id = $1 ORDER BY position`,
    [quizId]
  );
  return { ...session, answers: answers.rows };
}

export async function setCurrentIndex(quizId: number, index: number) {
  await pool.query(
    "UPDATE quiz_sessions SET current_index = $2 WHERE id = $1 AND status = 'active'",
    [quizId, index]
  );
}

export async function findAnswer(quizId: number, position: number) {
  const { rows } = await pool.query(
    "SELECT answer_text, result FROM quiz_answers WHERE session_id = $1 AND position = $2",
    [quizId, position]
  );
  return rows[0] ?? null;
}

export async function updateAnswer(
  quizId: number,
  position: number,
  data: { answerText?: string; draft?: string; result?: string }
) {
  const { rows } = await pool.query(
    `UPDATE quiz_answers SET
       draft       = CASE WHEN $3::text IS NOT NULL OR $5::text IS NOT NULL THEN NULL ELSE COALESCE($4, draft) END,
       answer_text = COALESCE($3, answer_text),
       result      = COALESCE($5, result),
       answered_at = CASE WHEN $5::text IS NOT NULL THEN NOW() ELSE answered_at END
     WHERE session_id = $1 AND position = $2
     RETURNING position, question_id AS "questionId", answer_text AS "answerText", draft, result`,
    [quizId, position, data.answerText ?? null, data.draft ?? null, data.result ?? null]
  );
  return rows[0] ?? null;
}

export async function finishQuiz(quizId: number) {
  const { rows } = await pool.query(
    `UPDATE quiz_sessions s SET
       status = 'finished',
       finished_at = NOW(),
       score = sub.score
     FROM (
       SELECT ROUND(100.0 * SUM(${POINTS_SQL}) / NULLIF(COUNT(*), 0), 2) AS score
       FROM quiz_answers WHERE session_id = $1
     ) sub
     WHERE s.id = $1 AND s.status = 'active'
     RETURNING s.id, s.score`,
    [quizId]
  );
  return rows[0] ?? null;
}

export async function abandonQuiz(quizId: number) {
  await pool.query(
    "UPDATE quiz_sessions SET status = 'abandoned' WHERE id = $1 AND status = 'active'",
    [quizId]
  );
}

// ---------- Statistika ----------

export async function lastFinishedQuiz(userId: number) {
  const { rows } = await pool.query(
    `SELECT s.id, s.mode, s.sections, s.score, s.finished_at AS "finishedAt",
            (SELECT COUNT(*)::int FROM quiz_answers a WHERE a.session_id = s.id) AS total
     FROM quiz_sessions s
     WHERE s.user_id = $1 AND s.status = 'finished'
     ORDER BY s.finished_at DESC LIMIT 1`,
    [userId]
  );
  return rows[0] ?? null;
}

export async function sectionStats(userId: number) {
  const { rows } = await pool.query(
    `SELECT a.section_id AS "sectionId",
            COUNT(*)::int AS answered,
            ROUND(100.0 * SUM(${POINTS_SQL}) / COUNT(*), 1)::float AS pct,
            COUNT(*) FILTER (WHERE a.result = 'correct')::int AS correct,
            COUNT(*) FILTER (WHERE a.result = 'partial')::int AS partial,
            COUNT(*) FILTER (WHERE a.result = 'wrong')::int AS wrong
     FROM quiz_answers a
     JOIN quiz_sessions s ON s.id = a.session_id
     WHERE s.user_id = $1 AND a.result IS NOT NULL
     GROUP BY a.section_id
     ORDER BY pct ASC`,
    [userId]
  );
  return rows;
}

export async function typeStats(userId: number) {
  const { rows } = await pool.query(
    `SELECT a.type, COUNT(*)::int AS answered,
            ROUND(100.0 * SUM(${POINTS_SQL}) / COUNT(*), 1)::float AS pct
     FROM quiz_answers a
     JOIN quiz_sessions s ON s.id = a.session_id
     WHERE s.user_id = $1 AND a.result IS NOT NULL
     GROUP BY a.type`,
    [userId]
  );
  return rows;
}

export async function quizHistory(userId: number) {
  const { rows } = await pool.query(
    `SELECT s.id, s.mode, s.sections, s.score, s.started_at AS "startedAt",
            s.finished_at AS "finishedAt", COUNT(a.id)::int AS total
     FROM quiz_sessions s
     JOIN quiz_answers a ON a.session_id = s.id
     WHERE s.user_id = $1 AND s.status = 'finished'
     GROUP BY s.id
     ORDER BY s.finished_at DESC
     LIMIT 200`,
    [userId]
  );
  return rows;
}

export async function questionStats(userId: number) {
  const { rows } = await pool.query(
    `SELECT a.question_id AS "questionId",
            COUNT(*)::int AS seen,
            COUNT(*) FILTER (WHERE a.result = 'correct')::int AS correct
     FROM quiz_answers a
     JOIN quiz_sessions s ON s.id = a.session_id
     WHERE s.user_id = $1 AND a.result IS NOT NULL
     GROUP BY a.question_id`,
    [userId]
  );
  return rows;
}

// Greške: pitanja koja su bila netačna ili djelimična, a nakon toga
// nisu dvaput odgovorena tačno.
export async function mistakes(userId: number) {
  const { rows } = await pool.query(
    `WITH answered AS (
       SELECT a.question_id, a.section_id, a.type, a.result, a.answered_at
       FROM quiz_answers a
       JOIN quiz_sessions s ON s.id = a.session_id
       WHERE s.user_id = $1 AND a.result IS NOT NULL
     ),
     last_miss AS (
       SELECT question_id, MAX(answered_at) AS last_miss_at, COUNT(*)::int AS miss_count
       FROM answered
       WHERE result IN ('wrong', 'partial')
       GROUP BY question_id
     )
     SELECT lm.question_id AS "questionId",
            MIN(an.section_id) AS "sectionId",
            MIN(an.type) AS type,
            lm.miss_count AS "missCount",
            lm.last_miss_at AS "lastMissAt",
            COUNT(*) FILTER (WHERE an.result = 'correct' AND an.answered_at > lm.last_miss_at)::int
              AS "correctSince"
     FROM last_miss lm
     JOIN answered an ON an.question_id = lm.question_id
     GROUP BY lm.question_id, lm.miss_count, lm.last_miss_at
     HAVING COUNT(*) FILTER (WHERE an.result = 'correct' AND an.answered_at > lm.last_miss_at) < 2
     ORDER BY lm.last_miss_at DESC`,
    [userId]
  );
  return rows;
}

export async function totals(userId: number) {
  const { rows } = await pool.query(
    `SELECT
       (SELECT COUNT(*)::int FROM quiz_sessions WHERE user_id = $1 AND status = 'finished') AS "quizzesFinished",
       (SELECT COUNT(*)::int FROM lesson_progress WHERE user_id = $1) AS "lessonsRead",
       (SELECT COUNT(*)::int FROM quiz_answers a JOIN quiz_sessions s ON s.id = a.session_id
         WHERE s.user_id = $1 AND a.result IS NOT NULL) AS "questionsAnswered",
       (SELECT ROUND(AVG(score), 1)::float FROM quiz_sessions WHERE user_id = $1 AND status = 'finished') AS "avgScore"`,
    [userId]
  );
  return rows[0];
}
