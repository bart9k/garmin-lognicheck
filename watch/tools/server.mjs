// Místní zkušební server pro simulátor. Používá skutečný kód serveru z ../../server,
// databáze je jen v paměti. Nikdy se nepřipojuje k ostrému serveru.
//   POST /_cmd?c=select   povel pro simulátor     GET /_cmd  vyzvedne ho aplikace
//   POST /_mode?m=ok|off|ztrata|spatny   off = chyba 503, ztrata = uloží, ale odpoví chybou
//   GET  /_log            všechny uložené záznamy
import { createServer } from "node:http";
import { makeDb } from "./d1.mjs";
import worker from "../../server/src/index.js";

const { db, DB } = makeDb();
const env = { API_TOKEN: "test-key-0123456789", DB };
const cmds = [];
let mode = "ok", posts = 0, state = "";

createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const url = new URL(req.url, "http://localhost");
  const send = (status, body) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  if (url.pathname === "/_cmd") {
    if (req.method === "POST") { cmds.push(url.searchParams.get("c")); return send(200, {}); }
    state = url.searchParams.get("s") ?? state; return send(200, { cmd: cmds.shift() ?? "" });
  }
  if (url.pathname === "/_state") return send(200, { state, ceka: cmds.length });
  if (url.pathname === "/_mode") { mode = url.searchParams.get("m"); return send(200, { mode }); }
  if (url.pathname === "/_log") return send(200, { posts, events: db.prepare("SELECT seq, id, at, text FROM events ORDER BY seq").all() });
  if (url.pathname === "/events") posts++;
  if (mode === "off") return send(503, { error: "off" });
  const r = await worker.fetch(new Request("http://localhost" + req.url, {
    method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined,
  }), env);
  const text = await r.text();
  if (mode === "spatny" && url.pathname === "/list") return send(200, { version: 99, items: [{ id: "x" }] });
  if (mode === "ztrata") return send(503, { error: "ztrata" });
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(text);
}).listen(Number(process.env.PORT ?? 8799), "127.0.0.1");
