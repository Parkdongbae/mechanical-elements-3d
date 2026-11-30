// 306번 세 다리 추 탈진기 전용 키트 — 갈고리 다리 셋 바퀴, S자 구멍 진자 판(팔레트 둘·띠·추), 매단 곳, 다리 끝 접촉 계산. 설계표 docs/mm507-sheets/306.md
// 307번도 suspension306·contactCircleSeg·legWheelOutline 을 가져다 쓴다.
import * as THREE from 'three';
import { brass, bronze, castIron, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, rodProfile, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

// ───────────────────────── 공용 2D 보조(307 도 씀) ─────────────────────────

/** 점 p 를 중심 c 둘레로 deg(반시계 +) 돌린다 */
export function rotPt(p: V2, deg: number, c: V2 = [0, 0]): V2 {
  const t = deg * D2R;
  const x = p[0] - c[0];
  const y = p[1] - c[1];
  return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)];
}

/** 선분 a→b(a 는 원 안, b 는 원 밖)가 원(중심 0, 반지름 r)을 지나는 점 */
function exitPoint(a: V2, b: V2, r: number): V2 {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const A = dx * dx + dy * dy;
  const B = 2 * (a[0] * dx + a[1] * dy);
  const C = a[0] * a[0] + a[1] * a[1] - r * r;
  const s = (-B + Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A);
  return [a[0] + s * dx, a[1] + s * dy];
}

/** 닫힌 다각형 변을 step 이하 간격으로 촘촘히(검사용 윤곽) */
export function densify(pts: V2[], step: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < n; j++) out.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]);
  }
  return out;
}

/**
 * 허브 원(반지름 hubR) + 갈고리 다리 여럿의 합 윤곽(반시계, 바퀴 좌표).
 * leg = 다리 좌표의 점 5개 [P1,P2,P3,P4,P5](반시계, P1·P5 는 허브 안), angles = 다리마다 돌릴 각(도)
 */
export function legWheelOutline(leg: V2[], hubR: number, angles: number[], arcStep = 4): V2[] {
  const norm = (a: number): number => ((a % 360) + 360) % 360;
  const items = angles.map((a) => {
    const P = leg.map((p) => rotPt(p, a));
    const e1 = exitPoint(P[0]!, P[1]!, hubR);
    const e2 = exitPoint(P[4]!, P[3]!, hubR);
    return { P, e1, e2, a1: norm(Math.atan2(e1[1], e1[0]) / D2R), a2: Math.atan2(e2[1], e2[0]) / D2R };
  });
  items.sort((p, q) => p.a1 - q.a1);
  const out: V2[] = [];
  items.forEach((it, i) => {
    out.push(it.e1, it.P[1]!, it.P[2]!, it.P[3]!, it.e2);
    const nx = items[(i + 1) % items.length]!;
    const a0 = it.a2;
    let a1 = nx.a1;
    while (a1 <= a0) a1 += 360;
    const n = Math.max(1, Math.ceil((a1 - a0) / arcStep));
    for (let j = 1; j < n; j++) {
      const a = (a0 + ((a1 - a0) * j) / n) * D2R;
      out.push([hubR * Math.cos(a), hubR * Math.sin(a)]);
    }
  });
  return out;
}

/**
 * 원(center, r)과 꺾은선 pts(세계 좌표)의 교점마다 center 에서 각(도)을 재고 ref 둘레 ±180° 로 맞춘 뒤 가장 큰 각. 없으면 null
 */
export function contactCircleSeg(center: V2, r: number, pts: V2[], ref: number): number | null {
  let best: number | null = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i]!;
    const q = pts[i + 1]!;
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const fx = p[0] - center[0];
    const fy = p[1] - center[1];
    const a = dx * dx + dy * dy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * a * c;
    if (disc < 0) continue;
    const sq = Math.sqrt(disc);
    for (const s of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
      if (s < -1e-12 || s > 1 + 1e-12) continue;
      const x = fx + s * dx;
      const y = fy + s * dy;
      let al = Math.atan2(y, x) / D2R;
      al = ((((al - ref + 180) % 360) + 360) % 360) - 180 + ref;
      if (best === null || al > best) best = al;
    }
  }
  return best;
}

// ───────────────────────── 상수 ─────────────────────────

/** 한 주기 기대값 (t, ψ, φ) */
export const EXPECT306: [number, number, number][] = [
  [0, 0, 0], [0.1, 2.627, -8.317], [0.2, 4.996, -17.725], [0.26, 6.196, -23.909], [0.27, 6.376, -30.811], [0.5, 8.5, -21.579],
  [0.75, 6.01, -32.413], [1.0, 0, -60], [1.1, -2.627, -73.571], [1.2, -4.996, -87.717], [1.25, -6.01, -104.433], [1.5, -8.5, -98.579],
  [2.0, 0, -120], [30, 0, -1800]
];

/** 갈고리 다리 점(다리 좌표: 끝이 +x, +y 가 반시계) */
const LEG: V2[] = [[0.07, -0.03], [0.27, 0.07], [0.55, 0], [0.29, 0.13], [0.07, 0.045]];

export const K306 = {
  O: [0, 1.25] as [number, number],
  C: [0, 3.1] as [number, number],
  R: 0.55,
  TH0: 59.3967,
  LEG,
  A: 0.28,
  H1: 0.275,
  LS: 0.34,
  RC: 0.63,
  FU: [[0.28, 0.63], [0.28, 0.275]] as V2[],
  FL: [[-0.28, -0.63], [-0.28, -0.275]] as V2[],
  AMP: 8.5,
  PERIOD: 2,
  TU: 0.2649623,
  TL: 1.244745
} as const;
const K = K306;
const OY = K.O[1] - K.C[1]; // 판 좌표 → 진자 로컬 y 이동량(−1.85)

// ───────────────────────── 접촉 계산 ─────────────────────────

/** 턱 면 face(판 좌표) k 번 다리 끝 닿는 바퀴 각 φ(도). 진자 각 psi(도). 교점 없으면 null */
export function contact306(face: V2[], k: number, psi: number, ref: number): number | null {
  const w = face.map((p) => rotPt([p[0] + K.O[0], p[1] + K.O[1]], psi, K.C as V2));
  const al = contactCircleSeg(K.O as V2, K.R, w, ref);
  return al === null ? null : al - (K.TH0 - 120 * k);
}

const psiOf = (tau: number): number => K.AMP * Math.sin(Math.PI * tau);

/** lo 에서는 true, hi 에서는 false 인 경계를 이분법으로 */
function bisect(lo: number, hi: number, has: (tau: number) => boolean): number {
  let a = lo;
  let b = hi;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (has(m)) a = m;
    else b = m;
  }
  return b;
}
const TU = bisect(0, 0.5, (tau) => contact306(K.FU, 0, psiOf(tau), 60) !== null);
const TL = bisect(0.5, 1.5, (tau) => contact306(K.FL, 1, psiOf(tau), -120) !== null);

export interface State306 {
  psi: number;
  phi: number;
  holder: 'up' | 'low';
  justDropped: boolean;
}

export function state306(t: number): State306 {
  const n = Math.floor(t / K.PERIOD + 1e-12);
  const tau = t - n * K.PERIOD;
  const psi = psiOf(tau);
  let holder: 'up' | 'low' = 'up';
  let p: number | null;
  if (tau < TU) {
    p = contact306(K.FU, 0, psi, 60);
  } else if (tau < TL) {
    p = contact306(K.FL, 1, psi, -120);
    holder = 'low';
  } else {
    p = contact306(K.FU, -1, psi, 60);
  }
  const justDropped = (tau >= TU && tau < TU + 0.1) || (tau >= TL && tau < TL + 0.1);
  return { psi, phi: (p ?? 0) - 120 * n, holder, justDropped };
}

// ───────────────────────── 탈진 바퀴 ─────────────────────────

/** 바퀴 윤곽(바퀴 좌표, 반시계) */
export function wheelOutline306(): V2[] {
  return legWheelOutline(K.LEG as V2[], 0.1, [K.TH0, K.TH0 - 120, K.TH0 - 240]);
}

/** 탈진 바퀴(허브 + 갈고리 다리 셋) + 칼라 + 표시 + 태엽통. 원점 = O, 회전축 = 로컬 Z */
export function escWheel306(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'escWheel';
  const outline = wheelOutline306();
  const shape = shapeFrom(outline);
  shape.holes.push(circlePath(0, 0, 0.042));
  const geo = extrude(shape, 0.06, 0, 12);
  geo.translate(0, 0, 0.03);
  const mat = steel();
  const wheel = mesh(geo, mat);
  wheel.name = 'escapeWheel';
  wheel.userData.outline = densify(outline, 0.02);
  g.add(wheel);
  // 허브 칼라(바퀴 앞면에 0.002 박음)
  const colGeo = lathe(tubeProfile(0.042, 0.075, 0.058, 0.095, 0.003), 40);
  colGeo.rotateX(Math.PI / 2);
  g.add(mesh(colGeo, darkSteel()));
  // 빨간 표시 — 다리 0 위(허브는 너트에 가려 안 보이므로 다리 몸통에)
  const red = mesh(new THREE.BoxGeometry(0.06, 0.022, 0.004), paint(0xd03020));
  const rp = rotPt([0.17, 0.052], K.TH0);
  red.position.set(rp[0], rp[1], 0.061);
  red.rotation.z = K.TH0 * D2R;
  g.add(red);
  // 태엽통
  const bGeo = lathe(tubeProfile(0.042, 0.45, -0.19, -0.08, 0.004), 64);
  bGeo.rotateX(Math.PI / 2);
  const barrel = mesh(bGeo, darkSteel());
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.3, 0.03, 0.004), paint(0xf2b619));
  yel.position.set(0.2, 0, -0.078);
  g.add(yel);
  g.userData.mat = mat;
  return g;
}

// ───────────────────────── 매단 곳 ─────────────────────────

/** 매단 곳: 받침 상자(name `suspension`, 뒤판 앞면에 붙음) + 핀 + 핀 머리. 세계 좌표 그대로. 307 도 씀 */
export function suspension306(cx: number, cy: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'suspensionG';
  const box = mesh(new THREE.BoxGeometry(0.24, 0.14, 0.27), castIron());
  box.name = 'suspension';
  box.position.set(cx, cy, -0.165);
  g.add(box);
  const pinGeo = lathe(rodProfile(0.03, 0, 0.18, 0, 0.003), 24);
  pinGeo.rotateX(Math.PI / 2);
  const pin = mesh(pinGeo, steel());
  pin.position.set(cx, cy, -0.04);
  pin.name = 'suspensionPin';
  g.add(pin);
  const headGeo = lathe(rodProfile(0.05, 0, 0.019, 0.003, 0.004), 32);
  headGeo.rotateX(Math.PI / 2);
  const head = mesh(headGeo, steel());
  head.position.set(cx, cy, 0.121);
  head.name = 'suspensionHead';
  g.add(head);
  return g;
}

// ───────────────────────── 진자 틀 ─────────────────────────

/** S자 구멍 윤곽(진자 로컬 좌표). 위·아래 팔레트 끼움 자리(위 0.07·아래 0.07 칸)를 구멍에 포함 */
export function holeOutline306(): V2[] {
  const pts: V2[] = [];
  const A = K.A;
  const arc = (cx: number, a0: number, a1: number): void => {
    const n = Math.round(Math.abs(a1 - a0) / 2);
    for (let i = 0; i <= n; i++) {
      const a = (a0 + ((a1 - a0) * i) / n) * D2R;
      pts.push([cx + K.RC * Math.cos(a), K.RC * Math.sin(a)]);
    }
  };
  pts.push([0.4, K.H1]);
  arc(K.LS, 25.88, -90);
  pts.push([-A, -K.RC], [-A, -0.7], [-0.4, -0.7], [-0.4, -K.H1]);
  arc(-K.LS, 205.88, 90); // 205.88° → 90°(왼쪽을 지남)
  pts.push([A, K.RC], [A, 0.7], [0.4, 0.7]);
  return pts.map(([x, y]) => [x, y + OY] as V2);
}

/** 진자 틀: 판(S자 구멍)·팔레트 둘·띠·추·나사. 원점 = C, 회전축 = 로컬 Z. 안의 좌표 = 세계 − C */
export function pendulum306(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pendulum';
  // 판
  const outer: V2[] = [[-1.2, -0.75 + OY], [1.2, -0.75 + OY], [1.2, 0.75 + OY], [-1.2, 0.75 + OY]];
  const shape = shapeFrom(outer);
  const hole = holeOutline306();
  const hp = new THREE.Path();
  hole.forEach(([x, y], i) => (i === 0 ? hp.moveTo(x, y) : hp.lineTo(x, y)));
  hp.closePath();
  shape.holes.push(hp);
  const screws: V2[] = [[-1.08, -0.55 + OY], [1.08, -0.55 + OY], [-1.08, 0.55 + OY], [1.08, 0.55 + OY]];
  for (const [x, y] of screws) shape.holes.push(circlePath(x, y, 0.025));
  const plGeo = extrude(shape, 0.1, 0, 4);
  plGeo.translate(0, 0, 0.03); // z −0.02 ~ 0.08
  const plate = mesh(plGeo, brass());
  plate.name = 'palletPlate';
  plate.userData.outlines = { hole };
  g.add(plate);
  // 팔레트(판보다 앞뒤로 0.01 솟음)
  const mats: Record<string, THREE.MeshStandardMaterial> = {};
  const boxes: [string, string, number, number, number, number][] = [
    ['palletUp', 'matUp', 0.28, 0.4, 0.275, 0.7],
    ['palletLow', 'matLow', -0.4, -0.28, -0.7, -0.275]
  ];
  for (const [name, key, x0, x1, y0, y1] of boxes) {
    const pts: V2[] = [[x0, y0 + OY], [x1, y0 + OY], [x1, y1 + OY], [x0, y1 + OY]];
    const m = steel() as THREE.MeshStandardMaterial;
    mats[key] = m;
    const pg = extrude(shapeFrom(pts), 0.12, 0, 4);
    pg.translate(0, 0, 0.03); // z −0.03 ~ 0.09
    const pm = mesh(pg, m);
    pm.name = name;
    pm.userData.outline = pts;
    g.add(pm);
  }
  // 띠 틀: 왼·오른 띠 + 위 요크 + 막대 + 허브 원판을 한 윤곽으로(z 0.078 ~ 0.12 — 판 앞면에 0.002 박음)
  const fr: V2[] = [[-1.14, 0.41 - 3.1], [-1.02, 0.41 - 3.1], [-1.02, 2.2 - 3.1], [1.02, 2.2 - 3.1], [1.02, 0.41 - 3.1], [1.14, 0.41 - 3.1], [1.14, 2.3 - 3.1], [0.03, 2.3 - 3.1]];
  const hy = -Math.sqrt(0.07 * 0.07 - 0.03 * 0.03);
  fr.push([0.03, hy]);
  const a0 = Math.atan2(hy, 0.03);
  const a1 = Math.atan2(hy, -0.03) + 2 * Math.PI;
  const na = 30;
  for (let i = 1; i < na; i++) {
    const a = a0 + ((a1 - a0) * i) / na;
    fr.push([0.07 * Math.cos(a), 0.07 * Math.sin(a)]);
  }
  fr.push([-0.03, hy], [-0.03, 2.3 - 3.1], [-1.14, 2.3 - 3.1]);
  const fs = shapeFrom(fr);
  fs.holes.push(circlePath(0, 0, 0.032));
  const fGeo = extrude(fs, 0.042, 0, 24);
  fGeo.translate(0, 0, 0.099); // z 0.078 ~ 0.12
  const frame = mesh(fGeo, bronze());
  frame.name = 'pendulumFrame';
  g.add(frame);
  // 추 — 띠 아래 끝이 묻힘(앞뒤 끝면이 띠와 같은 자리가 되지 않게 x ±1.15)
  const bob = mesh(new THREE.BoxGeometry(2.3, 0.12, 0.08), steel());
  bob.name = 'bob';
  bob.position.set(0, 0.46 - 3.1, 0.1);
  g.add(bob);
  // 띠 나사 넷(몸통은 판 구멍 안, 머리는 띠 앞)
  const sGeos = new THREE.Group();
  for (const [x, y] of screws) {
    const sh = lathe(rodProfile(0.022, 0, 0.155, 0, 0.003), 16);
    sh.rotateX(Math.PI / 2);
    const s1 = mesh(sh, steel());
    s1.position.set(x, y, -0.015);
    s1.name = 'frameScrew';
    sGeos.add(s1);
    const hd = lathe(rodProfile(0.03, 0, 0.02, 0.003, 0.004), 20);
    hd.rotateX(Math.PI / 2);
    const s2 = mesh(hd, steel());
    s2.position.set(x, y, 0.12);
    s2.name = 'frameScrewHead';
    sGeos.add(s2);
  }
  g.add(sGeos);
  g.userData.matUp = mats.matUp;
  g.userData.matLow = mats.matLow;
  return g;
}
