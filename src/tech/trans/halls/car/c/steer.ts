// car-steer-brake 「조향과 제동」 — 받침 위에 (왼쪽) 위에서 본 네 바퀴 차: 두 앞바퀴를 따로 꺾고, 바퀴 축을 늘인 선이 뒷바퀴 차축 선과 한 점에서 만나는지 본다(안쪽 바퀴를 더 꺾는 짜임).
// (오른쪽 뒤) 드럼 브레이크와 디스크 브레이크 단면 모형(마찰로 열이 나 달아오름). (앞) 작은 차가 달려 정지선 앞 노란 칸에 멈추는 길.
// 체험 둘(조향 / 멈추기). 모든 각·거리·온도는 체험용 숫자. 값 표 T2-056 ~ T2-064 의 원리 범위에서만 쓴다.
//   조향: 안쪽·바깥 앞바퀴 각을 따로 정해 「굽은 길 돌아 보기」. 알맞은 각(안쪽 > 바깥, 선이 한 점에 모임)이면 부드럽게 돌고, 아니면 바퀴가 옆으로 끌려 붉게 변한다.
//   멈추기: 빠르기·브레이크 종류·밟는 자리를 정해 「달려 보기」. 너무 늦게 밟으면 정지선을 지나치고, 너무 일찍 밟으면 못 닿고, 연달아 세게 밟으면(드럼) 뜨거워져 제동력이 떨어진다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Exp, el, levelRow, infoInto, ease, clamp01, rod, placeRod, slotView, C_COLOR } from '../common';
import { STEER, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type ExperienceCtx, resultScroll, makeBase, seal, box, cyl, wheel, labels, registerStation, lod, paint } from './base';

const D2R = Math.PI / 180;
/** 차의 틀: 뒷바퀴 차축 x, 앞바퀴 차축 x, 왼쪽(안쪽) 바퀴 z, 오른쪽(바깥) 바퀴 z */
const XR = -0.7;
const XF = -0.1;
const ZI = -0.35;
const ZO = -0.75;
const ZC = -0.55;
/** 돌 때의 중심(뒷바퀴 차축 선 위) z */
const CZ = 0.65;
/** 알맞은 각(체험용): 안쪽 = atan(축거 / (반경 − 바퀴 간격 / 2)) 꼴 */
const IDEAL_IN = Math.atan((XF - XR) / (CZ - ZI)) / D2R;
const IDEAL_OUT = Math.atan((XF - XR) / (CZ - ZO)) / D2R;
const TOL = 3;
/** 멈추기 길 */
const TX0 = 0.25;
const TZ = 0.55;
const LINE_X = 1.05;
const ZONE_W = 0.17;
const TRACK_END = 1.22;
const SPEEDS = [0.6, 0.9, 1.2];
const DECEL = 1.2;
const CELL = 0.05;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const b = makeBase(c, s, M.glowC);
  const { g, fixed, detail, top } = b;

  // ── 받침 위 길 바닥(작은 아스팔트 판) ──
  fixed.add(box(2.4, 0.012, 1.46, M.asphalt, 0, 0.006, 0));
  // 멈추기 길: 흰 가장자리 선, 정지선, 노란 칸
  fixed.add(box(1.1, 0.004, 0.2, M.steelDark, (TX0 + TRACK_END) / 2 - 0.03, 0.014, TZ));
  fixed.add(box(1.1, 0.002, 0.012, M.white, (TX0 + TRACK_END) / 2 - 0.03, 0.017, TZ - 0.1));
  fixed.add(box(1.1, 0.002, 0.012, M.white, (TX0 + TRACK_END) / 2 - 0.03, 0.017, TZ + 0.1));
  fixed.add(box(0.025, 0.003, 0.2, M.white, LINE_X, 0.018, TZ));
  fixed.add(box(ZONE_W, 0.003, 0.17, M.yellow, LINE_X - ZONE_W / 2 - 0.0125, 0.017, TZ));
  fixed.add(box(0.05, 0.1, 0.22, M.redDark, TRACK_END + 0.05, 0.05, TZ));

  // ── 위에서 본 네 바퀴 차(돌아가는 중심 둘레로 돌린다) ──
  const pivot = new THREE.Group();
  pivot.position.set(XR, 0, CZ);
  g.add(pivot);
  const car = new THREE.Group();
  car.position.set(-XR, 0, -CZ);
  pivot.add(car);
  const carFixed = new THREE.Group();
  car.add(carFixed);
  const wr = 0.085;
  // 틀과 뒷바퀴, 앞뒤 차축
  carFixed.add(box(0.74, 0.03, 0.05, M.steel, (XF + XR) / 2 + 0.02, 0.1, ZC - 0.13));
  carFixed.add(box(0.74, 0.03, 0.05, M.steel, (XF + XR) / 2 + 0.02, 0.1, ZC + 0.13));
  carFixed.add(box(0.04, 0.03, 0.42, M.steelDark, XR, 0.1, ZC));
  carFixed.add(box(0.04, 0.03, 0.34, M.steelDark, XF, 0.1, ZC));
  carFixed.add(box(0.5, 0.05, 0.3, M.red, XF - 0.22, 0.15, ZC));
  carFixed.add(box(0.2, 0.06, 0.28, M.red, XF + 0.07, 0.14, ZC));
  carFixed.add(box(0.14, 0.09, 0.2, M.blue, XF - 0.32, 0.215, ZC));
  for (const z of [ZI, ZO]) {
    const w = wheel(c, wr, 0.07);
    w.position.set(XR, wr, z);
    carFixed.add(w);
  }
  // 운전대와 기둥(운전대가 돌아간다)
  carFixed.add(cyl(0.012, 0.16, M.steelDark, XF - 0.22, 0.2, ZC, 'x'));
  const sw = new THREE.Group();
  sw.position.set(XF - 0.14, 0.24, ZC);
  sw.add(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.009, 8, 20), M.rubber));
  sw.add(box(0.12, 0.012, 0.012, M.steel));
  sw.add(box(0.012, 0.12, 0.012, M.steel));
  sw.rotation.y = Math.PI / 2;
  seal({ ...b, fixed: carFixed, detail: new THREE.Group() });
  car.add(sw);
  // 랙(옆으로 미는 막대)
  const rack = box(0.025, 0.025, 0.3, M.chrome, XF - 0.03, 0.12, ZC);
  car.add(rack);
  // 앞바퀴 둘(각각 도는 축 위)
  const tireF = new THREE.MeshStandardMaterial({ color: 0x1a1a1b, roughness: 0.85, emissive: 0xff2a10, emissiveIntensity: 0 });
  const front: THREE.Group[] = [];
  for (const z of [ZI, ZO]) {
    const p = new THREE.Group();
    p.position.set(XF, wr, z);
    const w = new THREE.Group();
    w.add(cyl(wr, 0.07, tireF, 0, 0, 0, 'z', 18));
    w.add(cyl(wr * 0.52, 0.074, M.chrome, 0, 0, 0, 'z', 14));
    p.add(w);
    car.add(p);
    front.push(p);
  }
  const [wIn, wOut] = front as [THREE.Group, THREE.Group];

  // ── 안내 선: 뒷바퀴 차축 선(늘인 것), 앞바퀴 축 선 둘, 만나는 점 ──
  const guides = new THREE.Group();
  g.add(guides);
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x59d0ff });
  const lineBad = new THREE.MeshBasicMaterial({ color: 0xffb02e });
  const rearLine = rod([XR, 0.02, ZC], [XR, 0.02, 0.78], 0.007, lineMat, 6);
  const axIn = rod([0, 0, 0], [0, 1, 0], 0.007, lineMat, 6);
  const axOut = rod([0, 0, 0], [0, 1, 0], 0.007, lineBad, 6);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const dotIn = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), dotMat);
  const dotOut = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), dotMat);
  const okGlow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), new THREE.MeshBasicMaterial({ color: 0x4cff8a, transparent: true, opacity: 0.55 }));
  guides.add(rearLine, axIn, axOut, dotIn, dotOut, okGlow);

  // ── 드럼 브레이크(왼쪽)·디스크 브레이크(오른쪽) 단면 모형 ──
  const BZ = -0.42;
  const BY = 0.3;
  const DX = 0.72;
  const SX = 1.1;
  const shoeMat = paint(0x8a5a3a, { emissive: 0xff5a1a, metal: 0.2, rough: 0.7 });
  const discMat = paint(0xb9bec4, { emissive: 0xff5a1a, metal: 0.8, rough: 0.35 });
  const padMat = paint(0x6b4a30, { emissive: 0xff5a1a, metal: 0.1, rough: 0.8 });
  // 받침 틀
  fixed.add(box(0.46, 0.04, 0.2, M.steelDark, DX, 0.03, BZ));
  fixed.add(box(0.4, 0.04, 0.2, M.steelDark, SX, 0.03, BZ));
  fixed.add(box(0.05, BY - 0.05, 0.05, M.steelDark, DX, (BY - 0.05) / 2 + 0.05, BZ - 0.06));
  fixed.add(box(0.05, BY - 0.05, 0.05, M.steelDark, SX, (BY - 0.05) / 2 + 0.05, BZ - 0.06));
  // 드럼: 뒷판(고정) + 안쪽 슈 둘(벌어짐) + 반투명 통(돈다)
  const drum = new THREE.Group();
  drum.position.set(DX, BY, BZ);
  detail.add(drum);
  const plate = cyl(0.19, 0.015, M.steel, 0, 0, -0.045, 'z', 28);
  drum.add(plate);
  const shoes: THREE.Mesh[] = [];
  for (const sg of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 6, 14, Math.PI * 0.78), shoeMat);
    sh.rotation.z = sg < 0 ? Math.PI * 1.11 : -Math.PI * 0.11 + 0;
    sh.position.z = -0.012;
    drum.add(sh);
    shoes.push(sh);
  }
  const drumShell = new THREE.Group();
  drumShell.add(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.09, 30, 1, true), M.glass));
  drumShell.children[0]!.rotation.x = Math.PI / 2;
  drumShell.add(cyl(0.035, 0.1, M.chrome, 0, 0, 0, 'z', 10));
  for (let k = 0; k < 3; k++) {
    const sp = box(0.165, 0.014, 0.012, M.alu, 0, 0, 0.04);
    sp.rotation.z = (k * Math.PI) / 3;
    drumShell.add(sp);
  }
  drumShell.add(box(0.02, 0.02, 0.014, M.red, 0.17, 0, 0.04));
  drum.add(drumShell);
  // 디스크: 원판(돈다) + 집게(고정) + 패드 둘
  const disc = new THREE.Group();
  disc.position.set(SX, BY, BZ);
  detail.add(disc);
  const discRot = new THREE.Group();
  discRot.add(cyl(0.18, 0.022, discMat, 0, 0, 0, 'z', 30));
  discRot.add(cyl(0.05, 0.06, M.chrome, 0, 0, 0, 'z', 12));
  for (let k = 0; k < 4; k++) {
    const hole = cyl(0.014, 0.026, M.steelDark, Math.cos((k * Math.PI) / 2 + 0.4) * 0.11, Math.sin((k * Math.PI) / 2 + 0.4) * 0.11, 0, 'z', 8);
    discRot.add(hole);
  }
  discRot.add(box(0.02, 0.02, 0.026, M.red, 0.16, 0, 0));
  disc.add(discRot);
  const pads = [box(0.1, 0.1, 0.014, padMat, 0, 0.12, 0.022), box(0.1, 0.1, 0.014, padMat, 0, 0.12, -0.022)];
  disc.add(...pads);
  disc.add(box(0.12, 0.03, 0.08, M.red, 0, 0.18, 0));
  disc.add(box(0.015, 0.1, 0.075, M.red, 0.054, 0.12, 0), box(0.015, 0.1, 0.075, M.red, -0.054, 0.12, 0));

  // ── 멈추기 길 위 작은 차 ──
  const mini = new THREE.Group();
  mini.position.set(TX0, 0.02, TZ);
  g.add(mini);
  {
    const mb = new THREE.Group();
    mb.add(box(0.2, 0.05, 0.1, M.red, 0, 0.065, 0), box(0.1, 0.05, 0.085, M.blue, -0.015, 0.11, 0));
    for (const sx of [-0.065, 0.065]) for (const sz of [-0.055, 0.055]) mb.add(cyl(0.03, 0.025, M.tire, sx, 0.03, sz, 'z', 10));
    mini.add(mb);
    seal({ ...b, fixed: mb, detail: new THREE.Group() });
  }
  const flag = new THREE.Group();
  flag.add(box(0.008, 0.12, 0.008, M.steelDark, 0, 0.06, 0), box(0.05, 0.035, 0.006, M.glowC, 0.03, 0.105, 0));
  flag.position.set(0.6, 0.02, TZ - 0.12);
  g.add(flag);

  // ── 이름표 ──
  labels(
    b,
    [
      { text: STEER.labels.car, pos: [XR + 0.1, 0.4, ZC + 0.02] },
      { text: STEER.labels.line, pos: [-0.62, 0.05, 0.88] },
      { text: STEER.labels.drum, pos: [DX, 0.64, BZ + 0.02] },
      { text: STEER.labels.disc, pos: [SX + 0.02, 0.58, BZ + 0.02] },
      { text: STEER.stopLine, pos: [LINE_X - 0.02, 0.11, TZ - 0.19] }
    ],
    0.036
  );
  tags.add(STEER.title, b.W(0, top + 1.32, -0.62), { yaw: s.yaw, color: C_COLOR });
  if (STEER.part) tags.add(STEER.part, b.W(0, top + 1.1, -0.62), { yaw: s.yaw, color: C_COLOR });
  seal(b);

  // ── 체험 상태 ──
  let easy = true;
  let mode = 0;
  let angIn = 20;
  let angOut = 20;
  let run = -1; // 굽은 길 도는 중 시간
  let wrong = false;
  let runPhi = 0;
  let demo = 0; // 시범 단계
  let demoT = 0;
  let res: ReturnType<typeof resultScroll> | null = null;
  let inExp = false;
  // 멈추기
  let kind = 0;
  let speedI = 1;
  let pressX = 0.35;
  let stopState: 'idle' | 'run' | 'brake' | 'done' = 'idle';
  let sx = TX0;
  let sv = 0;
  let heat = 0;
  let fadeNow = false;
  let spin = 0;
  let panelSteer: HTMLElement | null = null;
  let panelStop: HTMLElement | null = null;
  let tipEl: HTMLElement | null = null;
  let tipStop: HTMLElement | null = null;
  let mHeat: { set(k: number, text?: string): void } | null = null;
  let mPower: { set(k: number, text?: string): void } | null = null;
  let slIn: { set(v: number): void } | null = null;
  let slOut: { set(v: number): void } | null = null;
  let slAt: { set(v: number): void } | null = null;
  let spdSeg: { set(i: number): void } | null = null;
  const brakeDist = (i: number): number => (SPEEDS[i]! * SPEEDS[i]!) / (2 * DECEL);
  const ideal = (): number => LINE_X - ZONE_W * 0.45 - 0.05 - brakeDist(speedI) - 0.1;

  /** 앞바퀴 각을 모형에 반영하고 안내 선·점을 다시 놓는다 */
  const applyAngles = (): void => {
    const ti = angIn * D2R;
    const to = angOut * D2R;
    wIn.rotation.y = -ti;
    wOut.rotation.y = -to;
    sw.rotation.x = -((ti + to) / 2) * 3;
    rack.position.z = ZC + ((ti + to) / 2) * 0.1;
    const upd = (m: THREE.Mesh, dot: THREE.Mesh, th: number, zw: number, bad: boolean): number => {
      const sn = Math.sin(th);
      const cs = Math.cos(th);
      const start = new THREE.Vector3(XF, 0.02, zw);
      const tHit = sn > 0.02 ? (XF - XR) / sn : 9;
      // 판 끝(z 0.78)에서 자른다
      const tEdge = cs > 1e-3 ? (0.78 - zw) / cs : 9;
      const tt = Math.max(0.05, Math.min(tHit, tEdge, 1.8));
      const end = new THREE.Vector3(XF - tt * sn, 0.02, zw + tt * cs);
      placeRod(m, start, end, 1);
      m.material = bad ? lineBad : lineMat;
      const zHit = zw + tHit * cs;
      const on = tHit <= tEdge + 1e-6 && tHit < 9;
      dot.visible = on;
      dot.position.set(XR, 0.03, zHit);
      return on ? zHit : NaN;
    };
    const zi = upd(axIn, dotIn, Math.max(ti, 0.001), ZI, false);
    const zo = upd(axOut, dotOut, Math.max(to, 0.001), ZO, false);
    const meet = !Number.isNaN(zi) && !Number.isNaN(zo) && Math.abs(zi - zo) < 0.07;
    okGlow.visible = meet;
    if (meet) okGlow.position.set(XR, 0.03, (zi + zo) / 2);
    dotIn.visible = dotIn.visible && !meet;
    dotOut.visible = dotOut.visible && !meet;
  };
  const steerOk = (): boolean => angIn > angOut && Math.abs(angIn - IDEAL_IN) <= TOL && Math.abs(angOut - IDEAL_OUT) <= TOL;
  const resetSteer = (): void => {
    run = -1;
    wrong = false;
    runPhi = 0;
    pivot.rotation.y = 0;
    car.position.set(-XR, 0, -CZ);
    tireF.emissiveIntensity = 0;
    guides.visible = true;
    applyAngles();
  };
  const setAngles = (i: number, o: number): void => {
    angIn = i;
    angOut = o;
    slIn?.set(i);
    slOut?.set(o);
    applyAngles();
  };
  const startSteer = (): void => {
    if (run >= 0) return;
    if (angIn < 6 && angOut < 6) {
      res?.set('bad', STEER.steer.failNone);
      return;
    }
    const ok = steerOk();
    wrong = !ok;
    run = 0;
    guides.visible = false;
    if (!ok) res?.set('bad', angIn <= angOut ? STEER.steer.fail : STEER.steer.failOff);
    else res?.set('info', '');
  };

  /** 멈추기 */
  const resetStop = (keepHeat = true): void => {
    stopState = 'idle';
    sx = TX0;
    sv = 0;
    fadeNow = false;
    if (!keepHeat) heat = 0;
    mini.position.x = sx;
    mPower?.set(1, '');
  };
  const startStop = (): void => {
    if (stopState === 'run' || stopState === 'brake') return;
    sx = TX0;
    mini.position.x = sx;
    sv = SPEEDS[speedI]!;
    stopState = 'run';
    fadeNow = heat > 0.75;
    res?.set('', '');
  };
  const finishStop = (): void => {
    stopState = 'done';
    const front = sx + 0.1;
    const lo = LINE_X - ZONE_W;
    if (front >= lo - 0.005 && front <= LINE_X) {
      res?.set('ok', STEER.brake.success);
      return;
    }
    if (fadeNow) res?.set('bad', STEER.brake.fail);
    else if (front > LINE_X) res?.set('bad', STEER.brake.failLate);
    else res?.set('bad', STEER.brake.failEarly);
  };
  const place = (): void => {
    pressX = Math.min(1.1, Math.max(0.26, pressX));
    flag.position.x = pressX;
    if (stopState === 'idle' && tipStop && easy) {
      tipStop.textContent = `${STEER.brake.guide} ${Math.round(brakeDist(speedI) / CELL)}${STEER.brake.cells}`;
    }
  };

  const exp = new Exp({
    title: STEER.title,
    line: STEER.line,
    desc: STEER.desc,
    view: slotView(s, top, 2.8, 1.25),
    orbit: [1.4, 5],
    build: (_x: ExperienceCtx, p) => {
      inExp = true;
      levelRow(p, STEER.easyAll, STEER.normalAll, (e) => {
        easy = e;
        if (tipEl) tipEl.style.display = e && mode === 0 ? '' : 'none';
        if (tipStop) tipStop.style.display = e && mode === 1 ? '' : 'none';
        place();
      });
      p.choices(STEER.modes, (i) => {
        mode = i;
        if (panelSteer) panelSteer.style.display = i === 0 ? '' : 'none';
        if (panelStop) panelStop.style.display = i === 1 ? '' : 'none';
        if (tipEl) tipEl.style.display = easy && i === 0 ? '' : 'none';
        if (tipStop) tipStop.style.display = easy && i === 1 ? '' : 'none';
        res?.set('', '');
        resetSteer();
        resetStop();
        guides.visible = i === 0;
        place();
      }, mode);
      // 조향 칸
      const at0 = p.body.children.length;
      p.text(STEER.steer.how);
      const sl1 = p.slider({
        label: STEER.steer.inner,
        min: 0,
        max: 45,
        step: 1,
        value: angIn,
        format: (v) => `${v}°`,
        onInput: (v) => {
          angIn = v;
          resetSteer();
        }
      });
      const sl2 = p.slider({
        label: STEER.steer.outer,
        min: 0,
        max: 45,
        step: 1,
        value: angOut,
        format: (v) => `${v}°`,
        onInput: (v) => {
          angOut = v;
          resetSteer();
        }
      });
      slIn = sl1;
      slOut = sl2;
      tipEl = el('div', 'cr-tip', fillBand());
      p.body.appendChild(tipEl);
      const rowS = el('div', 'cr-row');
      const go = el('button', 'mk-btn mk-btn-primary', STEER.steer.run);
      go.type = 'button';
      go.addEventListener('click', () => {
        demo = 0;
        resetSteer();
        startSteer();
      });
      rowS.append(go);
      p.body.appendChild(rowS);
      panelSteer = wrap(p.body, at0);
      // 멈추기 칸
      const at1 = p.body.children.length;
      p.text(STEER.brake.how);
      p.choices(STEER.brake.kinds, (i) => {
        kind = i;
        res?.set('info', i === 0 ? STEER.brake.drumHeat : STEER.brake.discHeat);
      }, kind);
      spdSeg = p.choices(STEER.brake.speeds, (i) => {
        speedI = i;
        place();
      }, speedI);
      slAt = p.slider({
        label: STEER.brake.at,
        min: 0.26,
        max: 1.1,
        step: 0.01,
        value: pressX,
        format: (v) => `${STEER.brake.before} ${Math.max(0, Math.round((LINE_X - v) / CELL))}${STEER.brake.cells}`,
        onInput: (v) => {
          pressX = v;
          if (stopState === 'done') resetStop();
          place();
        }
      });
      tipStop = el('div', 'cr-tip');
      p.body.appendChild(tipStop);
      mHeat = p.meter(STEER.labels.temp);
      mPower = p.meter(STEER.brake.power);
      const rowB = el('div', 'cr-row');
      const run2 = el('button', 'mk-btn mk-btn-primary', STEER.brake.run);
      run2.type = 'button';
      run2.addEventListener('click', () => {
        demo = 0;
        if (stopState === 'done') resetStop();
        startStop();
      });
      const rest = el('button', 'mk-btn', STEER.brake.rest);
      rest.type = 'button';
      rest.addEventListener('click', () => {
        heat = 0;
        fadeNow = false;
        resetStop(true);
        res?.set('info', STEER.brake.rested);
      });
      rowB.append(run2, rest);
      p.body.appendChild(rowB);
      panelStop = wrap(p.body, at1);
      res = resultScroll(p.body);
      const row = el('div', 'cr-row');
      const dm = el('button', 'mk-btn', UI.demo);
      dm.type = 'button';
      dm.addEventListener('click', () => {
        res?.set('info', mode === 0 ? STEER.steer.demo : STEER.brake.demo);
        if (mode === 0) {
          resetSteer();
          demo = 1;
          demoT = 0;
        } else {
          resetStop();
          speedI = 1;
          spdSeg?.set(1);
          pressX = ideal();
          slAt?.set(pressX);
          place();
          demo = 2;
          demoT = 0;
        }
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', () => {
        demo = 0;
        res?.set('', '');
        setAngles(20, 20);
        resetSteer();
        heat = 0;
        resetStop(false);
        pressX = 0.35;
        slAt?.set(pressX);
        place();
      });
      row.append(dm, again);
      p.body.appendChild(row);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      if (panelStop) panelStop.style.display = 'none';
      tipStop.style.display = 'none';
      resetSteer();
      place();
    },
    after: (_x, p) => infoInto(p, STATIONS[STEER.id], C_COLOR),
    update: (dt) => {
      if (demo === 1) {
        demoT += dt;
        const k = clamp01(demoT / 2);
        setAngles(Math.round(20 + (IDEAL_IN - 20) * k), Math.round(20 + (IDEAL_OUT - 20) * k));
        if (demoT > 2.4) {
          demo = 0;
          startSteer();
        }
      } else if (demo === 2) {
        demoT += dt;
        if (demoT > 0.8) {
          demo = 0;
          startStop();
        }
      }
    },
    exit: () => {
      inExp = false;
      demo = 0;
      mode = 0;
      setAnglesQuiet();
      resetSteer();
      resetStop(false);
      heat = 0;
      guides.visible = true;
      res = null;
    }
  });

  /** 쉬움 안내 글(알맞은 각 띠) */
  function fillBand(): string {
    return `${STEER.steer.band} ${fill(STEER.steer.bandRow, { 안1: Math.round(IDEAL_IN - TOL), 안2: Math.round(IDEAL_IN + TOL), 밖1: Math.round(IDEAL_OUT - TOL), 밖2: Math.round(IDEAL_OUT + TOL) })}`;
  }
  function setAnglesQuiet(): void {
    angIn = 20;
    angOut = 20;
  }
  /** body 의 from 번째부터 있는 것들을 한 칸(div)에 담는다 */
  function wrap(body: HTMLElement, from: number): HTMLElement {
    const d = el('div');
    for (const k of [...body.children].slice(from)) d.appendChild(k);
    body.appendChild(d);
    return d;
  }

  registerStation(c, b, exp, top + 1.5, STEER.title, STEER.desc);
  applyAngles();
  place();

  return {
    update(dt) {
      lod(c, b);
      // 굽은 길 돌기
      if (run >= 0) {
        run += dt;
        const k = Math.min(1, run / 2.6);
        runPhi = 0.3 * (k * k * (3 - 2 * k));
        pivot.rotation.y = -runPhi;
        if (wrong) {
          car.position.z = -CZ - 0.16 * runPhi / 0.3;
          car.position.x = -XR - 0.0;
          tireF.emissiveIntensity = 0.9 + 0.5 * Math.sin(run * 14);
        }
        if (run > 3.6) {
          if (!wrong) res?.set('ok', STEER.steer.success);
          run = -2;
        }
      } else if (run === -2) {
        // 멈춘 모습을 보여 준다. 슬라이더를 건드리거나 단추를 누르면 resetSteer 가 불린다.
      }
      // 멈추기
      let spinW = 1.2;
      let glowK = 0;
      if (stopState === 'run' || stopState === 'brake') {
        sx += sv * dt;
        if (stopState === 'run' && sx >= pressX) {
          stopState = 'brake';
          fadeNow = heat > 0.75;
        }
        if (stopState === 'brake') {
          const a = DECEL * (fadeNow ? 0.45 : 1);
          const gain = (kind === 0 ? 0.4 : 0.22) * SPEEDS[speedI]! * SPEEDS[speedI]!;
          heat = Math.min(1.2, heat + (gain * (sv * dt)) / Math.max(0.2, brakeDist(speedI)));
          sv = Math.max(0, sv - a * dt);
          glowK = 1;
          mPower?.set(fadeNow ? 0.45 : 1, fadeNow && easy ? STEER.brake.fadeWarn : '');
        }
        if (sx >= TRACK_END - 0.1) {
          sx = TRACK_END - 0.1;
          sv = 0;
        }
        if (stopState === 'brake' && sv <= 0) finishStop();
        mini.position.x = sx;
        spinW = sv * 10 + (stopState === 'run' ? 0 : 0);
      } else if (stopState === 'done') spinW = 0;
      // 식기
      if (stopState !== 'brake') heat = Math.max(0, heat - dt * (kind === 0 ? 0.03 : 0.08));
      spin += spinW * dt;
      drumShell.rotation.z = -spin;
      discRot.rotation.z = -spin;
      const hk = clamp01(heat);
      const spread = glowK * 0.02;
      shoes[0]!.position.x = ease(shoes[0]!.position.x, -spread * 0.6, dt, 12);
      shoes[1]!.position.x = ease(shoes[1]!.position.x, spread * 0.6, dt, 12);
      pads[0]!.position.z = ease(pads[0]!.position.z, 0.022 - glowK * 0.008, dt, 12);
      pads[1]!.position.z = ease(pads[1]!.position.z, -0.022 + glowK * 0.008, dt, 12);
      shoeMat.emissiveIntensity = kind === 0 ? hk * 1.6 : hk * 0.2;
      padMat.emissiveIntensity = kind === 1 ? hk * 1.6 : hk * 0.2;
      discMat.emissiveIntensity = kind === 1 ? hk * 1.1 : hk * 0.1;
      if (inExp) mHeat?.set(hk, '');
      if (inExp && stopState !== 'brake' && stopState !== 'run') mPower?.set(heat > 0.75 ? 0.45 : 1, heat > 0.75 && easy ? STEER.brake.fadeWarn : '');
    },
    dispose() {
      exp.exit();
    }
  };
}

