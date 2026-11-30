// 310번 세 다리 중력 탈진기 — 중력 팔 둘(팔레트 A·B, 멈춤 D·E), 세 다리 바퀴(핀 셋), 진자.
// 진자 각만 시간표, 팔 들림·바퀴 각은 접촉에서 구한다. 설계표 docs/mm507-sheets/310.md · 311 도 이 키트를 가져다 쓸 수 있다.
import * as THREE from 'three';
import { brass, bronze, castIron, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, stadiumShape, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

const rot = (p: V2, deg: number, c: V2 = [0, 0]): V2 => {
  const t = deg * D2R;
  const x = p[0] - c[0];
  const y = p[1] - c[1];
  return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)];
};
const pol = (r: number, deg: number, c: V2 = [0, 0]): V2 => [c[0] + r * Math.cos(deg * D2R), c[1] + r * Math.sin(deg * D2R)];
const angOf = (p: V2, c: V2): number => Math.atan2(p[1] - c[1], p[0] - c[0]) / D2R;

const O: V2 = [0, 1.5];
const S: V2 = [0, 3.12];
const PL: V2 = [-0.06, 3.02];
const PR: V2 = [0.06, 3.02];
const RL = 0.55;
const HT = 0.09;
const RHO = Math.hypot(RL, HT);
const EPS = Math.atan2(HT, RL) / D2R;
const RPC = 0.16;
const RPIN = 0.03;
const BL = 2.5;
const DA = 1.5;
const WR = 0.025;
const RBP = 0.025;
const YB = 0.55;
const PS0 = 0.25;

/** 박자 핀 처음 자리: 진자 막대(ψ = ±0.25°) 옆면에 닿는 점 */
function beatPin0(side: 1 | -1): V2 {
  const t = (side * PS0) * D2R;
  const dx = Math.sin(t);
  const dy = -Math.cos(t);
  const s = (S[1] - YB) / -dy;
  const k = (WR + RBP) * side;
  return [S[0] + s * dx + k * -dy, S[1] + s * dy + k * dx];
}
const QL0 = beatPin0(-1);
const QR0 = beatPin0(1);

export const K310 = {
  O,
  S,
  PL,
  PR,
  RL,
  HT,
  RHO,
  EPS,
  RPC,
  RPIN,
  BL,
  DA,
  AMP: 5,
  QL0,
  QR0,
  TUR: 0.3050371,
  /** 잠금점 각(바퀴 중심 기준): E 는 4°, D 는 184° */
  THE: 4,
  THD: 184,
  /** 표 기대값 [t, ψ, φ, β_R, β_L] */
  EXPECT: [
    [0, 0, 0, 2.5, 0],
    [0.1, 1.545, 0, 2.5, 0],
    [0.2, 2.939, 0, 2.7996, 0],
    [0.3, 4.045, 0, 3.9521, 0],
    [0.31, 4.135, -60, 4.0462, 2.5],
    [0.5, 5.0, -60, 4.9474, 2.5],
    [0.75, 3.536, -60, 3.4211, 2.5],
    [0.9, 1.545, -60, 1.348, 2.5],
    [0.98, 0.314, -60, 0.0665, 2.5],
    [1.2, -2.939, -60, 0, 2.7996],
    [1.31, -4.135, -120, 2.5, 4.0462],
    [1.5, -5.0, -120, 2.5, 4.9474],
    [2.0, 0, -120, 2.5, 0],
    [30, 0, -1800, 2.5, 0]
  ] as [number, number, number, number, number][]
} as const;
const K = K310;

// ───────────────────────── 상태(접촉 계산) ─────────────────────────

/** 박자 핀–진자 막대 접촉으로 정해지는 팔 들림 β(도). which 'R' = 오른팔, 'L' = 왼팔 */
export function betaPend310(psi: number, which: 'R' | 'L'): number {
  const t = psi * D2R;
  const nx = Math.cos(t);
  const ny = Math.sin(t);
  const c = which === 'R' ? PR : PL;
  const q0 = which === 'R' ? QR0 : QL0;
  const sg = which === 'R' ? 1 : -1;
  const ok = (b: number): boolean => {
    const q = rot(q0, sg * b, c);
    return sg * ((q[0] - S[0]) * nx + (q[1] - S[1]) * ny) >= WR + RBP - 1e-15;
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

export interface State310 {
  psi: number;
  phi: number;
  betaR: number;
  betaL: number;
  holder: 'E' | 'D';
  justDropped: boolean;
  /** 진자가 팔을 받치고 있는가(주황 표시용) */
  pendR: boolean;
  pendL: boolean;
}

export function state310(t: number): State310 {
  const n = Math.floor(t / 2 + 1e-12);
  const tau = t - 2 * n;
  const psi = K.AMP * Math.sin(Math.PI * tau);
  const bR = betaPend310(psi, 'R');
  const bL = betaPend310(psi, 'L');
  const TUL = 1 + K.TUR;
  let phi: number;
  let betaR: number;
  let betaL: number;
  let holder: 'E' | 'D';
  if (tau < K.TUR) {
    phi = 0;
    betaR = Math.max(BL, bR);
    betaL = bL;
    holder = 'E';
  } else if (tau < TUL) {
    phi = -60;
    betaR = bR;
    betaL = Math.max(BL, bL);
    holder = 'D';
  } else {
    phi = -120;
    betaR = Math.max(BL, bR);
    betaL = bL;
    holder = 'E';
  }
  const justDropped = (tau >= K.TUR && tau < K.TUR + 0.06) || (tau >= TUL && tau < TUL + 0.06);
  return {
    psi,
    phi: phi - 120 * n,
    betaR,
    betaL,
    holder,
    justDropped,
    pendR: bR > 1e-9 && betaR - bR < 1e-9,
    pendL: bL > 1e-9 && betaL - bL < 1e-9
  };
}

// ───────────────────────── 윤곽 ─────────────────────────

function slab(outline: V2[], z0: number, z1: number, mat: THREE.Material, holeR = 0): THREE.Mesh {
  const shape = shapeFrom(outline);
  if (holeR > 0) shape.holes.push(circlePath(0, 0, holeR));
  const geo = extrude(shape, z1 - z0, 0, 6);
  geo.translate(0, 0, (z0 + z1) / 2);
  return mesh(geo, mat);
}

function cyl(r: number, z0: number, z1: number, x: number, y: number, c = 0.003): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, 0, z1 - z0, c, c), 28);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z0);
  return g;
}

/** 다리 한 개(다리 좌표: 팔 +x, 앞 = −y) */
const LEG: V2[] = [
  [0.06, -0.03],
  [RL - 0.07, -0.02],
  [RL, -HT],
  [RL, 0.025],
  [0.06, 0.035]
];
const HUB_R = 0.2;

function hubCross(a: V2, b: V2): V2 {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    const p: V2 = [a[0] + m * (b[0] - a[0]), a[1] + m * (b[1] - a[1])];
    if (Math.hypot(p[0], p[1]) < HUB_R) lo = m;
    else hi = m;
  }
  const m = (lo + hi) / 2;
  return [a[0] + m * (b[0] - a[0]), a[1] + m * (b[1] - a[1])];
}

/** 세 다리 바퀴 윤곽(φ = 0, 허브 원판 + 다리 셋의 합집합) */
export function wheelOutline310(): V2[] {
  const bi = hubCross(LEG[0]!, LEG[1]!);
  const ti = hubCross(LEG[4]!, LEG[3]!);
  const legs = [0, 1, 2]
    .map((k) => {
      const a = K.THE + EPS - 120 * k;
      const pts = [bi, LEG[1]!, LEG[2]!, LEG[3]!, ti].map((p) => rot(p, a));
      let b = angOf(rot(bi, a), [0, 0]);
      b = ((b % 360) + 360) % 360;
      return { pts, b, tEnd: angOf(rot(ti, a), [0, 0]) };
    })
    .sort((p, q) => p.b - q.b);
  const out: V2[] = [];
  legs.forEach((lg, i) => {
    out.push(...lg.pts);
    const nx = legs[(i + 1) % 3]!;
    let a0 = lg.tEnd;
    let a1 = angOf(nx.pts[0]!, [0, 0]);
    while (a1 <= a0) a1 += 360;
    const n = 24;
    for (let j = 1; j < n; j++) out.push(pol(HUB_R, a0 + ((a1 - a0) * j) / n));
  });
  return out;
}

/** 호 띠 점열 — 바깥호는 r2, 안쪽호는 r1(circInner 면 현이 원에 접하게 조금 바깥) */
function arcBand(c: V2, r1: number, r2: number, a1: number, a2: number, n: number, circInner: boolean): V2[] {
  const h = ((a2 - a1) / n / 2) * D2R;
  const k = circInner ? 1 / Math.cos(h) : 1;
  const pts: V2[] = [];
  for (let i = 0; i <= n; i++) pts.push(pol(r2, a1 + ((a2 - a1) * i) / n, c));
  for (let i = 0; i <= n; i++) pts.push(pol(r1 * k, a2 - ((a2 - a1) * i) / n, c));
  return pts;
}

const TE = pol(RHO, K.THE, O);
const TD = pol(RHO, K.THD, O);
const rE = Math.hypot(TE[0] - PR[0], TE[1] - PR[1]);
const aE = angOf(TE, PR);
const rD = Math.hypot(TD[0] - PL[0], TD[1] - PL[1]);
const aD = angOf(TD, PL);

/** E 띠(잠금 자세 β = 2.5, 세계) — 안쪽 원호(rE)가 닿는 면 */
function stopELock(): V2[] {
  return arcBand(PR, rE, rE + 0.06, aE - DA, aE + 6, 120, true);
}

/** D 띠(잠금 자세, 세계) — 바깥 원호(rD)가 닿는 면, 오른끝은 왼쪽으로 기운 빗면 */
function stopDLock(): V2[] {
  const n = 120;
  const a0 = aD - 6;
  const a1 = aD + DA;
  const pts: V2[] = [];
  for (let i = 0; i <= n; i++) pts.push(pol(rD, a0 + ((a1 - a0) * i) / n, PL));
  const X = pts[pts.length - 1]!;
  const Y: V2 = [X[0] - (0.25 * 0.065) / 1.0308, X[1] + 0.968 * 0.065];
  const rY = Math.hypot(Y[0] - PL[0], Y[1] - PL[1]);
  const aY = angOf(Y, PL);
  for (let i = 0; i <= n; i++) pts.push(pol(rY, aY - ((aY - a0) * i) / n, PL));
  return pts;
}

/** 팔레트(잠금 자세, 세계): 핀 중심 pc 가 면 법선 nrm 쪽에서 닿는다. 들어오는 쪽 0.09, 나가는 쪽 0.015, 깊이 0.07 */
function palletLock(pc: V2, nrm: V2): V2[] {
  const f: V2 = [pc[0] - RPIN * nrm[0], pc[1] - RPIN * nrm[1]];
  const t: V2 = [-nrm[1], nrm[0]];
  return (
    [
      [-0.09, 0],
      [0.015, 0],
      [0.015, 0.07],
      [-0.09, 0.07]
    ] as V2[]
  ).map(([s, d]): V2 => [f[0] + s * t[0] - d * nrm[0], f[1] + s * t[1] - d * nrm[1]]);
}
const palletALock = (): V2[] => palletLock(pol(RPC, -20, O), [-0.6, 0.8]);
const palletBLock = (): V2[] => palletLock(pol(RPC, 160, O), [0.5, -0.8660254]);

// ───────────────────────── 바퀴 ─────────────────────────

/** 세 다리 바퀴 + 들기 핀 셋 + 태엽통. 원점 = O, 회전축 = 로컬 Z. 몸통 name `escapeWheel`·`liftPins`·`barrel` */
export function escWheel310(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup310';
  const outline = wheelOutline310();
  const shape = shapeFrom(outline);
  shape.holes.push(circlePath(0, 0, 0.042));
  const geo = extrude(shape, 0.04, 0, 8);
  geo.translate(0, 0, 0.06);
  const leg = mesh(geo, steel());
  leg.name = 'escapeWheel';
  leg.userData.outline = outline;
  g.add(leg);
  // 들기 핀 셋(허브 뒷면 0.04 에 0.002 박음. 아래 끝은 기둥 윗면보다 높게)
  const pins = merge([0, 1, 2].map((k) => cyl(RPIN, -0.036, 0.042, ...pol(RPC, -20 + 120 * k))));
  const lp = mesh(pins, brass());
  lp.name = 'liftPins';
  g.add(lp);
  // 허브 앞 칼라(허브 0.08 ~ 태엽통 0.09 사이를 이음)와 태엽통
  const colGeo = lathe(tubeProfile(0.042, 0.07, 0.078, 0.092, 0.002), 40);
  colGeo.rotateX(Math.PI / 2);
  g.add(mesh(colGeo, brass()));
  const barGeo = lathe(tubeProfile(0.042, 0.1, 0.09, 0.15, 0.004), 64);
  barGeo.rotateX(Math.PI / 2);
  const barrel = mesh(barGeo, steel());
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.09, 0.025, 0.004), paint(0xf2b619));
  yel.position.set(0.052, 0, 0.151);
  g.add(yel);
  // 허브 앞 빨간 표시(4° 자리, 반지름 0.15)
  const red = mesh(new THREE.BoxGeometry(0.05, 0.018, 0.004), paint(0xd03020));
  red.rotation.z = K.THE * D2R;
  red.position.set(...pol(0.15, K.THE), 0.081);
  g.add(red);
  return g;
}

// ───────────────────────── 팔 ─────────────────────────

/** 꺾은선 + 폭 2·hw 의 띠 윤곽(꺾임은 뾰족하게, 양 끝은 둥글게) */
function thickLine(pts: V2[], hw: number): V2[] {
  const n = pts.length;
  const nor: V2[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1]![0] - pts[i]![0];
    const dy = pts[i + 1]![1] - pts[i]![1];
    const L = Math.hypot(dx, dy);
    nor.push([-dy / L, dx / L]);
  }
  const off = (i: number, sg: number): V2 => {
    const p = pts[i]!;
    if (i === 0) return [p[0] + sg * hw * nor[0]![0], p[1] + sg * hw * nor[0]![1]];
    if (i === n - 1) return [p[0] + sg * hw * nor[n - 2]![0], p[1] + sg * hw * nor[n - 2]![1]];
    const a = nor[i - 1]!;
    const b = nor[i]!;
    const k = (sg * hw) / (1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
  };
  const out: V2[] = [];
  for (let i = 0; i < n; i++) out.push(off(i, 1));
  const capN = 12;
  const eN = nor[n - 2]!;
  const e0 = Math.atan2(eN[1], eN[0]);
  for (let j = 1; j < capN; j++) out.push([pts[n - 1]![0] + hw * Math.cos(e0 - (Math.PI * j) / capN), pts[n - 1]![1] + hw * Math.sin(e0 - (Math.PI * j) / capN)]);
  for (let i = n - 1; i >= 0; i--) out.push(off(i, -1));
  const sN = nor[0]!;
  const s0 = Math.atan2(-sN[1], -sN[0]);
  for (let j = 1; j < capN; j++) out.push([pts[0]![0] + hw * Math.cos(s0 - (Math.PI * j) / capN), pts[0]![1] + hw * Math.sin(s0 - (Math.PI * j) / capN)]);
  return out;
}

/** 팔 바깥 모양(β = 0 자세, 세계): 매단 곳 → 부푼 곡선 → 박자 핀 */
function armPath(side: 1 | -1): V2[] {
  const piv = side === 1 ? PR : PL;
  const q = side === 1 ? QR0 : QL0;
  const raw: V2[] = [
    [0.3, 2.6],
    [0.95, 1.75],
    [1.0, 1.2],
    [0.7, 0.75],
    [0.12, 0.58]
  ];
  return [piv, ...raw.map(([x, y]): V2 => [x * side, y]), q];
}

/** 팔 하나의 부품. 점은 모두 β = 0 자세의 팔 로컬(원점 = 받침 핀) */
function buildArm(side: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  const piv = side === 1 ? PR : PL;
  const q = side === 1 ? QR0 : QL0;
  const R = side === 1 ? 'R' : 'L';
  g.name = `arm${R}Group310`;
  g.position.set(piv[0], piv[1], 0);
  // 잠금 자세(β = 2.5)로 구한 점을 β = 0 자세로 되돌려(오른팔 −2.5°, 왼팔 +2.5° 둘레 piv) 로컬로
  const loc = (pts: V2[]): V2[] =>
    pts.map((p): V2 => {
      const r = rot(p, -side * BL, piv);
      return [r[0] - piv[0], r[1] - piv[1]];
    });
  const centroid = (pts: V2[]): V2 => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  const rot0 = (p: V2): V2 => {
    const r = rot(p, -side * BL, piv);
    return r;
  };
  const armMat = bronze();
  const stopMat = steel();

  // 팔(몸통 name `armR`/`armL`): 폭 0.07 꺾은선, 받침 구멍 0.0325
  const body = thickLine(armPath(side), 0.035).map(([x, y]): V2 => [x - piv[0], y - piv[1]]);
  const armBody = slab(body, -0.13, -0.08, armMat, 0.0325);
  armBody.name = `arm${R}`;
  g.add(armBody);
  // 허브 원판(앞뒤로 0.002 더 두껍게) — 구멍 0.032
  const hubGeo = lathe(tubeProfile(0.032, 0.045, -0.132, -0.078, 0.002), 40);
  hubGeo.rotateX(Math.PI / 2);
  g.add(mesh(hubGeo, armMat));

  // 멈춤·팔레트
  const stopW = side === 1 ? stopELock() : stopDLock();
  const palW = side === 1 ? palletALock() : palletBLock();
  const stopL = loc(stopW);
  const palL = loc(palW);
  const stop = slab(stopL, -0.04, 0.08, stopMat);
  stop.name = side === 1 ? 'stopE' : 'stopD';
  stop.userData.outline = stopL;
  const pal = slab(palL, -0.04, 0.02, steel());
  pal.name = side === 1 ? 'palletA' : 'palletB';
  pal.userData.outline = palL;
  g.add(stop, pal);

  // 기둥 자리: 멈춤 띠 가운데, 팔레트 가운데
  const colStopW: V2 =
    side === 1 ? pol(rE + 0.03, aE + 2.25, PR) : pol((rD + Math.hypot(stopW[stopW.length - 1]![0] - PL[0], stopW[stopW.length - 1]![1] - PL[1])) / 2, aD - 2.25, PL);
  const colStop = rot0(colStopW);
  const colPal = rot0(centroid(palW));

  // 바퀴 높이 가지(팔에서 안으로) + 기둥 자리 쪽 돋움
  const bump = (c: V2): [number, number, number] => [c[0] - 0.035, c[0] + 0.035, c[1] + 0.032];
  let branch: V2[];
  if (side === 1) {
    const [b0, b1, by] = bump(colStop);
    branch = [[0.12, 1.38], [0.975, 1.38], [0.975, 1.46], [b1, 1.46], [b1, by], [b0, by], [b0, 1.46], [0.12, 1.46]];
  } else {
    const [b0, b1, by] = bump(colPal);
    // 팔레트 B 쪽 돋움은 가지 오른쪽 끝(바퀴 쪽)에 있다
    branch = [[-0.975, 1.46], [-0.1, 1.46], [-0.1, 1.52], [b1, 1.52], [b1, by], [b0, by], [b0, 1.52], [-0.975, 1.52]];
  }
  const branchMesh = slab(
    branch.map(([x, y]): V2 => [x - piv[0], y - piv[1]]),
    -0.128,
    -0.082,
    armMat
  );
  branchMesh.name = `branch${R}`;
  g.add(branchMesh);

  // 가지 → 팔레트·멈춤 기둥(가지 위 0.002 박고, 팔레트·멈춤 아래 0.002 박음)
  for (const c of [colStop, colPal]) {
    const col = mesh(cyl(0.02, -0.086, -0.038, c[0] - piv[0], c[1] - piv[1], 0), armMat);
    col.name = `post${R}`;
    g.add(col);
  }

  // 박자 핀(진자 막대 옆, 팔 뒤로 0.07)
  const pinGeo = cyl(RBP, -0.2, -0.128, q[0] - piv[0], q[1] - piv[1], 0.003);
  const pin = mesh(pinGeo, steel());
  pin.name = `beatPin${R}`;
  g.add(pin);

  g.userData.armMat = armMat;
  g.userData.stopMat = stopMat;
  return g;
}

export function armR310(): THREE.Group {
  return buildArm(1);
}
export function armL310(): THREE.Group {
  return buildArm(-1);
}

// ───────────────────────── 진자 · 매단 곳 ─────────────────────────

/** 진자(원점 = S): 막대 + 바퀴 높이 틀(축 구멍) + 허브 + 추. 몸통 name `pendulumRod`·`bob` */
export function pendulum310(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pendulumGroup310';
  const y = (w: number): number => w - S[1];
  const hw = 0.025;
  const hn = 0.015; // 위쪽은 받침 핀 PL·PR 이 지나는 자리라 가늘게
  const frameX = 0.27;
  const hubR = 0.04;
  const f0 = y(1.33);
  const f1 = y(1.67);
  const tz = Math.sqrt(hubR * hubR - hn * hn);
  const a0 = Math.atan2(-tz, hn) / D2R;
  const right: V2[] = [
    [hw, y(0.4)],
    [hw, f0],
    [frameX, f0],
    [frameX, f1],
    [hw, f1],
    [hw, y(2.84)],
    [hn, y(2.9)],
    [hn, -tz]
  ];
  const outline: V2[] = [[-hw, y(0.4)], ...right];
  for (let j = 1; j < 40; j++) outline.push(pol(hubR, a0 + ((180 - 2 * a0) * j) / 40));
  outline.push(
    [-hn, -tz],
    [-hn, y(2.9)],
    [-hw, y(2.84)],
    [-hw, f1],
    [-frameX, f1],
    [-frameX, f0],
    [-hw, f0]
  );
  const shape = shapeFrom(outline);
  shape.holes.push(stadiumShape(-0.14, y(1.5), 0.14, y(1.5), 0.075));
  shape.holes.push(circlePath(0, 0, 0.032));
  const geo = extrude(shape, 0.05, 0, 10);
  geo.translate(0, 0, -0.175);
  const rod = mesh(geo, steel());
  rod.name = 'pendulumRod';
  g.add(rod);
  const bobGeo = lathe(rodProfile(0.11, 0, 0.11, 0.025, 0.025), 48);
  bobGeo.rotateX(Math.PI / 2);
  bobGeo.translate(0, 0, -0.23);
  const bob = mesh(bobGeo, brass());
  bob.position.set(0, y(0.36), 0);
  bob.name = 'bob';
  g.add(bob);
  return g;
}

/** 매단 곳 받침 + 핀 셋(S·PL·PR) + 팔 받침 핀 둘. 몸통 name `suspension` */
export function suspension310(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'suspensionGroup310';
  const baseGeo = extrude(roundedRect(-0.2, 2.96, 0.2, 3.2, 0.02), 0.1, 0.008);
  baseGeo.translate(0, 0, -0.25);
  const base = mesh(baseGeo, castIron());
  base.name = 'suspension';
  g.add(base);
  const headed = (x: number, y0: number, z0: number, zh0: number, zh1: number, rh: number): THREE.Mesh => {
    const prof: [number, number][] = [
      [0, 0],
      [RPIN - 0.003, 0],
      [RPIN, 0.003],
      [RPIN, zh0 - z0],
      [rh, zh0 - z0],
      [rh, zh1 - z0 - 0.004],
      [rh - 0.004, zh1 - z0],
      [0, zh1 - z0]
    ];
    const pg = lathe(prof, 32);
    pg.rotateX(Math.PI / 2);
    pg.translate(x, y0, z0);
    return mesh(pg, steel());
  };
  const pS = headed(S[0], S[1], -0.202, -0.148, -0.13, 0.05);
  pS.name = 'pinS';
  const pL = headed(PL[0], PL[1], -0.202, -0.076, -0.04, 0.05);
  pL.name = 'pinPL';
  const pR = headed(PR[0], PR[1], -0.202, -0.076, -0.04, 0.05);
  pR.name = 'pinPR';
  g.add(pS, pL, pR);
  // 팔 받침 핀(고정) — 뒤판에서 팔 앞면까지, β = 0 에서 팔 안쪽 모서리에 맞닿음
  for (const sx of [-1, 1]) {
    const sp = mesh(cyl(0.03, -0.3, -0.08, sx * 0.4778, 2.2605), steel());
    sp.name = sx === 1 ? 'restPinR' : 'restPinL';
    g.add(sp);
  }
  return g;
}
