-- Jen přidává novou tabulku, na frontu (events) ani seznam (list) nesahá. Bezpečné spustit i opakovaně.
CREATE TABLE IF NOT EXISTS log (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  at TEXT NOT NULL,
  text TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS log_at ON log (at);
