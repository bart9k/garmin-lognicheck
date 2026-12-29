// Přehled: z textů v historii složí hodnoty škál, splněné úkoly a poznámky po dnech.
import { parseAll } from "./records.js";
import { readResolver } from "./names.js";

export const MAX_DAYS = 100;
const DAY_START = "03:00"; // zápis po půlnoci patří ještě k předchozímu dni

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const addDays = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
const isDay = (s) => typeof s === "string" && DATE.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z")) && addDays(s, 0) === s;
export const validRange = (from, to) => isDay(from) && isDay(to) && from <= to && addDays(from, MAX_DAYS) > to;

const dayOf = (at) => (at.slice(11) < DAY_START ? addDays(at.slice(0, 10), -1) : at.slice(0, 10));

// items = současný seznam: určuje pořadí a přidá i úkoly, které v období nikdo nesplnil.
export async function readStats(db, items, from, to) {
  const { results: [{ first }] } = await db.prepare("SELECT MIN(at) AS first FROM log").all();
  const { results } = await db.prepare("SELECT at, text FROM log WHERE at >= ? AND at < ? ORDER BY at, seq")
    .bind(from, addDays(to, 2)).all();
  const tasks = new Map(), scales = new Map(), days = new Map();
  for (const i of items) {
    if (i.type === "task") tasks.set(i.name, { name: i.name, goal: i.goal });
    if (i.type === "scale") scales.set(i.name, { name: i.name, min: i.min, max: i.max });
  }
  const resolve = await readResolver(db, items);
  // Vrácení se párují v celých dnech podle hodinek, teprve pak se vybere období.
  for (const r of parseAll(results)) {
    const day = dayOf(r.at);
    if (r.type === "undo" || r.pair || day < from || day > to) continue;
    if (r.type !== "note") r.name = resolve(r.type, r.name);
    if (!days.has(day)) days.set(day, { day, scales: {}, tasks: {}, records: [] });
    const d = days.get(day);
    d.records.push({ time: r.time, text: r.text });
    if (r.type === "task") {
      if (!tasks.has(r.name)) tasks.set(r.name, { name: r.name, goal: r.goal });
      const t = (d.tasks[r.name] ??= { count: 0, goal: r.goal });
      t.count++;
      t.goal = r.goal;
    }
    if (r.type === "scale") {
      const s = scales.get(r.name) ?? { name: r.name, min: 0, max: r.max };
      scales.set(r.name, { ...s, min: Math.min(s.min, r.value), max: Math.max(s.max, r.max) });
      (d.scales[r.name] ??= []).push(r.value);
    }
  }
  return { first: first && dayOf(first), tasks: [...tasks.values()], scales: [...scales.values()], days: [...days.values()] };
}
