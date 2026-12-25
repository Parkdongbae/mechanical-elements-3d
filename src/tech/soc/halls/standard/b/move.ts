// standard-move 「이어 달리고 한 번에 옮겨요: 궤간과 컨테이너」 — 넓은 받침 왼쪽에 선로 맞대기(장면 ㄱ), 오른쪽에 항구(장면 ㄴ).
// ㄱ: 출발 조각(표준 간격) 뒤로 조각 네 개를 차례로 놓고 「출발」 → 열차가 달리다 간격이 다른 조각 앞에서 멈추고 「갈아타야 해요」.
//     레일 간격은 1,435 mm 를 기준으로 줄였고(GS), 다른 간격(GO)은 체험용이다.
// ㄴ: 기중기·배·기차·트럭. 표준 컨테이너(20피트 꼴 6.1 : 2.44 : 2.59 m)는 부두 → 배 → 기차 → 트럭으로 옮겨 실리고(기중기 팔이 오감),
//     크기가 제각각인 상자는 배 위 컨테이너에 쌓이지 않고 기울어지며 시간 막대가 길어진다. 사람 모습 없음. 글은 data.ts 의 MOVE(V2-055~066).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  type Ctx,
  type Part,
  type TagBag,
  type View,
  TagBag as Bag,
  frame,
  world,
  focusFit,
  Exp,
  infoInto,
  addStation,
  standPos,
  stationHook,
  hangPhotos,
  resultLine,
  levelRow,
  tabRow,
  row,
  el,
  box,
  cyl,
  Board,
  Marker,
  Timeline,
  collapseKeep,
  rigid,
  smooth,
  lerp,
  B_COLOR
} from '../common';
import { MOVE, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';

const T = MOVE.exp;
const Lb = MOVE.labels;

// ── 장면 ㄱ 치수(모형 좌표, m) ──
/** 표준 레일 간격 1,435 mm 를 줄인 값 */
const GS = 0.072;
/** 체험용 다른 간격(표준의 약 0.64배) */
const GO = 0.046;
const ZT = 0.14;
/** 선로 조각 길이 */
const PL = 0.22;
const NSLOT = 4;
/** 첫 조각 시작 x */
const X0 = -1.0;
const YB = 0.01; // 자갈 윗면
const YS = YB + 0.006; // 침목 윗면
const RH = 0.01; // 레일 높이
const WR = 0.018; // 바퀴 반지름
const TX0 = -1.12; // 열차 처음 자리(가운데)
const THL = 0.085; // 열차 반 길이
const ORD = ['첫', '둘', '셋', '넷'];

// ── 장면 ㄴ 치수 ──
const CX = 0.66;
/** 20피트 컨테이너 6.1 : 2.44 : 2.59 m 를 줄인 크기(길이 x · 높이 y · 폭 z) */
const CL = 0.2;
const CW = (CL * 2.44) / 6.1;
const CH = (CL * 2.59) / 6.1;
/** 크기가 제각각인 상자(체험용) */
const CR: [number, number, number] = [0.13, 0.06, 0.124];
const BOOM = 0.44;
const TRAVEL = 0.3; // 옮길 때 상자 가운데 높이
const DECK = 0.062; // 배 갑판 윗면
type Spot = 'quay' | 'ship' | 'train' | 'truck';
const SPOT_Z: Record<Spot, number> = { quay: -0.13, ship: -0.4, train: 0.03, truck: 0.34 };
/** 상자 밑면 높이 */
const SPOT_Y: Record<Spot, number> = { quay: 0.008, ship: DECK + CH, train: 0.052, truck: 0.056 };
/** 시간 막대 전체 칸(체험용) */
const UNITS = 12;

type Tw = { d: number; f?: (k: number) => void; end?: () => void };

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, MOVE.title, MOVE.part, 1.3);
  const g = f.g;
  const M = c.M;
  const keep: THREE.Object3D[] = [];
  hangPhotos(c, s);

  // ═════ 장면 ㄱ 선로 맞대기 ═════
  g.add(box(M.gray, [1.2, YB, 0.17], [-0.65, YB / 2, ZT]));
  const railGeo = (gauge: number): THREE.BufferGeometry => {
    const a = new THREE.BoxGeometry(PL - 0.004, RH, 0.008);
    const b = a.clone();
    a.translate(0, RH / 2, -gauge / 2);
    b.translate(0, RH / 2, gauge / 2);
    return mergeGeometries([a, b], false)!;
  };
  const sleeperGeo = (): THREE.BufferGeometry => {
    const list: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 4; k++) {
      const q = new THREE.BoxGeometry(0.03, 0.006, 0.112);
      q.translate(-PL / 2 + 0.03 + (k * (PL - 0.06)) / 3, -0.003, 0);
      list.push(q);
    }
    return mergeGeometries(list, false)!;
  };
  // 출발 조각(정적, 표준 간격)
  const st = new THREE.Mesh(railGeo(GS), M.steel);
  st.position.set(X0 - PL / 2 - 0.02, YS, ZT);
  const ss = new THREE.Mesh(sleeperGeo(), M.woodDark);
  ss.position.set(X0 - PL / 2 - 0.02, YS, ZT);
  g.add(st, ss);
  // 끝 막이
  g.add(box(M.yellow, [0.02, 0.05, 0.12], [X0 + NSLOT * PL + 0.02, YB + 0.025, ZT]));
  // 뒤쪽 견본 조각 둘(표준 · 다른 간격)
  const sampStd = new THREE.Mesh(railGeo(GS), M.steel);
  sampStd.position.set(-0.98, YS, -0.34);
  const sampStdS = new THREE.Mesh(sleeperGeo(), M.woodDark);
  sampStdS.position.copy(sampStd.position);
  const sampOth = new THREE.Mesh(railGeo(GO), M.brass);
  sampOth.position.set(-0.36, YS, -0.34);
  const sampOthS = new THREE.Mesh(sleeperGeo(), M.woodDark);
  sampOthS.position.copy(sampOth.position);
  g.add(sampStd, sampStdS, sampOth, sampOthS);
  g.add(box(M.gray, [0.3, YB, 0.14], [-0.98, YB / 2, -0.34]), box(M.gray, [0.3, YB, 0.14], [-0.36, YB / 2, -0.34]));

  // 놓는 조각(InstancedMesh 셋: 표준 레일 · 다른 레일 · 침목)
  const iStd = new THREE.InstancedMesh(railGeo(GS), M.steel, NSLOT);
  const iOth = new THREE.InstancedMesh(railGeo(GO), M.brass, NSLOT);
  const iSlp = new THREE.InstancedMesh(sleeperGeo(), M.woodDark, NSLOT);
  for (const im of [iStd, iOth, iSlp]) {
    im.frustumCulled = false;
    g.add(im);
    keep.push(im);
  }
  // 열차 한 칸(몸통 + 바퀴 축 둘)
  const train = new THREE.Group();
  const yw = YS + RH + WR;
  train.add(box(M.red, [THL * 2, 0.06, 0.1], [0, yw + 0.045, 0]));
  train.add(box(M.white, [THL * 2 - 0.02, 0.012, 0.09], [0, yw + 0.081, 0]));
  train.add(box(M.black, [THL * 2 - 0.03, 0.02, 0.102], [0, yw + 0.05, 0]));
  for (const ax of [-0.05, 0.05]) {
    train.add(cyl(M.steelDark, 0.005, GS + 0.02, [ax, yw, 0], 'z', 8));
    for (const zz of [-GS / 2, GS / 2]) train.add(cyl(M.black, WR, 0.008, [ax, yw, zz], 'z', 14));
  }
  g.add(train);
  keep.push(train);
  rigid([train]);
  // 「갈아타야 해요」 판
  const stopSign = new Board(420, 96, 0.3, 0.069, (q, w, h) => {
    q.fillStyle = '#c8382a';
    q.fillRect(0, 0, w, h);
    q.fillStyle = '#fff';
    q.font = '900 50px sans-serif';
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(T.stop, w / 2, h / 2 + 2);
  }, 1);
  stopSign.mesh.visible = false;
  g.add(stopSign.mesh);
  keep.push(stopSign.mesh);

  // ═════ 장면 ㄴ 항구 ═════
  const water = box(M.water, [1.2, 0.02, 0.36], [CX, 0.01, -0.4]);
  g.add(water);
  keep.push(water);
  g.add(box(M.gray, [1.2, 0.008, 0.8], [CX, 0.004, 0.18]));
  // 배
  g.add(box(M.blue, [0.62, 0.05, 0.15], [CX + 0.03, 0.037, -0.4]));
  g.add(box(M.white, [0.08, 0.09, 0.12], [CX - 0.23, DECK + 0.045, -0.4]));
  g.add(box(M.green, [CL, CH, CW], [CX, DECK + CH / 2, -0.4]));
  g.add(box(M.red, [CL, CH, CW], [CX + 0.21 - 0.005, DECK + CH / 2, -0.4]));
  // 기찻길 + 납작 화차 + 기관차
  for (const zz of [-GS / 2, GS / 2]) g.add(box(M.steel, [1.18, 0.008, 0.007], [CX, 0.012, SPOT_Z.train + zz]));
  g.add(box(M.steelDark, [0.26, 0.016, 0.092], [CX, 0.044, SPOT_Z.train]));
  for (const ax of [-0.09, 0.09]) for (const zz of [-GS / 2, GS / 2]) g.add(cyl(M.black, 0.018, 0.008, [CX + ax, 0.03, SPOT_Z.train + zz], 'z', 12));
  g.add(box(M.yellow, [0.16, 0.08, 0.09], [CX - 0.31, 0.07, SPOT_Z.train]));
  // 길 + 트럭(앞머리 + 짐칸)
  g.add(box(M.black, [1.18, 0.003, 0.13], [CX, 0.0095, SPOT_Z.truck]));
  g.add(box(M.steelDark, [0.24, 0.014, 0.088], [CX, 0.049, SPOT_Z.truck]));
  g.add(box(M.blue, [0.07, 0.075, 0.088], [CX + 0.165, 0.0475, SPOT_Z.truck]));
  for (const ax of [-0.08, 0.06, 0.17]) for (const zz of [-0.042, 0.042]) g.add(cyl(M.rubber, 0.016, 0.012, [CX + ax, 0.026, SPOT_Z.truck + zz], 'z', 12));
  // 부두의 제각각 상자 더미(장식)
  g.add(box(M.wood, [0.09, 0.07, 0.08], [CX + 0.36, 0.043, -0.12]), box(M.woodLight, [0.07, 0.05, 0.1], [CX + 0.46, 0.033, -0.14]), box(M.woodDark, [0.06, 0.045, 0.06], [CX + 0.37, 0.1, -0.12]));
  // 기중기(다리 넷 + 붐 + 가로대)
  const LEGZ = [-0.2, 0.47];
  for (const xx of [CX - 0.165, CX + 0.165]) {
    for (const zz of LEGZ) g.add(box(M.orange, [0.022, BOOM, 0.022], [xx, BOOM / 2, zz]));
    g.add(box(M.orange, [0.024, 0.024, 1.1], [xx, BOOM, -0.04]));
    g.add(box(M.orange, [0.018, 0.018, LEGZ[1]! - LEGZ[0]!], [xx, 0.2, (LEGZ[0]! + LEGZ[1]!) / 2]));
  }
  for (const zz of [...LEGZ, -0.58]) g.add(box(M.orange, [0.35, 0.022, 0.022], [CX, BOOM + 0.02, zz]));
  // 기중기 빠르기 판
  const speedB = new Board(560, 84, 0.33, 0.05, (q, w, h) => {
    q.fillStyle = '#16242a';
    q.fillRect(0, 0, w, h);
    q.fillStyle = '#ffd25a';
    q.font = '800 38px sans-serif';
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(T.speed, w / 2, h / 2 + 2);
  });
  speedB.mesh.position.set(CX, 0.34, LEGZ[1]! + 0.016);
  g.add(speedB.mesh);
  keep.push(speedB.mesh);
  // 움직이는 것: 수레 · 줄 · 집게 · 컨테이너 · 제각각 상자
  const trolley = box(M.steelDark, [0.36, 0.026, 0.06], [CX, BOOM + 0.025, SPOT_Z.quay]);
  const rope = box(M.black, [0.006, 1, 0.006], [CX, 0, SPOT_Z.quay]);
  const spreader = box(M.yellow, [CL + 0.01, 0.012, CW + 0.008], [CX, 0.3, SPOT_Z.quay]);
  const cbox = new THREE.Group();
  cbox.add(box(M.orange, [CL, CH, CW], [0, 0, 0]));
  for (let k = -3; k <= 3; k++) cbox.add(box(M.red, [0.004, CH * 0.86, CW + 0.003], [(k * CL) / 8, 0, 0]));
  rigid([cbox]);
  const crate = box(M.woodLight, CR, [CX, 0, SPOT_Z.quay]);
  g.add(trolley, rope, spreader, cbox, crate);
  keep.push(trolley, rope, spreader, cbox, crate);

  collapseKeep(g, keep);

  // ── 부품 이름표(0.065, 한 판) ──
  const pt = new Bag(0.065);
  const W = (p: [number, number, number]): [number, number, number] => world(f, p);
  const o = { yaw: s.yaw, color: B_COLOR };
  pt.add(Lb.train, W([TX0, 0.25, ZT]), o);
  pt.add(Lb.axle, W([-1.1, 0.05, 0.36]), o);
  pt.add(Lb.rail, W([-0.62, 0.05, 0.36]), o);
  pt.add(Lb.gauge, W([-0.96, 0.17, -0.34]), o);
  pt.add(Lb.gaugeOther, W([-0.36, 0.1, -0.34]), o);
  pt.add(Lb.crane, W([CX, 0.64, -0.42]), o);
  pt.add(Lb.ship, W([CX + 0.44, 0.13, -0.47]), o);
  pt.add(Lb.box, W([CX + 0.42, 0.25, -0.47]), o); // 기중기 들보에 글자가 가리지 않는 자리
  pt.add(Lb.rtrain, W([CX - 0.4, 0.17, SPOT_Z.train]), o);
  pt.add(Lb.truck, W([CX + 0.4, 0.1, SPOT_Z.truck]), o);
  pt.add(Lb.crate, W([CX + 0.56, 0.055, -0.02]), o); // 상자 더미 바로 앞(기중기 기둥에 글자가 가리지 않게)
  pt.flush(c.kit.root, 'sc:move:tags');

  const marker = new Marker(0.05);
  const tl = new Timeline();
  const mtx = new THREE.Matrix4();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);

  // ── 상태 ──
  let easy = true;
  let demo = false;
  let scene = 0;
  const pieces: ('std' | 'other' | null)[] = [null, null, null, null];
  const drop: number[] = [0, 0, 0, 0];
  let tx = TX0;
  let running = false;
  let stopped = -1; // 멈춘 조각 번호
  let arrived = false;
  // 항구
  let boxKind: 'std' | 'other' = 'std';
  let tz = SPOT_Z.quay; // 수레 z
  let sy = 0.3; // 집게 높이(가운데)
  let carry: THREE.Object3D | null = null;
  let units = 0;
  let step = 0; // 마친 옮기기 수(0~3)
  let portDone: '' | 'ok' | 'bad' = '';
  let q: Tw[] = [];
  let qt = 0;
  let x0: ExperienceCtx | null = null;
  let ui: {
    res: ReturnType<typeof resultLine>;
    secA: HTMLElement;
    secB: HTMLElement;
    lay: HTMLElement;
    stdBtn: HTMLButtonElement;
    choice: { el: HTMLElement; set(i: number): void };
    steps: HTMLButtonElement[];
    meter: { set(k: number, text?: string): void };
    tabs: { set(i: number): void; done(i: number, on?: boolean): void };
  } | null = null;

  const viewOf = (sx: number): View => ({ pos: world(f, [sx, 1.0, 1.3]), target: world(f, [sx, 0.06, -0.02]) });
  const views = [viewOf(-0.66), viewOf(CX)];

  const paintSlots = (): void => {
    for (let i = 0; i < NSLOT; i++) {
      const k = pieces[i];
      const x = X0 + i * PL + PL / 2;
      const y = YS + drop[i]! * 0.25;
      mtx.makeTranslation(x, y, ZT);
      iStd.setMatrixAt(i, k === 'std' ? mtx : zero);
      iOth.setMatrixAt(i, k === 'other' ? mtx : zero);
      iSlp.setMatrixAt(i, k ? mtx : zero);
    }
    iStd.instanceMatrix.needsUpdate = iOth.instanceMatrix.needsUpdate = iSlp.instanceMatrix.needsUpdate = true;
  };
  const paintLay = (): void => {
    if (!ui) return;
    const nPlaced = pieces.filter(Boolean).length;
    ui.lay.textContent = nPlaced < NSLOT ? fill(T.lay, { 번: ORD[nPlaced]! }) : '';
    ui.stdBtn.classList.toggle('sc-blink', easy && nPlaced < NSLOT && !running);
    const c0 = ui.choice.el.querySelector('button');
    c0?.classList.toggle('sc-blink', easy && !portDone && step === 0 && !q.length);
  };
  const placeTrain = (): void => {
    train.position.set(tx, 0, ZT);
  };
  const resetRail = (): void => {
    pieces.fill(null);
    drop.fill(0);
    tx = TX0;
    running = false;
    stopped = -1;
    arrived = false;
    stopSign.mesh.visible = false;
    marker.hide();
    paintSlots();
    placeTrain();
    paintLay();
  };
  const lay = (k: 'std' | 'other'): void => {
    if (running) return;
    const i = pieces.indexOf(null);
    if (i < 0) return;
    if (stopped >= 0 || arrived) {
      tx = TX0;
      stopped = -1;
      arrived = false;
      stopSign.mesh.visible = false;
      marker.hide();
      placeTrain();
    }
    pieces[i] = k;
    drop[i] = 1;
    paintSlots();
    paintLay();
    ui?.res.set('', '');
  };
  const go = (): void => {
    if (running) return;
    if (pieces.includes(null)) {
      ui?.res.set('info', fill(T.needAll, { 수: NSLOT }));
      return;
    }
    tx = TX0;
    stopped = -1;
    arrived = false;
    stopSign.mesh.visible = false;
    marker.hide();
    running = true;
    ui?.res.set('', '');
    paintLay();
  };

  // 항구
  const placePort = (): void => {
    trolley.position.z = tz;
    spreader.position.set(CX, sy + CH / 2 + 0.008, tz);
    const top = BOOM + 0.012;
    const bot = spreader.position.y;
    rope.scale.y = Math.max(0.001, top - bot);
    rope.position.set(CX, (top + bot) / 2, tz);
    if (carry) {
      const hh = carry === cbox ? CH : CR[1];
      carry.position.set(CX, sy + CH / 2 - hh / 2, tz);
    }
  };
  const restOn = (obj: THREE.Object3D, spot: Spot): void => {
    const hh = obj === cbox ? CH : CR[1];
    obj.position.set(CX, SPOT_Y[spot] + hh / 2, SPOT_Z[spot]);
    obj.rotation.set(0, 0, 0);
  };
  const paintSteps = (): void => {
    if (!ui) return;
    ui.steps.forEach((b, i) => {
      b.classList.toggle('done', i < step);
      b.classList.toggle('on', i === step && q.length > 0);
    });
    ui.meter.set(units / UNITS, '');
  };
  const resetPort = (): void => {
    q = [];
    qt = 0;
    carry = null;
    units = 0;
    step = 0;
    portDone = '';
    tz = SPOT_Z.quay;
    sy = TRAVEL;
    cbox.visible = boxKind === 'std';
    crate.visible = boxKind === 'other';
    restOn(cbox, 'quay');
    restOn(crate, 'quay');
    marker.hide();
    placePort();
    paintSteps();
    paintLay();
  };
  /** 집게 높이 sy 는 「집은 상자의 가운데 높이」 기준 */
  const hookY = (spot: Spot, obj: THREE.Object3D): number => {
    const hh = obj === cbox ? CH : CR[1];
    return SPOT_Y[spot] + hh - CH / 2;
  };
  const tween = (d: number, fn?: (k: number) => void, end?: () => void): void => {
    q.push({ d, f: fn, end });
  };
  const moveTz = (to: number, d: number): void => {
    let from = 0;
    tween(d, (k) => {
      if (k === 0) from = tz;
      tz = lerp(from, to, smooth(0, 1, k));
    });
  };
  const moveSy = (to: number): void => {
    let from = 0;
    tween(0.45, (k) => {
      if (k === 0) from = sy;
      sy = lerp(from, to, smooth(0, 1, k));
    });
  };
  /** 기중기 한 번 옮기기(from → to). 내려놓는 순간 onDrop */
  const craneMove = (obj: THREE.Object3D, from: Spot, to: Spot, onDrop: () => void): void => {
    // 수레를 집을 자리로(옮기는 높이에서) → 내려 집기 → 올리기 → 옮기기 → 내리기 → 놓기 → 올리기
    const zFrom = SPOT_Z[from];
    const zTo = SPOT_Z[to];
    moveTz(zFrom, 0.5);
    moveSy(hookY(from, obj));
    tween(0.12, undefined, () => {
      carry = obj;
    });
    moveSy(TRAVEL);
    moveTz(zTo, Math.max(0.4, Math.abs(zTo - zFrom) * 1.6));
    moveSy(hookY(to, obj));
    tween(0.12, undefined, () => {
      carry = null;
      restOn(obj, to);
      onDrop();
    });
    moveSy(TRAVEL);
  };
  const load = (): void => {
    if (q.length || portDone) {
      if (portDone) resetPort();
      else return;
    }
    marker.hide();
    ui?.res.set('', '');
    if (boxKind === 'std') {
      const legs: [Spot, Spot][] = [
        ['quay', 'ship'],
        ['ship', 'train'],
        ['train', 'truck']
      ];
      legs.forEach(([a, b]) =>
        craneMove(cbox, a, b, () => {
          units++;
          step++;
          paintSteps();
        })
      );
      tween(0.2, undefined, () => {
        portDone = 'ok';
        paintSteps();
        paintLay();
        ui?.tabs.done(1);
        if (demo) demo = false;
        ui?.res.set('ok', T.portOk);
      });
    } else {
      craneMove(crate, 'quay', 'ship', () => {
        units++;
        paintSteps();
      });
      // 쌓이지 않음: 컨테이너 위에서 기울어 미끄러진다
      tween(0.7, (k) => {
        const e = smooth(0, 1, k);
        crate.rotation.x = 0.42 * e;
        crate.position.z = SPOT_Z.ship + 0.035 * e;
        crate.position.y = SPOT_Y.ship + CR[1] / 2 - 0.018 * e;
      });
      // 옮겨 담느라 시간이 길어진다(체험용 길이)
      let u0 = 0;
      tween(1.6, (k) => {
        if (k === 0) u0 = units;
        units = lerp(u0, UNITS, k);
        paintSteps();
      });
      tween(0.05, undefined, () => {
        portDone = 'bad';
        marker.at(g, [CX, SPOT_Y.ship + 0.03, SPOT_Z.ship + 0.07]);
        ui?.res.set('bad', T.crateBad);
        paintSteps();
        paintLay();
      });
    }
    paintSteps();
    paintLay();
  };
  const pickBox = (i: number): void => {
    boxKind = i === 0 ? 'std' : 'other';
    resetPort();
    ui?.res.set('', '');
  };

  const setScene = (i: number): void => {
    scene = i;
    if (ui) {
      ui.secA.style.display = i === 0 ? '' : 'none';
      ui.secB.style.display = i === 1 ? '' : 'none';
    }
    if (x0) focusFit(x0, views[i]!);
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    resetRail();
    resetPort();
    ui?.res.set('', '');
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.tabs.set(0);
    ui?.res.set('info', T.demo);
    for (let i = 0; i < NSLOT; i++) tl.add(0.45, () => lay('std'));
    tl.add(0.6, () => {
      go();
    });
  };

  const exp = new Exp({
    title: MOVE.title,
    line: MOVE.line,
    desc: MOVE.desc,
    note: T.note,
    view: views[0]!,
    orbit: [0.8, 4.5],
    build: (x, p) => {
      x0 = x;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(T.how);
      const tabs = tabRow(p.body, T.tabs, setScene, 0);
      // ㄱ
      const secA = el('div');
      p.body.appendChild(secA);
      const layEl = el('p', 'sc-sec');
      secA.appendChild(layEl);
      const [stdBtn] = row(secA, [
        [T.pieceStd, () => lay('std')],
        [T.pieceOther, () => lay('other')]
      ]);
      row(secA, [
        [T.go, go, true],
        [
          T.clear,
          () => {
            resetRail();
            ui?.res.set('', '');
          }
        ]
      ]);
      // ㄴ
      const secB = el('div');
      p.body.appendChild(secB);
      const choice = p.choices([T.boxStd, T.boxOther], pickBox, 0);
      secB.appendChild(choice.el);
      const stepsEl = el('div', 'sc-steps');
      const steps = [T.toShip, T.toTrain, T.toTruck].map((l) => {
        const b = el('button', '', l);
        b.type = 'button';
        b.tabIndex = -1;
        b.style.pointerEvents = 'none';
        stepsEl.appendChild(b);
        return b;
      });
      secB.appendChild(stepsEl);
      row(secB, [[T.load, load, true]]);
      secB.appendChild(el('p', 'sc-count', T.speed));
      const meter = p.meter(T.timeBar);
      secB.appendChild(meter.el);
      secB.style.display = 'none';
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      const nt = el('p', 'mk-exp-note');
      nt.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(nt);
      ui = { res, secA, secB, lay: layEl, stdBtn: stdBtn!, choice, steps, meter, tabs };
      scene = 0;
      boxKind = 'std';
      reset();
      stationHook(s.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[s.id], B_COLOR),
    exit: () => {
      ui = null;
      x0 = null;
      boxKind = 'std';
      reset();
      stationHook(s.id, null);
    }
  });
  const hook = {
    state: () => ({
      id: s.id,
      easy,
      demo,
      scene,
      pieces: [...pieces],
      train: { x: +tx.toFixed(3), running, stopped, arrived },
      gauge: { std: 1435, model: GS, other: GO, otherMm: Math.round((1435 * GO) / GS) },
      box: boxKind,
      boxSize: [CL, CH, CW].map((v) => +v.toFixed(4)),
      step,
      units: +units.toFixed(2),
      portDone,
      busy: running || q.length > 0 || tl.busy,
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? ''
    })
  };
  addStation(c, { id: s.id, title: MOVE.title, pos: standPos(s, 1.05), exp, reach: 2.8, bubbleY: f.top + 1.3, verb: UI.try });
  resetRail();
  resetPort();

  return {
    update(dt, t) {
      tl.update(dt);
      marker.update(t);
      // 조각 떨어뜨리기
      let dirty = false;
      for (let i = 0; i < NSLOT; i++) {
        if (drop[i]! > 0) {
          drop[i] = Math.max(0, drop[i]! - dt * 4);
          dirty = true;
        }
      }
      if (dirty) paintSlots();
      // 열차
      if (running) {
        tx += dt * 0.32;
        const front = tx + THL;
        const bad = pieces.findIndex((k) => k === 'other');
        const limit = bad >= 0 ? X0 + bad * PL - 0.006 : X0 + NSLOT * PL;
        if (front >= limit) {
          tx = limit - THL;
          running = false;
          if (bad >= 0) {
            stopped = bad;
            const jx = X0 + bad * PL;
            stopSign.mesh.position.set(jx + 0.06, 0.24, ZT);
            stopSign.mesh.visible = true;
            marker.at(g, [jx + 0.01, YS + 0.03, ZT + 0.06]);
            ui?.res.set('bad', T.railBad);
          } else {
            arrived = true;
            ui?.tabs.done(0);
            ui?.res.set('ok', T.railOk);
            if (demo) {
              tl.add(1.2, () => {
                ui?.tabs.set(1);
                ui?.choice.set(0);
                boxKind = 'std';
                resetPort();
                ui?.res.set('info', T.demo);
              });
              tl.add(0.8, load);
            }
          }
          paintLay();
        }
        placeTrain();
      }
      // 항구 움직임
      if (q.length) {
        const cur = q[0]!;
        if (qt === 0) cur.f?.(0);
        qt += dt;
        const k = Math.min(1, qt / cur.d);
        cur.f?.(k);
        if (k >= 1) {
          q.shift();
          qt = 0;
          cur.end?.();
        }
        placePort();
      }
    },
    dispose() {
      exp.exit();
      stationHook(s.id, null);
    }
  };
}
