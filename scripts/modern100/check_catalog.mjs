// public/modern100/catalog.json 검사 스크립트 (Node 24 ESM, 의존성 없음)
// 사용법: node scripts/modern100/check_catalog.mjs [루트]
// 인자 없이 어느 작업 디렉터리에서든 동작(경로는 import.meta.url 기준).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 검사 대상 경로: 인자(루트)가 있으면 우선, 없으면 스크립트 위치 기준 두 단 위
const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(here, '..', '..');
const catalogPath = path.join(root, 'public', 'modern100', 'catalog.json');

// 허용 값과 키 목록
const CATS = ['home', 'daily', 'device', 'car', 'transit', 'robot', 'factory', 'building', 'play'];
const REQ = new Set(['n', 'cat', 'title', 'where', 'principle', 'easy', 'motion', 'parts', 'level', 'difficulty', 'place', 'related']);
const OPT = new Set(['aka', 'why', 'ask']);

const problems = [];

// 문자열 공통 검사: 빈 값 / 앞뒤 공백 / 이중 공백
function checkText(id, field, v) {
  if (typeof v !== 'string') { problems.push(`${id} ${field}: 문자열이 아님`); return; }
  if (v.trim() === '') problems.push(`${id} ${field}: 빈 문자열`);
  if (v !== v.trim()) problems.push(`${id} ${field}: 앞뒤 공백 있음`);
  if (v.includes('  ')) problems.push(`${id} ${field}: 이중 공백 있음`);
}

// 요약용 집계
const counts = { cat: {}, place: {}, level: {}, difficulty: {} };
function tally(kind, v) {
  const k = typeof v === 'string' ? v : (JSON.stringify(v) ?? '없음');
  counts[kind][k] = (counts[kind][k] ?? 0) + 1;
}

// 파일 읽기와 파싱
let data;
try {
  data = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
} catch (e) {
  console.log(`catalog.json 로드 실패: ${e.message} (${catalogPath})`);
  process.exit(1);
}

if (!Array.isArray(data)) {
  console.log('catalog.json: 최상위가 배열이 아님');
  process.exit(1);
}

if (data.length !== 200) problems.push(`항목 개수가 200이 아님: ${data.length}개`);

// 항목별 검사
const titleSeen = new Map(); // title 중복 확인용
const catsSeen = new Set(); // cat 블록 연속성 확인용
let lastCat = null;

for (const [i, item] of data.entries()) {
  const id = `n=${item && typeof item === 'object' && !Array.isArray(item) && item.n !== undefined ? item.n : i + 1}`;

  if (item === null || typeof item !== 'object' || Array.isArray(item)) {
    problems.push(`${id} 항목이 객체가 아님`);
    continue;
  }

  // n은 1..100 순서대로
  if (item.n !== i + 1) problems.push(`${id} n이 위치와 불일치(기대값 ${i + 1})`);

  // 정의되지 않은 키 검사
  const unknown = Object.keys(item).filter((k) => !REQ.has(k) && !OPT.has(k));
  if (unknown.length > 0) problems.push(`${id} 알 수 없는 키: ${unknown.join(', ')}`);

  // cat: 허용 값 + 연속 블록
  const cat = item.cat;
  tally('cat', cat);
  if (!CATS.includes(cat)) {
    problems.push(`${id} cat이 허용 값이 아님: ${JSON.stringify(cat)}`);
  } else if (cat !== lastCat) {
    // 101·151번부터는 같은 분류 차례가 한 번 더(200에서는 세 번째로) 나온다
    if (item.n === 101 || item.n === 151) catsSeen.clear();
    if (catsSeen.has(cat)) problems.push(`${id} cat ${cat} 블록이 떨어져 다시 등장`);
    catsSeen.add(cat);
    lastCat = cat;
  }

  // title: 있음, 유일, 20자 이하
  if (item.title === undefined) {
    problems.push(`${id} title: 필드 없음`);
  } else {
    checkText(id, 'title', item.title);
    if (typeof item.title === 'string') {
      if ([...item.title].length > 20) problems.push(`${id} title이 20자 초과(${[...item.title].length}자)`);
      const prev = titleSeen.get(item.title);
      if (prev !== undefined) problems.push(`${id} title 중복: "${item.title}" (처음 ${prev})`);
      else titleSeen.set(item.title, id);
    }
  }

  // where, principle, easy, motion: 빈 문자열 금지
  for (const f of ['where', 'principle', 'easy', 'motion']) {
    if (item[f] === undefined) problems.push(`${id} ${f}: 필드 없음`);
    else checkText(id, f, item[f]);
  }

  // easy: 2~5문장 (. ? ! 기준 분리)
  if (typeof item.easy === 'string') {
    const sents = item.easy.split(/[.?!]/).map((s) => s.trim()).filter((s) => s.length > 0);
    if (sents.length < 2 || sents.length > 5) problems.push(`${id} easy 문장 수 이탈(2~5): ${sents.length}문장`);
  }

  // parts: 3~6개, 빈 값 없음, 중복 없음
  const parts = item.parts;
  if (!Array.isArray(parts)) {
    problems.push(`${id} parts: 배열이 아님`);
  } else {
    if (parts.length < 3 || parts.length > 6) problems.push(`${id} parts 개수 이탈(3~6): ${parts.length}개`);
    const seenP = new Set();
    for (const [j, p] of parts.entries()) {
      checkText(id, `parts[${j}]`, p);
      if (typeof p === 'string') {
        if (seenP.has(p)) problems.push(`${id} parts 중복: "${p}"`);
        seenP.add(p);
      }
    }
  }

  // level, difficulty, place: 허용 값
  tally('level', item.level);
  tally('difficulty', item.difficulty);
  tally('place', item.place);
  if (item.level !== '중' && item.level !== '고') problems.push(`${id} level이 중/고가 아님: ${JSON.stringify(item.level)}`);
  if (item.difficulty !== '하' && item.difficulty !== '중' && item.difficulty !== '상') problems.push(`${id} difficulty가 하/중/상이 아님: ${JSON.stringify(item.difficulty)}`);
  if (item.place !== '생활' && item.place !== '산업') problems.push(`${id} place가 생활/산업이 아님: ${JSON.stringify(item.place)}`);

  // related: 0~3개, 1..507 정수, 중복 없음
  const rel = item.related;
  if (!Array.isArray(rel)) {
    problems.push(`${id} related: 배열이 아님`);
  } else {
    if (rel.length > 3) problems.push(`${id} related 개수 초과(0~3): ${rel.length}개`);
    const seenR = new Set();
    for (const [j, r] of rel.entries()) {
      if (!Number.isInteger(r) || r < 1 || r > 507) problems.push(`${id} related[${j}]가 1..507 정수가 아님: ${JSON.stringify(r)}`);
      else if (seenR.has(r)) problems.push(`${id} related 중복: ${r}`);
      seenR.add(r);
    }
  }

  // 옵션 aka, why: 있으면 빈 문자열 아님
  for (const f of ['aka', 'why']) {
    if (item[f] !== undefined) checkText(id, f, item[f]);
  }

  // 옵션 ask: 1~2개의 {q, a}
  const ask = item.ask;
  if (ask !== undefined) {
    if (!Array.isArray(ask)) {
      problems.push(`${id} ask: 배열이 아님`);
    } else {
      if (ask.length < 1 || ask.length > 2) problems.push(`${id} ask 개수 이탈(1~2): ${ask.length}개`);
      for (const [j, o] of ask.entries()) {
        if (o === null || typeof o !== 'object' || Array.isArray(o)) {
          problems.push(`${id} ask[${j}]: 객체가 아님`);
          continue;
        }
        const ks = Object.keys(o);
        if (!('q' in o) || !('a' in o) || ks.some((k) => k !== 'q' && k !== 'a')) {
          problems.push(`${id} ask[${j}] 키는 q, a만 허용: ${ks.join(', ') || '(빈 객체)'}`);
        }
        checkText(id, `ask[${j}].q`, o.q);
        checkText(id, `ask[${j}].a`, o.a);
      }
    }
  }
}

// 최소 개수 검사: place 생활 70개 이상, level 중 60개 이상
const lifeCount = data.filter((it) => it && typeof it === 'object' && it.place === '생활').length;
const midCount = data.filter((it) => it && typeof it === 'object' && it.level === '중').length;
if (lifeCount < 70) problems.push(`place 생활 부족(최소 70): ${lifeCount}개`);
if (midCount < 60) problems.push(`level 중 부족(최소 60): ${midCount}개`);

// 문제 출력(한 줄씩)
if (problems.length === 0) {
  console.log('문제 없음');
} else {
  for (const p of problems) console.log(p);
}

// 요약 출력
const fmt = (m) => Object.entries(m).map(([k, v]) => `${k} ${v}`).join(', ') || '(없음)';
console.log('');
console.log('--- 요약 ---');
console.log(`cat: ${fmt(counts.cat)}`);
console.log(`place: ${fmt(counts.place)}`);
console.log(`level: ${fmt(counts.level)}`);
console.log(`difficulty: ${fmt(counts.difficulty)}`);

process.exit(problems.length > 0 ? 1 : 0);
