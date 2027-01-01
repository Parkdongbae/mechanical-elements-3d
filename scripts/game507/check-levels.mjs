// 기계공방 507 레벨 검사기 — 브라우저 없이 시뮬레이션으로 모든 레벨을 확인한다.
// 사용: node scripts/game507/check-levels.mjs [--verbose|-v] [--level=42] [--dir=public/game507] [--catalog=...]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const verbose = process.argv.includes('--verbose') || process.argv.includes('-v');
const only = arg('level', '');
const dir = path.resolve(root, arg('dir', 'public/game507'));

/* 게임 파일을 index.html 의 순서 그대로 불러온다(화면 코드는 제외) */
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const skip = /(config|db|score|app)\.js$/;
const files = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((f) => !/^https?:/.test(f) && !skip.test(f));
const ctx = vm.createContext({ console, performance });
ctx.window = ctx;
for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
const G = ctx.G507;

const errors = [], warns = [];
const err = (id, m) => errors.push(`[레벨 ${id}] ${m}`);
const warn = (id, m) => warns.push(`[레벨 ${id}] ${m}`);

/* 등록 자료 검사: 507 번호가 도감에 있는지 */
const cat = JSON.parse(fs.readFileSync(path.join(root, 'public/mm507/catalog.json'), 'utf8'));
const list = Array.isArray(cat) ? cat : Object.values(cat).find(Array.isArray);
const titles = new Map(list.map((m) => [m.n, m.title]));
for (const P of Object.values(G.parts)) if (P.movementNo !== undefined && !titles.has(P.movementNo)) errors.push(`[부품 ${P.id}] movementNo ${P.movementNo} 이(가) 도감에 없습니다`);
if (verbose) for (const P of Object.values(G.parts)) console.log(`  부품 ${P.id.padEnd(18)} ${P.name} → #${P.movementNo} ${titles.get(P.movementNo) || ''}`);

const SHOW = new Set(['jam', 'idle', 'reverse', 'slip', 'leak', 'fast', 'slow', 'weak', 'run']);
const ids = new Set();
let combos = 0, passed = 0;
for (const L of G.levels || []) {
  if (only && String(L.id) !== only) continue;
  const id = L.id;
  if (ids.has(id)) err(id, 'id 가 겹칩니다'); ids.add(id);
  if (!Number.isInteger(id) || id < 1 || id > 100) err(id, 'id 는 1~100 정수여야 합니다');
  if (!(L.band >= 1 && L.band <= 5)) err(id, 'band 는 1~5 여야 합니다');
  for (const k of ['title', 'category', 'story', 'goal', 'hint', 'explain']) if (typeof L[k] !== 'string' || !L[k].trim()) err(id, `${k} 가 비었습니다`);
  if (!(L.baseScore > 0)) err(id, 'baseScore 가 없습니다');
  if (!titles.has(L.movementNo)) err(id, `movementNo ${L.movementNo} 이(가) 도감에 없습니다`);
  if (!Array.isArray(L.chain) || !L.chain.length || !Array.isArray(L.tray)) { err(id, 'chain/tray 가 없습니다'); continue; }

  let broken = false;
  const need = (ok, m) => { if (!ok) { err(id, m); broken = true; } };
  need(G.sources[L.source], `동력원 '${L.source}' 이(가) 등록되지 않았습니다`);
  need(G.loads[L.load], `부하 '${L.load}' 이(가) 등록되지 않았습니다`);
  L.tray.forEach((p) => need(G.parts[p], `트레이 부품 '${p}' 이(가) 등록되지 않았습니다`));
  L.chain.forEach((c) => { need(!!c.part !== !!c.slot, 'chain 칸은 part 나 slot 중 하나만 가져야 합니다'); if (c.part) need(G.parts[c.part], `고정 부품 '${c.part}' 이(가) 등록되지 않았습니다`); });
  const slots = L.chain.filter((c) => c.slot).map((c) => c.slot);
  need(slots.length > 0, '빈 칸이 없습니다');
  need(new Set(slots).size === slots.length, '빈 칸 이름이 겹칩니다');
  need(L.tray.length >= slots.length, '트레이 부품이 빈 칸보다 적습니다');
  const sol = L.solution || {}, left = [...L.tray];
  for (const s of slots) { const i = left.indexOf(sol[s]); need(i >= 0, `solution.${s} = '${sol[s]}' 이(가) 트레이에 없습니다(같은 부품이 2번 필요하면 tray 에도 2번)`); if (i >= 0) left.splice(i, 1); }
  for (const k of Object.keys(sol)) need(slots.includes(k), `solution.${k} 에 해당하는 빈 칸이 없습니다`);
  if (broken) continue;

  const run = (a) => { try { return G.simulate(L, a); } catch (e) { err(id, `${JSON.stringify(a)} 시뮬레이션 오류: ${e.message}`); return null; } };
  const r0 = run(sol);
  if (r0 && !r0.ok) err(id, `대표 정답이 실패합니다: ${r0.fail}`);

  /* 트레이 부품을 빈 칸에 늘어놓는 모든 경우(같은 부품끼리 바꾼 것은 한 번만) */
  const seen = new Set(), ok = []; let count = 0;
  (function pick(k, used, a) {
    if (k === slots.length) {
      const key = slots.map((s) => a[s]).join(' + ');
      if (seen.has(key)) return; seen.add(key); count++;
      const r = run({ ...a }); if (!r) return;
      if (r.ok) { ok.push(key); return; }
      if (typeof r.fail !== 'string' || r.fail.length < 5 || /undefined|NaN|Infinity|\[object/.test(r.fail)) err(id, `${key}: 실패 이유가 이상합니다 → ${r.fail}`);
      if (!SHOW.has(r.show)) err(id, `${key}: show '${r.show}' 은(는) 정해진 값이 아닙니다`);
      if (!(r.failAt >= 0 && r.failAt <= L.chain.length)) err(id, `${key}: failAt ${r.failAt}`);
      if (verbose) console.log(`      ✗ ${key}  @${r.failAt} ${r.show}: ${r.fail}`);
      return;
    }
    L.tray.forEach((p, i) => { if (!used.includes(i)) pick(k + 1, [...used, i], { ...a, [slots[k]]: p }); });
  })(0, [], {});
  combos += count; passed += ok.length;
  if (ok.length === count) warn(id, '어떤 조합이든 모두 정답입니다(문제가 되지 않음)');
  else if (ok.length > 1 && slots.length === 1) warn(id, `빈 칸 1개인데 정답이 ${ok.length}개입니다: ${ok.join(', ')}`);
  else if (ok.length > Math.max(2, count * 0.2)) warn(id, `정답 조합이 많습니다 (${ok.length}/${count})`);
  console.log(`레벨 ${String(id).padStart(3)} ${L.title} — 빈 칸 ${slots.length}, 조합 ${count}, 통과 ${ok.length}: ${ok.join(' | ')}`);
}

console.log(`\n레벨 ${ids.size}개, 조합 ${combos}개 중 통과 ${passed}개 · 부품 ${Object.keys(G.parts).length} / 동력원 ${Object.keys(G.sources).length} / 부하 ${Object.keys(G.loads).length}`);
warns.forEach((w) => console.log('주의 ' + w));
if (!ids.size) errors.push('검사할 레벨이 없습니다');
if (errors.length) { errors.forEach((e) => console.error('오류 ' + e)); console.error(`\n실패: 오류 ${errors.length}건`); process.exit(1); }
console.log('통과: 오류 없음');
