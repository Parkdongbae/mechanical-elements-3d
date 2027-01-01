// 부품 묶음 A(도르래·캠·래칫·나사·지레) 변환 검사 — 명세 표와 같은지, 받을 수 없는 입력은 이유와 함께 실패하는지 확인한다.
// 사용: node scripts/game507/check-pack-a.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), dir = path.join(root, 'public/game507/js');
const ctx = vm.createContext({ console }); ctx.window = ctx;
for (const f of ['engine', 'parts/pulley', 'parts/cam', 'parts/ratchet', 'parts/screw', 'parts/tool']) vm.runInContext(fs.readFileSync(path.join(dir, f + '.js'), 'utf8'), ctx, { filename: f });
const G = ctx.G507, KINDS = ['rot', 'recip', 'lin', 'interm', 'osc', 'flow', 'steam', 'heat'];
const plain = (v) => JSON.parse(JSON.stringify(v));
const titles = new Map(JSON.parse(fs.readFileSync(path.join(root, 'public/mm507/catalog.json'), 'utf8')).map((m) => [m.n, m.title]));
// id: [받는 종류, 나가는 종류(null=그대로), 방향 배수(0=1로 고정), 속도 배수, 추가 성질, 도감 제목]
const ROT = ['rot', 'interm', 'osc'], LR = ['lin', 'recip'];
const T = {
  fixed_pulley: [['lin'], null, -1, 1, {}, '고정 도르래'], movable_pulley: [['lin'], null, 1, 1 / 2, {}, '움직도르래'], block_tackle: [['lin'], null, -1, 1 / 4, {}, '복활차 (블록과 태클)'],
  winch_drum: [ROT, 'lin', 1, 1, {}, '드럼과 밧줄'],
  cam_snail: [['rot'], 'recip', 0, 1, { drop: true }, '캠으로 들어 올리는 낙하 막대'], cam_heart: [['rot'], 'recip', 0, 1, { uniform: true }, '하트 모양 캠과 작도법'],
  eccentric: [['rot'], 'recip', 0, 1, { short: true }, '증기 기관 밸브용 편심'], scotch_yoke: [['rot'], 'recip', 0, 1, { smooth: true }, '홈 요크 크랭크'], quick_return: [['rot'], 'recip', 0, 1, { quickReturn: true }, '급속 귀환 크랭크'],
  ratchet: [ROT, null, 1, 1, { oneWay: true, held: true }, '폴이 달린 래칫'], screw_nut: [ROT, 'lin', 1, 1 / 16, { selfLock: true }, '볼트와 너트'],
  lever: [LR, null, -1, 1 / 3, {}, '두레박 우물 지레'], bell_crank: [LR, null, 1, 1, {}, '벨 크랭크 레버'], toggle_joint: [LR, null, 1, 1 / 10, {}, '펀칭 기계의 토글 조인트']
};
G.registerLoad({ id: 'any', name: '시험', need: {}, draw() {} });
let n = 0;
for (const [id, [accepts, kind, dir, k, traits, title]] of Object.entries(T)) {
  const P = G.parts[id]; assert.ok(P, id); assert.deepEqual(plain(P.accepts).sort(), [...accepts].sort(), id);
  assert.equal(titles.get(P.movementNo), title, id + ' movementNo');
  for (const kd of KINDS) for (const d of [1, -1]) for (const axis of ['h', 'v']) {
    G.registerSource({ id: 's', name: 's', signal: { kind: kd, dir: d, speed: 2, force: 3, axis, traits: { mark: true } }, draw() {} });
    const r = G.simulate({ source: 's', chain: [{ part: id }], load: 'any' }, {}), at = `${id} ${kd} ${d} ${axis}`; n++;
    if (!accepts.includes(kd) || (id === 'ratchet' && kd !== 'osc' && d < 0)) { assert.equal(r.ok, false, at); assert.ok(/[가-힣]/.test(r.fail), at); continue; }
    assert.ok(r.ok, at + ': ' + r.fail); const o = plain(r.signals[1]);
    assert.equal(o.kind, id === 'ratchet' && kd === 'osc' ? 'interm' : kind || kd, at); assert.equal(o.dir, dir === 0 || id === 'ratchet' ? 1 : d * dir, at);
    assert.ok(Math.abs(o.speed - 2 * k) < 1e-9 && Math.abs(o.force - 3 / k) < 1e-9, at); assert.deepEqual(o.traits, { mark: true, ...traits }, at);
    assert.equal(o.axis, id === 'bell_crank' ? (axis === 'h' ? 'v' : 'h') : kind ? 'h' : axis, at);
  }
}
// 움직임: 한 바퀴를 굴려 모양(행정·속도비)을 확인
const run = (id, dir, N = 3600) => { const P = G.parts[id], m = {}, a = []; for (let i = 0; i <= N; i++) a.push(P.motion(dir * i * 2 * Math.PI / N, { in: { kind: 'rot', dir }, out: {}, phase: 0, mem: m }).x); return a; };
const up = (a) => a.slice(1).filter((v, i) => v > a[i]).length / (a.length - 1);
for (const d of [1, -1]) {
  assert.ok(up(run('cam_snail', d)) > 0.9, 'snail'); assert.ok(Math.abs(up(run('quick_return', d)) - 2 / 3) < 0.03, 'quick return 2:1'); assert.ok(Math.abs(up(run('cam_heart', d)) - 0.5) < 0.01, 'heart');
  const h = run('cam_heart', d), v = h.slice(1).map((x, i) => Math.abs(x - h[i])); assert.ok(v.filter((x) => Math.abs(x - v[5]) < 1e-6).length > v.length * 0.99, 'heart uniform');
  const e = run('eccentric', d), y = run('scotch_yoke', d); assert.ok(Math.max(...e) - Math.min(...e) < (Math.max(...y) - Math.min(...y)) / 3, 'eccentric short');
}
const tg = G.parts.toggle_joint.motion, rc = (x) => tg(x, { in: { kind: 'recip', dir: 1 }, phase: 0 }).x;
assert.ok(Math.abs((rc(28) - rc(-28)) / 56 - 0.1) < 0.002, 'toggle 1/10'); assert.ok(rc(28) - rc(14) < rc(-14) - rc(-28), 'toggle slows when straight');
const mem = {}, rr = [0, 1, 0.5, 0, 1, 2].map((x) => G.parts.ratchet.motion(x, { mem })); assert.deepEqual(rr, [0, 1, 1, 1, 2, 3], 'ratchet one way');
console.log(`부품 ${Object.keys(T).length}개, 신호 ${n}가지 통과`);
