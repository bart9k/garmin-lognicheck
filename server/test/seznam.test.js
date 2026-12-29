import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { makeDb } from "../../watch/tools/d1.mjs";
import worker from "../src/index.js";

const KEY = "test-key-0123456789";

let env;
beforeEach(() => {
  env = { API_TOKEN: KEY, DB: makeDb().DB };
});
const call = async (method, path, body, token = KEY) => {
  const res = await worker.fetch(new Request("https://x" + path, {
    method, headers: token ? { authorization: `Bearer ${token}` } : {},
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  }), env);
  return { status: res.status, body: await res.json() };
};
const task = (id, name = "Úkol", goal = 1) => ({ id, type: "task", name, goal });

test("seznam bez správného klíče vrací 401 a nic nezmění", async () => {
  for (const t of [null, "jiny"]) {
    assert.equal((await call("GET", "/list", undefined, t)).status, 401);
    assert.equal((await call("PUT", "/list", { version: 0, items: [task("a")] }, t)).status, 401);
  }
  assert.equal((await call("GET", "/list?since=9")).body.version, 0);
});
test("nový server uloží obecný seznam v jazyce toho, kdo si o něj řekne první", async () => {
  // První verze hodinek posílá jen since a nic nezakládá.
  assert.equal((await call("GET", "/list?since=0")).body.version, 0);
  const de = (await call("GET", "/list?since=-1&lang=de")).body;
  assert.equal(de.version, 1);
  assert.equal(de.items[0].name, "Vitamine");
  assert.deepEqual((await call("GET", "/list?since=-1&lang=fr")).body, de);
  assert.deepEqual((await call("GET", "/list?since=1&lang=fr")).body, { version: 1 });
  assert.equal((await call("PUT", "/list", { version: 1, items: de.items })).status, 200);
});
test("uložení, verze a zastaralá úprava", async () => {
  assert.equal((await call("PUT", "/list", { version: 4, items: [task("x")] })).status, 409);
  const a = await call("PUT", "/list", { version: 0, items: [task("a", "  První ")] });
  assert.equal(a.body.version, 1);
  assert.equal(a.body.items[0].name, "První");
  assert.equal((await call("PUT", "/list", { version: 0, items: [task("b")] })).status, 409);
  assert.equal((await call("PUT", "/list", { version: 5, items: [task("b")] })).status, 409);
  assert.equal((await call("GET", "/list")).body.items[0].id, "a");
  assert.equal((await call("PUT", "/list", { version: 1, items: [task("b")] })).body.version, 2);
});
test("since vrací jen verzi, když se nic nezměnilo", async () => {
  await call("PUT", "/list", { version: 0, items: [task("a")] });
  assert.deepEqual((await call("GET", "/list?since=1")).body, { version: 1 });
  assert.equal((await call("GET", "/list?since=0")).body.items.length, 1);
});
test("neplatné seznamy vrací 400 a vysvětlí proč", async () => {
  const scale = { id: "s", type: "scale", name: "Š", min: 1, max: 5, start: 3 };
  const note = { id: "n", type: "note", name: "P", prefix: "", texts: ["x"] };
  const bad = [
    [], "x", null, [null], [task("a"), task("a")], [task("A!")], [task("a", " ")], [task("a", "x".repeat(41))],
    [task("a", "x\ny")], [task("a", "x", 0)], [task("a", "x", 10)], [task("a", "x", 1.5)], [task("a", "x", "2")],
    [{ ...scale, max: 1 }], [{ ...scale, max: 11 }], [{ ...scale, start: 6 }], [{ ...scale, min: -1 }],
    [{ ...note, texts: [] }], [{ ...note, texts: [""] }], [{ ...note, texts: Array(13).fill("x") }],
    [{ ...task("a"), type: "jiny" }], Array.from({ length: 21 }, (_, i) => task("a" + i)),
    Array.from({ length: 20 }, (_, i) => ({ ...note, id: "n" + i, texts: Array(12).fill("ž".repeat(40)) })),
  ];
  for (const items of bad) {
    const r = await call("PUT", "/list", { version: 0, items });
    assert.ok([400, 413].includes(r.status), JSON.stringify(items).slice(0, 80));
    assert.ok(r.body.message.endsWith("."));
  }
  assert.equal((await call("PUT", "/list", "{")).status, 400);
  assert.equal((await call("PUT", "/list", { items: [task("a")] })).status, 400);
  assert.equal((await call("PUT", "/list", "x".repeat(16_001))).status, 413);
  assert.equal((await call("GET", "/list?since=9")).body.version, 0);
});
test("neznámá pole se neukládají", async () => {
  const r = await call("PUT", "/list", { version: 0, items: [{ ...task("a"), navic: "x" }] });
  assert.deepEqual(r.body.items[0], task("a"));
});
test("stránka je veřejná, bez dat a s přísným CSP", async () => {
  for (const path of ["/", "/app.js", "/app.css"]) {
    const r = await worker.fetch(new Request("https://x" + path), env);
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-security-policy"), /^default-src 'none'/);
    assert.doesNotMatch(r.headers.get("content-security-policy"), /unsafe/);
    assert.doesNotMatch(await r.text(), /innerHTML/i);
  }
  assert.equal((await call("POST", "/", {}, null)).status, 401);
});
test("úprava seznamu se nedotkne záznamů", async () => {
  await call("POST", "/events", { events: [{ id: "a", at: "2026-12-22 07:42", text: "✅ Test" }] });
  await call("PUT", "/list", { version: 0, items: [task("a")] });
  assert.equal((await call("GET", "/pending")).body.count, 1);
});
