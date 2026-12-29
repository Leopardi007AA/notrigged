CREATE TABLE IF NOT EXISTS rounds (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  dates TEXT NOT NULL,
  students TEXT NOT NULL,      -- names, past turns and SHA-256 of each personal key
  seed TEXT NOT NULL,          -- secret until the round is closed
  commitment TEXT NOT NULL,    -- SHA-256(seed), public from the start
  admin_hash TEXT NOT NULL,
  closed INTEGER NOT NULL DEFAULT 0,
  schedule TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS ballots (
  round_id TEXT NOT NULL,
  student INTEGER NOT NULL,
  prefs TEXT NOT NULL,
  salt TEXT NOT NULL,
  receipt TEXT NOT NULL,
  PRIMARY KEY (round_id, student)
);
