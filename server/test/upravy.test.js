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
const send = (...rows) => call("POST", "/events", { events: rows.map(([at, text]) => ({ id: "e" + ++n, at: "2026-12-" + at, text })) });
const save = async (...items) => call("PUT", "/list", { version: (await call("GET", "/list")).body.version, items });
const history = async (type, name) => (await call("GET", "/history" + (type ? `?type=${type}&name=${encodeURIComponent(name ?? "")}` : ""))).body.days;
const texts = async (...a) => (await history(...a)).flatMap((d) => d.records.map((r) => r.text));
const seqOf = async (text) => (await history()).flatMap((d) => d.records).find((r) => r.text === text).seq;
const stats = async () => (await call("GET", "/stats?from=2026-12-22&to=2026-12-28")).body;
const names = async () => (await call("GET", "/names")).body;
const record = (method, body) => call(method, "/history/record", body);
const task = (id, name, goal = 3) => ({ id, type: "task", name, goal });
const scale = (id, name) => ({ id, type: "scale", name, min: 0, max: 5, start: 0 });
const add = (body) => record("POST", { key: "klic-0001", at: "2026-12-22 13:34", ...body });

test("nové adresy potřebují klíč", async () => {
  for (const [m, p, b] of [["GET", "/names"], ["POST", "/names", {}], ["DELETE", "/names?type=task&name=A"],
    ["POST", "/history/record", {}], ["PUT", "/history/record", {}], ["DELETE", "/history/record?seq=1"]])
    assert.equal((await call(m, p, b, "jiny")).status, 401);
});
test("přejmenovaná položka si drží starší záznamy, i když je hodinky pošlou až potom", async () => {
  await save(task("a", "Kniha"), scale("b", "Energie"));
  await send(["22 08:00", "✅ Kniha (1/3)"], ["22 09:00", "📊 Energie: 2/5"]);
  await save(task("a", "Čtení"), scale("b", "Energie ráno"));
  await save(task("a", "Čtení knihy"), scale("b", "Energie ráno"));
  await send(["22 10:00", "✅ Čtení (2/3)"], ["22 11:00", "✅ Čtení knihy (3/3)"], ["22 12:00", "📊 Energie ráno: 1/5"]);
  const s = await stats();
  assert.deepEqual(s.tasks.map((t) => t.name), ["Čtení knihy"]);
  assert.equal(s.days[0].tasks["Čtení knihy"].count, 3);
  assert.deepEqual(s.days[0].scales, { "Energie ráno": [2, 1] });
  assert.equal((await texts("task", "Čtení knihy")).length, 3);
  assert.deepEqual((await names())[0], { type: "task", name: "Čtení knihy", id: "a", old: ["Kniha", "Čtení"] });
});
test("vrácení starého názvu platí i po přejmenování", async () => {
  await save(task("a", "Kniha"));
  await send(["22 08:00", "✅ Kniha (1/3)"]);
  await save(task("a", "Čtení"));
  await send(["22 08:01", "↩️ Vráceno: Kniha"]);
  assert.deepEqual((await stats()).days, []);
  assert.equal((await texts("task", "Čtení")).length, 2);
});
test("smazaná položka zůstane v historii pod posledním názvem", async () => {
  await save(task("a", "A"), task("b", "B"));
  await send(["22 08:00", "✅ A (1/3)"]);
  await save(task("a", "A2"), task("b", "B"));
  await save(task("b", "B"));
  assert.deepEqual((await names())[1], { type: "task", name: "A2", id: null, old: ["A"] });
});
test("odmítnuté uložení seznamu názvy nezmění", async () => {
  await save(task("a", "A"));
  assert.equal((await call("PUT", "/list", { version: 0, items: [task("a", "X")] })).status, 409);
  await send(["22 08:00", "✅ X"]);
  assert.equal((await names()).length, 2);
});
test("starý název jde ručně spojit a zase oddělit", async () => {
  await save(task("a", "Chůze"), scale("b", "Energie"));
  await send(["22 08:00", "✅ Míčkování"], ["22 09:00", "✅ Chůze (1/3)"]);
  assert.equal((await call("POST", "/names", { type: "task", name: "Míčkování", id: "b" })).status, 409);
  assert.equal((await call("POST", "/names", { type: "task", name: "Neznámé", id: "a" })).status, 409);
  assert.equal((await call("POST", "/names", { type: "task", name: "Chůze", id: "a" })).status, 409);
  assert.equal((await call("POST", "/names", { type: "task", name: "Míčkování", id: "a" })).status, 200);
  assert.equal((await stats()).days[0].tasks["Chůze"].count, 2);
  assert.equal((await call("DELETE", "/names?type=task&name=" + encodeURIComponent("Míčkování"))).status, 200);
  assert.equal((await stats()).days[0].tasks["Chůze"].count, 1);
  assert.equal((await call("DELETE", "/names?type=task&name=x")).status, 404);
});
test("filtr vybere položku i s jejím vrácením a nesplete si podobné názvy", async () => {
  await save(task("a", "Kniha"), task("b", "Kniha velká"), scale("c", "Kniha"));
  await send(["22 08:00", "✅ Kniha (1/3)"], ["22 08:01", "↩️ Vráceno: Kniha"], ["22 09:00", "✅ Kniha velká (1/3)"],
    ["22 10:00", "📊 Kniha: 1/5"], ["23 08:00", "📝 Deník: bolí"], ["23 08:01", "↩️ Vráceno: Deník: bolí"], ["24 08:00", "↩️ Vráceno: Nic"]);
  assert.deepEqual(await texts("task", "Kniha"), ["↩️ Vráceno: Kniha", "✅ Kniha (1/3)"]);
  assert.deepEqual(await texts("scale", "Kniha"), ["📊 Kniha: 1/5"]);
  assert.deepEqual(await texts("note"), ["↩️ Vráceno: Deník: bolí", "📝 Deník: bolí"]);
  assert.equal((await history()).length, 3);
  assert.deepEqual((await history("task", "Kniha"))[0].records.map((r) => r.undone), [true, true]);
  for (const q of ["?type=task", "?type=undo&name=x"]) assert.equal((await call("GET", "/history" + q)).status, 400);
});
test("filtr stránkuje jen dny, ve kterých položka je", async () => {
  for (let d = 1; d <= 20; d++) await send([String(d).padStart(2, "0") + " 08:00", d % 2 ? "✅ A" : "✅ B"]);
  const first = (await call("GET", "/history?type=task&name=A")).body;
  assert.equal(first.days.length, 7);
  const rest = (await call("GET", "/history?type=task&name=A&before=" + first.next)).body;
  assert.deepEqual([rest.days.length, rest.next], [3, null]);
});
test("oprava změní čas a hodnotu jen v historii", async () => {
  await send(["22 08:00", "📊 Energie: 5/5"], ["22 09:00", "✅ A"]);
  const seq = await seqOf("📊 Energie: 5/5");
  for (const body of [{ seq, at: "2026-12-22 08:00", value: 6 }, { seq, at: "2026-12-22 08:00" }, { seq, at: "2026-02-31 08:00", value: 1 }, { seq, at: "2026-12-22 24:00", value: 1 }])
    assert.equal((await record("PUT", body)).status, 400);
  assert.equal((await record("PUT", { seq, at: "2026-12-23 07:30", value: 2 })).status, 200);
  assert.deepEqual((await history())[0].records[0], { seq, time: "07:30", text: "📊 Energie: 2/5", type: "scale", undone: false, value: 2, max: 5 });
  assert.equal((await record("PUT", { seq: 999, at: "2026-12-22 08:00" })).status, 404);
  const pending = (await call("GET", "/pending")).body;
  assert.equal(pending.count, 2);
  assert.match(pending.text, /08:00: 📊 Energie: 5\/5/);
});
test("vrácený zápis nejde upravit a maže se i s vrácením", async () => {
  await send(["22 08:00", "✅ A"], ["22 09:00", "✅ A"], ["22 09:01", "↩️ Vráceno: A"]);
  const records = (await history())[0].records;
  for (const r of records.slice(0, 2)) assert.equal((await record("PUT", { seq: r.seq, at: "2026-12-22 08:00" })).status, 409);
  assert.equal((await call("DELETE", "/history/record?seq=" + records[0].seq)).status, 200);
  assert.deepEqual((await history())[0].records.map((r) => [r.time, r.undone]), [["08:00", false]]);
  assert.equal((await call("DELETE", "/history/record?seq=" + records[0].seq)).status, 404);
  assert.equal((await call("DELETE", "/history/record")).status, 404);
  assert.equal((await call("GET", "/history")).body.count, 1);
});
test("smazaný záznam se opakovaným odesláním z hodinek nevrátí", async () => {
  const event = { events: [{ id: "x", at: "2026-12-22 08:00", text: "✅ A" }] };
  await call("POST", "/events", event);
  await call("DELETE", "/history/record?seq=" + (await seqOf("✅ A")));
  await call("POST", "/events", event);
  assert.equal((await call("GET", "/history")).body.count, 0);
});
test("ruční záznam má tvar jako z hodinek, zapíše se jednou a nejde do fronty", async () => {
  await save(task("a", "Protažení"), scale("b", "Energie"), { id: "c", type: "note", name: "Pozn", prefix: "Deník", texts: ["x"] }, task("d", "Chůze", 1));
  await send(["22 08:00", "✅ Protažení (1/3)"]);
  assert.equal((await add({ item: "b", value: 2 })).body.text, "📊 Energie: 2/5");
  await add({ item: "b", value: 2 });
  assert.equal((await add({ key: "klic-0002", item: "a" })).body.text, "✅ Protažení (2/3)");
  assert.equal((await add({ key: "klic-0003", item: "c", text: " Ráno ztuhlá " })).body.text, "📝 Deník: Ráno ztuhlá");
  assert.equal((await add({ key: "klic-0004", item: "d" })).body.text, "✅ Chůze");
  assert.equal((await call("GET", "/history")).body.count, 5);
  assert.equal((await call("GET", "/pending")).body.count, 1);
  for (const [body, status] of [[{ item: "b", value: 6 }, 400], [{ item: "b" }, 400], [{ item: "c", text: "a\nb" }, 400], [{ item: "c" }, 400],
    [{ item: "z" }, 404], [{ item: "a", at: "včera" }, 400], [{ item: "a", key: "" }, 400]])
    assert.equal((await add(body)).status, status);
});
