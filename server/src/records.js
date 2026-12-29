// Význam textů v historii. Jejich tvar určují hodinky (source/Actions.mc), druh záznamu nese znak na začátku.
// Slovo „Vráceno“ psala jen první verze hodinek.
export function parse(row) {
  const base = { ...row, date: row.at.slice(0, 10), time: row.at.slice(11) };
  const { text } = row;
  let m;
  if ((m = /^↩️ (?:Vráceno: )?(.+)$/u.exec(text))) return { ...base, type: "undo", label: m[1] };
  if ((m = /^✅ (.+?)(?: \((\d+)\/(\d+)\))?$/u.exec(text))) return { ...base, type: "task", label: m[1], name: m[1], goal: Number(m[3] ?? 1) };
  if ((m = /^📊 ((.+): (\d+)\/(\d+))$/u.exec(text))) return { ...base, type: "scale", label: m[1], name: m[2], value: Number(m[3]), max: Number(m[4]) };
  return { ...base, type: "note", label: text.replace(/^📝 /u, "") };
}

// Vrácení ruší poslední stejný zápis z téhož dne na hodinkách. Oba záznamy na sebe dostanou odkaz pair.
// Čeká řádky seřazené podle at a seq, u každého dne všechny.
export function parseAll(rows) {
  const records = rows.map(parse), active = [];
  for (const r of records) {
    if (r.type !== "undo") { active.push(r); continue; }
    const i = active.findLastIndex((a) => a.date === r.date && a.label === r.label);
    if (i < 0) continue;
    [r.pair] = active.splice(i, 1);
    r.pair.pair = r;
  }
  return records;
}
