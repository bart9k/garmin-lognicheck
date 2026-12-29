-- Jen přidává novou tabulku, tabulky events se nedotýká. Bezpečné spustit i opakovaně.
CREATE TABLE IF NOT EXISTS list (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL,
  items TEXT NOT NULL,
  updated TEXT NOT NULL DEFAULT (datetime('now'))
);
