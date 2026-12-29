// Prostředník mezi hodinkami a iOS zkratkou.
//   POST /events   hodinky pošlou {"events":[{"id","at","text"}]}
//   GET  /pending  zkratka dostane {"count","cursor","text"}
//   POST /ack      zkratka po zápisu do souboru potvrdí {"cursor"}
//   GET  /list     seznam položek {"version","items"}, s ?since=verze jen {"version"}, když se nezměnil
//   PUT  /list     stránka uloží {"version","items"}, version = verze, ze které úprava vychází
//   GET  /history  historie po dnech {"count","days","next"}, další stránka je ?before=next, filtr ?type=task|scale|note&name=
//   POST /history/record  přidá ruční záznam {"key","item","at","value","text"}
//   PUT  /history/record  opraví {"seq","at","value"}, DELETE /history/record?seq= smaže záznam i s jeho vrácením
//   GET  /names    položky v historii a jejich dřívější názvy, POST {"type","name","id"} spojí, DELETE ?type=&name= oddělí
//   GET  /history/export  celá historie jako text
//   GET  /stats    přehled po dnech {"first","tasks","scales","days"}, období je ?from=den&to=den
//   DELETE /history       smaže celou historii, frontu a seznam ne
//   GET  /         stránka pro úpravu seznamu a historii (bez dat a bez klíče)
import { MAX_BODY, checkItems, readList, writeList } from "./list.js";
import { addRecord, allHistory, deleteHistory, deleteRecord, editRecord, readHistory, store } from "./history.js";
import { joinName, readNames, rememberNames, splitName } from "./names.js";
import { readStats, validRange } from "./stats.js";
import { LANGS, pickLang, translate } from "./jazyk.js";
import { page } from "./page.js";

const MAX_EVENTS = 50;
const KEEP_IDS_DAYS = 30;
const MIN_KEY = 16;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

async function sameToken(given, expected) {
  const hash = async (s) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([hash(given), hash(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

const isEvent = (e) =>
  e && typeof e.id === "string" && e.id.length > 0 && e.id.length <= 64 &&
  typeof e.at === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(e.at) &&
  typeof e.text === "string" && e.text.length > 0 && e.text.length <= 200 &&
  !/[\r\n]/.test(e.text);

// Řádek má stejný tvar jako zkratka „Poznámka do Inboxu“: "- 22.12.2026, 07:42: ✅ Vitamíny".
// V databázi zůstává čas tak, jak ho poslaly hodinky ("2026-12-22 07:42").
const line = ({ at, text }) => {
  const [y, m, d] = at.slice(0, 10).split("-");
  return `- ${d}.${m}.${y}, ${at.slice(11)}: ${text}`;
};

export default {
  async fetch(request, env) {
    const lang = pickLang(request.headers.get("accept-language"));
    const say = (key, values) => translate(lang, key, values);
    const asset = request.method === "GET" && page(new URL(request.url).pathname, lang);
    if (asset) return asset;

    // Krátký klíč by šel uhodnout a server je na veřejné adrese.
    if ((env.API_TOKEN ?? "").length < MIN_KEY) return json({ error: "weak key", message: say("eWeakKey") }, 503);

    const auth = request.headers.get("authorization") ?? "";
    if (!(await sameToken(auth, `Bearer ${env.API_TOKEN}`))) {
      return json({ error: "unauthorized" }, 401);
    }
    const refused = ({ message, values, status }) =>
      json({ error: "refused", message: say(message, values?.what ? { ...values, what: say(values.what) } : values) }, status);
    const route = `${request.method} ${new URL(request.url).pathname}`;

    if (route === "GET /pending") {
      const { results } = await env.DB.prepare(
        "SELECT seq, at, text FROM events WHERE text IS NOT NULL ORDER BY seq LIMIT 500",
      ).all();
      return json({
        count: results.length,
        cursor: results.length ? results[results.length - 1].seq : 0,
        text: results.map(line).join("\n"),
      });
    }

    if (route === "GET /list") {
      const query = new URL(request.url).searchParams, since = query.get("since"), wanted = query.get("lang");
      // První verze hodinek jazyk neposílá, stránka se pozná podle prohlížeče.
      const list = await readList(env.DB, LANGS.includes(wanted) ? wanted : since === null ? lang : undefined);
      return json(since === String(list.version) ? { version: list.version } : list);
    }

    if (route === "PUT /list") {
      const raw = await request.text();
      if (raw.length > MAX_BODY) return json({ error: "too large", message: say("eTooLarge") }, 413);
      let input;
      try {
        input = JSON.parse(raw);
      } catch {
        return json({ error: "invalid json", message: say("eInvalid") }, 400);
      }
      if (!Number.isInteger(input?.version) || input.version < 0)
        return json({ error: "invalid version", message: say("eNoVersion") }, 400);
      const checked = checkItems(input.items, say);
      if (checked.error) return json({ error: "invalid items", message: checked.error }, 400);
      // Dosavadní názvy se zapamatují předem, přejmenovaná položka tak o starší záznamy nepřijde.
      const before = await readList(env.DB);
      if (before.version === input.version) await rememberNames(env.DB, before.items);
      const version = await writeList(env.DB, input.version, checked.items);
      if (version === null)
        return json({ error: "stale", message: say("eStale") }, 409);
      return json({ version, items: checked.items });
    }

    if (route === "GET /history") {
      const query = new URL(request.url).searchParams;
      const before = query.get("before") ?? undefined, type = query.get("type"), name = query.get("name");
      if (before !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(before)) return json({ error: "invalid before" }, 400);
      if (type !== null && type !== "note" && !(["task", "scale"].includes(type) && name)) return json({ error: "invalid filter" }, 400);
      return json(await readHistory(env.DB, before, type && { type, name }));
    }

    if (route === "GET /history/export") {
      const rows = await allHistory(env.DB);
      return new Response(rows.map((r) => line(r) + "\n").join(""), {
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      });
    }

    if (route === "GET /stats") {
      const query = new URL(request.url).searchParams;
      const from = query.get("from"), to = query.get("to");
      if (!validRange(from, to)) return json({ error: "invalid range" }, 400);
      return json(await readStats(env.DB, (await readList(env.DB)).items, from, to));
    }

    if (route === "GET /names") return json(await readNames(env.DB));
    if (route === "DELETE /names") {
      const query = new URL(request.url).searchParams;
      const done = await splitName(env.DB, query.get("type") ?? "", query.get("name") ?? "");
      return done ? json({ ok: true }) : json({ error: "not found", message: say("eNotJoined") }, 404);
    }
    if (route === "DELETE /history/record") {
      const done = await deleteRecord(env.DB, Number(new URL(request.url).searchParams.get("seq")));
      return done.message ? refused(done) : json({ ok: true });
    }

    if (route === "DELETE /history") return json({ deleted: await deleteHistory(env.DB) });

    if (!["POST /events", "POST /ack", "POST /names", "POST /history/record", "PUT /history/record"].includes(route)) return json({ error: "not found" }, 404);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "invalid json" }, 400);
    }

    if (route === "POST /names") {
      const done = await joinName(env.DB, body ?? {});
      return done ? json({ ok: true }) : json({ error: "refused", message: say("eJoin") }, 409);
    }
    if (route.endsWith(" /history/record")) {
      const done = await (request.method === "POST" ? addRecord : editRecord)(env.DB, body ?? {});
      return done.message ? refused(done) : json({ ok: true, text: done.text });
    }

    if (route === "POST /events") {
      const events = body?.events;
      if (!Array.isArray(events) || !events.length || events.length > MAX_EVENTS || !events.every(isEvent)) {
        return json({ error: "invalid events" }, 400);
      }
      // Opakované odeslání téhož ID se ignoruje, i když už je záznam vyzvednutý.
      // Do fronty i do historie se zapíše v jedné transakci.
      await env.DB.batch(events.flatMap((e) => store(env.DB, e)));
      return json({ ok: true });
    }

    // Zkratky posílají číslo občas jako text.
    const cursor = Number(body?.cursor);
    if (!Number.isInteger(cursor) || cursor < 1) return json({ error: "invalid cursor" }, 400);
    await env.DB.batch([
      // Obsah se smaže, ID zůstane kvůli ochraně před duplicitou.
      env.DB.prepare("UPDATE events SET text = NULL WHERE seq <= ?").bind(cursor),
      env.DB.prepare("DELETE FROM events WHERE text IS NULL AND created < datetime('now', ?)")
        .bind(`-${KEEP_IDS_DAYS} days`),
    ]);
    return json({ ok: true });
  },
};
