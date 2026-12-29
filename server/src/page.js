import { LANGS, TEXTS, translate } from "./jazyk.js";

// Stránka pro úpravu seznamu, historii a přehled. Sama nenese žádná data ani klíč, vše si načte z /list, /history, /names a /stats.
// Názvy a záznamy se vkládají jen přes textContent a value, nikdy jako HTML.
const HTML = `<!doctype html>
<html lang="{{lang}}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="noindex">
<title>Lognicheck</title>
<link rel="stylesheet" href="/app.css">
</head>
<body>
<header><h1>Lognicheck</h1><button id="forget" class="plain" hidden>{{forget}}</button></header>
<nav id="tabs" hidden><button id="tab-editor">{{list}}</button><button id="tab-history">{{history}}</button><button id="tab-stats">{{overview}}</button></nav>
<main>
<form id="login" hidden>
<label for="key">{{key}}</label>
<input id="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required>
<p class="hint">{{keyHint}}</p>
<button class="main">{{open}}</button>
</form>
<div id="editor" hidden>
<ul id="items"></ul>
<div class="add"><button data-add="task">{{addTask}}</button><button data-add="scale">{{addScale}}</button><button data-add="note">{{addNotes}}</button></div>
<p class="hint">{{watchHint}}</p>
</div>
<div id="history" hidden>
<div class="filter"><select id="filter" aria-label="{{filterLabel}}"></select><button id="add">{{addRecord}}</button></div>
<div id="joined"></div>
<div id="new"></div>
<div id="days"></div>
<button id="more" class="wide" hidden>{{older}}</button>
<div id="tools" class="tools" hidden><button id="download">{{download}}</button><button id="wipe" class="danger">{{wipe}}</button></div>
</div>
<div id="stats" hidden>
<div id="ranges" role="group" aria-label="{{period}}"><button data-range="7">{{days7}}</button><button data-range="30">{{days30}}</button><button data-range="90">{{days90}}</button></div>
<div id="charts"></div>
</div>
<p id="message" role="status" aria-live="polite"></p>
<button id="reload" hidden>{{reload}}</button>
</main>
<footer id="bar" hidden><span id="state" role="status" aria-live="polite"></span><button id="save" class="main">{{save}}</button></footer>
<script src="/text/{{lang}}.js" defer></script>
<script src="/app.js" defer></script>
</body>
</html>`;

const CSS = `
:root { --bg:#f4f5f7; --card:#fff; --text:#15181d; --muted:#5b6370; --line:#d5d9e0; --accent:#0b6b3a; --on:#fff; --bad:#b3261e; --grid:#e7e9ed; --mark:#257de0; --level1:#84b9f3; --level2:#338ced; --level3:#1757ac; }
@media (prefers-color-scheme: dark) { :root { --bg:#101216; --card:#1b1f26; --text:#eef0f3; --muted:#a3abb8; --line:#353b46; --accent:#4cc88a; --on:#06210f; --bad:#ff8a80; --grid:#2c323c; --mark:#338ced; --level1:#1757ac; --level2:#338ced; --level3:#9dc8f7; } }
* { box-sizing:border-box; }
[hidden] { display:none !important; }
body { margin:0; background:var(--bg); color:var(--text); font:17px/1.4 system-ui,sans-serif; }
header, main, footer { padding-left:max(16px,env(safe-area-inset-left)); padding-right:max(16px,env(safe-area-inset-right)); }
header { display:flex; align-items:center; justify-content:space-between; gap:12px; padding-top:12px; max-width:640px; margin:auto; }
h1 { font-size:22px; margin:0; }
main { max-width:640px; margin:auto; padding-top:12px; padding-bottom:120px; }
button, input, select { font:inherit; color:inherit; min-height:44px; border-radius:10px; border:1px solid var(--line); background:var(--card); }
button { padding:0 14px; cursor:pointer; touch-action:manipulation; }
button:disabled { opacity:.45; cursor:default; }
button:focus-visible, input:focus-visible, select:focus-visible { outline:3px solid var(--accent); outline-offset:1px; }
input, select { width:100%; min-width:0; padding:0 12px; color:var(--text); }
.plain { border:0; background:none; color:var(--muted); padding:0 4px; }
.main { background:var(--accent); border-color:var(--accent); color:var(--on); font-weight:600; }
.danger { color:var(--bad); }
.hint { color:var(--muted); font-size:15px; margin:8px 0 16px; }
label, .label { display:block; font-size:15px; color:var(--muted); margin:14px 0 4px; }
#login .main { width:100%; }
ul { list-style:none; margin:0; padding:0; }
#items > li { background:var(--card); border:1px solid var(--line); border-radius:14px; margin-bottom:10px; }
.row { display:flex; align-items:center; gap:4px; padding:6px; }
.open { flex:1; min-width:0; text-align:left; border:0; background:none; padding:6px 8px; min-height:52px; }
.open b { display:block; overflow-wrap:anywhere; }
.open span { color:var(--muted); font-size:15px; }
.icon { width:44px; padding:0; flex:none; }
.body { padding:0 14px 14px; border-top:1px solid var(--line); }
.step { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:12px; }
.step div { display:flex; align-items:center; gap:6px; }
.step output { min-width:32px; text-align:center; font-weight:600; font-variant-numeric:tabular-nums; }
.texts li { display:flex; gap:6px; margin-bottom:6px; }
.body > .danger { margin-top:16px; width:100%; }
.add { display:grid; grid-template-columns:repeat(auto-fit,minmax(105px,1fr)); gap:8px; margin-top:14px; }
.add button { padding:0 6px; }
nav { display:grid; grid-template-columns:repeat(3,1fr); gap:4px; max-width:640px; margin:auto; padding:12px max(16px,env(safe-area-inset-right)) 0 max(16px,env(safe-area-inset-left)); }
nav button { color:var(--muted); }
nav button[aria-current] { color:var(--text); font-weight:600; border-color:var(--accent); box-shadow:inset 0 -3px var(--accent); }
h2 { font-size:17px; margin:20px 0 6px; }
h2:first-child { margin-top:4px; }
.records { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:4px 14px; }
.records li { display:flex; gap:12px; padding:8px 0; }
#days .records li { display:block; padding:0; }
.record { display:flex; gap:12px; width:100%; border:0; border-radius:0; background:none; padding:8px 0; text-align:left; }
.undone { color:var(--muted); }
.tag { margin-left:auto; flex:none; color:var(--muted); font-size:15px; }
.edit { padding:0 0 14px; }
.edit .pair, .edit .tools { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:0; }
.edit .tools { margin-top:14px; }
.edit .hint { margin:4px 0 10px; }
#new .card { padding-bottom:0; margin-bottom:16px; }
.filter { display:grid; grid-template-columns:1fr auto; gap:8px; margin-bottom:12px; }
.join { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; margin:0 0 12px; font-size:15px; }
.join span { min-width:0; overflow-wrap:anywhere; }
.join select { flex:1 1 160px; }
.records li + li { border-top:1px solid var(--line); }
.records time { color:var(--muted); font-variant-numeric:tabular-nums; flex:none; }
.records span { min-width:0; overflow-wrap:anywhere; }
.wide { width:100%; margin-top:14px; }
.tools { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:28px; }
#ranges { display:grid; grid-template-columns:repeat(3,1fr); gap:4px; margin-bottom:12px; }
#ranges button { color:var(--muted); }
#ranges button[aria-pressed=true] { color:var(--text); font-weight:600; border-color:var(--accent); }
#charts { transition:opacity .15s; }
#charts.loading { opacity:.5; }
.card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:14px; margin-bottom:12px; }
.card h2 { margin:0; }
.card .hint { margin:2px 0 10px; }
.card svg { display:block; width:100%; touch-action:pan-y; cursor:pointer; }
.card svg text { fill:var(--muted); font-size:12px; font-variant-numeric:tabular-nums; }
.legend { display:flex; flex-wrap:wrap; gap:4px 16px; margin:8px 0 0; color:var(--muted); font-size:14px; }
.legend svg { display:inline-block; width:18px; height:12px; margin-right:6px; vertical-align:-1px; cursor:default; }
.grid { stroke:var(--grid); }
.selected { fill:var(--grid); opacity:.55; }
.range { fill:var(--mark); opacity:.28; }
.line { stroke:var(--mark); stroke-width:2; fill:none; stroke-linecap:round; stroke-linejoin:round; }
.dot { fill:var(--mark); stroke:var(--card); stroke-width:2; }
.level0 { fill:var(--grid); } .level1 { fill:var(--level1); } .level2 { fill:var(--level2); } .level3 { fill:var(--level3); }
.outline { fill:none; stroke:var(--text); stroke-width:1.5; }
.task { margin-top:12px; }
.task p { display:flex; justify-content:space-between; gap:12px; margin:0 0 4px; font-size:15px; }
.task span:first-child { min-width:0; overflow-wrap:anywhere; }
.task span:last-child { flex:none; color:var(--muted); font-variant-numeric:tabular-nums; }
.pick { display:flex; align-items:center; justify-content:space-between; gap:8px; }
.pick h2 { text-align:center; }
#picked .records { border:0; padding:0; margin-top:8px; }
.scroll { overflow-x:auto; margin-top:10px; }
summary { cursor:pointer; padding:10px 0; color:var(--muted); }
table { border-collapse:collapse; font-size:14px; font-variant-numeric:tabular-nums; }
th, td { text-align:left; vertical-align:bottom; padding:6px 14px 6px 0; border-bottom:1px solid var(--line); }
th { color:var(--muted); font-weight:500; min-width:70px; }
td:first-child { white-space:nowrap; }
#message { overflow-wrap:anywhere; }
#history:not([hidden]) ~ #message:not(:empty) { position:sticky; bottom:calc(76px + env(safe-area-inset-bottom)); background:var(--card); border:1px solid var(--line); border-radius:10px; padding:10px 14px; }
.bad { color:var(--bad); }
footer { position:fixed; left:0; right:0; bottom:0; display:flex; align-items:center; justify-content:space-between; gap:12px; background:var(--card); border-top:1px solid var(--line); padding-top:10px; padding-bottom:max(10px,env(safe-area-inset-bottom)); }
footer .main { min-width:120px; }
`;

const JS = `"use strict";
(function () {
  var STORE = "checklist-key";
  var LANG = document.documentElement.lang;
  // Datum a čísla podle země uživatele, když mluví jazykem stránky.
  var LOCALE = navigator.language.slice(0, 2) === LANG ? navigator.language : LANG;
  function tr(key, values) { return LOGNICHECK_TEXT[key].replace(/\\{(\\w+)\\}/g, function (all, name) { return values[name]; }); }
  var $ = function (id) { return document.getElementById(id); };
  var key = localStorage.getItem(STORE) || "";
  var version = 0, items = [], openId = null, dirty = false, busy = false, count = 0;
  var historyNames = [], historyDays = [], historyNext = null, historyRun = 0, filter = "", openSeq = null, adding = null;
  var range = 30, stats = null, picked = 0, statsRun = 0;

  function el(tag, props, children) {
    var e = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === "label") e.setAttribute("aria-label", props[k]); else e[k] = props[k];
    });
    (children || []).forEach(function (c) { e.append(c); });
    return e;
  }
  function button(text, onclick, className, label) {
    var b = el("button", { type: "button", textContent: text, onclick: onclick, className: className || "" });
    if (label) b.setAttribute("aria-label", label);
    return b;
  }
  function message(text, bad) { $("message").textContent = text || ""; $("message").className = bad ? "bad" : ""; }
  function state(text, bad) { $("state").textContent = text || ""; $("state").className = bad ? "bad" : ""; $("save").disabled = busy || !dirty; }
  function changed() { dirty = true; message(""); state(tr("unsavedList")); }

  function show(what) {
    $("login").hidden = what !== "login";
    $("tabs").hidden = what === "login";
    $("editor").hidden = what !== "editor";
    // Neuložený seznam připomíná lišta i v ostatních záložkách, jinak vypadají změny jako uložené.
    $("bar").hidden = what === "login" || (what !== "editor" && !dirty);
    $("history").hidden = what !== "history";
    $("stats").hidden = what !== "stats";
    ["editor", "history", "stats"].forEach(function (t) {
      if (t === what) $("tab-" + t).setAttribute("aria-current", "page"); else $("tab-" + t).removeAttribute("aria-current");
    });
    $("forget").hidden = !key;
    $("reload").hidden = true;
  }
  function call(method, path, body) {
    var options = { method: method, headers: { authorization: "Bearer " + key }, cache: "no-store" };
    if (body) { options.headers["content-type"] = "application/json"; options.body = JSON.stringify(body); }
    return fetch(path, options).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) { return { status: r.status, data: data }; });
    });
  }
  function badKey() { forget(); message(tr("badKey"), true); }
  function forget() { key = ""; localStorage.removeItem(STORE); items = []; dirty = false; $("items").replaceChildren(); $("days").replaceChildren(); $("charts").replaceChildren(); stats = null; statsRun++; historyRun++; historyNames = []; historyDays = []; filter = ""; openSeq = adding = null; drawJoined(); drawNew(); show("login"); }

  function load() {
    message(tr("loading"));
    $("reload").hidden = true;
    return call("GET", "/list").then(function (r) {
      if (r.status === 401) return badKey();
      if (r.status === 503 && r.data.message) { forget(); return message(r.data.message, true); }
      if (r.status !== 200) throw new Error();
      localStorage.setItem(STORE, key);
      version = r.data.version; items = r.data.items; dirty = false; openId = null;
      show("editor"); message(""); state(tr("saved")); render();
    }).catch(function () {
      message(tr("listLoadFailed"), true);
      retry(load);
    });
  }
  function retry(action) { $("reload").onclick = action; $("reload").hidden = false; }

  // Historie. filter = "" (vše), "note" nebo "task:Název" a "scale:Název".
  function filterKey(n) { return n.type + ":" + n.name; }
  function filtered() { return historyNames.find(function (n) { return filterKey(n) === filter; }); }
  function filterQuery() {
    var n = filtered();
    return filter === "note" ? "&type=note" : n ? "&type=" + n.type + "&name=" + encodeURIComponent(n.name) : "";
  }
  // before = přidat starší dny pod ty zobrazené, jinak celé znovu od nejnovějšího až po den until
  function loadHistory(before, until, done) {
    var run = ++historyRun, days = [], total = 0;
    show("history"); message(tr("loading"));
    $("more").disabled = $("wipe").disabled = true;
    function get(path) {
      return call("GET", path).then(function (r) {
        if (run !== historyRun) throw "stop";
        if (r.status === 401) { badKey(); throw "stop"; }
        if (r.status !== 200) throw new Error();
        return r.data;
      });
    }
    function pages(from) {
      return get("/history?" + (from ? "before=" + from : "before=9999-12-31") + filterQuery()).then(function (d) {
        days = days.concat(d.days); total = d.count;
        return until && d.next && d.next > until ? pages(d.next) : d.next;
      });
    }
    var names = before ? Promise.resolve() : get("/names").then(function (list) {
      historyNames = list;
      if (filter !== "note" && !filtered()) filter = "";
    });
    return names.then(function () { return pages(before); }).then(function (next) {
      historyDays = before ? historyDays.concat(days) : days;
      historyNext = next; count = total;
      if (!before) { openSeq = null; drawFilter(); drawJoined(); drawNew(); }
      drawHistory();
      message(done || (historyDays.length ? "" : count ? tr("noItemRecords") : tr("historyEmpty")));
    }).catch(function (e) {
      if (e === "stop") return;
      message(tr("historyLoadFailed"), true);
      retry(function () { loadHistory(before, until); });
    }).then(function () { if (run === historyRun) $("more").disabled = $("wipe").disabled = false; });
  }
  // Uloží změnu a načte znovu stejný kus historie.
  function change(box, method, path, body, done) {
    box.inert = true; message(tr("saving"));
    call(method, path, body).then(function (r) {
      if (r.status === 401) return badKey();
      if (r.status !== 200) { box.inert = false; return message(r.data.message || tr("failed"), true); }
      if (box.id === "new") { adding = null; box.inert = false; }
      return loadHistory(null, historyDays.length ? historyDays[historyDays.length - 1].day : null, done);
    }).catch(function () { box.inert = false; message(tr("offline"), true); });
  }

  function option(text, value) { return el("option", { textContent: text, value: value }); }
  function drawFilter() {
    var groups = [[tr("list"), function (n) { return n.id !== null; }], [tr("offList"), function (n) { return n.id === null; }]].map(function (g) {
      var list = historyNames.filter(g[1]);
      if (!list.length) return null;
      var group = el("optgroup", {}, list.map(function (n) { return option(n.name, filterKey(n)); }));
      group.label = g[0];
      return group;
    }).filter(Boolean);
    $("filter").replaceChildren.apply($("filter"), [option(tr("allRecords"), "")].concat(groups, [option(tr("notes"), "note")]));
    $("filter").value = filter;
  }
  // Spojení dřívějšího názvu s položkou ze seznamu a jeho zrušení.
  function drawJoined() {
    var n = filtered(), box = $("joined");
    box.replaceChildren(); box.inert = false;
    if (!n) return;
    n.old.forEach(function (name) {
      box.append(el("div", { className: "join" }, [el("span", { textContent: tr("oldName", { name: name }) }), button(tr("split"), function () {
        if (confirm(tr("splitConfirm", { name: name, item: n.name }))) change(box, "DELETE", "/names?type=" + n.type + "&name=" + encodeURIComponent(name), null, tr("splitDone"));
      })]));
    });
    var targets = historyNames.filter(function (t) { return t.id !== null && t.type === n.type; });
    if (n.id !== null || !targets.length) return;
    var select = el("select", { label: tr("joinWithLabel") }, [option(tr("joinWith"), "")].concat(targets.map(function (t) { return option(t.name, t.id); })));
    var join = button(tr("join"), function () {
      var target = targets.find(function (t) { return t.id === select.value; });
      filter = filterKey(target);
      change(box, "POST", "/names", { type: n.type, name: n.name, id: target.id }, tr("joinDone"));
    });
    join.disabled = true;
    select.onchange = function () { join.disabled = !select.value; };
    box.append(el("div", { className: "join" }, [el("span", { textContent: tr("joinHint") }), select, join]));
  }

  function labeled(text, input) { return el("label", {}, [text, input]); }
  function dateTime(day, time) {
    var date = el("input", { type: "date", value: day, required: true }), clock = el("input", { type: "time", value: time, required: true });
    return { box: el("div", { className: "pair" }, [labeled(tr("day"), date), labeled(tr("time"), clock)]), at: function () { return date.value + " " + clock.value.slice(0, 5); } };
  }
  function values(min, max, value) {
    var select = el("select", {});
    for (var v = min; v <= max; v++) select.append(option(String(v), v));
    select.value = value;
    return select;
  }
  function recordForm(day, e) {
    if (e.undone || e.type === "undo") {
      return el("div", { className: "edit" }, [
        el("p", { className: "hint", textContent: e.undone ? tr("undoneHint") : tr("undoAloneHint") }),
        button(e.undone ? tr("deleteBoth") : tr("delete"), function () { remove(this.parentNode, e); }, "danger wide")]);
    }
    var when = dateTime(day, e.time), value = e.type === "scale" ? values(0, e.max, e.value) : null;
    var form = el("form", { className: "edit" }, [when.box]);
    if (value) form.append(labeled(tr("value"), value));
    form.append(el("div", { className: "tools" }, [button(tr("delete"), function () { remove(form, e); }, "danger"), el("button", { className: "main", textContent: tr("save") })]));
    form.onsubmit = function (event) {
      event.preventDefault();
      change(form, "PUT", "/history/record", { seq: e.seq, at: when.at(), value: value ? Number(value.value) : undefined }, tr("fixed"));
    };
    return form;
  }
  function remove(box, e) {
    if (confirm(tr(e.undone ? "deleteBothConfirm" : "deleteConfirm", { record: e.time + " " + e.text })))
      change(box, "DELETE", "/history/record?seq=" + e.seq, null, tr("deleted"));
  }
  function drawHistory() {
    $("days").replaceChildren();
    historyDays.forEach(function (d) {
      var p = d.day.split("-").map(Number);
      var title = new Date(p[0], p[1] - 1, p[2]).toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "numeric", year: "numeric" });
      $("days").append(el("h2", { textContent: title.charAt(0).toUpperCase() + title.slice(1) }),
        el("ul", { className: "records" }, d.records.map(function (e) {
          var row = el("button", { type: "button", className: "record" + (e.undone ? " undone" : ""), onclick: function () {
            openSeq = openSeq === e.seq ? null : e.seq; drawHistory();
            document.querySelector("[data-seq='" + e.seq + "']").focus();
          } }, [el("time", { textContent: e.time }), el("span", { textContent: e.text })]);
          row.dataset.seq = e.seq; row.setAttribute("aria-expanded", String(openSeq === e.seq));
          if (e.undone && e.type !== "undo") row.append(el("span", { className: "tag", textContent: tr("undone") }));
          return el("li", {}, openSeq === e.seq ? [row, recordForm(d.day, e)] : [row]);
        })));
    });
    $("tools").hidden = !count || !!filter;
    $("more").hidden = !historyNext; $("more").onclick = function () { loadHistory(historyNext); };
  }

  function drawNew() {
    var box = $("new");
    box.replaceChildren(); box.inert = false;
    $("add").setAttribute("aria-expanded", String(!!adding));
    if (!adding) return;
    var item = el("select", {}, adding.items.map(function (i) { return option(i.name, i.id); })), extra = el("div", {}), now = new Date(), read;
    var when = dateTime(iso(now), now.toTimeString().slice(0, 5));
    item.onchange = function () {
      var i = adding.items.find(function (x) { return x.id === item.value; });
      extra.replaceChildren(); read = function () { return {}; };
      if (i.type === "scale") { var v = values(i.min, i.max, i.start); extra.append(labeled(tr("value"), v)); read = function () { return { value: Number(v.value) }; }; }
      if (i.type === "note") { var t = el("input", { maxLength: 100, required: true }); extra.append(labeled(tr("text"), t)); read = function () { return { text: t.value }; }; }
    };
    var chosen = filtered();
    if (chosen && chosen.id !== null) item.value = chosen.id;
    item.onchange();
    var form = el("form", { className: "card" }, [el("h2", { textContent: tr("newRecord") }), el("div", { className: "edit" }, [labeled(tr("item"), item), when.box, extra,
      el("p", { className: "hint", textContent: tr("newHint") }),
      el("div", { className: "tools" }, [button(tr("cancel"), function () { adding = null; drawNew(); }), el("button", { className: "main", textContent: tr("add") })])])]);
    form.onsubmit = function (event) {
      event.preventDefault();
      change(box, "POST", "/history/record", Object.assign({ key: adding.key, item: item.value, at: when.at() }, read()), tr("added"));
    };
    box.append(form);
  }
  function openNew() {
    if (adding) { adding = null; return drawNew(); }
    $("add").disabled = true;
    call("GET", "/list").then(function (r) {
      if (r.status === 401) return badKey();
      if (r.status !== 200) throw new Error();
      message(""); adding = { items: r.data.items, key: Array.from(crypto.getRandomValues(new Uint8Array(12)), function (n) { return n.toString(16).padStart(2, "0"); }).join("") };
      drawNew();
    }).catch(function () { message(tr("listLoadFailed"), true); }).then(function () { $("add").disabled = false; });
  }
  // Přehled. Den začíná ve 3:00, stejně jako na serveru.
  function iso(date) { return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(function (n) { return String(n).padStart(2, "0"); }).join("-"); }
  function shift(day, n) { var p = day.split("-").map(Number); return iso(new Date(p[0], p[1] - 1, p[2] + n)); }
  function short(day) { var p = day.split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString(LOCALE, { day: "numeric", month: "numeric" }); }
  function decimal(n) { return n.toLocaleString(LOCALE, { maximumFractionDigits: 1 }); }
  function mean(values) { return values.reduce(function (a, b) { return a + b; }, 0) / values.length; }
  function low(values) { return Math.min.apply(null, values); }
  function high(values) { return Math.max.apply(null, values); }
  function span(values) { return low(values) === high(values) ? String(low(values)) : low(values) + "–" + high(values); }
  function svg(tag, attributes, children) {
    var e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.keys(attributes || {}).forEach(function (k) { e.setAttribute(k, attributes[k]); });
    (children || []).forEach(function (c) { e.append(c); });
    return e;
  }

  function loadStats() {
    var run = ++statsRun;
    show("stats"); message(stats ? "" : tr("loading"));
    document.querySelectorAll("[data-range]").forEach(function (b) { b.setAttribute("aria-pressed", String(Number(b.dataset.range) === range)); });
    $("charts").className = "loading";
    var to = iso(new Date(Date.now() - 3 * 3600000)), from = shift(to, 1 - range), weekly = range > 31;
    return call("GET", "/stats?from=" + from + "&to=" + to).then(function (r) {
      if (run !== statsRun) return;
      if (r.status === 401) return badKey();
      if (r.status !== 200) throw new Error();
      stats = null; $("charts").replaceChildren();
      if (!r.data.days.length) return message(r.data.first ? tr("noRecordsRange") : tr("statsEmpty"));
      message("");
      if (r.data.first > from) from = r.data.first;
      stats = r.data; stats.columns = columns(stats, from, to, weekly); stats.weekly = weekly;
      picked = stats.columns.length - 1;
      while (picked > 0 && !stats.columns[picked].records.length) picked--;
      drawStats();
    }).catch(function () {
      if (run !== statsRun) return;
      stats = null; $("charts").replaceChildren();
      message(tr("statsLoadFailed"), true);
      retry(loadStats);
    }).then(function () { if (run === statsRun) $("charts").className = ""; });
  }
  // Sloupec grafu = den, u delšího období 7 dní počítaných zpět ode dneška.
  function columns(data, from, to, weekly) {
    var byDay = {}, list = [];
    data.days.forEach(function (d) { byDay[d.day] = d; });
    for (var end = to; end >= from; end = shift(end, weekly ? -7 : -1)) {
      var start = weekly ? shift(end, -6) : end;
      if (start < from) start = from;
      var c = { start: start, end: end, scales: {}, tasks: {}, records: [] };
      for (var day = start; day <= end; day = shift(day, 1)) {
        var d = byDay[day];
        data.scales.forEach(function (s) { c.scales[s.name] = (c.scales[s.name] || []).concat(d && d.scales[s.name] || []); });
        data.tasks.forEach(function (t) {
          var sum = c.tasks[t.name] || (c.tasks[t.name] = { count: 0, done: 0, goal: 0 }), one = d && d.tasks[t.name];
          var goal = one ? one.goal : t.goal, n = one ? one.count : 0;
          sum.count += n; sum.done += Math.min(n, goal); sum.goal += goal;
        });
        if (d) c.records = c.records.concat(d.records);
      }
      list.unshift(c);
    }
    return list;
  }
  function columnName(c) { return c.start === c.end ? short(c.start) : short(c.start) + " – " + short(c.end); }

  function pick(i) {
    if (i === picked || i < 0 || i >= stats.columns.length) return;
    picked = i; drawStats();
  }
  // Ťuknutí nebo tažení vybere sloupec, na počítači stačí přejet myší.
  function pickable(chart, left, step) {
    var handler = function (event) {
      if (event.type === "pointermove" && event.pointerType !== "mouse") return;
      var x = event.clientX - chart.getBoundingClientRect().left - left;
      pick(Math.max(0, Math.min(stats.columns.length - 1, Math.floor(x / step))));
    };
    chart.addEventListener("pointermove", handler); chart.addEventListener("click", handler);
    return chart;
  }
  function axis(chart, left, step, y) {
    var every = Math.ceil((step < 40 ? 64 : 46) / step), n = stats.columns.length;
    stats.columns.forEach(function (c, i) {
      if ((n - 1 - i) % every) return;
      var x = left + step * (i + .5), edge = x + 20 > left + step * n;
      var label = svg("text", { x: edge ? left + step * n : x, y: y, "text-anchor": edge ? "end" : "middle" });
      label.textContent = short(c.start); chart.append(label);
    });
  }

  var LEFT = 18;
  function scaleCard(s, width) {
    var all = [], step = (width - LEFT) / stats.columns.length, top = 8, height = 130, path = "", open = false;
    stats.columns.forEach(function (c) { all = all.concat(c.scales[s.name]); });
    if (!all.length) return null;
    var y = function (v) { return top + height * (s.max - v) / (s.max - s.min); };
    var chart = svg("svg", { viewBox: "0 0 " + width + " " + (height + 32), height: height + 32, role: "img", "aria-label": tr("scaleAria", { name: s.name, mean: decimal(mean(all)) }) });
    chart.append(svg("rect", { class: "selected", x: LEFT + step * picked, y: 0, width: step, height: height + top * 2, rx: 4 }));
    for (var v = s.min; v <= s.max; v++) {
      var tick = svg("text", { x: 0, y: y(v) + 4 }); tick.textContent = v;
      chart.append(svg("line", { class: "grid", x1: LEFT, x2: width, y1: y(v), y2: y(v) }), tick);
    }
    var bar = Math.min(18, step * .6), dots = [];
    stats.columns.forEach(function (c, i) {
      var values = c.scales[s.name], x = LEFT + step * (i + .5);
      if (!values.length) { open = false; return; }
      if (low(values) !== high(values)) chart.append(svg("rect", { class: "range", x: x - bar / 2, y: y(high(values)), width: bar, height: y(low(values)) - y(high(values)), rx: Math.min(4, bar / 2) }));
      path += (open ? "L" : "M") + x + " " + y(mean(values)); open = true;
      dots.push(svg("circle", { class: "dot", cx: x, cy: y(mean(values)), r: step < 12 ? 4 : 5 }));
    });
    chart.append(svg("path", { class: "line", d: path }));
    dots.forEach(function (d) { chart.append(d); });
    axis(chart, LEFT, step, height + 30);
    var now = stats.columns[picked].scales[s.name];
    return el("section", { className: "card" }, [
      el("h2", { textContent: s.name }),
      el("p", { className: "hint", textContent: tr("scaleSummary", { mean: decimal(mean(all)), high: high(all), max: s.max }) }),
      pickable(chart, LEFT, step),
      el("p", { className: "legend" }, [
        el("span", {}, [svg("svg", { viewBox: "0 0 18 12", "aria-hidden": "true" }, [svg("path", { class: "line", d: "M1 6H17" }), svg("circle", { class: "dot", cx: 9, cy: 6, r: 5 })]), tr("mean")]),
        el("span", {}, [svg("svg", { viewBox: "0 0 18 12", "aria-hidden": "true" }, [svg("rect", { class: "range", x: 4, y: 0, width: 10, height: 12, rx: 3 })]), tr("lowHigh")])]),
      el("p", { className: "legend", textContent: columnName(stats.columns[picked]) + ": " + (now.length ? tr("measured", { mean: decimal(mean(now)), span: span(now), count: now.length }) : tr("notMeasured")) })
    ]);
  }

  function level(t) { return !t.done ? 0 : t.done >= t.goal ? 3 : t.done * 2 < t.goal ? 1 : 2; }
  function tasksCard(width) {
    if (!stats.tasks.length) return null;
    var step = width / stats.columns.length, gap = step < 8 ? 1 : 2;
    var card = el("section", { className: "card" }, [el("h2", { textContent: tr("tasks") }),
      el("p", { className: "hint", textContent: tr("tasksHint", { day: columnName(stats.columns[picked]) }) })]);
    stats.tasks.forEach(function (t, row) {
      var last = row === stats.tasks.length - 1, now = stats.columns[picked].tasks[t.name];
      var total = stats.columns.reduce(function (a, c) { return a + c.tasks[t.name].count; }, 0);
      var chart = svg("svg", { viewBox: "0 0 " + width + " " + (last ? 46 : 26), height: last ? 46 : 26, role: "img", "aria-label": tr("taskAria", { name: t.name, total: total }) });
      stats.columns.forEach(function (c, i) {
        var box = { x: step * i + gap / 2, y: 1, width: step - gap, height: 24, rx: Math.min(4, step / 4) };
        chart.append(svg("rect", Object.assign({ class: "level" + level(c.tasks[t.name]) }, box)));
        if (i === picked) chart.append(svg("rect", Object.assign({ class: "outline" }, box)));
      });
      if (last) axis(chart, 0, step, 42);
      card.append(el("div", { className: "task" }, [
        el("p", {}, [el("span", { textContent: t.name }), el("span", { textContent: now.count + "/" + now.goal })]), pickable(chart, 0, step)]));
    });
    card.append(el("p", { className: "legend" }, [tr("level0"), tr("level1"), tr("level2"), tr("level3")].map(function (text, i) {
      return el("span", {}, [svg("svg", { viewBox: "0 0 18 12", "aria-hidden": "true" }, [svg("rect", { class: "level" + i, x: 2, y: 0, width: 12, height: 12, rx: 3 })]), text]);
    })));
    return card;
  }

  function pickedCard() {
    var c = stats.columns[picked], earlier = button("‹", function () { pick(picked - 1); focusPick(0); }, "icon", tr("previous")), later = button("›", function () { pick(picked + 1); focusPick(1); }, "icon", tr("next"));
    earlier.disabled = picked === 0; later.disabled = picked === stats.columns.length - 1;
    var card = el("section", { className: "card", id: "picked" }, [el("div", { className: "pick" }, [earlier, el("h2", { textContent: columnName(c) }), later])]);
    if (!c.records.length) card.append(el("p", { className: "hint", textContent: tr("noRecords") }));
    else if (stats.weekly) card.append(el("p", { className: "hint", textContent: tr("weekRecords", { count: c.records.length }) }));
    else card.append(el("ul", { className: "records" }, c.records.map(function (e) { return el("li", {}, [el("time", { textContent: e.time }), el("span", { textContent: e.text })]); })));
    return card;
  }
  function focusPick(i) {
    var buttons = document.querySelectorAll("#picked .icon");
    (buttons[i].disabled ? buttons[1 - i] : buttons[i]).focus();
  }

  function tableCard(open) {
    var used = stats.scales.filter(function (s) { return stats.columns.some(function (c) { return c.scales[s.name].length; }); });
    var head = [stats.weekly ? tr("week") : tr("day")].concat(used.map(function (s) { return tr("meanColumn", { name: s.name }); }), stats.tasks.map(function (t) { return t.name; }));
    var rows = stats.columns.slice().reverse().map(function (c) {
      return [columnName(c)].concat(
        used.map(function (s) { var v = c.scales[s.name]; return v.length ? span(v) + " (" + decimal(mean(v)) + ")" : "–"; }),
        stats.tasks.map(function (t) { return c.tasks[t.name].count + "/" + c.tasks[t.name].goal; }));
    });
    return el("details", { className: "card", id: "table", open: open }, [el("summary", { textContent: tr("table") }), el("div", { className: "scroll", tabIndex: 0 }, [el("table", {}, [
      el("thead", {}, [el("tr", {}, head.map(function (h) { return el("th", { textContent: h, scope: "col" }); }))]),
      el("tbody", {}, rows.map(function (r) { return el("tr", {}, r.map(function (v) { return el("td", { textContent: v }); })); }))])])]);
  }

  function drawStats() {
    var box = $("charts"), old = $("table"), scrolled = old ? old.querySelector(".scroll").scrollLeft : 0;
    var width = Math.max(200, box.clientWidth - 30); // vnitřek karty: odsazení 14 a rámeček 1 z každé strany
    var cards = stats.scales.map(function (s) { return scaleCard(s, width); });
    cards.push(tasksCard(width), pickedCard(), tableCard(!!old && old.open));
    box.replaceChildren.apply(box, cards.filter(Boolean));
    $("table").querySelector(".scroll").scrollLeft = scrolled;
  }

  function download() {
    message(tr("downloading"));
    fetch("/history/export", { headers: { authorization: "Bearer " + key }, cache: "no-store" }).then(function (r) {
      if (r.status === 401) return badKey();
      if (!r.ok) throw new Error();
      return r.blob().then(function (blob) {
        var url = URL.createObjectURL(blob), now = new Date();
        var day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(function (n) { return String(n).padStart(2, "0"); }).join("-");
        el("a", { href: url, download: "lognicheck-" + day + ".md" }).click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        message("");
      });
    }).catch(function () { message(tr("downloadFailed"), true); });
  }
  function wipe() {
    if (!confirm(tr("wipeConfirm", { count: count }))) return;
    $("wipe").disabled = true; message(tr("wiping"));
    call("DELETE", "/history").then(function (r) {
      if (r.status === 401) return badKey();
      if (r.status !== 200) throw new Error();
      return loadHistory().then(function () { if (!count) message(tr("wiped")); });
    }).catch(function () { message(tr("wipeFailed"), true); $("wipe").disabled = false; });
  }
  function save() {
    if (busy || !dirty) return;
    busy = true; message(""); state(tr("saving"));
    $("editor").inert = true;
    call("PUT", "/list", { version: version, items: items }).then(function (r) {
      busy = false;
      if (r.status === 200) {
        version = r.data.version; items = r.data.items; dirty = false; render(); state(tr("savedCheck"));
        if (!$("stats").hidden) loadStats(); else if (!$("history").hidden) loadHistory();
        return;
      }
      if (r.status === 401) { state(tr("notSaved"), true); return message(tr("saveBadKey"), true); }
      state(tr("notSaved"), true);
      message(r.data.message || tr("saveFailed"), true);
      if (r.status === 409) { message(tr("staleList"), true); retry(load); }
    }).catch(function () {
      busy = false; state(tr("notSaved"), true); message(tr("saveOffline"), true);
    }).then(function () { $("editor").inert = false; });
  }

  function summary(e) {
    if (e.type === "task") return tr("taskSummary", { goal: e.goal });
    if (e.type === "scale") return tr("scaleSummaryItem", { min: e.min, max: e.max });
    return tr("noteSummary", { count: e.texts.length });
  }
  function field(text, value, oninput) {
    var input = el("input", { value: value, maxLength: 40, oninput: function () { oninput(input.value); changed(); } });
    return el("label", {}, [text, input]);
  }
  function stepper(text, e, name, min, max) {
    var step = function (by) { return function () {
      var v = e[name] + by;
      if (v < min() || v > max()) return;
      e[name] = v;
      if (e.type === "scale") e.start = Math.min(e.max, Math.max(e.min, e.start));
      changed(); render("[data-step='" + name + (by > 0 ? "+" : "-") + "']");
    }; };
    var minus = button("−", step(-1), "icon", tr("less", { name: text })), plus = button("+", step(1), "icon", tr("more", { name: text }));
    minus.dataset.step = name + "-"; plus.dataset.step = name + "+";
    minus.disabled = e[name] <= min(); plus.disabled = e[name] >= max();
    return el("div", { className: "step" }, [el("span", { textContent: text }), el("div", {}, [minus, el("output", { textContent: e[name] }), plus])]);
  }
  function body(e) {
    var box = el("div", { className: "body" }, [field(tr("name"), e.name, function (v) { e.name = v; })]);
    if (e.type === "task") box.append(stepper(tr("perDay"), e, "goal", function () { return 1; }, function () { return 9; }));
    if (e.type === "scale") box.append(
      stepper(tr("lowest"), e, "min", function () { return 0; }, function () { return e.max - 1; }),
      stepper(tr("highest"), e, "max", function () { return e.min + 1; }, function () { return 10; }),
      stepper(tr("offered"), e, "start", function () { return e.min; }, function () { return e.max; }));
    if (e.type === "note") {
      box.append(field(tr("prefix"), e.prefix, function (v) { e.prefix = v; }));
      box.append(el("p", { className: "label", textContent: tr("readyTexts") }));
      box.append(el("ul", { className: "texts" }, e.texts.map(function (t, i) {
        var input = el("input", { value: t, maxLength: 40, label: tr("nthText", { n: i + 1 }), oninput: function () { e.texts[i] = input.value; changed(); } });
        var remove = button("✕", function () {
          if (!confirm(tr("removeTextConfirm", { text: e.texts[i] }))) return;
          e.texts.splice(i, 1); changed(); render();
        }, "icon danger", tr("removeText", { n: i + 1 }));
        remove.disabled = e.texts.length < 2;
        return el("li", {}, [input, remove]);
      })));
      var add = button(tr("addText"), function () { e.texts.push(""); changed(); render(".texts li:last-child input"); });
      add.disabled = e.texts.length >= 12;
      box.append(add);
    }
    box.append(button(tr("removeItem"), function () {
      if (!confirm(tr("removeItemConfirm", { name: e.name }))) return;
      items = items.filter(function (x) { return x !== e; }); openId = null; changed(); render();
    }, "danger"));
    box.lastChild.disabled = items.length < 2;
    return box;
  }
  // focus = co má mít po překreslení fokus, hledá se v rozbalené položce
  function render(focus) {
    $("items").replaceChildren.apply($("items"), items.map(function (e, i) {
      var title = el("b", { textContent: e.name || tr("unnamed") });
      var toggle = el("button", { type: "button", className: "open", onclick: function () { openId = openId === e.id ? null : e.id; render(); } },
        [title, el("span", { textContent: summary(e) })]);
      toggle.setAttribute("aria-expanded", String(openId === e.id));
      var move = function (by) { return function () {
        items.splice(i, 1); items.splice(i + by, 0, e); changed(); render();
        var buttons = $("items").children[i + by].querySelectorAll(".row .icon");
        var b = buttons[by < 0 ? 0 : 1]; (b.disabled ? buttons[by < 0 ? 1 : 0] : b).focus();
      }; };
      var up = button("↑", move(-1), "icon", tr("moveUp", { name: e.name })), down = button("↓", move(1), "icon", tr("moveDown", { name: e.name }));
      up.disabled = i === 0; down.disabled = i === items.length - 1;
      var li = el("li", {}, [el("div", { className: "row" }, [toggle, up, down])]);
      if (openId === e.id) {
        li.className = "opened"; li.append(body(e));
        li.querySelector(".body input").addEventListener("input", function () { title.textContent = e.name || tr("unnamed"); });
      }
      return li;
    }));
    document.querySelectorAll("[data-add]").forEach(function (b) { b.disabled = items.length >= 20; });
    var target = focus && document.querySelector(".opened " + focus);
    if (target) target.focus();
  }

  document.querySelectorAll("[data-add]").forEach(function (b) {
    b.onclick = function () {
      var type = b.dataset.add, id = "p" + Array.from(crypto.getRandomValues(new Uint8Array(6)), function (n) { return n.toString(16).padStart(2, "0"); }).join("");
      var e = { id: id, type: type, name: "" };
      if (type === "task") e.goal = 1;
      if (type === "scale") { e.min = 1; e.max = 5; e.start = 3; }
      if (type === "note") { e.prefix = ""; e.texts = [""]; }
      items.push(e); openId = id; changed(); render(".body input");
    };
  });
  $("login").onsubmit = function (event) {
    event.preventDefault();
    key = $("key").value.trim().replace(/^Bearer\\s+/i, "");
    $("key").value = "";
    if (/^[\\x21-\\x7e]+$/.test(key)) load(); else badKey();
  };
  $("forget").onclick = function () {
    if (confirm(dirty ? tr("forgetDirty") : tr("forgetConfirm"))) { forget(); message(tr("forgotten")); }
  };
  $("tab-editor").onclick = function () { if ($("editor").hidden) { message(""); show("editor"); } };
  $("tab-history").onclick = function () { loadHistory(); };
  $("filter").onchange = function () { filter = $("filter").value; loadHistory(); };
  $("add").onclick = openNew;
  $("tab-stats").onclick = function () { loadStats(); };
  document.querySelectorAll("[data-range]").forEach(function (b) { b.onclick = function () { range = Number(b.dataset.range); loadStats(); }; });
  addEventListener("resize", function () { if (stats && !$("stats").hidden) drawStats(); });
  $("download").onclick = download;
  $("wipe").onclick = wipe;
  $("save").onclick = save;
  addEventListener("beforeunload", function (event) { if (dirty) event.preventDefault(); });
  if (key) load(); else show("login");
})();
`;

// Stránka v jazyce prohlížeče. Texty pro skript jsou zvlášť na /text/<jazyk>.js.
export function page(path, lang) {
  const text = /^\/text\/([a-z]{2})\.js$/.exec(path)?.[1];
  if (path === "/") return asset(HTML.replace(/\{\{(\w+)\}\}/g, (_, key) => (key === "lang" ? lang : translate(lang, key))), "text/html");
  if (path === "/app.css") return asset(CSS, "text/css");
  if (path === "/app.js") return asset(JS, "text/javascript");
  if (LANGS.includes(text)) return asset(`var LOGNICHECK_TEXT = ${JSON.stringify(TEXTS[text])};`, "text/javascript");
  return null;
}

function asset(content, type) {
  return new Response(content, {
    headers: {
      "content-type": `${type}; charset=utf-8`,
      "cache-control": "no-cache",
      vary: "accept-language",
      "content-security-policy":
        "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
    },
  });
}
