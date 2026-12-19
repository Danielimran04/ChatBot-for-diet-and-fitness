-- GoFit schema (Neon / Postgres). Safe to run more than once.
CREATE TABLE IF NOT EXISTS users (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username text NOT NULL UNIQUE,
  email text NOT NULL,
  email_verified_at timestamptz,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS chats (
  user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
  session_id uuid NOT NULL,
  title text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, session_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL,
  session_id uuid NOT NULL,
  sender text NOT NULL CHECK (sender IN ('user', 'bot')),
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (user_id, session_id) REFERENCES chats ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS messages_chat_idx ON messages (user_id, session_id, id);

CREATE TABLE IF NOT EXISTS rate_limits (
  key text PRIMARY KEY,
  count integer NOT NULL,
  expires_at timestamptz NOT NULL
);

-- One pending verification code per user. The address replaces users.email only once verified.
CREATE TABLE IF NOT EXISTS email_codes (
  user_id integer PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  email text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL
);

-- Dates and times are Malaysia time. plan_day is one weekday of the weekly plan (0 = Sunday to 6 = Saturday),
-- or NULL for a one-time session on start_date. notify_at is when the next email is due, NULL when none is.
CREATE TABLE IF NOT EXISTS reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
  title text NOT NULL,
  start_date date NOT NULL,
  gym_time time NOT NULL,
  lead_minutes integer NOT NULL,
  next_event_at timestamptz NOT NULL,
  notify_at timestamptz,
  locked_until timestamptz,
  last_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Added with the weekly plan. sent_for is the session the last email was about.
ALTER TABLE reminders ADD COLUMN IF NOT EXISTS plan_day integer CHECK (plan_day BETWEEN 0 AND 6);
ALTER TABLE reminders ADD COLUMN IF NOT EXISTS rest boolean NOT NULL DEFAULT false;
ALTER TABLE reminders ADD COLUMN IF NOT EXISTS sent_for timestamptz;

-- A break pauses the weekly plan. break_until is the first day back.
ALTER TABLE users ADD COLUMN IF NOT EXISTS break_from date;
ALTER TABLE users ADD COLUMN IF NOT EXISTS break_until date;

CREATE INDEX IF NOT EXISTS reminders_due_idx ON reminders (notify_at) WHERE notify_at IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS reminders_plan_idx ON reminders (user_id, plan_day);
