import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LANGS, TEXTS, defaultItems, pickLang, translate } from "../src/jazyk.js";
import { checkItems } from "../src/list.js";
import { page } from "../src/page.js";
import { makeDb } from "../../watch/tools/d1.mjs";
import worker from "../src/index.js";

const marks = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("každý jazyk má všechny texty se stejnými značkami", () => {
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(TEXTS[lang]), Object.keys(TEXTS.en), lang);
    for (const [key, text] of Object.entries(TEXTS[lang])) {
      assert.ok(text.trim(), `${lang} ${key}`);
      assert.deepEqual(marks(text), marks(TEXTS.en[key]), `${lang} ${key}`);
    }
    assert.ok(checkItems(defaultItems(lang), (k) => k).items, lang);
  }
});
test("stránka i skript používají jen existující texty", async () => {
  const js = await page("/app.js", "en").text();
  new Function(js.replace(/^"use strict";/, "")); // jen kontrola syntaxe
  const used = [...js.matchAll(/\btr\("(\w+)"/g)].map((m) => m[1]);
  assert.ok(used.length > 90);
  for (const key of [...used, "level0", "level3", "deleteConfirm", "deleteBothConfirm"]) assert.ok(TEXTS.en[key], key);
  assert.doesNotMatch(js.replace(/\/\/.*$/gm, ""), /[ěščřžýáíéúůťďň]/i);
  for (const lang of LANGS) {
    const html = await page("/", lang).text();
    assert.match(html, new RegExp(`<html lang="${lang}">`));
    assert.doesNotMatch(html, /\{\{|undefined/);
    assert.match(await page(`/text/${lang}.js`, "en").text(), /^var LOGNICHECK_TEXT = \{/);
  }
  assert.equal(page("/text/xx.js", "en"), null);
});
test("jazyk se bere z prohlížeče, jinak angličtina", async () => {
  for (const [header, lang] of [[null, "en"], ["cs-CZ,cs;q=0.9,en;q=0.8", "cs"], ["pl,de;q=0.5,fr;q=0.7", "fr"], ["pl", "en"], ["de;q=0,es", "es"], ["*", "en"]])
    assert.equal(pickLang(header), lang, header);
  const env = { API_TOKEN: "test-key-0123456789", DB: makeDb().DB };
  const r = await worker.fetch(new Request("https://x/list", { method: "PUT", body: "{", headers: { authorization: "Bearer " + env.API_TOKEN, "accept-language": "de" } }), env);
  assert.equal((await r.json()).message, translate("de", "eInvalid"));
});
test("hodinky mají ve všech jazycích stejné texty", () => {
  const strings = (dir) => Object.fromEntries([...read(`../../watch/${dir}/strings/strings.xml`).matchAll(/<string id="(\w+)"([^>]*)>([^<]+)</g)]
    .filter((m) => !m[2].includes("translatable")).map((m) => [m[1], [...m[3].matchAll(/\$\d\$/g)].map(String).sort()]));
  const base = strings("resources");
  assert.ok(Object.keys(base).length > 20);
  for (const lang of ["ces", "deu", "fre", "spa"]) assert.deepEqual(strings(`resources-${lang}`), base, lang);
});
