import { defaultItems } from "./jazyk.js";

// Seznam položek a jeho kontrola. Stejný tvar čtou hodinky (source/Items.mc).
export const MAX_BODY = 16_000;
const MAX_ITEMS = 20;
const MAX_TEXTS = 12;
const MAX_NAME = 40;
const MAX_JSON = 6_000; // hodinky mají na pozadí málo paměti

class Invalid extends Error {}

// Vrací { items } jen se známými poli, nebo { error } se zprávou v jazyce uživatele.
export function checkItems(input, say) {
  const fail = (key, values) => { throw new Invalid(say(key, values)); };
  const int = (v, min, max, what) => (Number.isInteger(v) && v >= min && v <= max ? v : fail("eRange", { what, min, max }));
  const text = (v, what, required = true) => {
    if (typeof v !== "string") fail("eMissing", { what });
    const s = v.trim();
    if (required && !s) fail("eEmpty", { what });
    if ([...s].length > MAX_NAME) fail("eLong", { what, max: MAX_NAME });
    if (/[\p{Cc}\u2028\u2029]/u.test(s)) fail("eChars", { what });
    return s;
  };
  try {
    if (!Array.isArray(input) || !input.length) fail("eNoItems");
    if (input.length > MAX_ITEMS) fail("eManyItems", { max: MAX_ITEMS });
    const ids = new Set();
    const items = input.map((e, i) => {
      const nth = say("nth", { n: i + 1 });
      if (!e || typeof e !== "object" || typeof e.id !== "string" || !/^[a-z0-9-]{1,24}$/.test(e.id) || ids.has(e.id)) fail("eItem", { what: nth });
      ids.add(e.id);
      const name = text(e.name, `${nth}, ${say("name")}`);
      const about = (key) => `${name}, ${say(key)}`;
      const base = { id: e.id, type: e.type, name };
      if (e.type === "task") return { ...base, goal: int(e.goal, 1, 9, about("perDay")) };
      if (e.type === "scale") {
        const min = int(e.min, 0, 9, about("lowest"));
        const max = int(e.max, min + 1, 10, about("highest"));
        return { ...base, min, max, start: int(e.start, min, max, about("offered")) };
      }
      if (e.type === "note") {
        if (!Array.isArray(e.texts) || !e.texts.length || e.texts.length > MAX_TEXTS) fail("eTexts", { name, max: MAX_TEXTS });
        return { ...base, prefix: text(e.prefix ?? "", about("prefix"), false), texts: e.texts.map((t) => text(t, about("text"))) };
      }
      return fail("eItem", { what: nth });
    });
    if (new TextEncoder().encode(JSON.stringify(items)).length > MAX_JSON) fail("eListLong");
    return { items };
  } catch (e) {
    if (e instanceof Invalid) return { error: e.message };
    throw e;
  }
}

// Nový server začíná obecným seznamem. Uloží se v jazyce toho, kdo si o něj řekne první (lang),
// aby hodinky i stránka měly stejné názvy. Bez lang se jen vrátí a nic se nezapíše.
export async function readList(db, lang) {
  const { results } = await db.prepare("SELECT version, items FROM list WHERE id = 1").all();
  if (results.length) return { version: results[0].version, items: JSON.parse(results[0].items) };
  if (lang === undefined) return { version: 0, items: defaultItems("en") };
  await writeList(db, 0, defaultItems(lang));
  return readList(db);
}

// Uloží jen tehdy, když volající vycházel z aktuální verze. Jinak vrací null.
export async function writeList(db, base, items) {
  const { results } = await db.prepare(
    `INSERT INTO list (id, version, items)
     SELECT 1, ?1 + 1, ?2 WHERE ?1 = 0 OR EXISTS (SELECT 1 FROM list)
     ON CONFLICT (id) DO UPDATE SET version = excluded.version, items = excluded.items, updated = datetime('now')
     WHERE list.version = ?1
     RETURNING version`,
  ).bind(base, JSON.stringify(items)).all();
  return results.length ? results[0].version : null;
}
