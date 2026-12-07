// 「요즘 기계 150」 번역 조각 합치기 — src/modern100/i18n/parts/<lang>/*.json → src/modern100/i18n/<lang>.json
//   node scripts/modern100/i18n_merge.mjs en          (언어 여럿: en zh · 모두: all)
// 조각 파일:
//   parts/<lang>/common.json  { "tags": {}, "notes": {}, "phrases": {} }   — 총책임자만 고친다
//   parts/<lang>/NNN.json     { "n": 2, "text": {…}, "stages": {}, "controls": {}, "tags": {}, "notes": {}, "phrases": {} }
// 규칙
//   - 값에 한글이 남은 칸(번역하지 않은 뼈대 그대로)은 넣지 않는다. text.title 에 한글이 남으면 text 를 통째로 뺀다.
//   - 조각이 없는 번호가 <lang>.json 에 이미 있으면 지우지 않고 그대로 둔다(알림). common.json 이 없으면 지금 common 을 둔다.
//   - 파일 이름의 번호와 n 이 다르거나 JSON 이 깨지면 그 조각은 빼고 실패로 끝낸다(종료 코드 1).
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { I18N_DIR, LANGS, PARTS_DIR, hasHangul, readJson } from './i18n_common.mjs';

const args = process.argv.slice(2);
const langs = args.includes('all') ? LANGS : args.filter((a) => LANGS.includes(a));
if (langs.length === 0) {
  console.error(`쓰는 법: node scripts/modern100/i18n_merge.mjs <${LANGS.join('|')}|all> …`);
  process.exit(2);
}

const MAPS = ['stages', 'controls', 'tags', 'notes', 'phrases'];
let failed = false;

/** 문자열 사전에서 빈 값·한글이 남은 값을 뺀다 */
function cleanMap(v, where, skipped) {
  const out = {};
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return out;
  for (const [k, x] of Object.entries(v)) {
    if (typeof x !== 'string' || !x.trim()) continue;
    if (hasHangul(x)) {
      skipped.push(`${where}「${k.slice(0, 30)}」`);
      continue;
    }
    out[k] = x;
  }
  return out;
}

function cleanText(t, where, skipped) {
  if (typeof t !== 'object' || t === null) return null;
  if (typeof t.title !== 'string' || !t.title.trim() || hasHangul(t.title)) {
    if (t.title) skipped.push(`${where}text(제목이 번역되지 않아 text 전체)`);
    return null;
  }
  const out = { title: t.title };
  for (const k of ['where', 'principle', 'easy', 'aka', 'why']) {
    if (typeof t[k] !== 'string' || !t[k].trim()) continue;
    if (hasHangul(t[k])) skipped.push(`${where}text.${k}`);
    else out[k] = t[k];
  }
  if (Array.isArray(t.parts)) {
    if (t.parts.some(hasHangul)) skipped.push(`${where}text.parts`);
    else out.parts = t.parts.filter((x) => typeof x === 'string' && x.trim());
  }
  if (Array.isArray(t.ask)) {
    if (t.ask.some((a) => hasHangul(a?.q) || hasHangul(a?.a))) skipped.push(`${where}text.ask`);
    else out.ask = t.ask.filter((a) => a && a.q && a.a).map((a) => ({ q: a.q, a: a.a }));
  }
  return out;
}

for (const lang of langs) {
  const target = join(I18N_DIR, `${lang}.json`);
  const old = readJson(target, { common: { tags: {}, notes: {}, phrases: {} }, models: {} });
  const dir = join(PARTS_DIR, lang);
  const skipped = [];
  let common = old.common ?? { tags: {}, notes: {}, phrases: {} };
  const models = {};
  const fromParts = new Set();
  if (existsSync(dir)) {
    const cpath = join(dir, 'common.json');
    if (existsSync(cpath)) {
      try {
        const c = readJson(cpath);
        common = { tags: cleanMap(c.tags, 'common.tags', skipped), notes: cleanMap(c.notes, 'common.notes', skipped), phrases: cleanMap(c.phrases, 'common.phrases', skipped) };
      } catch (e) {
        console.error(`✗ ${e.message}`);
        failed = true;
      }
    }
    const files = readdirSync(dir).filter((f) => /^\d{3}\.json$/.test(f)).sort();
    for (const f of files) {
      const n = Number(f.slice(0, 3));
      let p;
      try {
        p = readJson(join(dir, f));
      } catch (e) {
        console.error(`✗ ${e.message}`);
        failed = true;
        continue;
      }
      if (p.n !== undefined && Number(p.n) !== n) {
        console.error(`✗ ${lang}/${f}: 파일 이름은 ${n}번인데 "n" 은 ${p.n}`);
        failed = true;
        continue;
      }
      const where = `${n}번 `;
      const entry = { text: cleanText(p.text, where, skipped) };
      for (const k of MAPS) entry[k] = cleanMap(p[k], `${where}${k}`, skipped);
      if (!entry.text) delete entry.text;
      models[String(n)] = entry;
      fromParts.add(String(n));
    }
  }
  const kept = [];
  for (const [k, v] of Object.entries(old.models ?? {})) {
    if (!fromParts.has(k)) {
      models[k] = v;
      kept.push(k);
    }
  }
  const sorted = Object.fromEntries(Object.entries(models).sort((a, b) => Number(a[0]) - Number(b[0])));
  const out = { common, models: sorted };
  writeFileSync(target, JSON.stringify(out, null, 2) + '\n');
  const done = Object.values(sorted).filter((m) => m.text && m.text.title).length;
  console.log(`${lang}.json: 조각 ${fromParts.size}개 합침 · 번역 끝난 번호(제목 있음) ${done} / 150${kept.length ? ` · 조각 없이 그대로 둔 번호 ${kept.join(',')}` : ''}`);
  if (skipped.length) console.log(`   한글이 남아 넣지 않은 칸 ${skipped.length}: ${skipped.slice(0, 12).join(', ')}${skipped.length > 12 ? ' …' : ''}`);
}
process.exit(failed ? 1 : 0);
