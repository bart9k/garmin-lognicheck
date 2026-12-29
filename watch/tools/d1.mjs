// Náhrada databáze D1 pro testy a místní server: jen v paměti, se všemi migracemi.
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const server = new URL("../../server/", import.meta.url);

export function makeDb() {
  const db = new DatabaseSync(":memory:");
  const migrations = readdirSync(new URL("migrations/", server)).sort().map((f) => "migrations/" + f);
  // Migrace dvakrát: musí jít spustit i opakovaně.
  for (const f of [...migrations, ...migrations]) db.exec(readFileSync(new URL(f, server), "utf8"));
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
  });
  // Stejně jako v D1 proběhne dávka celá, nebo vůbec.
  const batch = async (list) => {
    db.exec("BEGIN");
    try {
      const out = [];
      for (const s of list) out.push(await s.run());
      db.exec("COMMIT");
      return out;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
  return { db, DB: { prepare: (s) => stmt(s), batch } };
}
