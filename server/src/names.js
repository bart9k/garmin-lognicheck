// Názvy položek v historii. Záznam nese jen název, ID položky zná seznam. Tady se zapamatuje,
// jak se položka jmenovala dřív, aby její starší záznamy patřily pořád k ní. Historie se nepřepisuje.
import { parse } from "./records.js";
import { readList } from "./list.js";

// Volá se před uložením nového seznamu s tím dosavadním.
export async function rememberNames(db, items) {
  const named = items.filter((i) => i.type !== "note");
  if (named.length) await db.batch(named.map((i) => assign(db, i.type, i.name, i.id)));
}
const assign = (db, type, name, item) =>
  db.prepare("INSERT OR REPLACE INTO names (type, name, item) VALUES (?, ?, ?)").bind(type, name, item);

// Vrací funkci (typ, název v záznamu) => dnešní název. Přednost má název, který v seznamu právě je.
// U smazané položky platí poslední název, který měla.
export async function readResolver(db, items) {
  const { results } = await db.prepare("SELECT type, name, item FROM names ORDER BY seq").all();
  const current = new Set(items.map((i) => i.type + " " + i.name));
  const byId = new Map(items.map((i) => [i.type + " " + i.id, i.name]));
  const last = new Map(results.map((r) => [r.type + " " + r.item, r.name]));
  const known = new Map(results.map((r) => [r.type + " " + r.name, r.type + " " + r.item]));
  return (type, name) => {
    if (current.has(type + " " + name)) return name;
    const item = known.get(type + " " + name);
    return item === undefined ? name : byId.get(item) ?? last.get(item);
  };
}

// Položky pro filtr: ze seznamu i ty, které už zbyly jen v historii (id null).
// old = další názvy z historie, které k položce patří.
export async function readNames(db) {
  const { items } = await readList(db);
  const resolve = await readResolver(db, items);
  const groups = new Map();
  const group = (type, name, id = null) => {
    const key = type + " " + name;
    if (!groups.has(key)) groups.set(key, { type, name, id, old: [] });
    return groups.get(key);
  };
  for (const i of items) if (i.type !== "note") group(i.type, i.name, i.id);
  const { results } = await db.prepare("SELECT DISTINCT text FROM log ORDER BY text").all();
  for (const { text } of results) {
    const r = parse({ at: "", text });
    if (r.type !== "task" && r.type !== "scale") continue;
    const name = resolve(r.type, r.name), g = group(r.type, name);
    if (r.name !== name && !g.old.includes(r.name)) g.old.push(r.name);
  }
  return [...groups.values()];
}

// Přiřadí název, který v seznamu není, k položce ze seznamu, i s jeho dřívějšími názvy.
export async function joinName(db, { type, name, id }) {
  const names = await readNames(db);
  const from = names.find((n) => n.type === type && n.name === name && n.id === null);
  if (!from || !names.some((n) => n.type === type && n.id !== null && n.id === id)) return false;
  await db.batch([...from.old, name].map((n) => assign(db, type, n, id)));
  return true;
}
export async function splitName(db, type, name) {
  return (await db.prepare("DELETE FROM names WHERE type = ? AND name = ?").bind(type, name).run()).meta.changes > 0;
}
