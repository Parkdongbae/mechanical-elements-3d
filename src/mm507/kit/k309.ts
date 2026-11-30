// 309번 머지 중력 탈진기 — 두 축 C 에 따로 달린 팔레트 A·B(추 달림), 포크 핀 P·Q 사이를 지나는 진자.
// 진자 각만 시간표, 팔레트 들림은 접촉(받침·바퀴·진자 중 최대), 바퀴는 풀림 순간 9° 툭. 설계표 docs/mm507-sheets/309.md
import * as THREE from 'three';
import { bronze, brass, castIron, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

const D2R = Math.PI / 180;
const YP = 1.5 + 1.18 * (0.62 - 1.45);

export const K309 = {
  O: [0, 1.5] as V2,
  R: 0.8024,
  RR: 0.6844,
  Z: 20,
  PITCH: 18,
  CL: [-0.0885, 2.975] as V2,
  CR: [0.0885, 2.975] as V2,
  S: [0, 3.15] as V2,
  THA: 40.5,
  THB: 139.5,
  BL: 1.8,
  DA: 1.0,
  AMP: 4,
  TUA: 0.2537233,
  PS0: 0.25,
  /** 핀–막대 사이 거리(막대 반폭 + 핀 반지름) */
  GAP: 0.05,
  YP,
  /** 표 기대값 [t, ψ, φ, βA, βB] */
  EXPECT: [
    [0, 0, 0, 1.8, 0],
    [0.1, 1.236, 0, 1.8, 0],
    [0.2, 2.351, 0, 2.2526, 0],
    [0.25, 2.828, 0, 2.7647, 0],
    [0.26, 2.916, -9, 2.8585, 1.8],
    [0.5, 4.0, -9, 4.0222, 1.8],
    [0.75, 2.828, -9, 2.7647, 1.8],
    [0.9, 1.236, -9, 1.0568, 1.8],
    [0.98, 0.251, -9, 0.0012, 1.8],
    [1.2, -2.351, -9, 0, 2.2526],
    [1.26, -2.916, -18, 1.8, 2.8585],
    [1.5, -4.0, -18, 1.8, 4.0222],
    [2.0, 0, -18, 1.8, 0],
    [30, 0, -270, 1.8, 0]
  ] as [number, number, number, number, number][]
} as const;
const K = K309;

// ───────────────────────── 평면 도우미 ─────────────────────────

const rotPt = (p: V2, deg: number, c: V2): V2 => {
  const t = deg * D2R;
  const x = p[0] - c[0];
  const y = p[1] - c[1];
  return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)];
};
const pol = (r: number, deg: number, c: V2 = [0, 0]): V2 => [c[0] + r * Math.cos(deg * D2R), c[1] + r * Math.sin(deg * D2R)];
const angOf = (p: V2, c: V2): number => Math.atan2(p[1] - c[1], p[0] - c[0]) / D2R;

/** 다각형 무게중심(shoelace) */
function centroid(pts: V2[]): V2 {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i]!;
    const [x1, y1] = pts[(i + 1) % pts.length]!;
    const w = x0 * y1 - x1 * y0;
    a += w;
    cx += (x0 + x1) * w;
    cy += (y0 + y1) * w;
  }
  return [cx / (3 * a), cy / (3 * a)];
}

// ───────────────────────── 팔레트 끝 윤곽(잠금 자세, 세계 좌표) ─────────────────────────

const LIPT = 0.022 * 1.18;
const LR = 0.1 * 1.18;
const WID = 0.12 * 1.18;

/** 팔레트 B 끝 윤곽 — 잠금 자세(β_B = 1.8), 세계 좌표 */
function palletBWorld(): V2[] {
  const C = K.CL;
  const T = pol(K.R, K.THB, K.O);
  const dx = T[0] - C[0];
  const dy = T[1] - C[1];
  const r = Math.hypot(dx, dy);
  const u: V2 = [dx / r, dy / r];
  const v: V2 = [-u[1], u[0]];
  const a0 = angOf(T, C);
  const W = (uu: number, vv: number): V2 => [T[0] + uu * u[0] + vv * v[0], T[1] + uu * u[1] + vv * v[1]];
  const n = 16;
  const lip: V2[] = [];
  for (let i = 0; i <= n; i++) lip.push(pol(r, a0 + (K.DA * i) / n, C));
  const k = Math.PI / 4;
  const re: V2 = [LR * Math.cos(k), -LR * Math.sin(k)];
  return [...lip, pol(r - LIPT, a0 + K.DA, C), W(-LIPT, -WID), W(re[0], -WID), W(re[0], re[1])];
}

/** 팔레트 A 끝 윤곽 — 잠금 자세(β_A = 1.8), 세계 좌표 */
function palletAWorld(): V2[] {
  const C = K.CR;
  const T = pol(K.R, K.THA, K.O);
  const dx = T[0] - C[0];
  const dy = T[1] - C[1];
  const r = Math.hypot(dx, dy);
  const u: V2 = [dx / r, dy / r];
  const v: V2 = [-u[1], u[0]];
  const a0 = angOf(T, C);
  const W = (uu: number, vv: number): V2 => [T[0] + uu * u[0] + vv * v[0], T[1] + uu * u[1] + vv * v[1]];
  const n = 16;
  const lip: V2[] = [];
  for (let i = 0; i <= n; i++) lip.push(pol(r, a0 - (K.DA * i) / n, C));
  const k = Math.PI / 4;
  const re: V2 = [-LR * Math.cos(k), LR * Math.sin(k)];
  const le = lip[lip.length - 1]!;
  const lv = (le[0] - T[0]) * v[0] + (le[1] - T[1]) * v[1];
  return [...lip, W(LIPT, lv + LIPT * Math.tan(25 * D2R)), W(LIPT, WID), W(re[0], WID), W(re[0], re[1])];
}

export const PB_LOCK: V2[] = palletBWorld();
export const PA_LOCK: V2[] = palletAWorld();

/** 포크 핀 중심(β = 0 자세) — 진자 막대 ±0.25° 일 때 막대 옆 0.05 */
function pinPoint(side: -1 | 1): V2 {
  const psi = side * K.PS0 * D2R;
  const dir: V2 = [Math.sin(psi), -Math.cos(psi)];
  const s = (K.S[1] - YP) / -dir[1];
  const p: V2 = [K.S[0] + s * dir[0], K.S[1] + s * dir[1]];
  const nx = -dir[1];
  const ny = dir[0];
  return [p[0] + K.GAP * side * nx, p[1] + K.GAP * side * ny];
}
export const Q0: V2 = pinPoint(-1);
export const P0: V2 = pinPoint(1);

// ───────────────────────── 상태(접촉 계산) ─────────────────────────

/** 진자 각 ψ(도)에서 핀을 막대 옆면에 닿게 하려면 팔레트를 들어야 하는 각 β(도). which 'B' 는 시계, 'A' 는 반시계 */
export function betaPend309(psi: number, which: 'A' | 'B'): number {
  const C = which === 'B' ? K.CL : K.CR;
  const P = which === 'B' ? Q0 : P0;
  const sg = which === 'B' ? -1 : 1;
  const c = Math.cos(psi * D2R);
  const s = Math.sin(psi * D2R);
  const ok = (b: number): boolean => {
    const q = rotPt(P, which === 'B' ? -b : b, C);
    const d = (q[0] - K.S[0]) * c + (q[1] - K.S[1]) * s;
    return sg * d >= K.GAP - 1e-15;
  };
  if (ok(0)) return 0;
  let lo = 0;
  let hi = 30;
  for (let i = 0; i < 80; i++) {
    const m = (lo + hi) / 2;
    if (ok(m)) hi = m;
    else lo = m;
  }
  return hi;
}

export interface State309 {
  psi: number;
  phi: number;
  betaA: number;
  betaB: number;
  holder: 'A' | 'B';
  justDropped: boolean;
}

export function state309(t: number): State309 {
  const n = Math.floor(t / 2 + 1e-12);
  const tau = t - 2 * n;
  const psi = K.AMP * Math.sin(Math.PI * tau);
  let bA = betaPend309(psi, 'A');
  let bB = betaPend309(psi, 'B');
  const tub = 1 + K.TUA;
  let phi: number;
  let holder: 'A' | 'B';
  if (tau < K.TUA) {
    phi = 0;
    bA = Math.max(bA, K.BL);
    holder = 'A';
  } else if (tau < tub) {
    phi = -9;
    bB = Math.max(bB, K.BL);
    holder = 'B';
  } else {
    phi = -18;
    bA = Math.max(bA, K.BL);
    holder = 'A';
  }
  const justDropped = (tau >= K.TUA && tau < K.TUA + 0.05) || (tau >= tub && tau < tub + 0.05);
  return { psi, phi: phi - K.PITCH * n, betaA: bA, betaB: bB, holder, justDropped };
}

// ───────────────────────── 바퀴 ─────────────────────────

/** 이 20 개 바퀴 윤곽(O 기준) — 끝이 시계 방향으로 앞선 갈고리 이 */
export function wheelOutline309(): V2[] {
  const pts: V2[] = [];
  for (let j = 0; j < K.Z; j++) {
    const th = K.THA + K.PITCH * j;
    pts.push(pol(K.R, th));
    for (let s = 1; s <= 6; s++) pts.push(pol(K.R - (K.R - K.RR) * (s / 6), th + (13 * s) / 6));
    for (let i = 1; i <= 4; i++) pts.push(pol(K.RR, th + 13 + (9 * i) / 4));
  }
  return pts;
}

/** 탈진 바퀴 + 허브 칼라 + 빨간 표시 + 태엽통. 원점 = O, 회전축 = 로컬 Z. 몸통 name `escapeWheel`·`barrel` */
export function escWheel309(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup';
  const outline = wheelOutline309();
  const shape = shapeFrom(outline);
  for (let j = 0; j < 4; j++) {
    const a0 = (90 * j + 12) * D2R;
    const a1 = (90 * j + 78) * D2R;
    const p = new THREE.Path();
    p.absarc(0, 0, 0.6, a0, a1, false);
    p.absarc(0, 0, 0.18, a1, a0, true);
    p.closePath();
    shape.holes.push(p);
  }
  shape.holes.push(circlePath(0, 0, 0.042));
  const geo = extrude(shape, 0.06, 0, 8);
  geo.translate(0, 0, 0.03);
  const wheel = mesh(geo, brass());
  wheel.name = 'escapeWheel';
  wheel.userData.outline = outline;
  g.add(wheel);
  const colGeo = lathe(tubeProfile(0.042, 0.08, 0.058, 0.095, 0.002), 40);
  colGeo.rotateX(Math.PI / 2);
  g.add(mesh(colGeo, darkSteel()));
  const red = mesh(new THREE.BoxGeometry(0.1, 0.03, 0.004), paint(0xd03020));
  red.position.set(0, 0.5, 0.0625);
  g.add(red);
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

// ───────────────────────── 팔 ─────────────────────────

/** 원기둥(축 Z 가 아닌 평면 방향) — a→b, 반지름 r, 높이 z */
function rodXY(a: V2, b: V2, r: number, z: number): THREE.BufferGeometry {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const geo = lathe(rodProfile(r, 0, len, r * 0.15, r * 0.15), 20);
  geo.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2);
  geo.translate(a[0], a[1], z);
  return geo;
}

/** 두 점 사이 직사각형(폭 w) 압출 z0~z1 */
function barPrism(a: V2, b: V2, w: number, z0: number, z1: number): THREE.BufferGeometry {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / len;
  const uy = (b[1] - a[1]) / len;
  const nx = (-uy * w) / 2;
  const ny = (ux * w) / 2;
  const geo = extrude(
    shapeFrom([
      [a[0] + nx, a[1] + ny],
      [b[0] + nx, b[1] + ny],
      [b[0] - nx, b[1] - ny],
      [a[0] - nx, a[1] - ny]
    ]),
    z1 - z0,
    0,
    4
  );
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}

function stadium(a: V2, b: V2, hw: number, z0: number, z1: number): THREE.BufferGeometry {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const s = new THREE.Shape();
  s.absarc(b[0], b[1], hw, ang - Math.PI / 2, ang + Math.PI / 2, false);
  s.absarc(a[0], a[1], hw, ang + Math.PI / 2, ang + Math.PI * 1.5, false);
  s.closePath();
  const geo = extrude(s, z1 - z0, 0, 16);
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}

/** 팔레트 한 쪽(B 는 side −1, A 는 +1). 그룹 원점 = 받침 축, β = 0(받침 자리) 자세로 짓는다.
 * 그룹 userData: matArm·matPallet(표시용 재질) */
function armGroup(side: -1 | 1): THREE.Group {
  const C = side < 0 ? K.CL : K.CR;
  const world = side < 0 ? PB_LOCK : PA_LOCK;
  const lift = side < 0 ? K.BL : -K.BL; // 잠금 자세 → β = 0 자세로 돌리는 각(도)
  const loc = (p: V2): V2 => rotPt(p, lift, C).map((q, i) => q - C[i]!) as V2;
  const g = new THREE.Group();
  g.name = side < 0 ? 'armGroupB' : 'armGroupA';
  const nm = side < 0 ? 'B' : 'A';

  // 팔레트 끝(몸통 z 0~0.08) + 팔 끝으로 올라가는 기둥(z 0.07~0.10)
  const outline = world.map(loc);
  const palShape = shapeFrom(outline);
  const palGeo = extrude(palShape, 0.08, 0, 6);
  palGeo.translate(0, 0, 0.04);
  const postW = centroid(world);
  const post = loc(postW);
  const postGeo = lathe(rodProfile(0.03, 0.07, 0.1, 0, 0), 20);
  postGeo.rotateX(Math.PI / 2);
  postGeo.translate(post[0], post[1], 0);
  const matPallet = steel();
  const pallet = mesh(merge([palGeo, postGeo]), matPallet);
  pallet.name = 'pallet' + nm;
  pallet.userData.outline = outline;
  g.add(pallet);

  // 팔: 받침 허브(구멍 0.032, z 0.08~0.16) + 팔 막대(z 0.08~0.12) + 추 막대 + 포크 막대(z 0.13~0.16)
  const hubShape = new THREE.Shape();
  hubShape.absarc(0, 0, 0.05, 0, Math.PI * 2, false);
  hubShape.holes.push(circlePath(0, 0, 0.032));
  const hubGeo = extrude(hubShape, 0.08, 0, 32);
  hubGeo.translate(0, 0, 0.12);
  const pl = Math.hypot(post[0], post[1]);
  const pd: V2 = [post[0] / pl, post[1] / pl];
  const barGeo = stadium([pd[0] * 0.07, pd[1] * 0.07], post, 0.03, 0.08, 0.12);
  // 추 막대: 팔 중심선 위 y 2.55 에서 바깥쪽으로, 추 공 중심 앞 0.12 까지
  const cw: V2 = [side * 0.92, 2.55];
  const sBar = (C[1] - 2.55) / (C[1] - postW[1]);
  const wStartW: V2 = [C[0] + sBar * (postW[0] - C[0]), C[1] + sBar * (postW[1] - C[1])];
  const wStart = loc(wStartW);
  const wEnd = loc([cw[0] - side * 0.12, cw[1]]);
  const wrodGeo = rodXY(wStart, wEnd, 0.025, 0.1);
  const q = side < 0 ? Q0 : P0;
  const ql: V2 = [q[0] - C[0], q[1] - C[1]];
  const ql2 = Math.hypot(ql[0], ql[1]);
  const qd: V2 = [ql[0] / ql2, ql[1] / ql2];
  const forkGeo = barPrism([qd[0] * 0.04, qd[1] * 0.04], [qd[0] * (ql2 - 0.01), qd[1] * (ql2 - 0.01)], 0.03, 0.13, 0.16);
  const matArm = bronze();
  const arm = mesh(merge([hubGeo, barGeo, wrodGeo, forkGeo]), matArm);
  arm.name = 'arm' + nm;
  g.add(arm);

  // 추(구)
  const matWeight = brass();
  const wGeo = new THREE.SphereGeometry(0.14, 48, 32);
  const weight = mesh(wGeo, matWeight);
  const wc = loc(cw);
  weight.position.set(wc[0], wc[1], 0.1);
  weight.name = 'weight' + nm;
  g.add(weight);

  // 포크 핀
  const pinGeo = lathe(rodProfile(0.025, 0.128, 0.238, 0.003, 0.003), 24);
  pinGeo.rotateX(Math.PI / 2);
  const pin = mesh(pinGeo, steel());
  pin.position.set(ql[0], ql[1], 0);
  pin.name = side < 0 ? 'pinQ' : 'pinP';
  g.add(pin);

  g.userData.matArm = matArm;
  g.userData.matPallet = matPallet;
  return g;
}

export function armB309(): THREE.Group {
  return armGroup(-1);
}
export function armA309(): THREE.Group {
  return armGroup(1);
}

// ───────────────────────── 받침 ─────────────────────────

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const geo = extrude(shapeFrom([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), z1 - z0, 0.004, 4);
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}

/** 축 핀(뒤쪽은 받침 속, 앞은 머리). 로컬 z 방향. 몸통 반지름 r, 머리 반지름 rh */
function pinZ(r: number, zBack: number, zHead0: number, zFront: number, rh: number): THREE.BufferGeometry {
  const prof: V2[] = [
    [0, zBack],
    [r, zBack],
    [r, zHead0],
    [rh, zHead0],
    [rh, zFront - 0.003],
    [rh - 0.003, zFront],
    [0, zFront]
  ];
  const geo = lathe(prof, 28);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/** 팔레트 받침(pivotC) + 핀 CL·CR + 받침 핀(쉼 자리) + 진자 매단 곳. 세계 좌표 */
export function pivots309(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pivotGroup';
  const base = mesh(box(-0.2, 0.2, 2.92, 3.03, -0.3, 0), castIron());
  base.name = 'pivotC';
  g.add(base);
  for (const c of [K.CL, K.CR]) {
    const p = mesh(pinZ(0.03, -0.01, 0.158, 0.172, 0.045), steel());
    p.position.set(c[0], c[1], 0);
    g.add(p);
  }
  // 받침 핀: β = 0 에서 두 포크 막대 안쪽 모서리에 맞닿는다(원 중심에서 막대 중심선까지 거리 − 막대 반폭 0.015, 0.0001 틈)
  const dx = Q0[0] - K.CL[0];
  const dy = Q0[1] - K.CL[1];
  const dl = Math.hypot(dx, dy);
  const cross = Math.abs((0 - K.CL[0]) * (dy / dl) - (2.4 - K.CL[1]) * (dx / dl));
  const rs = cross - 0.015 - 0.0001;
  const stopGeo = lathe(rodProfile(rs, -0.3, 0.158, 0, 0.004), 40);
  stopGeo.rotateX(Math.PI / 2);
  const stop = mesh(stopGeo, steel());
  stop.position.set(0, 2.4, 0);
  stop.name = 'stopPin';
  g.add(stop);
  // 진자 매단 곳
  const hanger = mesh(box(-0.12, 0.12, 3.1, 3.24, -0.3, 0.18), castIron());
  hanger.name = 'hangerS';
  g.add(hanger);
  const sp = mesh(pinZ(0.03, 0.17, 0.238, 0.252, 0.045), steel());
  sp.position.set(K.S[0], K.S[1], 0);
  g.add(sp);
  return g;
}

// ───────────────────────── 진자 ─────────────────────────

/** 진자(막대+허브 한 몸, 추). 원점 = S, 회전축 = 로컬 Z. 몸통 name `pendulumRod`·`bob` */
export function pendulum309(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pendulumGroup';
  const hubR = 0.05;
  const hw = 0.025;
  const yb = 0.42 - K.S[1];
  const yh = -Math.sqrt(hubR * hubR - hw * hw);
  const pts: V2[] = [
    [hw, yh],
    [hw, yb],
    [-hw, yb],
    [-hw, yh]
  ];
  const n = 40;
  for (let i = 1; i < n; i++) pts.push(pol(hubR, -120 - (300 * i) / n));
  const shape = shapeFrom(pts);
  shape.holes.push(circlePath(0, 0, 0.032));
  const geo = extrude(shape, 0.04, 0, 8);
  geo.translate(0, 0, 0.22);
  const rod = mesh(geo, steel());
  rod.name = 'pendulumRod';
  g.add(rod);
  const bobGeo = new THREE.SphereGeometry(0.11, 48, 24);
  bobGeo.scale(1, 1, 0.5);
  const bob = mesh(bobGeo, brass());
  bob.position.set(0, 0.36 - K.S[1], 0.22);
  bob.name = 'bob';
  g.add(bob);
  return g;
}
