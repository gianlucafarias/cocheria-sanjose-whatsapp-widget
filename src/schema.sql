PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'wa',
  room_code TEXT,
  status TEXT NOT NULL DEFAULT 'approved',
  sender_hash TEXT,
  created_at DATETIME NOT NULL DEFAULT (datetime('now')),
  sender_name TEXT
);

CREATE INDEX IF NOT EXISTS idx_messages_room_status_time
  ON messages (room_code, status, created_at);
