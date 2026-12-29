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
    method, headers: { authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  }), env);
  return { status: res.status, body: await res.json() };
};
const ev = (id, text = "✅ Test") => ({ id, at: "2026-12-22 07:42", text });

test("bez správného klíče vrací 401", async () => {
  assert.equal((await call("GET", "/pending", undefined, "jiny")).status, 401);
  env.API_TOKEN = undefined;
  assert.equal((await call("GET", "/pending", undefined, "undefined")).status, 503);
  env.API_TOKEN = "kratky";
  assert.equal((await call("GET", "/pending", undefined, "kratky")).status, 503);
});
test("záznam projde celou cestou", async () => {
  assert.equal((await call("POST", "/events", { events: [ev("a"), ev("b", "📊 Energie: 2/5")] })).status, 200);
  const p = (await call("GET", "/pending")).body;
  assert.equal(p.count, 2);
  assert.equal(p.text, "- 22.12.2026, 07:42: ✅ Test\n- 22.12.2026, 07:42: 📊 Energie: 2/5");
  assert.equal((await call("POST", "/ack", { cursor: String(p.cursor) })).status, 200);
  assert.equal((await call("GET", "/pending")).body.count, 0);
});
test("bez potvrzení se záznam neztratí", async () => {
  await call("POST", "/events", { events: [ev("a")] });
  await call("GET", "/pending");
  assert.equal((await call("GET", "/pending")).body.count, 1);
});
test("opakované odeslání nevytvoří duplicitu ani po vyzvednutí", async () => {
  await call("POST", "/events", { events: [ev("a")] });
  await call("POST", "/events", { events: [ev("a")] });
  const p = (await call("GET", "/pending")).body;
  assert.equal(p.count, 1);
  await call("POST", "/ack", { cursor: p.cursor });
  await call("POST", "/events", { events: [ev("a")] });
  assert.equal((await call("GET", "/pending")).body.count, 0);
});
test("záznam došlý mezi stažením a potvrzením zůstane", async () => {
  await call("POST", "/events", { events: [ev("a")] });
  const p = (await call("GET", "/pending")).body;
  await call("POST", "/events", { events: [ev("b")] });
  await call("POST", "/ack", { cursor: p.cursor });
  assert.equal((await call("GET", "/pending")).body.count, 1);
});
test("neplatné vstupy vrací 400", async () => {
  for (const b of ["{", "null", { events: [] }, { events: [ev("a", "x\ny")] }, { events: [null] }])
    assert.equal((await call("POST", "/events", b)).status, 400);
  assert.equal((await call("POST", "/ack", { cursor: "" })).status, 400);
});

test("datum má tvar inboxu, den i měsíc s nulou", async () => {
  await call("POST", "/events", { events: [{ id: "a", at: "2027-01-03 09:05", text: "📝 Deník: bez potíží" }] });
  assert.equal((await call("GET", "/pending")).body.text, "- 03.01.2027, 09:05: 📝 Deník: bez potíží");
});
