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

-- start_date and gym_time are Malaysia time. days: 0 = Sunday to 6 = Saturday, empty = one-off.
-- notify_at is when the next email is due. NULL means the reminder is finished.
CREATE TABLE IF NOT EXISTS reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
  title text NOT NULL,
  start_date date NOT NULL,
  gym_time time NOT NULL,
  days integer[] NOT NULL DEFAULT '{}',
  lead_minutes integer NOT NULL,
  next_event_at timestamptz NOT NULL,
  notify_at timestamptz,
  locked_until timestamptz,
  last_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS reminders_due_idx ON reminders (notify_at) WHERE notify_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS reminders_user_idx ON reminders (user_id);
