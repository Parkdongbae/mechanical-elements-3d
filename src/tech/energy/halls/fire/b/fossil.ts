// fire-fossil 「석탄과 석유」 — 잘라 보인 땅속 위에 시추 틀. 막대를 3 m 씩 내려 석유가 있는 층(약 21 m, EV1-015)에 닿은 뒤 퍼 올리면 석유가 관을 타고 올라 통에 찬다.
// 땅속 모양은 실제와 다르다(꼬리표). 실패 둘: 막대가 땅 위 · 아직 얕음. 넘쳐 뿜는 장면은 없다.
// 그리기 호출: 막대 1 + 가림판 1 + 올라가는 석유 1 + 석유 점 1 + 통 속 석유 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, el, ease, photoStand, plinthFor, rng, B_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { FlowDots, Lab, SMALL, addRow, addStat, boxG, cylG, localGroup, mergeGeos, rodG, worldOf } from '../kit';

const D = EXP.fossil;
const L = STATIONS['fire-fossil'].labels;
/** 땅 덩이: 가운데 x, 너비, 깊이(z), 땅 겉면 높이. 1 m = 0.03 */
const GX = -0.42;
const GW = 1.4;
const GH = 0.76;
const PER_M = 0.03;
const FZ = 0.2;
const RX = -0.42;
/** 석유가 있는 층(깊이 m) */
const OIL_TOP = 19.8;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowB);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  const yOf = (m: number): number => GH - m * PER_M;

  // ── 땅속: 층마다 상자 하나(앞면이 잘린 면) ──
  const lay = (m0: number, m1: number, mat: THREE.Material): void => addStat(c, s, top, [boxG(GW, (m1 - m0) * PER_M, 0.5, GX, (yOf(m0) + yOf(m1)) / 2, FZ - 0.25)], mat);
  const P = c.P;
  const layer = (k: string, col: number): THREE.Material => P.get(`ef:lay${k}`, () => new THREE.MeshStandardMaterial({ color: c.bright ? col : new THREE.Color(col).multiplyScalar(0.7), roughness: 0.95 }));
  lay(0, 0.8, M.grass);
  lay(0.8, 5, M.soil);
  lay(5, 11, layer('1', 0xb79a72));
  lay(11, 16, layer('2', 0x9a8f80));
  lay(16, OIL_TOP, layer('3', 0x7c7468));
  lay(OIL_TOP, 24, layer('oil', 0x4a3d33));
  lay(24, GH / PER_M, layer('4', 0x8f857a));
  // 석유가 있는 층은 돌 틈의 검은 점으로(커다란 웅덩이가 아니다)
  const r = rng(11);
  const drops: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 70; i++) {
    const m = OIL_TOP + 0.5 + r() * (24 - OIL_TOP - 1);
    drops.push(boxG(0.018 + r() * 0.02, 0.008 + r() * 0.008, 0.004, GX - GW / 2 + 0.03 + r() * (GW - 0.06), yOf(m), FZ + 0.002));
  }
  addStat(c, s, top, drops, M.coal);

  // ── 시추 틀(네 다리 탑) + 도르래 ──
  const ty = GH + 0.74;
  const legs: THREE.BufferGeometry[] = [];
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ] as const) {
    legs.push(rodG([RX + a * 0.2, GH, 0.02 + b * 0.15], [RX + a * 0.05, ty, 0.02 + b * 0.05], 0.013));
  }
  for (const k of [0.25, 0.5, 0.75]) {
    const q = 0.2 - 0.15 * k;
    const z = 0.15 - 0.1 * k;
    const y = GH + 0.74 * k;
    legs.push(rodG([RX - q, y, 0.02 + z], [RX + q, y, 0.02 + z], 0.008), rodG([RX - q, y, 0.02 - z], [RX + q, y, 0.02 - z], 0.008), rodG([RX - q, y, 0.02 - z], [RX - q, y, 0.02 + z], 0.008), rodG([RX + q, y, 0.02 - z], [RX + q, y, 0.02 + z], 0.008));
  }
  legs.push(boxG(0.14, 0.03, 0.14, RX, ty, 0.02));
  addStat(c, s, top, legs, M.wood);
  // 뽑아 올린 석유가 지나는 관(탑 옆 → 통)
  const pipe: THREE.BufferGeometry[] = [rodG([RX, GH + 0.13, FZ + 0.05], [0.12, GH + 0.13, FZ + 0.05], 0.02, 10), rodG([0.12, GH + 0.13, FZ + 0.05], [0.44, GH - 0.14, FZ + 0.05], 0.02, 10)];
  addStat(c, s, top, pipe, M.steel);
  // 석유 통(앞이 보이게 유리 창) — 오른쪽 받침대 위
  addStat(c, s, top, [boxG(0.4, 0.03, 0.4, 0.56, 0.17, 0.2), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => boxG(0.04, 0.16, 0.04, 0.56 + a * 0.16, 0.08, 0.2 + b * 0.16)))], M.wood);
  const hoop = (y: number): THREE.BufferGeometry => new THREE.TorusGeometry(0.16, 0.011, 6, 32).rotateX(Math.PI / 2).translate(0.56, y, 0.2);
  const staves: THREE.BufferGeometry[] = [cylG(0.155, 0.02, 'y', 0.56, 0.195, 0.2, 24)];
  // 통널: 뒤쪽 반만 세워 앞에서 속이 보인다
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    staves.push(boxG(0.058, 0.34, 0.012, 0, 0, 0.158).rotateY(Math.PI / 2 - a).translate(0.56, 0.37, 0.2));
  }
  addStat(c, s, top, staves, M.wood);
  addStat(c, s, top, [hoop(0.24), hoop(0.38), hoop(0.53)], M.iron);
  // 석탄 덩이
  const coal: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const q = new THREE.IcosahedronGeometry(0.055 + r() * 0.02, 0);
    q.rotateX(r() * 3);
    q.rotateY(r() * 3);
    q.translate(1.0 + (r() - 0.5) * 0.3, 0.05 + (i > 7 ? 0.075 : 0), 0.46 + (r() - 0.5) * 0.24);
    coal.push(q);
  }
  addStat(c, s, top, coal, M.coal);
  photoStand(c, s, top, { lx: 0.86, lz: -0.42, y: 0.95, width: 0.8, index: 1 });

  // ── 움직이는 것 ──
  const pipeRod = new THREE.Mesh(mergeGeos([cylG(0.018, 1.36, 'y', 0, 0.68 + 0.06, 0, 12), new THREE.ConeGeometry(0.032, 0.07, 12).rotateX(Math.PI).translate(0, 0.035, 0)]), M.steel);
  pipeRod.position.set(RX, 0, FZ + 0.05);
  const cover = new THREE.Mesh(boxG(GW + 0.004, GH - 0.03, 0.01, GX, (GH - 0.03) / 2, FZ + 0.012), M.soil);
  const oilCol = new THREE.Mesh(cylG(0.024, 1, 'y', 0, 0.5, 0, 12), P.get('ef:oil', () => new THREE.MeshStandardMaterial({ color: 0x15110d, metalness: 0.2, roughness: 0.25, emissive: 0x3a2814, emissiveIntensity: 0.5 })));
  oilCol.position.set(RX, 0, FZ + 0.052);
  const barrel = new THREE.Mesh(cylG(0.15, 0.33, 'y', 0.56, 0.365, 0.2, 28), M.glass);
  const oilIn = new THREE.Mesh(cylG(0.14, 1, 'y', 0.56, 0.5, 0.2, 28), oilCol.material);
  oilIn.position.y = 0.205;
  const drip = new FlowDots(
    [
      [RX, GH + 0.13, FZ + 0.075],
      [0.12, GH + 0.13, FZ + 0.075],
      [0.44, GH - 0.14, FZ + 0.07],
      [0.52, GH - 0.3, FZ + 0.02],
      [0.54, 0.3, FZ]
    ],
    12,
    0.017,
    oilCol.material
  );
  g.add(pipeRod, cover, oilCol, barrel, oilIn, drip.mesh);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: B_COLOR });
  for (const m of [0, 6, 12, 18, 24]) tg(`${m} m`, GX - GW / 2 + 0.09, yOf(m) + (m === 0 ? 0.035 : m === 24 ? 0.02 : 0), FZ + 0.03);
  tg(L.rod!, RX - 0.34, GH + 0.34, FZ + 0.06);
  tg(L.barrel!, 0.56, 0.1, 0.42);
  tg(L.coal!, 1.0, 0.27, 0.56);

  // ── 상태 ──
  let depth = 0;
  let shown = 0;
  let pump = false;
  let rise = 0;
  let filled = 0;
  let won = false;
  let depEl: HTMLElement | null = null;

  const paint = (): void => {
    if (depEl) depEl.textContent = fill(D.depth, { 수: depth });
    cover.visible = lab.on && !lab.easy && !won;
  };
  const move = (d: number): void => {
    const n = depth + d;
    if (n > 24) return void lab.res?.set('info', D.end);
    if (n < 0) return;
    depth = n;
    pump = false;
    lab.res?.set('', '');
    paint();
  };
  const doPump = (): void => {
    if (depth === 0) return void lab.res?.set('bad', D.badZero);
    if (depth < OIL_TOP) return void lab.res?.set('bad', fill(D.badShallow, { 수: depth }));
    pump = true;
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['fire-fossil'],
    exp: D,
    notes: ['simple', D.ground],
    view: { pos: W(0.05, 1.3, 2.7), target: W(0, 0.55, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      addRow(p, btn(D.down, 'down', () => (lab.user(), move(3)), 'mk-btn mk-btn-primary'), btn(D.up, 'up', () => (lab.user(), move(-3))));
      depEl = el('p', 'ef-count');
      p.body.appendChild(depEl);
      addRow(p, btn(D.pump, 'pump', () => (lab.user(), doPump())));
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => paint(),
    reset: () => {
      depth = 0;
      pump = won = false;
      rise = filled = 0;
      paint();
    },
    demo: () => {
      for (let i = 0; i < 7; i++) lab.after(0.5 + i * 0.45, () => move(3));
      lab.after(4.4, doPump);
    },
    exit: () => {
      depEl = null;
    }
  });
  tags.add(STATIONS['fire-fossil'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });
  cover.visible = false;

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const idle = !lab.on;
      const on = idle || pump;
      shown = ease(shown, idle ? 21 : depth, d, 5);
      pipeRod.position.y = yOf(shown);
      const target = on ? 1 : 0;
      rise = target > rise ? Math.min(1, rise + d / 1.3) : Math.max(0, rise - d / 0.6);
      const y0 = yOf(shown);
      oilCol.visible = rise > 0.01;
      oilCol.position.y = y0;
      oilCol.scale.y = Math.max(0.01, (GH + 0.13 - y0) * rise);
      drip.update(d, rise >= 1 ? 0.5 : 0, 0.9 + 0.15 * Math.sin(t * 6));
      if (idle) filled = ease(filled, 0.55, d, 0.5);
      else if (rise >= 1) filled = Math.min(1, filled + d / 5);
      oilIn.visible = filled > 0.01;
      oilIn.scale.y = Math.max(0.005, 0.29 * filled);
      if (!idle && pump && !won && filled > 0.1) {
        won = true;
        lab.demoing = false;
        lab.res?.set('ok', D.success);
        paint();
      }
      if (!idle && pump && filled >= 1) pump = false;
    },
    dispose: () => lab.dispose()
  };
}
