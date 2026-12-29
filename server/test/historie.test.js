import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "../../watch/tools/d1.mjs";
import worker from "../src/index.js";

const KEY = "test-key-0123456789";

let env, db;
beforeEach(() => {
  const made = makeDb();
  db = made.db;
  env = { API_TOKEN: KEY, DB: made.DB };
});
const raw = (method, path, body, token = KEY) => worker.fetch(new Request("https://x" + path, {
  method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body && JSON.stringify(body),
}), env);
const call = async (...a) => { const r = await raw(...a); return { status: r.status, body: await r.json() }; };
const send = (...events) => call("POST", "/events", { events });
const ev = (id, at = "2026-12-22 07:42", text = "✅ " + id) => ({ id, at, text });
const history = async (q = "") => (await call("GET", "/history" + q)).body;

test("historie bez správného klíče vrací 401 a nic nesmaže", async () => {
  await send(ev("a"));
  for (const t of [null, "jiny"])
    for (const [m, p] of [["GET", "/history"], ["GET", "/history/export"], ["DELETE", "/history"]])
      assert.equal((await raw(m, p, undefined, t)).status, 401);
  assert.equal((await history()).count, 1);
});
test("potvrzení vyprázdní frontu, historie zůstane", async () => {
  await send(ev("a"), ev("b"));
  const { cursor } = (await call("GET", "/pending")).body;
  await call("POST", "/ack", { cursor });
  assert.equal((await call("GET", "/pending")).body.count, 0);
  assert.equal((await history()).count, 2);
});
test("opakované odeslání se do historie nezapíše dvakrát", async () => {
  await send(ev("a"));
  await send(ev("a"), ev("b"), ev("b"));
  assert.equal((await history()).count, 2);
});
test("smazání nechá frontu, seznam i ochranu před duplicitou", async () => {
  await send(ev("a"), ev("b"));
  await call("PUT", "/list", { version: 0, items: [{ id: "u", type: "task", name: "Ú", goal: 1 }] });
  assert.deepEqual((await call("DELETE", "/history")).body, { deleted: 2 });
  assert.deepEqual(await history(), { count: 0, days: [], next: null });
  assert.equal((await call("GET", "/pending")).body.count, 2);
  assert.equal((await call("GET", "/list")).body.version, 1);
  await send(ev("a"));
  await call("POST", "/ack", { cursor: 2 });
  await send(ev("a"));
  assert.equal((await history()).count, 0);
  await send(ev("c"));
  assert.equal((await history()).count, 1);
});
test("dny jdou od nejnovějšího a stránkují se po sedmi", async () => {
  const days = Array.from({ length: 16 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
  for (const d of days) await send(ev(d + "x", d + " 08:00"), ev(d + "y", d + " 08:00", "↩️ Vráceno: x"), ev(d + "z", d + " 21:30"));
  const seen = [];
  let next = "", pages = 0;
  while (next !== null) {
    const h = await history(next && "?before=" + next);
    assert.equal(h.count, 48);
    for (const d of h.days) {
      assert.deepEqual(d.records.map((r) => r.time), ["21:30", "08:00", "08:00"]);
      assert.equal(d.records[1].text, "↩️ Vráceno: x");
      seen.push(d.day);
    }
    next = h.next; pages++;
  }
  assert.equal(pages, 3);
  assert.deepEqual(seen, days.toReversed());
  assert.equal((await call("GET", "/history?before=vcera")).status, 400);
});
test("stažení má stejný tvar řádků jako inbox a jde od nejstaršího", async () => {
  await send(ev("b", "2027-01-03 09:05", "📝 Deník: bez potíží"), ev("a", "2026-12-22 07:42"));
  const r = await raw("GET", "/history/export");
  assert.match(r.headers.get("content-type"), /text\/plain/);
  assert.equal(await r.text(), "- 22.12.2026, 07:42: ✅ a\n- 03.01.2027, 09:05: 📝 Deník: bez potíží\n");
});
test("fronta a historie se zapíšou obě, nebo žádná", async () => {
  db.exec("CREATE TRIGGER chyba BEFORE INSERT ON events WHEN NEW.id = 'b' BEGIN SELECT RAISE(ABORT, 'chyba'); END");
  await assert.rejects(send(ev("a"), ev("b")));
  assert.equal((await history()).count, 0);
  assert.equal((await call("GET", "/pending")).body.count, 0);
});
test("bez nastaveného klíče server odmítne všechno", async () => {
  delete env.API_TOKEN;
  for (const [m, p] of [["GET", "/pending"], ["POST", "/events"], ["POST", "/ack"], ["GET", "/list"], ["PUT", "/list"],
    ["GET", "/history"], ["GET", "/history/export"], ["DELETE", "/history"]])
    for (const t of [null, "undefined", KEY]) assert.equal((await raw(m, p, undefined, t)).status, 503);
});
