// 설계표의 「화면 글」 JSON(aka·why·ask)을 목록으로 옮긴다. 총책임자만 쓴다.
// 사용: node scripts/modern100/apply_text.mjs <번호> [번호 ...]
// 설계표에 있는 글로 그 번호의 aka·why·ask 를 바꾼다. 형식이 틀린 번호가 하나라도 있으면 목록을 바꾸지 않는다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const file = join(root, 'public', 'modern100', 'catalog.json');
const nums = process.argv.slice(2).map(Number);
if (nums.length === 0 || nums.some((n) => !Number.isInteger(n) || n < 1 || n > 150)) {
  console.error('사용: node scripts/modern100/apply_text.mjs <번호 1~100> [번호 ...]');
  process.exit(2);
}
const catalog = JSON.parse(readFileSync(file, 'utf8'));
const text = (v) => typeof v === 'string' && v.trim().length > 0 && v === v.trim();
let bad = 0;
for (const n of nums) {
  const fail = (why) => {
    bad++;
    console.log(`${n}번: ${why}`);
  };
  const sheet = join(root, 'docs', 'modern100-sheets', `${String(n).padStart(3, '0')}.md`);
  if (!existsSync(sheet)) {
    fail('설계표가 없음');
    continue;
  }
  const md = readFileSync(sheet, 'utf8').replaceAll('\r\n', '\n');
  const m = /^##[^\n]*화면 글[^\n]*\n(?:(?!^## )[\s\S])*?```json\n([\s\S]*?)\n```/m.exec(md);
  if (!m) {
    fail('「화면 글」 JSON 이 없음');
    continue;
  }
  let t;
  try {
    t = JSON.parse(m[1]);
  } catch (e) {
    fail(`JSON 오류: ${e.message}`);
    continue;
  }
  const askOk = Array.isArray(t.ask) && t.ask.length >= 1 && t.ask.length <= 2 && t.ask.every((x) => text(x?.q) && text(x?.a));
  if (!text(t.aka) || !text(t.why) || !askOk) {
    fail('aka·why·ask(1~2개) 형식이 맞지 않음');
    continue;
  }
  const e = catalog.find((x) => x.n === n);
  if (!e) {
    fail('목록에 없는 번호');
    continue;
  }
  e.aka = t.aka;
  e.why = t.why;
  e.ask = t.ask.map(({ q, a }) => ({ q, a }));
  console.log(`${n}번 ${e.title}: 준비됨`);
}
if (bad > 0) {
  console.log('목록을 바꾸지 않음');
  process.exit(1);
}
writeFileSync(file, `[\n${catalog.map((e) => JSON.stringify(e)).join(',\n')}\n]\n`);
console.log('목록에 저장함');
