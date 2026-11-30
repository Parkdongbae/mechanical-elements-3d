// 313번 크로노미터 탈진기(현대식) 전용 키트 — 탈진 바퀴·충격/방출 롤러 묶음·세로 레버(멈치)·패싱 스프링과 접촉 계산. 설계표 docs/mm507-sheets/313.md
// 밸런스 각 ψ 만 시간표, 레버 젖힘 δ·스프링 휨 σ·바퀴 각 φ 는 모두 접촉(원·선분 교점, 이분법)에서 구한다. 291(가로 멈치)과 같은 방식을 세로 레버로 다시 썼다.
import * as THREE from 'three';
import { brass, castIron, darkSteel, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

export const K313 = {
  W: [-0.55, 1.3] as V2,
  O: [0.406, 2.468] as V2,
  PD: [0.48, 0.3] as V2,
  SR: [0.46, 1.3] as V2,
  Z: 15,
  PITCH: 24,
  RT: 0.85,
  RR: 0.68,
  TH0: 14,
  P0: 202.6999,
  RV: 0.2,
  RVC: 0.012,
  XL: 0.445,
  XR: 0.46,
  YT: 2.285,
  STONE: [
    [0.2456, 1.4984],
    [0.4785, 1.5564],
    [0.4906, 1.5079],
    [0.2577, 1.4499]
  ] as V2[],
  AMP: 220,
  TS: 0.511228,
  TR: 0.532284,
  TD: 0.545354,
  TE: 0.554118,
  /** 표 기대값 [t, ψ, δ, σ, φ] */
  EXPECT: [
    [0, -220, 0, 0, 0],
    [0.5, 0, 0, 0, 0],
    [0.52, 13.814, 0.6025, 0, -0.061],
    [0.53, 20.704, 1.2643, 0, -0.1176],
    [0.535, 24.142, 1.5814, 0, -8.2958],
    [0.54, 27.573, 1.8523, 0, -10.9691],
    [0.545, 30.998, 1.9443, 0, -13.6311],
    [0.55, 34.416, 0, 0, -16.3289],
    [0.56, 41.224, 0, 0, -24],
    [1.45, 34.416, 0, 0, -24],
    [1.5, 0, 0, 0, -24],
    [2.0, -220, 0, 0, -24],
    [30, -220, 0, 0, -360]
  ] as [number, number, number, number, number][]
} as const;
const K = K313;

const rotP = (p: V2, deg: number, c: V2): V2 => {
  const t = deg * D2R;
  const x = p[0] - c[0];
  const y = p[1] - c[1];
  return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)];
};
const polar = (r: number, deg: number): V2 => [r * Math.cos(deg * D2R), r * Math.sin(deg * D2R)];
const addV = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]];
const wrapNear = (a: number, ref: number): number => ((((a - ref + 180) % 360) + 360) % 360) - 180 + ref;

// ───────────────────────── 접촉 계산 ─────────────────────────

const R_V = K.RVC;
const pinC = (psi: number): V2 => addV(K.O, polar(K.RV, 270 + psi));

/** 왼쪽에서 밀 때: 레버를 δ 만큼 젖힌 틀에서 V 끝이 스프링 왼변에서 벗어났는가 */
function leftClear(c: V2, delta: number): boolean {
  const [u, v] = rotP(c, delta, K.PD);
  if (v >= K.YT + R_V || u <= K.XL - R_V) return true;
  if (v >= K.YT && u <= K.XL) return (u - K.XL) ** 2 + (v - K.YT) ** 2 >= R_V * R_V;
  return false;
}
/** 오른쪽에서 밀 때: 스프링을 σ 만큼 휜 틀에서 V 끝이 스프링 오른변에서 벗어났는가 */
function rightClear(c: V2, sigma: number): boolean {
  const [u, v] = rotP(c, -sigma, K.SR);
  if (v >= K.YT + R_V || u >= K.XR + R_V || u <= K.XL - R_V) return true;
  if (v >= K.YT && u >= K.XR) return (u - K.XR) ** 2 + (v - K.YT) ** 2 >= R_V * R_V;
  if (v >= K.YT && u <= K.XL) return (u - K.XL) ** 2 + (v - K.YT) ** 2 >= R_V * R_V;
  return false;
}

function bisectMin(max: number, iters: number, f: (x: number) => boolean): number {
  let lo = 0;
  let hi = max;
  for (let i = 0; i < iters; i++) {
    const m = (lo + hi) / 2;
    if (f(m)) hi = m;
    else lo = m;
  }
  return hi;
}

/** 레버 젖힘 δ(도) — V 가 스프링 왼변을 밀 때 */
export function lift313(psi: number): number {
  const c = pinC(psi);
  if (leftClear(c, 0)) return 0;
  return bisectMin(15, 55, (d) => leftClear(c, d));
}
/** 스프링 휨 σ(도) — V 가 스프링 오른변을 밀 때 */
export function sigma313(psi: number): number {
  const c = pinC(psi);
  if (rightClear(c, 0)) return 0;
  return bisectMin(25, 55, (s) => rightClear(c, s));
}

/** 이끝 원(W, RT)과 꺾은선의 교점 중 가장 큰 각(먼저 닿는 점)에서 이 k 의 φ. 없으면 null */
function contact(face: V2[], k: number): number | null {
  const ref = K.TH0 + K.PITCH * k;
  let best: number | null = null;
  for (let i = 0; i < face.length - 1; i++) {
    const p = face[i]!;
    const q = face[i + 1]!;
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const fx = p[0] - K.W[0];
    const fy = p[1] - K.W[1];
    const a = dx * dx + dy * dy;
    const b = 2 * (fx * dx + fy * dy);
    const cc = fx * fx + fy * fy - K.RT * K.RT;
    const disc = b * b - 4 * a * cc;
    if (disc < 0 || a === 0) continue;
    const sq = Math.sqrt(disc);
    for (const s of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
      if (s < 0 || s > 1) continue;
      const al = wrapNear(Math.atan2(p[1] + s * dy - K.W[1], p[0] + s * dx - K.W[0]) / D2R, ref);
      if (best === null || al > best) best = al;
    }
  }
  return best === null ? null : best - ref;
}

/** 잠금 돌의 잠금 면(첫 변) — PD 둘레 −δ */
const stoneFace = (delta: number): V2[] => [rotP(K.STONE[0]!, -delta, K.PD), rotP(K.STONE[1]!, -delta, K.PD)];
/** 충격 팔레트 P 의 충격 면 — O 둘레 ψ */
const pFace = (psi: number): V2[] => [addV(K.O, polar(0.555, K.P0 + psi)), addV(K.O, polar(0.675, K.P0 + psi))];

const psiOf = (tau: number): number => -K.AMP * Math.cos(Math.PI * tau);

export interface State313 {
  psi: number;
  delta: number;
  sigma: number;
  phi: number;
  holder: 'stone' | 'P';
  justDropped: boolean;
}

export function state313(t: number): State313 {
  const n = Math.floor(t / 2 + 1e-12);
  const tau = t - 2 * n;
  const psi = psiOf(tau);
  const delta = tau >= K.TS && tau < K.TD ? lift313(psi) : 0;
  const sigma = tau >= 1 ? sigma313(psi) : 0;
  let holder: 'stone' | 'P' = 'stone';
  let r: number | null;
  if (tau < K.TR) r = contact(stoneFace(delta), 0);
  else if (tau < K.TE) {
    r = contact(pFace(psi), 2);
    holder = 'P';
  } else r = contact(stoneFace(0), 1);
  // 설계표대로면 일어나지 않는다(경계 수치만) — 튀지 않게 직전 접촉으로 대신한다
  if (r === null) r = holder === 'P' ? contact(stoneFace(0), 1) ?? 0 : 0;
  return { psi, delta, sigma, phi: r - K.PITCH * n, holder, justDropped: tau >= K.TR && tau < K.TR + 0.1 };
}

// ───────────────────────── 부품 ─────────────────────────

function slab(outline: V2[], z0: number, z1: number, mat: THREE.Material, holeR = 0, holes: THREE.Path[] = []): THREE.Mesh {
  const shape = shapeFrom(outline);
  if (holeR > 0) shape.holes.push(circlePath(0, 0, holeR));
  for (const h of holes) shape.holes.push(h);
  const geo = extrude(shape, z1 - z0, 0, 10);
  geo.translate(0, 0, (z0 + z1) / 2);
  return mesh(geo, mat);
}

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return m;
}

/** 바퀴 윤곽(W 원점, 반시계) — 이끝 T → 등 뿌리 → 뿌리 원호 → 앞 뿌리 → 다음 이끝(앞면은 끝에서 3° 물러남) */
export function wheelOutline313(): V2[] {
  const pts: V2[] = [];
  for (let k = 0; k < K.Z; k++) {
    const th = K.TH0 + K.PITCH * k;
    pts.push(polar(K.RT, th), polar(K.RR, th + 16), polar(K.RR, th + 18.75), polar(K.RR, th + 21.5), polar(K.RR, th + 24.25), polar(K.RR, th + 27));
  }
  return pts;
}

/** 탈진 바퀴(brass) + 허브 칼라 + 빨간 표시 + 태엽통(steel)·노란 막대. 원점 = W, 회전축 = 로컬 Z. 몸통 메시 name `escapeWheel`·`barrel` */
export function escWheel313(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup';
  const outline = wheelOutline313();
  const wins: THREE.Path[] = [];
  for (let j = 0; j < 4; j++) wins.push(annularSector(0.16, 0.56, (90 * j + 12) * D2R, (90 * j + 78) * D2R));
  const wheel = slab(outline, 0, 0.06, brass(), 0.042, wins);
  wheel.name = 'escapeWheel';
  wheel.userData.outline = outline;
  g.add(wheel);
  // 허브 칼라 z 0.058(바퀴 속에 0.002 박음)~0.09
  const col = lathe(tubeProfile(0.042, 0.08, 0.058, 0.09, 0.002), 40);
  col.rotateX(Math.PI / 2);
  g.add(mesh(col, darkSteel()));
  // 빨간 표시 — 바퀴 앞면 위, 반지름 0.62, 각 90°
  const red = mesh(new THREE.BoxGeometry(0.1, 0.03, 0.004), paint(0xd03020));
  red.position.set(0, 0.62, 0.0615);
  g.add(red);
  // 태엽통 z −0.19~−0.08
  const barGeo = lathe(tubeProfile(0.042, 0.45, -0.19, -0.08, 0.004), 64);
  barGeo.rotateX(Math.PI / 2);
  const barrel = mesh(barGeo, steel());
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.3, 0.03, 0.004), paint(0xf2b619));
  yel.position.set(0.25, 0, -0.079);
  g.add(yel);
  return g;
}

/** 볼록 껍질(반시계) */
function hull(points: V2[]): V2[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: V2, a: V2, b: V2): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: V2[] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2]!, lo[lo.length - 1]!, q) <= 0) lo.pop();
    lo.push(q);
  }
  const up: V2[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i]!;
    while (up.length >= 2 && cross(up[up.length - 2]!, up[up.length - 1]!, q) <= 0) up.pop();
    up.push(q);
  }
  lo.pop();
  up.pop();
  return [...lo, ...up];
}

/** 방출 이 V 윤곽(O 원점, ψ = 0) */
export function toothOutline313(): V2[] {
  const c = polar(K.RV, 270);
  const pts: V2[] = [polar(0.13, 261), polar(0.13, 279), polar(0.185, 268), polar(0.185, 272)];
  for (let i = 0; i < 16; i++) pts.push([c[0] + K.RVC * Math.cos((i / 16) * 2 * Math.PI), c[1] + K.RVC * Math.sin((i / 16) * 2 * Math.PI)]);
  return hull(pts);
}

/** 충격 롤러 윤곽(O 원점) — 반지름 0.58 원 + 146° 에 V 자 홈(모양만) */
function impulseOutline313(): V2[] {
  const R = 0.58;
  const pts: V2[] = [];
  const a0 = 151;
  const a1 = 141 + 360;
  const n = Math.round((a1 - a0) / 2);
  for (let i = 0; i <= n; i++) pts.push(polar(R, a0 + ((a1 - a0) * i) / n));
  pts.push(polar(R - 0.06, 146));
  return pts;
}

/** 롤러 묶음 — 충격 롤러·팔레트 P·방출 롤러·방출 이 V·허브 고리. 원점 = O, 회전축 = 로컬 Z.
 *  몸통 메시 name `impulseRoller`·`palletP`·`dischargeRoller`·`dischargeTooth` */
export function rollers313(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'rollerGroup';
  const roller = slab(impulseOutline313(), 0, 0.06, steel(), 0.042);
  roller.name = 'impulseRoller';
  g.add(roller);
  // 팔레트 P — 테에 0.025 묻힘, 같은 높이 면이 겹치지 않게 z 0.002~0.058
  const pOut: V2[] = [polar(0.555, 202.6999), polar(0.675, 202.6999), polar(0.675, 205.1999), polar(0.555, 205.1999)];
  const pMat = paint(0xb3122e);
  const pallet = slab(pOut, 0.002, 0.058, pMat);
  pallet.name = 'palletP';
  pallet.userData.outline = pOut;
  g.add(pallet);
  g.userData.pMat = pMat;
  // 허브 고리 z 0.058~0.112(두 롤러 속에 0.002 씩)
  const ring = lathe(tubeProfile(0.042, 0.07, 0.058, 0.112), 40);
  ring.rotateX(Math.PI / 2);
  g.add(mesh(ring, darkSteel()));
  // 방출 롤러 z 0.11~0.14, 방출 이 V 는 z 0.112~0.138(같은 높이 면이 겹치지 않게)
  const disc = slab(
    Array.from({ length: 64 }, (_, i) => polar(0.14, (i / 64) * 360)),
    0.11,
    0.14,
    steel(),
    0.042
  );
  disc.name = 'dischargeRoller';
  g.add(disc);
  const vOut = toothOutline313();
  const tooth = slab(vOut, 0.112, 0.146, paint(0xd8362f)); // 빨강·앞으로 0.006 내밀어 롤러와 구분(사용자 지적)
  tooth.name = 'dischargeTooth';
  tooth.userData.outline = vOut;
  g.add(tooth);
  return g;
}

/**
 * 레버(멈치) 묶음 — 원점 = PD(회전점). 안쪽 틀 `inner` 가 −PD 만큼 옮겨져 있어 세계 좌표 그대로 적는다.
 * 몸통 메시 name `detentLever`·`detentHorn`·`lockingStone`·`passingSpring`(작은 묶음, 원점 SR 에서 σ 회전)
 */
export function detent313(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'detentGroup';
  const inner = new THREE.Group();
  inner.position.set(-K.PD[0], -K.PD[1], 0);
  g.add(inner);
  // 레버 판 — 위 0.004 가 뿔 속으로 들어가 한 몸
  const lever = box(0.46, 0.5, 0.32, 2.204, 0.07, 0.11, steel());
  lever.name = 'detentLever';
  inner.add(lever);
  // 휘는 뿌리 — 아래 0.02 가 블록 속에 묻힘
  inner.add(box(0.474, 0.486, 0.28, 0.34, 0.08, 0.1, steel()));
  // 뿔 — 스프링 층(0.13)까지 앞으로
  const horn = box(0.46, 0.5, 2.1, 2.2, 0.07, 0.13, steel());
  horn.name = 'detentHorn';
  inner.add(horn);
  // 잠금 돌(루비색) — 바깥 끝이 레버 판에 0.03 묻힘
  const sMat = paint(0xb3122e);
  const sOut = K.STONE.map((p) => [p[0] - 0, p[1] - 0] as V2);
  const stoneGeo = (() => {
    const geo = extrude(shapeFrom(sOut), 0.1, 0, 4);
    geo.translate(0, 0, 0.05);
    return geo;
  })();
  const stone = mesh(stoneGeo, sMat);
  stone.name = 'lockingStone';
  stone.userData.outline = sOut;
  inner.add(stone);
  // 스프링 받침 — 레버 판보다 안쪽(z 0.072~, x ~0.498)으로 해 같은 높이 면이 겹치지 않게
  inner.add(box(0.443, 0.498, 1.28, 1.33, 0.072, 0.13, steel()));
  // 패싱 스프링(금빛) — 회전점 SR, 아래 0.03 이 받침 속, 오른변이 뿔 왼면(x 0.46)에 맞닿음
  const sp = new THREE.Group();
  sp.position.set(K.SR[0], K.SR[1], 0);
  sp.name = 'passingSpringGroup';
  const spMat = brass();
  const spring = box(K.XL - K.SR[0], K.XR - K.SR[0], 0, K.YT - K.SR[1], 0.112, 0.128, spMat);
  spring.name = 'passingSpring';
  sp.add(spring);
  inner.add(sp);
  g.userData.sMat = sMat;
  g.userData.spMat = spMat;
  g.userData.spring = sp;
  return g;
}

/** 고정 블록(뒤판에 붙음) + 앞면 나사 머리. 몸통 메시 name `detentBlock` */
export function block313(): THREE.Group {
  const g = new THREE.Group();
  const blk = box(0.4, 0.56, 0.12, 0.3, -0.3, 0.12, castIron());
  blk.name = 'detentBlock';
  g.add(blk);
  const head = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.032, 24), steel());
  head.rotation.x = Math.PI / 2;
  head.position.set(0.48, 0.21, 0.134);
  g.add(head);
  return g;
}

/** 멈춤 E — 레버 왼면에 기대는 원기둥(고정). 메시 name `bankE` */
export function bankE313(): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(0.02, 0.02, 0.41, 20);
  geo.rotateX(Math.PI / 2);
  const m = mesh(geo, darkSteel());
  m.position.set(0.44, 1.0, -0.095);
  m.name = 'bankE';
  return m;
}
