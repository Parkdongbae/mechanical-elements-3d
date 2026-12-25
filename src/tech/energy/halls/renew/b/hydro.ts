// renew-hydro 「수력 발전과 다목적 댐」 — 저수지 → 수문 → 댐 속 관 → 터빈 → (같은 축) 발전기 → 전선 → 마을 전등 셋(EV2-013). 터빈을 지난 물은 강으로 나간다.
// 댐의 앞쪽 한 켜는 유리로 잘라 보여, 물이 관을 따라 흘러내리는 것이 보인다. 물의 힘 = 물 높이 × 흐르는 물(체험용).
// 실패: 수문이 닫힘 / 물이 낮음 / 흐르는 물이 적음.
// 그리기 호출: 저수지 물 1 + 수문 1 + 터빈 1 + 물 점 2 + 전기 점 1 + 창 1 + 유리.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, el, ease, photoStand, plinthFor, B_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, FlowDots, Lab, SMALL, addRow, addStat, boxG, cylG, localGroup, mergeGeos, pairG, pickSeg, rodG, shift, worldOf } from '../kit';
import { Village, genG, turbineG } from '../power';

const D = EXP.hydro;
const L = STATIONS['renew-hydro'].labels;
const X0 = -1.2;
const X1 = -0.3;
const Z0 = -0.5;
const Z1 = 0.35;
/** 저수지 바닥, 관이 지나는 z, 터빈 축 */
const BED = 0.12;
const PZ = 0.27;
const TX = 0.3;
const TY = 0.17;
const GX = 0.72;
const FLOW = [0, 0.5, 1];
/** 전선 두 가닥의 반 간격 */
const OFF: Pt = [0.018, 0, 0.018];

function damShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(X1, 0);
  s.lineTo(0.12, 0);
  s.lineTo(-0.16, 0.8);
  s.lineTo(-0.16, 0.92);
  s.lineTo(X1, 0.92);
  s.closePath();
  return s;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowB);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 움직이지 않는 것 ──
  // 땅: 저수지 바닥과 둘레 언덕
  const hill = new THREE.Shape();
  hill.moveTo(-1.28, 0);
  hill.lineTo(X1 + 0.02, 0);
  hill.lineTo(X1 + 0.02, 0.86);
  hill.quadraticCurveTo(-0.6, 1.0, -0.86, 0.94);
  hill.quadraticCurveTo(-1.1, 0.9, -1.28, 0.98);
  hill.closePath();
  const hg = new THREE.ExtrudeGeometry(hill, { depth: 0.24, bevelEnabled: false, curveSegments: 10 });
  hg.translate(0, 0, -0.74);
  addStat(c, s, top, [hg, boxG(0.08, 0.9, 0.86, -1.24, 0.45, -0.07), boxG(1.12, 0.02, 1.0, 0.7, 0.01, -0.24)], M.grass);
  addStat(c, s, top, [boxG(X1 - X0, BED, Z1 - Z0, (X0 + X1) / 2, BED / 2, (Z0 + Z1) / 2)], M.soil);
  // 댐: 뒤쪽은 통째, 앞 한 켜는 유리
  const dg = new THREE.ExtrudeGeometry(damShape(), { depth: 0.67, bevelEnabled: false });
  dg.translate(0, 0, Z0);
  addStat(c, s, top, [dg], M.stone);
  const cut = new THREE.ExtrudeGeometry(damShape(), { depth: Z1 - 0.17, bevelEnabled: false });
  cut.translate(0, 0, 0.17);
  addStat(c, s, top, [cut], M.glass);
  // 물 높이 눈금
  addStat(c, s, top, [boxG(0.03, 0.72, 0.015, X0 + 0.09, BED + 0.36, Z1 + 0.012)], M.paper);
  addStat(c, s, top, [1, 2, 3, 4, 5].map((i) => boxG(0.055, 0.009, 0.018, X0 + 0.1, BED + 0.02 + i * 0.13, Z1 + 0.014)), M.iron);
  // 관(댐 속) + 터빈 통
  addStat(c, s, top, [rodG([X1, 0.26, PZ], [0.1, TY, PZ], 0.052, 16), rodG([0.1, TY, PZ], [0.16, TY, PZ], 0.052, 16)], M.glass);
  addStat(c, s, top, [cylG(0.127, 0.3, 'x', TX, TY, PZ, 30)], M.glass);
  addStat(c, s, top, [cylG(0.134, 0.02, 'x', TX - 0.15, TY, PZ, 30), cylG(0.134, 0.02, 'x', TX + 0.15, TY, PZ, 30), boxG(0.03, 0.06, 0.16, TX - 0.14, 0.03, PZ), boxG(0.03, 0.06, 0.16, TX + 0.14, 0.03, PZ)], M.steelDark);
  const gen = genG(GX, TY, PZ, 0.125, 0.02);
  addStat(c, s, top, gen.iron, M.iron);
  addStat(c, s, top, gen.copper, M.copper);
  // 강
  addStat(c, s, top, [boxG(1.16, 0.02, 0.3, 0.68, 0.012, 0.58)], M.stoneDark);
  addStat(c, s, top, [boxG(1.14, 0.014, 0.25, 0.68, 0.028, 0.58), boxG(0.2, 0.014, 0.2, TX + 0.08, 0.028, 0.42)], M.water);
  // 전선: 발전기 → 전봇대 → 집
  const homes: Pt[] = [
    [0.46, 0.02, -0.32],
    [0.8, 0.02, -0.32],
    [1.12, 0.02, -0.32]
  ];
  const wire: Pt[] = [
    [GX, TY + 0.12, PZ],
    [0.95, 0.52, 0.02],
    [1.12, 0.34, -0.3],
    [0.8, 0.34, -0.3],
    [0.46, 0.34, -0.3]
  ];
  addStat(c, s, top, [rodG([0.95, 0.02, 0.02], [0.95, 0.53, 0.02], 0.013), boxG(0.12, 0.014, 0.05, 0.95, 0.51, 0.02)], M.woodDark);
  // 전선은 두 가닥(발전기에서 나가 집들을 거쳐 되돌아오는 닫힌 길) — 집마다 지붕으로 두 가닥이 내려온다
  addStat(c, s, top, [...pairG(wire, 0.0065, OFF), ...homes.flatMap(([x]) => [-1, 1].map((k) => rodG([x + k * 0.03, 0.34, -0.3 + k * OFF[2]], [x + k * 0.03, 0.27, -0.3 + k * OFF[2]], 0.0055)))], M.copper);
  const town = new Village(c, s, top, homes, 0.22);

  // ── 움직이는 것 ──
  const lake = new THREE.Mesh(boxG(X1 - X0 - 0.004, 1, Z1 - Z0 - 0.01, (X0 + X1) / 2, 0.5, (Z0 + Z1) / 2), M.water);
  lake.position.y = BED;
  const gate = new THREE.Mesh(mergeGeos([boxG(0.02, 0.16, 0.13, 0, 0.08, 0), rodG([0, 0.15, 0], [0, 0.86, 0], 0.009, 8), new THREE.TorusGeometry(0.045, 0.01, 8, 20).translate(0, 0.9, 0)]), M.brass);
  gate.position.set(X1 - 0.02, 0.18, PZ);
  const spin = new THREE.Mesh(turbineG(1.25, 0.52, 0.18), M.steel);
  spin.position.set(TX, TY, PZ);
  const white = c.P.get('rn:foam', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x9fdcff, emissiveIntensity: 0.55, roughness: 0.4 }));
  const pipe = new FlowDots([[-0.62, 0.3, PZ], [X1, 0.26, PZ], [0.1, TY, PZ], [TX + 0.1, TY - 0.03, PZ], [TX + 0.1, 0.045, 0.42], [0.5, 0.045, 0.58], [1.22, 0.045, 0.58]], 26, 0.02, white);
  const elec = new FlowDots(shift(wire, OFF), 18, 0.0145, M.elec);
  g.add(lake, gate, spin, pipe.mesh, elec.mesh, town.win.mesh);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: B_COLOR });
  tg(L.lake!, -0.76, 0.2, Z1 + 0.03);
  tg(L.gate!, -0.24, 1.18, PZ);
  tg(L.turbine!, TX - 0.06, 0.4, PZ + 0.08);
  tg(L.gen!, GX + 0.05, 0.4, PZ + 0.1);
  tg(L.wire!, 1.12, 0.6, 0.02);
  tg(L.level!, X0 + 0.2, 0.055, Z1 + 0.05);
  tg(L.river!, 1.02, 0.07, 0.72);
  photoStand(c, s, top, { lx: -0.9, lz: -0.68, y: 1.26, width: 0.56, index: 2 });
  photoStand(c, s, top, { lx: 0.86, lz: -0.66, y: 0.72, width: 0.44, index: 0 });

  // ── 상태 ──
  let level = 1;
  let open = 0;
  let h = 1;
  let w = 0;
  let op = 0;
  let sl: { set(v: number): void } | null = null;
  let seg: Seg | null = null;
  let say: HTMLElement | null = null;
  const lampsOf = (p: number): number => (p >= 0.8 ? 3 : p >= 0.5 ? 2 : p >= 0.3 ? 1 : 0);
  const power = (): number => (level / 5) * FLOW[open]!;
  const paint = (): void => {
    if (!say) return;
    say.style.display = lab.easy ? '' : 'none';
    say.textContent = open === 0 ? D.flow[0]! : fill(D.flow[1]!, { 수: lampsOf(power()) });
  };
  const judge = (): void => {
    lab.demoing = false;
    const n = lampsOf(power());
    if (n === 3) lab.res?.set('ok', D.success);
    else if (open === 0) lab.res?.set('bad', D.badShut);
    else if (open === 1 && level >= 4) lab.res?.set('bad', fill(D.badLittle, { 수: n }));
    else lab.res?.set('bad', n ? fill(D.badLow, { 수: n }) : D.badLow0);
  };
  const change = (): void => {
    lab.res?.set('', '');
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['renew-hydro'],
    exp: D,
    notes: ['simple', 'size', 'exp'],
    view: { pos: W(0.15, 1.6, 2.75), target: W(0, 0.45, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      const q = p.slider({
        label: D.level,
        min: 1,
        max: 5,
        step: 1,
        value: 1,
        ends: D.levelEnds,
        format: (v) => `${v} / 5`,
        onInput: (v) => {
          lab.user();
          level = v;
          change();
        }
      });
      q.input.dataset.k = 'level';
      sl = q;
      seg = pickSeg(p, D.gate, D.gates, 'gate', (i) => (lab.user(), (open = i), change()));
      say = el('p', 'rn-state');
      p.body.appendChild(say);
      addRow(p, btn(D.go, 'go', () => (lab.user(), judge()), 'mk-btn mk-btn-primary'));
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: paint,
    reset: () => {
      level = 1;
      open = 0;
      sl?.set(1);
      seg?.set(0);
      paint();
    },
    demo: () => {
      for (let i = 2; i <= 5; i++) lab.after(0.3 + i * 0.35, () => ((level = i), sl?.set(i), paint()));
      lab.after(2.8, () => ((open = 2), seg?.set(2), paint()));
      lab.after(5, judge);
    },
    exit: () => {
      sl = seg = null;
      say = null;
    }
  });
  tags.add(STATIONS['renew-hydro'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const lv = lab.on ? level : 4;
      const o = lab.on ? open : 2;
      const p = (lv / 5) * FLOW[o]!;
      h = ease(h, lv, d, 3);
      lake.scale.y = 0.02 + h * 0.13 + Math.sin(t * 1.6) * 0.002;
      op = ease(op, FLOW[o]!, d, 5);
      gate.position.y = 0.18 + op * 0.15;
      w = ease(w, p * 9, d, 1.8);
      if (w < 0.02) w = 0;
      spin.rotation.x += w * d;
      pipe.update(d, op > 0.05 ? 0.25 + p * 1.0 : 0);
      const n = lampsOf((w / 9) * 1.03);
      town.count(n);
      elec.update(d, n > 0 ? 0.3 + p * 0.6 : 0);
    },
    dispose: () => lab.dispose()
  };
}
