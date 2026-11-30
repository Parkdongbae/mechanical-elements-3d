// 307번 세 다리 탈진기 변형 — 긴 다리 셋(끝 갈고리) + 작은 충격 이 셋 바퀴, 병 모양 진자 판(팔레트 A·B, 멈춤 이 D·E), 접촉 계산. 설계표 docs/mm507-sheets/307.md
// 받침(suspension306)·교점(contactCircleSeg)·윤곽 합(legWheelOutline)은 k306 에서 가져온다.
import * as THREE from 'three';
import { brass, bronze, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';
import { D2R, contactCircleSeg, densify, legWheelOutline, rotPt } from './k306';

export { D2R };
export { suspension306, contactCircleSeg } from './k306';

/** 한 주기 기대값 (t, ψ, φ) */
export const EXPECT307: [number, number, number][] = [
  [0, 0, 0], [0.04, 0.94, 0], [0.05, 1.173, -15.619], [0.1, 2.318, -23.051], [0.2, 4.408, -36.474], [0.3, 6.068, -47.648],
  [0.5, 7.5, -60], [1.04, -0.94, -60], [1.05, -1.173, -75.599], [1.1, -2.318, -85.382], [1.2, -4.408, -102.966], [1.25, -5.303, -120],
  [2.0, 0, -120], [30, 0, -1800]
];

/** 긴 다리 점(다리 좌표: 팔이 +x, 앞쪽 = 시계 방향 = −y) */
const LEG: V2[] = [[0.07, -0.035], [0.85, -0.02], [0.95, -0.3], [0.95, 0.025], [0.07, 0.035]];
/** 충격 이 점(이 좌표, 끝이 +x) */
const FIN: V2[] = [[0.03, -0.02], [0.12, 0.06], [0.25, 0], [0.14, 0.1], [0.03, 0.03]];

export const K307 = {
  O: [0, 1.3] as [number, number],
  C: [0, 3.15] as [number, number],
  L: 1.85,
  RL: 0.95,
  HT: 0.3,
  RHO: 0.996243,
  EPS: 17.5256,
  R0: 2.1012,
  RI: 0.25,
  HA: 0.2349,
  HS: 0.285,
  LSL: 0.3,
  XA: -0.095,
  XB: 0.105,
  DSPAN: [-126.803, -117.303] as [number, number],
  ESPAN: [-62.697, -53.197] as [number, number],
  LEG,
  FIN,
  AMP: 7.5,
  TRE: 0.0425681,
  TEA: 0.3287546,
  TEB: 1.2411215
} as const;
const K = K307;
const OY = K.O[1] - K.C[1]; // 판 좌표 → 진자 로컬 y 이동량(−1.85)
const FA: V2[] = [[K.XA, K.HS], [K.XA, K.HA]];
const FB: V2[] = [[K.XB, -K.HS], [K.XB, -K.HA]];

// ───────────────────────── 접촉 계산 ─────────────────────────

/** 충격 면 face(판 좌표)에 충격 이 k 의 끝이 닿는 바퀴 각 φ(도). 닿지 않으면 null */
export function contact307(face: V2[], k: number, psi: number): number | null {
  const w = face.map((p) => rotPt([p[0] + K.O[0], p[1] + K.O[1]], psi, K.C as V2));
  const ref = 120 - 120 * k + (k === 0 ? -30 : k === 1 ? -90 : 0);
  const al = contactCircleSeg(K.O as V2, K.RI, w, ref);
  return al === null ? null : al - (120 - 120 * k);
}

const psiOf = (tau: number): number => K.AMP * Math.sin(Math.PI * tau);
const TRE = Math.asin(1 / K.AMP) / Math.PI;
const TRD = 1 + TRE;

function bisect(lo: number, hi: number, has: (tau: number) => boolean): number {
  let a = lo;
  let b = hi;
  for (let i = 0; i < 80; i++) {
    const m = (a + b) / 2;
    if (has(m)) a = m;
    else b = m;
  }
  return b;
}
const TEA = bisect(TRE, 0.5, (tau) => {
  const p = contact307(FA, 0, psiOf(tau));
  return p !== null && p >= -60;
});
const TEB = bisect(TRD, 1.5, (tau) => {
  const p = contact307(FB, 1, psiOf(tau));
  return p !== null && p >= -120;
});

export type Holder307 = 'E' | 'A' | 'D' | 'B';

export interface State307 {
  psi: number;
  phi: number;
  holder: Holder307;
  justDropped: boolean;
}

export function state307(t: number): State307 {
  const n = Math.floor(t / 2 + 1e-12);
  const tau = t - n * 2;
  const psi = psiOf(tau);
  let holder: Holder307;
  let phi: number;
  if (tau < TRE) {
    holder = 'E';
    phi = 0;
  } else if (tau < TEA) {
    holder = 'A';
    phi = contact307(FA, 0, psi) ?? -60;
  } else if (tau < TRD) {
    holder = 'D';
    phi = -60;
  } else if (tau < TEB) {
    holder = 'B';
    phi = contact307(FB, 1, psi) ?? -120;
  } else {
    holder = 'E';
    phi = -120;
  }
  const justDropped = [TRE, TEA, TRD, TEB].some((x) => tau >= x && tau < x + 0.1);
  return { psi, phi: phi - 120 * n, holder, justDropped };
}

// ───────────────────────── 탈진 바퀴 ─────────────────────────

/** 긴 다리 바퀴 + 충격 이 바퀴 + 칼라 + 표시 + 태엽통. 원점 = O, 회전축 = 로컬 Z */
export function escWheel307(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'escWheel';
  // 긴 다리(z 0.10 ~ 0.14)
  const lo = legWheelOutline(K.LEG as V2[], 0.1, [K.EPS, K.EPS - 120, K.EPS - 240]);
  const ls = shapeFrom(lo);
  ls.holes.push(circlePath(0, 0, 0.042));
  const lg = extrude(ls, 0.04, 0, 12);
  lg.translate(0, 0, 0.12);
  const legMat = steel();
  const legs = mesh(lg, legMat);
  legs.name = 'escapeWheel';
  legs.userData.outline = densify(lo, 0.02);
  g.add(legs);
  // 충격 이(z 0.01 ~ 0.07)
  const io = legWheelOutline(K.FIN as V2[], 0.075, [120, 0, -120]);
  const is = shapeFrom(io);
  is.holes.push(circlePath(0, 0, 0.042));
  const ig = extrude(is, 0.06, 0, 12);
  ig.translate(0, 0, 0.04);
  const impMat = brass();
  const imp = mesh(ig, impMat);
  imp.name = 'impulseTeeth';
  imp.userData.outline = densify(io, 0.01);
  g.add(imp);
  // 허브 칼라 — 두 층을 잇는다(다리 앞면보다 0.002 솟고, 다리 허브 원 안쪽에 0.002 들어감)
  const colGeo = lathe(tubeProfile(0.042, 0.098, 0.008, 0.142, 0.003), 40);
  colGeo.rotateX(Math.PI / 2);
  g.add(mesh(colGeo, darkSteel()));
  // 빨간 표시 — 다리 0 앞면 반지름 0.5
  const red = mesh(new THREE.BoxGeometry(0.08, 0.025, 0.004), paint(0xd03020));
  const rp = rotPt([0.5, 0], K.EPS);
  red.position.set(rp[0], rp[1], 0.1415);
  red.rotation.z = K.EPS * D2R;
  g.add(red);
  // 태엽통
  const bGeo = lathe(tubeProfile(0.042, 0.45, -0.19, -0.08, 0.004), 64);
  bGeo.rotateX(Math.PI / 2);
  const barrel = mesh(bGeo, steel());
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.3, 0.03, 0.004), paint(0xf2b619));
  yel.position.set(0.2, 0, -0.078);
  g.add(yel);
  g.userData.mats = [legMat, impMat];
  return g;
}

// ───────────────────────── 진자 판 ─────────────────────────

/** 병 모양 판 바깥 윤곽(진자 로컬 좌표 = 세계 − C) */
function plateOutline307(): V2[] {
  const py = (y: number): number => y - K.C[1];
  const pts: V2[] = [];
  for (let s = 180; s <= 360; s += 5) pts.push([1.4 * Math.cos(s * D2R), py(1.25 + 0.65 * Math.sin(s * D2R))]);
  const right: V2[] = [];
  for (let i = 1; i <= 20; i++) {
    const t = i / 20;
    const u = 1 - t;
    right.push([u * u * 1.4 + 2 * u * t * 1.4 + t * t * 0.22, py(u * u * 1.25 + 2 * u * t * 2.05 + t * t * 2.35)]);
  }
  pts.push(...right);
  // 목 → 위 끝(3.10, 허브에 묻음) → 허브 원 위쪽 호 → 왼쪽
  const ty = py(3.1);
  const hx = Math.sqrt(0.07 * 0.07 - ty * ty);
  pts.push([0.12, ty], [hx, ty]);
  const a0 = Math.atan2(ty, hx);
  const a1 = Math.atan2(ty, -hx) + 2 * Math.PI;
  const na = 30;
  for (let i = 1; i < na; i++) {
    const a = a0 + ((a1 - a0) * i) / na;
    pts.push([0.07 * Math.cos(a), 0.07 * Math.sin(a)]);
  }
  pts.push([-hx, ty], [-0.12, ty]);
  for (let i = right.length - 1; i >= 0; i--) pts.push([-right[i]![0], right[i]![1]]);
  return pts;
}

/** 스타디움 구멍 윤곽(진자 로컬 좌표) */
function holeOutline307(): V2[] {
  const pts: V2[] = [];
  for (let a = -90; a <= 90; a += 5) pts.push([K.LSL + K.HS * Math.cos(a * D2R), K.HS * Math.sin(a * D2R) + OY]);
  for (let a = 90; a <= 270; a += 5) pts.push([-K.LSL + K.HS * Math.cos(a * D2R), K.HS * Math.sin(a * D2R) + OY]);
  return pts;
}

/** 멈춤 이 고리 조각(C 중심 반지름 r0~r1, 각 a0~a1) 윤곽 — 진자 로컬 좌표 */
function ringPiece(r0: number, r1: number, a0: number, a1: number): V2[] {
  const pts: V2[] = [];
  const n = Math.ceil((a1 - a0) / 0.25);
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * D2R;
    pts.push([r0 * Math.cos(a), r0 * Math.sin(a)]);
  }
  for (let i = n; i >= 0; i--) {
    const a = (a0 + ((a1 - a0) * i) / n) * D2R;
    pts.push([r1 * Math.cos(a), r1 * Math.sin(a)]);
  }
  return pts;
}

/** 병 모양 진자 판 + A·B + D·E + 나사. 원점 = C, 회전축 = 로컬 Z. 안의 좌표 = 세계 − C */
export function pendulum307(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pendulum';
  // 판(z 0 ~ 0.08) — 허브 구멍 + 스타디움 구멍
  const outline = plateOutline307();
  const shape = shapeFrom(outline);
  shape.holes.push(circlePath(0, 0, 0.032));
  const hole = holeOutline307();
  const hp = new THREE.Path();
  hole.forEach(([x, y], i) => (i === 0 ? hp.moveTo(x, y) : hp.lineTo(x, y)));
  hp.closePath();
  shape.holes.push(hp);
  const plGeo = extrude(shape, 0.08, 0, 6);
  plGeo.translate(0, 0, 0.04);
  const plate = mesh(plGeo, bronze());
  plate.name = 'pendulumPlate';
  plate.userData.outlines = { hole };
  g.add(plate);

  // 허브 와셔(핀 머리 0.121 와 판 앞면 0.08 사이 빈 곳을 메움 — 설계표에 없는 보충)
  const wsShape = new THREE.Shape();
  wsShape.absarc(0, 0, 0.058, 0, Math.PI * 2, false);
  wsShape.holes.push(circlePath(0, 0, 0.032));
  const wsGeo = extrude(wsShape, 0.042, 0, 24);
  wsGeo.translate(0, 0, 0.099); // z 0.078 ~ 0.12
  const washer = mesh(wsGeo, bronze());
  washer.name = 'pendulumWasher';
  g.add(washer);

  const mats: Record<string, THREE.MeshStandardMaterial> = {};
  const addSolid = (name: string, pts: V2[], z0: number, z1: number, ol: V2[] = pts): void => {
    const m = steel() as THREE.MeshStandardMaterial;
    mats[name] = m;
    const geo = extrude(shapeFrom(pts), z1 - z0, 0, 4);
    geo.translate(0, 0, (z0 + z1) / 2);
    const pm = mesh(geo, m);
    pm.name = name;
    pm.userData.outline = ol; // 판 속에 묻힌 부분은 뺀 드러난 모양(검사용)
    g.add(pm);
  };
  // 팔레트 A·B(z −0.005 ~ 0.085)
  const box = (x0: number, x1: number, y0: number, y1: number): V2[] => [[x0, y0 + OY], [x1, y0 + OY], [x1, y1 + OY], [x0, y1 + OY]];
  addSolid('palletA', box(-0.095, -0.035, K.HA, 0.335), -0.005, 0.085, box(-0.095, -0.035, K.HA, K.HS));
  addSolid('palletB', box(0.045, 0.105, -0.335, -K.HA), -0.005, 0.085, box(0.045, 0.105, -K.HS, -K.HA));
  // 멈춤 이 D·E(z 0.078 ~ 0.155 — 판 앞면에 0.002 박음)
  const [d0, d1] = K.DSPAN;
  const [e0, e1] = K.ESPAN;
  addSolid('stopD', ringPiece(K.R0 - 0.07, K.R0, d0, d1), 0.078, 0.155);
  addSolid('stopE', ringPiece(K.R0, K.R0 + 0.07, e0, e1), 0.078, 0.155);
  // 나사 머리(멈춤 이마다 둘)
  const heads = new THREE.Group();
  const spots: [number, number, number][] = [
    [K.R0 - 0.035, d0 + 2.4, 0],
    [K.R0 - 0.035, d1 - 2.4, 0],
    [K.R0 + 0.035, e0 + 2.4, 0],
    [K.R0 + 0.035, e1 - 2.4, 0]
  ];
  for (const [r, a] of spots) {
    const hd = lathe(rodProfile(0.02, 0, 0.012, 0.002, 0.003), 16);
    hd.rotateX(Math.PI / 2);
    const s = mesh(hd, steel());
    s.position.set(r * Math.cos(a * D2R), r * Math.sin(a * D2R), 0.153);
    s.name = 'stopScrew';
    heads.add(s);
  }
  g.add(heads);
  g.userData.matA = mats.palletA;
  g.userData.matB = mats.palletB;
  g.userData.matD = mats.stopD;
  g.userData.matE = mats.stopE;
  return g;
}
