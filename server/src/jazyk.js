// Jazyky stránky a zpráv serveru. Nový jazyk = soubor v texty/ a řádek tady.
import en, { items as enItems } from "./texty/en.js";
import cs, { items as csItems } from "./texty/cs.js";
import de, { items as deItems } from "./texty/de.js";
import fr, { items as frItems } from "./texty/fr.js";
import es, { items as esItems } from "./texty/es.js";

export const TEXTS = { en, cs, de, fr, es };
export const LANGS = Object.keys(TEXTS);
const ITEMS = { en: enItems, cs: csItems, de: deItems, fr: frItems, es: esItems };

export const defaultItems = (lang) => ITEMS[LANGS.includes(lang) ? lang : "en"];

// První jazyk prohlížeče, který umíme, jinak angličtina.
export function pickLang(header) {
  const wanted = (header ?? "").split(",").map((part) => {
    const [tag, ...params] = part.trim().toLowerCase().split(";");
    const q = params.map((p) => /^\s*q=([\d.]+)$/.exec(p)?.[1]).find(Boolean);
    return { lang: tag.slice(0, 2), q: q === undefined ? 1 : Number(q) };
  }).filter((w) => w.q > 0).sort((a, b) => b.q - a.q);
  return wanted.find((w) => LANGS.includes(w.lang))?.lang ?? "en";
}

export const translate = (lang, key, values = {}) =>
  (TEXTS[lang]?.[key] ?? en[key]).replace(/\{(\w+)\}/g, (_, name) => values[name]);
