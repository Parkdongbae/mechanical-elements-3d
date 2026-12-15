// 정주영 박물관 금지 낱말 검사(docs/chung-museum-prd.md 5절 1·2번).
//  node scripts/chung-banned-words.mjs [폴더·파일 …]   (기본: src/chung, docs/chung-text)
// 1) 금지 주제 낱말(정치·올림픽·방북·논란): 하나라도 있으면 줄 번호와 함께 출력하고 종료 코드 1.
// 2) 꾸밈말(위대·신화·불굴·기적·최고 …): 줄 번호와 함께 「확인」으로 출력만 한다(사람이 읽고 고친다). 종료 코드에는 넣지 않는다.
// 예외: 인용한 어록·책 제목 안의 낱말 — ① 『…』(책 이름)과 “…”(인용) 안, ② .ts 의 `export const QUOTES` 배열(어록과 출처) 안,
//       ③ .md 의 「>」 인용 줄. 주석도 검사한다(화면에 안 나와도 다음 작업자가 옮겨 쓸 수 있으므로).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const BANNED = [
  // 정치
  '정치', '정당', '선거', '대선', '총선', '출마', '당선', '낙선', '유세', '국회', '의원', '대통령', '정권', '통일국민당', '국민당', '민주당', '공화당',
  // 올림픽·대북
  '올림픽', '방북', '소 떼', '소떼', '금강산', '북한', '대북', '평양', '통일',
  // 논란
  '비자금', '재판', '구속', '검찰', '수사', '탈세', '파업', '노조', '노사', '농성', '상속', '경영권', '형제의 난', '왕자의 난', '리콜',
  // 건너뛰는 해(PRD 0절)
  '1988년', '1992년', '1992 '
];

/** 꾸밈말이 아닌 기술 용어(꾸밈말 검사에서 뺀다) */
const TERMS = ['최고출력', '최고속도', '최고 속도', '최고경영자', '최고 온도', '최고온도'];

const FLOWERY = ['위대', '신화', '불굴', '기적', '최고', '영웅', '전설', '천재', '거인', '세계 최초', '세계 최대', '세계 1위', '불가능을 가능', '눈부신', '찬란'];

const args = process.argv.slice(2);
const roots = args.length ? args : ['src/chung', 'docs/chung-text'];
const EXT = new Set(['.ts', '.md', '.css', '.json', '.html']);

function walk(p, out) {
  if (!existsSync(p)) return out;
  const s = statSync(p);
  if (s.isDirectory()) for (const f of readdirSync(p)) walk(join(p, f), out);
  else if (EXT.has(extname(p))) out.push(p);
  return out;
}

/** 예외 구간(책 이름·인용)을 같은 길이의 빈칸으로 가린다 — 칸 번호가 그대로 남게 */
function mask(line) {
  return line.replace(/『[^』]*』/g, (m) => ' '.repeat(m.length)).replace(/“[^”]*”/g, (m) => ' '.repeat(m.length));
}

const files = roots.flatMap((r) => walk(r, []));
const banned = [];
const flowery = [];
for (const f of files) {
  const lines = readFileSync(f, 'utf8').split(/\r?\n/);
  const md = extname(f) === '.md';
  let inQuotes = false;
  lines.forEach((raw, i) => {
    if (!md && /export const QUOTES\b/.test(raw)) inQuotes = true;
    const exempt = inQuotes || (md && /^\s*>/.test(raw));
    if (inQuotes && /^\];\s*$/.test(raw)) inQuotes = false;
    if (exempt) return;
    const line = mask(raw);
    for (const w of BANNED) if (line.includes(w)) banned.push({ f, n: i + 1, w, text: raw.trim() });
    const plain = TERMS.reduce((l, t) => l.split(t).join(' '.repeat(t.length)), line);
    for (const w of FLOWERY) if (plain.includes(w)) flowery.push({ f, n: i + 1, w, text: raw.trim() });
  });
}

const rel = (f) => relative(process.cwd(), f).replace(/\\/g, '/');
console.log(`검사한 파일 ${files.length}개 (${roots.join(', ')})`);
console.log(`\n[금지 주제 낱말] ${banned.length}건`);
for (const b of banned) console.log(`  ${rel(b.f)}:${b.n}  「${b.w}」  ${b.text.slice(0, 120)}`);
console.log(`\n[꾸밈말 — 사람이 읽고 판단] ${flowery.length}건`);
for (const b of flowery) console.log(`  ${rel(b.f)}:${b.n}  「${b.w}」  ${b.text.slice(0, 120)}`);
process.exit(banned.length ? 1 : 0);
