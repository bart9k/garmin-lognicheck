-- Jen přidává novou tabulku, na ostatní nesahá. Bezpečné spustit i opakovaně.
-- Dřívější názvy položek: ke kterému ID ze seznamu patří záznamy zapsané pod tímto názvem.
CREATE TABLE IF NOT EXISTS names (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  item TEXT NOT NULL,
  UNIQUE (type, name)
);
