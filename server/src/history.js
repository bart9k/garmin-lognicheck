// Trvalá historie záznamů. Je oddělená od fronty pro zkratku: potvrzení ji nemaže
// a úpravy ani smazání historie nemění frontu ani ochranu před duplicitou.
import { parseAll } from "./records.js";
import { readList } from "./list.js";
import { readNames, readResolver } from "./names.js";

const DAYS = 7;

// Dvojice příkazů pro jeden záznam: do historie se zapíše jen záznam, který server ještě neviděl.
export const store = (db, { id, at, text }) => [
  db.prepare("INSERT OR IGNORE INTO log (id, at, text) SELECT ?1, ?2, ?3 WHERE NOT EXISTS (SELECT 1 FROM events WHERE id = ?1)")
    .bind(id, at, text),
  db.prepare("INSERT OR IGNORE INTO events (id, at, text) VALUES (?, ?, ?)").bind(id, at, text),
];

// Podmínka vybere dny, ve kterých filtrovaná položka je. Přesně třídí až parse.
async function condition(db, filter) {
  if (!filter) return { sql: "1", args: [] };
  if (filter.type === "note")
    return { sql: "substr(text, 1, 2) NOT IN ('✅ ', '📊 ') AND text NOT LIKE '↩️ %'", args: [] };
  const known = (await readNames(db)).find((n) => n.type === filter.type && n.name === filter.name);
  const starts = [filter.name, ...(known?.old ?? [])].map((n) => (filter.type === "task" ? "✅ " + n : `📊 ${n}: `));
  return { sql: "(" + starts.map(() => "substr(text, 1, length(?)) = ?").join(" OR ") + ")", args: starts.flatMap((s) => [s, s]) };
}

// Jedna stránka: až 7 dnů se záznamy před dnem before, od nejnovějšího. next = before pro další stránku.
// filter = { type, name } nebo nic. Vrácení patří k položce, kterou ruší.
export async function readHistory(db, before = "9999-12-31", filter = null) {
  const where = await condition(db, filter);
  const { results: days } = await db.prepare(
    `SELECT DISTINCT substr(at, 1, 10) AS day FROM log WHERE at < ? AND ${where.sql} ORDER BY day DESC LIMIT ?`,
  ).bind(before, ...where.args, DAYS + 1).all();
  const { results: [{ count }] } = await db.prepare("SELECT COUNT(*) AS count FROM log").all();
  const shown = days.slice(0, DAYS);
  if (!shown.length) return { count, days: [], next: null };
  const last = shown[shown.length - 1].day;
  const { results } = await db.prepare("SELECT seq, at, text FROM log WHERE at >= ? AND at < ? ORDER BY at, seq").bind(last, before).all();
  const resolve = await readResolver(db, (await readList(db)).items);
  const wanted = (r) => {
    if (!filter) return true;
    const what = r.type === "undo" ? r.pair : r;
    return what?.type === filter.type && (filter.type === "note" || resolve(what.type, what.name) === filter.name);
  };
  const records = parseAll(results).filter(wanted).reverse();
  return {
    count,
    days: shown.map(({ day }) => ({
      day,
      records: records.filter((r) => r.date === day).map((r) => ({
        seq: r.seq, time: r.time, text: r.text, type: r.type, undone: Boolean(r.pair), value: r.value, max: r.max,
      })),
    })).filter((d) => d.records.length),
    next: days.length > DAYS ? last : null,
  };
}

export async function allHistory(db) {
  return (await db.prepare("SELECT at, text FROM log ORDER BY at, seq").all()).results;
}

export async function deleteHistory(db) {
  return (await db.prepare("DELETE FROM log").run()).meta.changes;
}

// Úpravy jednotlivých záznamů. Mění jen historii, do fronty pro zkratku nic nepošlou.
const isAt = (at) => {
  if (typeof at !== "string" || !/^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/.test(at)) return false;
  const t = new Date(at.replace(" ", "T") + ":00Z");
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === at.slice(0, 10);
};
const inRange = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const dayRecords = async (db, date) =>
  parseAll((await db.prepare("SELECT seq, at, text FROM log WHERE substr(at, 1, 10) = ? ORDER BY at, seq").bind(date).all()).results);
async function findRecord(db, seq) {
  if (!Number.isInteger(seq)) return null;
  const { results: [row] } = await db.prepare("SELECT at FROM log WHERE seq = ?").bind(seq).all();
  return row ? (await dayRecords(db, row.at.slice(0, 10))).find((r) => r.seq === seq) : null;
}
// message = klíč textu, přeloží ho index.js.
const GONE = { status: 404, message: "eGone" };
const BAD_TIME = { status: 400, message: "eTime" };

// Změní čas, u škály i hodnotu. Vrácený zápis upravit nejde, rozešel by se se svým vrácením.
export async function editRecord(db, { seq, at, value } = {}) {
  const r = await findRecord(db, seq);
  if (!r) return GONE;
  if (r.pair || r.type === "undo") return { status: 409, message: "eUndone" };
  if (!isAt(at)) return BAD_TIME;
  let { text } = r;
  if (r.type === "scale") {
    if (!inRange(value, 0, r.max)) return { status: 400, message: "eRange", values: { what: "value", min: 0, max: r.max } };
    text = `📊 ${r.name}: ${value}/${r.max}`;
  }
  await db.prepare("UPDATE log SET at = ?, text = ? WHERE seq = ?").bind(at, text, seq).run();
  return { status: 200 };
}

// Zápis a jeho vrácení se mažou spolu, jinak by osamělé vrácení zrušilo jiný zápis.
export async function deleteRecord(db, seq) {
  const r = await findRecord(db, seq);
  if (!r) return GONE;
  await db.prepare("DELETE FROM log WHERE seq IN (?, ?)").bind(seq, r.pair?.seq ?? seq).run();
  return { status: 200 };
}

// Ruční záznam k položce ze seznamu ve stejném tvaru, jaký posílají hodinky.
// key vymýšlí stránka, opakované odeslání proto nezapíše záznam dvakrát.
export async function addRecord(db, { key, item: id, at, value, text: note } = {}) {
  if (typeof key !== "string" || !/^[a-z0-9-]{8,60}$/.test(key)) return { status: 400, message: "eInvalid" };
  if (!isAt(at)) return BAD_TIME;
  const { items } = await readList(db);
  const item = items.find((i) => i.id === id);
  if (!item) return { status: 404, message: "eNoItem" };
  let text;
  if (item.type === "scale") {
    if (!inRange(value, item.min, item.max)) return { status: 400, message: "eRange", values: { what: "value", min: item.min, max: item.max } };
    text = `📊 ${item.name}: ${value}/${item.max}`;
  } else if (item.type === "note") {
    const s = typeof note === "string" ? note.trim() : "";
    if (!s || [...s].length > 100 || /[\p{Cc}\u2028\u2029]/u.test(s)) return { status: 400, message: "eNote", values: { max: 100 } };
    text = "📝 " + (item.prefix ? `${item.prefix}: ${s}` : s);
  } else {
    text = "✅ " + item.name;
    if (item.goal > 1) {
      const resolve = await readResolver(db, items);
      const done = (await dayRecords(db, at.slice(0, 10))).filter((r) => r.type === "task" && !r.pair && resolve("task", r.name) === item.name);
      text += ` (${done.length + 1}/${item.goal})`;
    }
  }
  await db.prepare("INSERT OR IGNORE INTO log (id, at, text) VALUES (?, ?, ?)").bind("rucne-" + key, at, text).run();
  return { status: 200, text };
}
