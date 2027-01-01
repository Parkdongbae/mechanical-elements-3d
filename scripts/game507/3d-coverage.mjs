// 3D 모형이 어디까지 만들어졌는지 센다.
//   node scripts/game507/3d-coverage.mjs          사람이 읽는 요약
//   node scripts/game507/3d-coverage.mjs --json   기계가 읽는 전체(JSON)
// 모형이 없는 부품은 게임에서 이름표가 달린 상자(fallback.ts)로 나온다. 부하가 모르는 look 이름은 여기서 잡지 못한다.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const GAME = path.join(ROOT, 'public/game507');

// 2D 게임의 자료(부품·동력원·부하·레벨)
const win = { console, Math, JSON, WeakSet };
win.window = win.globalThis = win;
win.document = { createElement: () => ({ style: {} }), addEventListener() {} };
win.localStorage = { getItem: () => null, setItem() {} };
vm.createContext(win);
for (const [, src] of fs.readFileSync(path.join(GAME, 'dev.html'), 'utf8').matchAll(/<script src="([^"?]+)/g)) {
  if (/engine\.js|parts\/|sources\.js|loads\d*\.js|levels/.test(src)) vm.runInContext(fs.readFileSync(path.join(GAME, src), 'utf8'), win, { filename: src });
}
const G = win.G507;

// 3D 모형 등록부
const server = await createServer({ root: ROOT, configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
let MODELS;
try { ({ MODELS } = await server.ssrLoadModule('/src/game507/3d/registry.ts')); } finally { await server.close(); }

const family = (kind, id) => (kind === 'parts' ? G.parts[id].cat ?? '' : kind);
const out = { levels: {} };
for (const kind of ['parts', 'sources', 'loads']) {
  const all = Object.keys(G[kind]);
  const fallback = all.filter((id) => !MODELS[kind][id]);
  out[kind] = { total: all.length, modelled: all.filter((id) => MODELS[kind][id]), fallback, unknown: Object.keys(MODELS[kind]).filter((id) => !G[kind][id]), fallbackByFamily: Object.fromEntries([...new Set(fallback.map((id) => family(kind, id)))].map((f) => [f, fallback.filter((id) => family(kind, id) === f)])) };
}
// 정답으로 놓았을 때 모두 모형인 레벨 / 부품 상자의 오답까지 모두 모형인 레벨
const has = (kind, id) => !!MODELS[kind][id];
const parts = (l) => l.chain.map((c) => (c.slot ? l.solution[c.slot] : c.part));
const ends = (l) => has('sources', l.source) && has('loads', l.load);
out.levels.total = G.levels.length;
out.levels.full = G.levels.filter((l) => ends(l) && parts(l).every((id) => has('parts', id)) && l.tray.every((id) => has('parts', id))).map((l) => l.id);
out.levels.solutionOnly = G.levels.filter((l) => !out.levels.full.includes(l.id) && ends(l) && parts(l).every((id) => has('parts', id))).map((l) => l.id);
out.levels.partial = G.levels.map((l) => l.id).filter((id) => !out.levels.full.includes(id) && !out.levels.solutionOnly.includes(id));

if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 2));
else {
  for (const kind of ['parts', 'sources', 'loads']) {
    const q = out[kind];
    console.log(`${kind}: ${q.modelled.length}/${q.total} 모형 있음`);
    for (const [f, ids] of Object.entries(q.fallbackByFamily)) console.log(`  없음 [${f}] ${ids.join(', ')}`);
    if (q.unknown.length) console.log(`  ! 게임에 없는 id: ${q.unknown.join(', ')}`);
  }
  console.log(`levels: ${out.levels.full.length}/${out.levels.total} 은 오답까지 모두 모형, 정답만 모두 모형 ${out.levels.solutionOnly.length}, 일부 없음 ${out.levels.partial.length}`);
  if (out.levels.partial.length) console.log(`  일부 없음: ${out.levels.partial.join(', ')}`);
}
process.exit(0);
