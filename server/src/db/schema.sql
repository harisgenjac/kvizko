-- Kvizko šema
-- Namjerno NEMA "DROP TABLE": skripta se može pokrenuti više puta
-- i nikad ne briše postojeće podatke (CREATE ... IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS users (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(50) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Lozinka profila (bcrypt hash). NULL = profil bez lozinke.
-- Dodaje se samo ako kolona još ne postoji, pa je skripta i dalje sigurna za ponovno pokretanje.
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;

-- Koje lekcije je korisnik pročitao
CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id   INTEGER NOT NULL REFERENCES users(id),
  lesson_id VARCHAR(50) NOT NULL,          -- npr. "js/1-5"
  read_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, lesson_id)
);

-- Jedan kviz (završen, u toku ili napušten)
CREATE TABLE IF NOT EXISTS quiz_sessions (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id),
  mode          VARCHAR(20) NOT NULL
                CHECK (mode IN ('mixed', 'mcq', 'open', 'code', 'mistakes')),
  sections      TEXT[] NOT NULL,           -- npr. {js,ts}
  current_index INTEGER NOT NULL DEFAULT 0,
  status        VARCHAR(20) NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'finished', 'abandoned')),
  score         NUMERIC(5,2),              -- procenat, popunjava se na kraju
  started_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at   TIMESTAMPTZ
);

-- Jedan red po pitanju u kvizu. Pravi se odmah pri kreiranju kviza,
-- a popunjava kako odgovaraš.
CREATE TABLE IF NOT EXISTS quiz_answers (
  id           SERIAL PRIMARY KEY,
  session_id   INTEGER NOT NULL REFERENCES quiz_sessions(id),
  position     INTEGER NOT NULL,           -- redni broj u kvizu (0, 1, 2...)
  question_id  VARCHAR(50) NOT NULL,       -- npr. "js-mcq-014"
  section_id   VARCHAR(20) NOT NULL,
  type         VARCHAR(10) NOT NULL CHECK (type IN ('mcq', 'open', 'code')),
  answer_text  TEXT,                       -- izabrana opcija ili upisan odgovor
  draft        TEXT,                       -- započet, a nepotvrđen odgovor
  result       VARCHAR(10) CHECK (result IN ('correct', 'partial', 'wrong')),
  answered_at  TIMESTAMPTZ,
  UNIQUE (session_id, position)
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON quiz_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_answers_session ON quiz_answers(session_id);
CREATE INDEX IF NOT EXISTS idx_answers_question ON quiz_answers(question_id);

-- Najviše jedan aktivan kviz po korisniku
CREATE UNIQUE INDEX IF NOT EXISTS one_active_quiz_per_user
  ON quiz_sessions(user_id) WHERE status = 'active';
