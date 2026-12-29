import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "../../watch/tools/d1.mjs";
import worker from "../src/index.js";

const KEY = "test-key-0123456789";

let env, n;
beforeEach(() => { env = { API_TOKEN: KEY, DB: makeDb().DB }; n = 0; });
const call = async (method, path, body, token = KEY) => {
  const r = await worker.fetch(new Request("https://x" + path, {
    method, headers: { authorization: `Bearer ${token}` }, body: body && JSON.stringify(body),
  }), env);
  return { status: r.status, body: await r.json() };
};
const send = (...rows) => call("POST", "/events", { events: rows.map(([at, text]) => ({ id: "e" + ++n, at, text })) });
const stats = async (from, to) => (await call("GET", `/stats?from=${from}&to=${to}`)).body;
const list = (...items) => call("PUT", "/list", { version: 0, items });
const task = { id: "u", type: "task", name: "Protažení", goal: 3 };
const scale = { id: "s", type: "scale", name: "Energie: ráno", min: 0, max: 5, start: 0 };

test("přehled potřebuje klíč a platné období", async () => {
  assert.equal((await call("GET", "/stats?from=2026-12-01&to=2026-12-02", undefined, "jiny")).status, 401);
  for (const q of ["", "?from=2026-12-01", "?from=2026-12-02&to=2026-12-01", "?from=2026-02-31&to=2026-03-02",
    "?from=2026-13-01&to=2027-01-02", "?from=2026-01-01&to=2026-12-31", "?from=x&to=y"])
    assert.equal((await call("GET", "/stats" + q)).status, 400, q);
});
test("škály, úkoly a poznámky se složí po dnech", async () => {
  await list(task, scale);
  await send(["2026-12-22 08:00", "📊 Energie: ráno: 2/5"], ["2026-12-22 09:00", "✅ Protažení (1/3)"],
    ["2026-12-22 10:00", "✅ Protažení (2/3)"], ["2026-12-22 11:00", "📝 Deník: ztuhlá"], ["2026-12-23 08:00", "✅ Chůze"]);
  const s = await stats("2026-12-22", "2026-12-23");
  assert.equal(s.first, "2026-12-22");
  assert.deepEqual(s.tasks, [{ name: "Protažení", goal: 3 }, { name: "Chůze", goal: 1 }]);
  assert.deepEqual(s.scales, [{ name: "Energie: ráno", min: 0, max: 5 }]);
  assert.deepEqual(s.days[0].scales, { "Energie: ráno": [2] });
  assert.deepEqual(s.days[0].tasks, { "Protažení": { count: 2, goal: 3 } });
  assert.equal(s.days[0].records.length, 4);
  assert.deepEqual(s.days[1].tasks, { "Chůze": { count: 1, goal: 1 } });
});
test("vrácené zápisy se nepočítají, ruší se vždy jen poslední stejný", async () => {
  await list(task, scale);
  await send(["2026-12-22 08:00", "📊 Energie: ráno: 5/5"], ["2026-12-22 08:00", "↩️ Vráceno: Energie: ráno: 5/5"],
    ["2026-12-22 08:01", "📊 Energie: ráno: 1/5"], ["2026-12-22 09:00", "✅ Protažení (1/3)"], ["2026-12-22 10:00", "✅ Protažení (2/3)"],
    ["2026-12-22 10:01", "↩️ Vráceno: Protažení"], ["2026-12-22 11:00", "📝 Deník: bolí"], ["2026-12-22 11:01", "↩️ Vráceno: Deník: bolí"],
    ["2026-12-22 12:00", "↩️ Vráceno: Neznámé"]);
  const [d] = (await stats("2026-12-22", "2026-12-22")).days;
  assert.deepEqual(d.scales, { "Energie: ráno": [1] });
  assert.equal(d.tasks["Protažení"].count, 1);
  assert.deepEqual(d.records.map((r) => r.time), ["08:01", "09:00"]);
});
test("zápis po půlnoci patří do 3:00 k předchozímu dni", async () => {
  await send(["2026-12-31 22:00", "✅ A"], ["2027-01-01 00:49", "✅ A"], ["2027-01-01 02:59", "✅ A"], ["2027-01-01 03:00", "✅ A"]);
  assert.equal((await stats("2026-12-31", "2026-12-31")).days[0].tasks.A.count, 3);
  assert.equal((await stats("2027-01-01", "2027-01-01")).days[0].tasks.A.count, 1);
});
test("prázdná historie vrátí jen položky ze seznamu", async () => {
  await list(task);
  assert.deepEqual(await stats("2026-12-01", "2026-12-28"), { first: null, tasks: [{ name: "Protažení", goal: 3 }], scales: [], days: [] });
});
