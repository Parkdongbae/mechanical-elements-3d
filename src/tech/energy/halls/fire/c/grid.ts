// fire-grid 「전기를 나누어 주다」 — 왼쪽 발전소 → (변압기) → 전봇대의 전선 → (변압기) → 옮길 수 있는 마을. 거리가 멀수록 가는 길에 열로 바뀌는 전기가 많고,
// 변압기로 전압을 높여 보내면 덜 줄어든다(EV1-023·026). 줄어드는 몫은 체험용 숫자. 노란 점 = 전기, 붉은 점 = 가는 길에 열로 바뀐 전기.
// 실패 셋: 발전소 멈춤 · 먼데 변압기 꺼짐 · 전등이 몇 개만 켜짐.
// 그리기 호출: 마을 4 + 전등 1 + 전선 1 + 전기 점 1 + 열 점 1 + 변압기 1 + 발전기 바퀴 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, clamp01, ease, el, lerp, photoStand, plinthFor, tag, C_COLOR, HEAT, ELEC } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, type Seg, FlowDots, LampSet, Lab, Puffs, SMALL, addStat, bar, boxG, cylG, houseG, localGroup, mergeGeos, pickSeg, rodG, spokeWheelG, worldOf } from '../kit';

const D = EXP.grid;
const L = STATIONS['fire-grid'].labels;
/** 발전소 쪽 전선 끝, 마을 가운데의 가까운/먼 자리, 전선 높이 */
const X0 = -0.62;
const NEAR = -0.18;
const FAR = 0.92;
const WY = 0.62;
const WZ = 0.1;
/** 전선 두 가닥의 높이와 반 간격 */
const LY = WY + 0.035;
const GAP = 0.05;
/** 변압기가 전선보다 앞으로 나온 거리 */
const TZ = 0.14;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 땅, 발전소 건물 ──
  addStat(c, s, top, [boxG(2.52, 0.02, 1.5, 0, 0.01, 0)], M.grass);
  const ph = houseG(0.42, 0.34, 0.4, -1.0, 0.02, -0.12);
  addStat(c, s, top, [ph.wall, cylG(0.035, 0.42, 'y', -1.13, 0.62, -0.2, 14, 0.045)], M.brick);
  addStat(c, s, top, [ph.roof], M.roof);
  addStat(c, s, top, [boxG(0.12, 0.05, 0.1, -1.0, 0.045, 0.22), cylG(0.018, 0.1, 'z', -1.0, 0.17, 0.12, 12)], M.iron);
  // 전선은 늘 두 가닥 — 발전소에서 나가 마을을 거쳐 되돌아오는 닫힌 길
  // 발전소 → 첫 전봇대
  addStat(c, s, top, [-1, 1].flatMap((k) => [rodG([-0.79, 0.31, 0.02 + k * 0.04], [X0, LY, WZ + k * GAP], 0.006), cylG(0.016, 0.03, 'x', -0.785, 0.31, 0.02 + k * 0.04, 12)]), M.copper);
  // 전봇대 다섯(가로대가 전선 두 가닥을 받친다. 전선은 마을까지만 이어진다)
  const poles: THREE.BufferGeometry[] = [];
  for (const x of [X0, -0.24, 0.14, 0.52, 0.9]) poles.push(rodG([x, 0.02, WZ], [x, WY + 0.07, WZ], 0.013), boxG(0.022, 0.018, 0.15, x, WY + 0.018, WZ));
  addStat(c, s, top, poles, M.woodDark);
  // 거리 눈금
  const ticks: THREE.BufferGeometry[] = [boxG(FAR - NEAR + 0.3, 0.008, 0.025, (NEAR + FAR) / 2, 0.024, 0.68)];
  for (let i = 0; i <= 5; i++) ticks.push(boxG(0.012, 0.01, 0.08, lerp(NEAR, FAR, i / 5), 0.025, 0.66));
  addStat(c, s, top, ticks, M.paper);

  // ── 움직이는 것 ──
  const wheel = new THREE.Mesh(spokeWheelG(0.1, 0.012, 6, 0.008, 0.024, 0.03), M.brass);
  wheel.position.set(-1.0, 0.17, 0.19);
  const town = new THREE.Group();
  const walls: THREE.BufferGeometry[] = [];
  const roofs: THREE.BufferGeometry[] = [];
  const lampAt: Pt[] = [];
  [
    [-0.15, 0.5],
    [0.05, 0.4],
    [0.24, 0.52]
  ].forEach(([x, z]) => {
    const h = houseG(0.16, 0.15, 0.16, x!, 0.025, z!);
    walls.push(h.wall);
    roofs.push(h.roof);
    lampAt.push([x! - 0.04, 0.11, z! + 0.082], [x! + 0.04, 0.11, z! + 0.082]);
  });
  const townPole = [rodG([0, 0.02, WZ], [0, WY + 0.07, WZ], 0.016), boxG(0.026, 0.02, 0.16, 0, WY + 0.017, WZ)];
  // 두 가닥에서 집마다 두 가닥씩 내려온다
  const drops = [-0.15, 0.05, 0.24].flatMap((x, i) => [-1, 1].map((k) => rodG([0, LY, WZ + k * GAP], [x + k * 0.03, 0.225, [0.5, 0.4, 0.52][i]!], 0.004)));
  const lamps = new LampSet(lampAt, new THREE.BoxGeometry(0.05, 0.055, 0.008), 0x3a3f46, 0xffdf7a);
  town.add(new THREE.Mesh(mergeGeos(walls), M.wall), new THREE.Mesh(mergeGeos(roofs), M.roof), new THREE.Mesh(mergeGeos(townPole), M.woodDark), new THREE.Mesh(mergeGeos(drops), M.copper), lamps.mesh);
  const wire = new THREE.Mesh(mergeGeos([cylG(0.008, 1, 'x', 0.5, 0, -GAP, 8), cylG(0.008, 1, 'x', 0.5, 0, GAP, 8)]), M.copper);
  wire.position.set(X0, LY, WZ);
  // 변압기: 전봇대 앞 바닥에 놓이고, 두 단자가 두 가닥에 이어진다
  const trans = new THREE.InstancedMesh(mergeGeos([boxG(0.13, 0.17, 0.12, 0, 0.085, 0), rodG([-0.035, 0.21, 0], [-0.02, LY - 0.02, -TZ - GAP], 0.006), rodG([0.035, 0.21, 0], [0.02, LY - 0.02, -TZ + GAP], 0.006), cylG(0.014, 0.05, 'y', -0.035, 0.19, 0, 8), cylG(0.014, 0.05, 'y', 0.035, 0.19, 0, 8),boxG(0.15, 0.015, 0.14, 0, 0.17, 0), ...[-1, 0, 1].map((k) => boxG(0.012, 0.13, 0.15, k * 0.04, 0.08, 0))]), M.steel, 2);
  trans.frustumCulled = false;
  const dots = new FlowDots([[X0, WY, WZ], [FAR, WY, WZ]], 16, 0.02, M.elec);
  const heat = new Puffs(12, M.heat);
  const upT = tag(L.up!, 0.05, ELEC);
  const dnT = tag(L.down!, 0.05, ELEC);
  const hiT = tag(D.high, 0.05, HEAT);
  const loT = tag(D.low, 0.05, 0x8fa0b0);
  g.add(wheel, town, wire, trans, dots.mesh, heat.mesh, upT, dnT, hiT, loT);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: C_COLOR });
  tg(L.plant!, -1.0, 0.92, 0.0);
  tg(L.rail!, NEAR - 0.22, 0.05, 0.7);
  photoStand(c, s, top, { lx: 0.7, lz: -0.55, y: 1.02, width: 0.72, index: 0 });

  // ── 상태 ──
  let dist = 0;
  let run = true;
  let tr = false;
  let shown = 0;
  let glow = 0;
  let slider: { set(v: number): void } | null = null;
  let segs: Seg[] = [];
  let bars: Bar[] = [];
  let barBox: HTMLElement | null = null;
  let litEl: HTMLElement | null = null;

  /** 가는 길에 열로 바뀌는 몫(체험용 숫자) */
  const loss = (dd: number, t: boolean): number => (t ? 0.06 : 0.85) * dd;
  const litN = (): number => (run ? Math.round(6 * (1 - loss(dist, tr))) : 0);
  const paint = (): void => {
    const n = litN();
    if (litEl) litEl.textContent = fill(D.lit, { 수: n });
    if (barBox) barBox.style.display = lab.easy ? '' : 'none';
    bars[0]?.set(run ? 1 - loss(dist, tr) : 0);
    bars[1]?.set(run ? loss(dist, tr) : 0);
  };
  const say = (): void => {
    const n = litN();
    if (!run) lab.res?.set('bad', D.badPlant);
    else if (dist >= 0.95 && tr) {
      lab.demoing = false;
      lab.res?.set('ok', D.success);
    } else if (dist >= 0.95) lab.res?.set('bad', D.badFar);
    else if (n < 6) lab.res?.set('bad', D.badDim);
    else lab.res?.set('info', D.near);
  };
  const change = (): void => {
    paint();
    // 끄는 동안에는 말하지 않고, 손을 멈추면 결과를 말한다
    pend = 0.45;
  };
  let pend = 0;

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['fire-grid'],
    exp: D,
    notes: ['exp', 'simple', 'size', D.flow],
    view: { pos: W(0.05, 1.45, 2.6), target: W(0, 0.5, 0) },
    bubbleY: top + 1.6,
    controls: (p) => {
      slider = p.slider({ label: D.dist, min: 0, max: 10, step: 1, value: 0, ends: D.distEnds, format: () => '', onInput: (v) => (lab.user(), (dist = v / 10), change()) });
      segs = [pickSeg(p, D.trans, D.transOn, 'tr', (i) => (lab.user(), (tr = i === 1), change())), pickSeg(p, D.plant, D.plants, 'plant', (i) => (lab.user(), (run = i === 0), change()))];
      litEl = el('p', 'ef-count');
      p.body.appendChild(litEl);
      barBox = el('div');
      bars = [bar(barBox, D.arrive, 'rgba(255,198,41,.7)'), bar(barBox, D.lost, 'rgba(232,80,44,.75)')];
      p.body.appendChild(barBox);
    },
    level: () => paint(),
    reset: () => {
      dist = 0;
      run = true;
      tr = false;
      pend = 0;
      slider?.set(0);
      segs[0]?.set(0);
      segs[1]?.set(0);
      paint();
    },
    demo: () => {
      for (let i = 1; i <= 10; i++)
        lab.after(0.5 + i * 0.16, () => {
          dist = i / 10;
          slider?.set(i);
          paint();
        });
      lab.after(2.5, say);
      lab.after(5.5, () => {
        tr = true;
        segs[0]?.set(1);
        paint();
        say();
      });
    },
    exit: () => {
      slider = null;
      segs = [];
      bars = [];
      barBox = litEl = null;
    }
  });
  tags.add(STATIONS['fire-grid'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });

  const dm = new THREE.Object3D();
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (pend > 0) {
        pend -= d;
        if (pend <= 0 && lab.on) say();
      }
      const idle = !lab.on;
      const dd = idle ? 1 : dist;
      const tt = idle ? true : tr;
      const on = idle || run;
      shown = ease(shown, dd, d, 6);
      const tx = lerp(NEAR, FAR, shown);
      town.position.x = tx;
      wire.scale.x = tx - X0;
      dots.setPath([
        [X0, LY, WZ + GAP],
        [tx, LY, WZ + GAP]
      ]);
      dots.update(d, on ? 0.55 : 0);
      const ls = on ? loss(shown, tt) : 0;
      dots.upTo = 1;
      if (on) wheel.rotation.z -= 5 * d;
      // 열 점: 전선 위로 피어오른다(줄어든 몫만큼 많다)
      const many = Math.round(12 * clamp01(ls * 1.15));
      heat.update(many > 0, (i) => {
        const u = (t * 0.5 + i * 0.37) % 1;
        return [X0 + ((i * 0.618) % 1) * (tx - X0), WY + 0.06 + u * 0.16, WZ, i < many ? 0.013 * Math.sin(u * Math.PI) : 0];
      });
      trans.visible = tt;
      [X0, tx].forEach((x, i) => {
        // 마을 쪽은 집에 가리지 않게 전봇대에서 조금 왼쪽
        dm.position.set(i ? x - 0.2 : x, 0.02, WZ + TZ);
        dm.updateMatrix();
        trans.setMatrixAt(i, dm.matrix);
      });
      trans.instanceMatrix.needsUpdate = true;
      upT.visible = dnT.visible = tt && lab.on;
      upT.position.set(X0 + 0.02, 0.35, WZ + 0.24);
      dnT.position.set(tx - 0.3 < X0 + 0.42 ? X0 + 0.46 : tx - 0.3, tx - 0.3 < X0 + 0.42 ? 0.46 : 0.35, WZ + 0.24);
      hiT.visible = tt;
      loT.visible = !tt;
      hiT.position.set((X0 + tx) / 2, WY + 0.17, WZ + 0.02);
      loT.position.copy(hiT.position);
      glow = ease(glow, on ? 6 * (1 - loss(dd, tt)) : 0, d, 7);
      for (let i = 0; i < 6; i++) lamps.set(i, Math.round(clamp01(Math.round(glow) - i) * 20) / 20);    },
    dispose: () => lab.dispose()
  };
}
