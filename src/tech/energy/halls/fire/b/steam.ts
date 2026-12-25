// fire-steam 「증기」 — 벽돌 아궁이의 석탄 불 → 보일러 → 증기 길 문 → 누운 원통의 피스톤 → 막대 → 바퀴(EV1-013). 바퀴 열두 번을 돌리는 데 쓴 석탄을 두 기관에서 견준다.
// 보통 기관은 석탄 하나로 4바퀴, 와트의 초기 기관은 12바퀴(「3분의 1쯤」 EV1-012 를 체험용 숫자로). 불꽃은 아궁이 안에만 있다.
// 실패: 물 없음 · 석탄 없음 · 아직 끓지 않음 · 석탄이 다 탐 · 증기 길 닫힘.
// 증기는 피스톤의 양쪽을 번갈아 민다(미는 쪽 칸이 하얗게 찬다) — 단순하게 그린 모형.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, el, ease, photoStand, placeRod, plinthFor, B_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, type Seg, Flame, FlowDots, Lab, SMALL, addRow, addStat, bar, boxG, cylG, localGroup, mergeGeos, pickSeg, rodG, spokeWheelG, steamMat, v3, worldOf } from '../kit';

const D = EXP.steam;
const L = STATIONS['fire-steam'].labels;
const BX = -0.88;
/** 원통·바퀴 축 높이, 바퀴 가운데 x, 크랭크 반지름, 막대 길이 */
const CY = 0.56;
const FX = 0.82;
const CR = 0.12;
const LR = 0.4;
/** 피스톤이 다니는 원통 안쪽 */
const X0 = -0.24;
const X1 = 0.12;
const PER = [4, 12];
const GOAL = 12;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowB);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 움직이지 않는 것 ──
  addStat(c, s, top, [boxG(0.62, 0.04, 0.6, BX, 0.02, 0), boxG(0.06, 0.34, 0.6, BX - 0.28, 0.21, 0), boxG(0.06, 0.34, 0.6, BX + 0.28, 0.21, 0), boxG(0.5, 0.34, 0.06, BX, 0.21, -0.27), boxG(0.5, 0.06, 0.06, BX, 0.35, 0.27), boxG(0.08, 0.9, 0.08, BX - 0.24, 0.83, -0.26)], M.brick);
  // 보일러: 누운 원통. 앞에 유리 눈금창
  addStat(c, s, top, [cylG(0.25, 0.56, 'x', BX, 0.6, -0.02, 32), cylG(0.1, 0.07, 'y', BX + 0.02, 0.86, -0.02, 20)], M.copper);
  addStat(c, s, top, [cylG(0.262, 0.02, 'x', BX - 0.2, 0.6, -0.02, 32), cylG(0.262, 0.02, 'x', BX + 0.2, 0.6, -0.02, 32), boxG(0.09, 0.3, 0.02, BX, 0.62, 0.235)], M.brass);
  // 증기관: 보일러 위 → 오른쪽 → 원통
  addStat(c, s, top, [rodG([BX + 0.02, 0.88, -0.02], [BX + 0.02, 0.98, -0.02], 0.026, 12), rodG([BX + 0.02, 0.98, -0.02], [-0.06, 0.98, -0.02], 0.026, 12), rodG([-0.06, 0.98, -0.02], [-0.06, CY + 0.12, -0.02], 0.026, 12)], M.brass);
  // 원통 받침, 원통 양 끝, 바퀴 받침
  addStat(
    c,
    s,
    top,
    [
      boxG(0.46, 0.06, 0.26, -0.06, 0.03, 0),
      boxG(0.08, 0.38, 0.16, -0.18, 0.24, 0),
      boxG(0.08, 0.38, 0.16, 0.06, 0.24, 0),
      cylG(0.13, 0.03, 'x', X0 - 0.03, CY, 0, 28),
      cylG(0.13, 0.03, 'x', X1 + 0.05, CY, 0, 28),
      boxG(0.38, 0.018, 0.05, 0.42, CY - 0.045, 0),
      boxG(0.04, CY - 0.05, 0.05, 0.3, (CY - 0.05) / 2, 0),
      boxG(0.04, CY - 0.05, 0.05, 0.58, (CY - 0.05) / 2, -0.0),
      boxG(0.14, CY, 0.05, FX, CY / 2, -0.17),
      boxG(0.2, 0.03, 0.12, FX, 0.015, -0.17),
      cylG(0.045, 0.06, 'z', FX, CY, -0.17, 16)
    ],
    M.iron
  );
  addStat(c, s, top, [boxG(0.36, 0.03, 0.2, -0.4, 0.015, 0.55)], M.woodDark);

  // ── 움직이는 것 ──
  const glassCyl = new THREE.Mesh(cylG(0.12, X1 - X0 + 0.05, 'x', (X0 + X1) / 2 + 0.01, CY, 0, 28), M.glass);
  glassCyl.renderOrder = 4;
  const water = new THREE.Mesh(boxG(0.05, 1, 0.006, BX, 0.5, 0.248), M.water);
  const valve = new THREE.Mesh(mergeGeos([cylG(0.045, 0.05, 'z', 0, 0, 0, 16), boxG(0.03, 0.2, 0.02, 0, 0.08, 0.035)]), M.steel);
  valve.position.set(-0.42, 0.98, 0.0);
  const piston = new THREE.Mesh(mergeGeos([cylG(0.115, 0.045, 'x', 0, 0, 0, 28), cylG(0.014, 0.42, 'x', 0.21, 0, 0, 10), boxG(0.06, 0.06, 0.06, 0.42, 0, 0)]), M.steel);
  const conRod = new THREE.Mesh(cylG(0.013, 1, 'y', 0, 0, 0, 10), M.steel);
  const wheel = new THREE.Mesh(mergeGeos([spokeWheelG(0.4, 0.028, 6, 0.014, 0.06, 0.07), cylG(0.024, 0.32, 'z', 0, 0, 0.02, 12)]), M.steelDark);
  wheel.position.set(FX, CY, -0.05);
  const crank = new THREE.Mesh(mergeGeos([boxG(CR + 0.05, 0.05, 0.025, CR / 2, 0, 0.03), cylG(0.016, 0.08, 'z', CR, 0, 0.06, 12), new THREE.SphereGeometry(0.03, 12, 8).translate(0.4, 0, -0.02)]), M.brass);
  crank.position.set(FX, CY, 0.06);
  const push = new THREE.Mesh(cylG(0.108, 1, 'x', 0.5, 0, 0, 24), steamMat(c));
  const steamPath: Pt[] = [
    [BX + 0.02, 0.9, 0.05],
    [BX + 0.02, 0.98, 0.05],
    [-0.06, 0.98, 0.05],
    [-0.06, CY + 0.08, 0.05]
  ];
  const dots = new FlowDots(steamPath, 12, 0.021, c.P.get('ef:steamDot', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.45 })));
  const flame = new Flame(8, 0.16, 0.2);
  flame.mesh.position.set(BX, 0.08, 0.06);
  // 석탄: 아궁이 안 3 + 쓴 석탄 접시 6(앞줄 = 보통 기관, 뒷줄 = 와트)
  const coal = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), M.coal, 9);
  coal.frustumCulled = false;
  g.add(glassCyl, water, valve, piston, conRod, wheel, crank, push, dots.mesh, flame.mesh, coal);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: B_COLOR });
  tg(L.boiler!, BX, 1.12, 0.12);
  tg(L.valve!, -0.3, 1.19, 0.12);
  tg(L.piston!, -0.05, CY - 0.2, 0.17);
  tg(L.wheel!, FX + 0.12, CY + 0.52, 0.1);
  tg(L.coal!, -0.4, 0.045, 0.74);
  photoStand(c, s, top, { lx: 0.3, lz: -0.6, y: 0.98, width: 0.5, index: 4 });

  // ── 상태 ──
  let engine = 0;
  let wet = false;
  let coalIn = 0;
  let burned = 0;
  let fuel = 0;
  let heat = 0;
  let open = false;
  let turns = 0;
  let w = 0;
  let ang = 2.2;
  let level = 0;
  const done: (number | null)[] = [null, null];
  let eng: Seg | null = null;
  let steps: HTMLButtonElement[] = [];
  let boil: Bar | null = null;
  let turnB: Bar | null = null;
  let cmp: Bar[] = [];
  let cmpBox: HTMLElement | null = null;

  const nextStep = (): number => (!wet ? 0 : coalIn === 0 || fuel <= 0 ? 1 : heat >= 1 && !open ? 2 : -1);
  const paint = (): void => {
    const n = nextStep();
    steps.forEach((b, i) => b.classList.toggle('ef-blink', lab.easy && i === n && turns < GOAL));
    if (steps[2]) steps[2].textContent = open ? D.close : D.steps[2]!;
    if (cmpBox) cmpBox.style.display = done[0] !== null || done[1] !== null ? '' : 'none';
    cmp.forEach((b, i) => b.set((done[i] ?? 0) / 3, done[i] === null ? '' : fill(D.fuelN, { 수: done[i]! })));
  };
  const clearRun = (): void => {
    wet = open = false;
    coalIn = burned = fuel = heat = turns = 0;
  };
  /** 열두 바퀴를 다 돌린 뒤 단추를 또 누르면 결과를 그대로 보여 준다 */
  const finished = (): boolean => {
    if (turns < GOAL - 1e-6) return false;
    const both = done[0] !== null && done[1] !== null;
    lab.res?.set('ok', both ? D.success : fill(D.done, { 수: GOAL / PER[engine]!, 다음: D.engines[1 - engine]! }));
    paint();
    return true;
  };
  const doWater = (): void => {
    if (finished()) return;
    wet = true;
    lab.res?.set('', '');
    paint();
  };
  const doCoal = (): void => {
    if (finished()) return;
    if (!wet) return void lab.res?.set('bad', D.badNoWater);
    // 열두 바퀴에 드는 만큼까지만 들어간다(보통 기관 셋, 와트의 초기 기관 하나)
    if (coalIn * PER[engine]! >= GOAL) return;
    if (coalIn === 0 || heat < 1) lab.res?.set('', '');
    coalIn++;
    fuel += PER[engine]!;
    paint();
  };
  const doOpen = (): void => {
    if (finished()) return;
    if (open) {
      open = false;
      lab.res?.set('bad', D.badShut);
    } else if (!wet) lab.res?.set('bad', D.badNoWater);
    else if (coalIn === 0 || fuel <= 0) lab.res?.set('bad', D.badNoCoal);
    else if (heat < 1) lab.res?.set('bad', D.badCold);
    else {
      open = true;
      lab.res?.set('info', D.run);
    }
    paint();
  };
  const setEngine = (i: number): void => {
    engine = i;
    clearRun();
    lab.res?.set('', '');
    eng?.set(i);
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['fire-steam'],
    exp: D,
    notes: ['exp', 'simple', 'size'],
    view: { pos: W(0.05, 1.4, 2.75), target: W(0, 0.6, 0) },
    bubbleY: top + 1.65,
    controls: (p) => {
      eng = pickSeg(p, D.engine, D.engines, 'eng', (i) => (lab.user(), setEngine(i)));
      steps = [btn(D.steps[0]!, 'water', () => (lab.user(), doWater())), btn(D.steps[1]!, 'coal', () => (lab.user(), doCoal())), btn(D.steps[2]!, 'open', () => (lab.user(), doOpen()))];
      addRow(p, ...steps);
      boil = bar(p.body, D.boil, 'rgba(232,80,44,.8)');
      turnB = bar(p.body, D.turns, 'rgba(92,184,90,.8)');
      cmpBox = el('div');
      cmpBox.appendChild(el('div', 'ef-sec', D.compare));
      cmp = D.engines.map((t) => bar(cmpBox!, t, 'rgba(120,110,105,.75)'));
      p.body.appendChild(cmpBox);
    },
    level: () => paint(),
    reset: () => {
      done[0] = done[1] = null;
      setEngine(0);
    },
    demo: () => {
      lab.after(0.7, doWater);
      lab.after(1.8, doCoal);
      lab.after(2.6, doCoal);
      lab.after(6.2, doOpen);
      lab.after(8.4, doCoal);
    },
    exit: () => {
      eng = boil = turnB = null;
      steps = [];
      cmp = [];
      cmpBox = null;
    }
  });
  tags.add(STATIONS['fire-steam'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });

  const dm = new THREE.Object3D();
  const a0 = v3(0, 0, 0);
  const b0 = v3(0, 0, 0);
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const idle = !lab.on;
      const wasHot = heat >= 1;
      const fire = idle || (coalIn > 0 && fuel > 0);
      if (!idle) {
        if (wet && fire) heat = Math.min(1, heat + d / 3.2);
        else heat = Math.max(0, heat - d / 5);
        if (!wasHot && heat >= 1 && !open) {
          lab.res?.set('info', D.ready);
          paint();
        }
        const running = open && wet && heat >= 0.55 && fuel > 0 && turns < GOAL;
        w = ease(w, running ? 5.2 : 0, d, running ? 2 : 3);
        if (running) {
          const step = (w * d) / (Math.PI * 2);
          const before = fuel;
          turns = Math.min(GOAL, turns + step);
          fuel = Math.max(0, fuel - step);
          burned = coalIn - fuel / PER[engine]!;
          if (turns >= GOAL - 1e-6) {
            // 끝: 쓴 석탄을 센다(4바퀴에 하나, 와트는 12바퀴에 하나)
            const used = GOAL / PER[engine]!;
            done[engine] = used;
            burned = used;
            open = false;
            lab.demoing = false;
            finished();
          } else if (before > 0 && fuel <= 1e-6) {
            fuel = 0;
            lab.res?.set('bad', D.badOut);
            paint();
          }
        }
        boil?.set(heat);
        turnB?.set(turns / GOAL, fill(D.turnsN, { 수: Math.floor(turns + 1e-6) }));
      } else w = ease(w, 2.4, d, 2);

      ang += w * d;
      // 크랭크 각 ang(축 z 둘레, 위에서 앞으로) → 피스톤 자리
      const cx = Math.cos(ang) * CR;
      const cy = Math.sin(ang) * CR;
      wheel.rotation.z = ang;
      crank.rotation.z = ang;
      const xh = FX + cx - Math.sqrt(LR * LR - cy * cy);
      const px = xh - 0.42;
      piston.position.set(px, CY, 0);
      placeRod(conRod, a0.set(xh, CY, 0.07), b0.set(FX + cx, CY + cy, 0.12));
      const flowing = idle || (open && heat > 0.3 && fuel > 0);
      // 피스톤이 오른쪽으로 가면 왼쪽 칸에, 왼쪽으로 가면 오른쪽 칸에 증기가 찬다
      const right = cy < 0;
      push.visible = flowing;
      if (right) {
        push.position.set(X0 - 0.01, CY, 0);
        push.scale.x = Math.max(0.01, px - 0.024 - X0);
      } else {
        push.position.set(px + 0.024, CY, 0);
        push.scale.x = Math.max(0.01, X1 + 0.03 - px - 0.024);
      }
      dots.upTo = flowing ? 1 : 0.42;
      dots.update(d, idle || heat >= 1 ? (flowing ? 0.7 : 0.12) : 0);
      valve.rotation.z = ease(valve.rotation.z, flowing || open ? -Math.PI / 2 : 0, d, 8);
      level = ease(level, idle || wet ? 1 : 0, d, 3);
      water.position.y = 0.49;
      water.scale.y = Math.max(0.004, 0.2 * level);
      flame.update(t, fire ? 1 : 0);
      const inside = idle ? 3 : Math.min(3, Math.ceil(fuel / PER[engine]! - 1e-6));
      for (let i = 0; i < 9; i++) {
        let on = false;
        if (i < 3) {
          on = i < inside;
          dm.position.set(BX - 0.12 + i * 0.12, 0.085, 0.12);
        } else {
          const row = i < 6 ? 0 : 1;
          const k = (i - 3) % 3;
          on = idle ? row === 0 || k === 0 : k < (done[row] ?? (row === engine ? Math.floor(burned + 1e-6) : 0));
          dm.position.set(-0.5 + k * 0.1, 0.07, 0.6 - row * 0.1);
        }
        dm.rotation.set(i, i * 2, 0);
        dm.scale.setScalar(on ? (i < 3 ? 1 : 0.85) : 1e-4);
        dm.updateMatrix();
        coal.setMatrixAt(i, dm.matrix);
      }
      coal.instanceMatrix.needsUpdate = true;
    },
    dispose: () => lab.dispose()
  };
}
