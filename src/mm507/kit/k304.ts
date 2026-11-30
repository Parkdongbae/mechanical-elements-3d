// 304번 핀 바퀴 탈진기 전용 키트 — 핀 바퀴(핀 30: B 반쪽 핀 15 + A 둥근 핀 15)·닻·팔레트 둘·진자와 접촉 계산. 설계표 docs/mm507-sheets/304.md
// 진자(닻) 각 ψ 만 시간표이고, 바퀴 각 φ 는 핀(원)이 팔레트 윤곽에 처음 닿는 각으로 매번 계산한다. 같은 핀이 위 팔레트 U → 아래 팔레트 L 로 차례로 얹힌다.
import * as THREE from 'three';
import { brass, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, pathFrom, shapeFrom, tubeProfile } from '../../models/parts/geom';
import type { V2 } from './belt';

export const D2R = Math.PI / 180;

const WC: V2 = [-0.45, 1.25];
const RP = 0.95;
const TE = -8;
const E: V2 = [WC[0] + RP * Math.cos(TE * D2R), WC[1] + RP * Math.sin(TE * D2R)];
const L = 1.5;
const F: V2 = [E[0] - L * Math.sin(TE * D2R), E[1] + L * Math.cos(TE * D2R)];
const RPIN = 0.03;
const NP = 30;
const PITCH = 12;
const DEL = 0.05;
const RU = L - DEL + RPIN;
const RL = L + DEL + RPIN;
const T = 0.028;
const HI = 0.024;
const LAMD = 0.02;
const WS = 0.03;
const NOUT = 0.16;
const BCUT = 0.0105;
const CHI_E = Math.atan2(E[1] - F[1], E[0] - F[0]) / D2R;

export const K304 = {
  WC,
  E,
  F,
  L,
  RP,
  RPIN,
  NP,
  PITCH,
  TE,
  RU,
  RL,
  T,
  HI,
  LAMD,
  WS,
  NOUT,
  BCUT,
  AMP: 4,
  PERIOD: 2,
  CHI_E,
  /** 놓는(드롭) 때 τ */
  DROP_U: 0.27634,
  DROP_L: 1.29568,
  /** 표 기대값 [t, ψ, φ] */
  EXPECT: [
    [0, 0, 3.017],
    [0.1, 1.2361, 2.8306],
    [0.2, 2.3511, 1.5181],
    [0.25, 2.8284, 0.8387],
    [0.3, 3.2361, -3.0169],
    [1.0, 0, -3.0169],
    [1.1, -1.2361, -3.1542],
    [1.2, -2.3511, -4.4261],
    [1.25, -2.8284, -5.0391],
    [1.3, -3.2361, -8.983],
    [2.0, 0, -8.983],
    [30, 0, -176.983]
  ] as [number, number, number][]
} as const;

// ───────────────────────── 팔레트 윤곽(닻 좌표, F 원점) ─────────────────────────

const polF = (r: number, chiDeg: number): V2 => [r * Math.cos(chiDeg * D2R), r * Math.sin(chiDeg * D2R)];
/** 옆 거리 n(오른쪽 +) → F 에서 본 각 χ */
const chiOf = (n: number): number => CHI_E + n / L / D2R;
const arcF = (r: number, n0: number, n1: number, m: number): V2[] => {
  const o: V2[] = [];
  for (let i = 0; i <= m; i++) o.push(polF(r, chiOf(n0 + ((n1 - n0) * i) / m)));
  return o;
};
const ARC_N = 200;
const nTU = -LAMD - WS;
const nTL = LAMD + WS;

/** 위 팔레트 U: 잠금면 원호 → 비탈 → 끝면 → 바깥 원호. 앞 ARC_N+1 점이 잠금면 */
export const PAL_U: V2[] = [
  ...arcF(RU, NOUT, nTU + WS, ARC_N),
  polF(RU + HI, chiOf(nTU)),
  polF(RU + T, chiOf(nTU)),
  ...arcF(RU + T, nTU, NOUT, ARC_N)
];
/** 아래 팔레트 L */
export const PAL_L: V2[] = [
  ...arcF(RL, -NOUT, nTL - WS, ARC_N),
  polF(RL + HI, chiOf(nTL)),
  polF(RL + T, chiOf(nTL)),
  ...arcF(RL + T, nTL, -NOUT, ARC_N)
];

// ───────────────────────── 접촉 계산 ─────────────────────────

type Kind = 'lock' | 'impulse';

const rotP = (p: V2, deg: number): V2 => {
  const c = Math.cos(deg * D2R);
  const s = Math.sin(deg * D2R);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
};

/** 원(c1, r1) ∩ 원(c2, r2) */
function circCirc(c1: V2, r1: number, c2: V2, r2: number): V2[] {
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const d = Math.hypot(dx, dy);
  if (d > r1 + r2 || d < Math.abs(r1 - r2) || d === 0) return [];
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const ex = dx / d;
  const ey = dy / d;
  const mx = c1[0] + a * ex;
  const my = c1[1] + a * ey;
  return [
    [mx - h * ey, my + h * ex],
    [mx + h * ey, my - h * ex]
  ];
}

/** 원(c, R) ∩ 선분(p, q) */
function circSeg(c: V2, R: number, p: V2, q: V2): V2[] {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const fx = p[0] - c[0];
  const fy = p[1] - c[1];
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const cc = fx * fx + fy * fy - R * R;
  const disc = b * b - 4 * a * cc;
  const out: V2[] = [];
  if (disc < 0 || a === 0) return out;
  const sq = Math.sqrt(disc);
  for (const s of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) if (s >= 0 && s <= 1) out.push([p[0] + s * dx, p[1] + s * dy]);
  return out;
}

function inPoly(pt: V2, poly: V2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distPoly(pt: V2, poly: V2[]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const l2 = dx * dx + dy * dy;
    let u = l2 === 0 ? 0 : ((pt[0] - p[0]) * dx + (pt[1] - p[1]) * dy) / l2;
    u = Math.max(0, Math.min(1, u));
    best = Math.min(best, Math.hypot(pt[0] - p[0] - u * dx, pt[1] - p[1] - u * dy));
  }
  return best;
}

/** 바퀴 중심에서 잰 각(ref 둘레 ±180°) */
const angAbout = (p: V2, ref: number): number => {
  const a = Math.atan2(p[1] - WC[1], p[0] - WC[0]) / D2R;
  return ((((a - ref + 180) % 360) + 360) % 360) - 180 + ref;
};

/**
 * 핀(바퀴 좌표 각 base, φ = 0)이 팔레트(F 좌표 윤곽 local, ψ 만큼 F 둘레로 돌림)에 처음 닿는 바퀴 각 φ(도)와 닿은 면.
 * 후보: 잠금면·바깥 원호의 정확한 원호(원·원), 꼭짓점 둘레 원(원·원), 곧은 변을 0.03 평행이동한 선분(원·선분)
 */
function contactPoly(local: V2[], rho: number, base: number, psi: number): { phi: number; face: Kind } | null {
  const poly = local.map((p) => {
    const r = rotP(p, psi);
    return [r[0] + F[0], r[1] + F[1]] as V2;
  });
  const n = poly.length;
  const cand: { p: V2; face: Kind }[] = [];
  cand.push(...circCirc(WC, RP, F, rho - RPIN).map((p) => ({ p, face: 'lock' as Kind })));
  cand.push(...circCirc(WC, RP, F, rho + T + RPIN).map((p) => ({ p, face: 'impulse' as Kind })));
  for (let i = 0; i < n; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % n]!;
    const kind: Kind = i < ARC_N ? 'lock' : 'impulse';
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const ln = Math.hypot(dx, dy);
    if (ln < 1e-12) continue;
    // 가까이 안 오는 변은 건너뜀
    const dm = Math.hypot((p[0] + q[0]) / 2 - WC[0], (p[1] + q[1]) / 2 - WC[1]);
    if (Math.abs(dm - RP) > ln / 2 + RPIN + 1e-3) continue;
    for (const pt of circCirc(WC, RP, p, RPIN)) cand.push({ p: pt, face: kind });
    const nx = -dy / ln;
    const ny = dx / ln;
    for (const sg of [1, -1]) {
      const p2: V2 = [p[0] + sg * RPIN * nx, p[1] + sg * RPIN * ny];
      const q2: V2 = [q[0] + sg * RPIN * nx, q[1] + sg * RPIN * ny];
      for (const pt of circSeg(WC, RP, p2, q2)) cand.push({ p: pt, face: kind });
    }
  }
  let best: { a: number; face: Kind } | null = null;
  for (const c of cand) {
    if (inPoly(c.p, poly)) continue;
    const dd = distPoly(c.p, poly);
    if (dd < RPIN - 1e-6 || dd > RPIN + 1e-6) continue;
    const a = angAbout(c.p, TE);
    if (best === null || a > best.a) best = { a, face: c.face };
  }
  return best === null ? null : { phi: best.a - base, face: best.face };
}

/** 팔레트 U/L 에 핀 k 가 닿는 바퀴 각 φ(도). 안 닿으면 null */
export function contact304(pallet: 'U' | 'L', k: number, psi: number): number | null {
  const r = contactPoly(pallet === 'U' ? PAL_U : PAL_L, pallet === 'U' ? RU : RL, TE + PITCH * k, psi);
  return r === null ? null : r.phi;
}

export interface State304 {
  psi: number;
  phi: number;
  holder: 'U' | 'L';
  face: Kind;
  justDropped: boolean;
}

export function state304(t: number): State304 {
  const n = Math.floor(t / K304.PERIOD + 1e-12);
  const tau = t - n * K304.PERIOD;
  const psi = K304.AMP * Math.sin(Math.PI * tau);
  const tryU = (k: number) => contactPoly(PAL_U, RU, TE + PITCH * k, psi);
  const tryL = (k: number) => contactPoly(PAL_L, RL, TE + PITCH * k, psi);
  let r: { phi: number; face: Kind } | null;
  let holder: 'U' | 'L';
  if (tau < 0.5) {
    r = tryU(0);
    holder = 'U';
    if (r === null) {
      r = tryL(0);
      holder = 'L';
    }
  } else if (tau < 1.5) {
    r = tryL(0);
    holder = 'L';
    if (r === null) {
      r = tryU(1);
      holder = 'U';
    }
  } else {
    r = tryU(1);
    holder = 'U';
  }
  // 설계표대로면 드롭 순간의 수치 경계에서만 — 반대 팔레트로 한 번 더 시도
  if (r === null) {
    r = holder === 'U' ? tryL(0) : tryU(1);
    holder = holder === 'U' ? 'L' : 'U';
  }
  const res = r ?? { phi: 0, face: 'lock' as Kind };
  const jd = (tau >= K304.DROP_U && tau < K304.DROP_U + 0.1) || (tau >= K304.DROP_L && tau < K304.DROP_L + 0.1);
  return { psi, phi: res.phi - PITCH * n, holder, face: res.face, justDropped: jd };
}

// ───────────────────────── 핀 바퀴 ─────────────────────────

const NSPOKE = 5;

/** 바퀴 판 윤곽(바퀴 중심 원점): 테 0.88~1.02 + 살 5(폭 0.08, 반지름 0.14~0.90) + 허브 원판 0.16. 한 다각형(바깥 원 + 창 구멍 5 + 축 구멍) */
function wheelShape(): THREE.Shape {
  const RO = 1.02;
  const RI = 0.88;
  const RH = 0.16;
  const hw = 0.04;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, RO, 0, Math.PI * 2, false);
  const polar = (r: number, aDeg: number): V2 => [r * Math.cos(aDeg * D2R), r * Math.sin(aDeg * D2R)];
  const aOut = Math.asin(hw / RI) / D2R;
  const aIn = Math.asin(hw / RH) / D2R;
  const step = 360 / NSPOKE;
  for (let j = 0; j < NSPOKE; j++) {
    const ta = 90 + step * j;
    const tb = ta + step;
    const pts: V2[] = [];
    const m = 24;
    for (let i = 0; i <= m; i++) pts.push(polar(RI, ta + aOut + ((tb - aOut - (ta + aOut)) * i) / m));
    const m2 = 8;
    for (let i = 0; i <= m2; i++) pts.push(polar(RH, tb - aIn + ((ta + aIn - (tb - aIn)) * i) / m2));
    shape.holes.push(pathFrom(pts));
  }
  shape.holes.push(circlePath(0, 0, 0.042));
  return shape;
}

const ZP0 = 0.048;
const ZP1 = 0.13;

/** B 반쪽 핀: 원(반지름 RPIN)에서 뒤쪽(반시계 접선) 으로 BCUT 떨어진 현 바깥을 자른 꼴. 바퀴 좌표 윤곽 반환 */
function halfPinOutline(k: number): V2[] {
  const b = (TE + PITCH * k) * D2R;
  const c: V2 = [RP * Math.cos(b), RP * Math.sin(b)];
  const ux: V2 = [Math.cos(b), Math.sin(b)];
  const vx: V2 = [-Math.sin(b), Math.cos(b)];
  const a0 = Math.asin(BCUT / RPIN);
  const pts: V2[] = [];
  const m = 24;
  // θ 는 (바깥 u, 접선 v) 좌표계 — v ≤ BCUT 인 호: π − a0 → 2π + a0
  for (let i = 0; i <= m; i++) {
    const th = Math.PI - a0 + ((Math.PI + 2 * a0) * i) / m;
    const u = RPIN * Math.cos(th);
    const v = RPIN * Math.sin(th);
    pts.push([c[0] + u * ux[0] + v * vx[0], c[1] + u * ux[1] + v * vx[1]]);
  }
  return pts;
}

/** 핀 바퀴 + 핀 30 + 볼트·허브 칼라·빨간 표시·태엽통. 원점 = 바퀴 축, 회전축 = 로컬 Z. 몸통 메시 name `escapeWheel`·`pinsB`·`pinsA`·`barrel` */
export function pinWheel304(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelGroup';
  const geo = extrude(wheelShape(), 0.05, 0, 8);
  geo.translate(0, 0, 0.025);
  const plate = mesh(geo, brass());
  plate.name = 'escapeWheel';
  g.add(plate);

  // B 반쪽 핀 k = 0..14 (한 메시), A 둥근 핀 k = 15..29 (핀은 판 속에 0.002 박음)
  const geosB: THREE.BufferGeometry[] = [];
  const outlines: Record<string, V2[]> = {};
  for (let k = 0; k < NP / 2; k++) {
    const ol = halfPinOutline(k);
    const pg = extrude(shapeFrom(ol), ZP1 - ZP0, 0, 4);
    pg.translate(0, 0, (ZP0 + ZP1) / 2);
    geosB.push(pg);
    outlines[`pin${k}`] = ol;
  }
  const pinsB = mesh(merge(geosB), steel());
  pinsB.name = 'pinsB';
  pinsB.userData.outlines = outlines;
  g.add(pinsB);
  const geosA: THREE.BufferGeometry[] = [];
  for (let k = NP / 2; k < NP; k++) {
    const a = (TE + PITCH * k) * D2R;
    const cg = new THREE.CylinderGeometry(RPIN, RPIN, ZP1 - ZP0, 24);
    cg.rotateX(Math.PI / 2);
    cg.translate(RP * Math.cos(a), RP * Math.sin(a), (ZP0 + ZP1) / 2);
    geosA.push(cg);
  }
  const pinsA = mesh(merge(geosA), steel());
  pinsA.name = 'pinsA';
  g.add(pinsA);

  // 허브 칼라 z 0.048~0.09
  const colGeo = lathe(tubeProfile(0.042, 0.08, 0.048, 0.09), 40);
  colGeo.rotateX(Math.PI / 2);
  g.add(mesh(colGeo, darkSteel()));
  // 뒤 칼라(판과 태엽통을 이음) z −0.082~0.002
  const rColGeo = lathe(tubeProfile(0.042, 0.07, -0.082, 0.002), 32);
  rColGeo.rotateX(Math.PI / 2);
  g.add(mesh(rColGeo, darkSteel()));
  // 볼트 머리 6 — 허브 앞면 반지름 0.11, 60° 간격
  const bolts: THREE.BufferGeometry[] = [];
  for (let j = 0; j < 6; j++) {
    const a = 60 * j * D2R;
    const bg = new THREE.CylinderGeometry(0.012, 0.012, 0.008, 16);
    bg.rotateX(Math.PI / 2);
    bg.translate(0.11 * Math.cos(a), 0.11 * Math.sin(a), 0.052);
    bolts.push(bg);
  }
  g.add(mesh(merge(bolts), darkSteel()));
  // 빨간 표시 — 90° 살 위, 반지름 0.60, 판 앞면에 0.001 박음
  const red = mesh(new THREE.BoxGeometry(0.12, 0.03, 0.004), paint(0xd03020));
  red.position.set(0, 0.6, 0.051);
  red.rotation.z = 90 * D2R;
  g.add(red);
  // 태엽통 z −0.19~−0.08
  const barGeo = lathe(tubeProfile(0.042, 0.4, -0.19, -0.08, 0.004), 64);
  barGeo.rotateX(Math.PI / 2);
  const barrel = mesh(barGeo, steel());
  barrel.name = 'barrel';
  g.add(barrel);
  const yel = mesh(new THREE.BoxGeometry(0.25, 0.03, 0.004), paint(0xf2b619));
  yel.position.set(0.225, 0, -0.079);
  g.add(yel);
  return g;
}

// ───────────────────────── 닻 ─────────────────────────

function slab(outline: V2[], z0: number, z1: number, mat: THREE.Material): THREE.Mesh {
  const geo = extrude(shapeFrom(outline), z1 - z0, 0, 6);
  geo.translate(0, 0, (z0 + z1) / 2);
  return mesh(geo, mat);
}

/** 두 점(F 좌표)을 잇는 폭 w 막대, z0~z1 */
function bar(a: V2, b: V2, w: number, z0: number, z1: number, mat: THREE.Material, name?: string): THREE.Mesh {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const m = mesh(new THREE.BoxGeometry(len, w, z1 - z0), mat);
  m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (z0 + z1) / 2);
  m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
  if (name) m.name = name;
  return m;
}

/** 닻(허브 관·앞 보스·닻 판·팔레트 둘·팔 둘·진자). 원점 = 닻 축 F, 회전축 = 로컬 Z. 몸통 메시 name `anchorPlate`·`palletU`·`palletL`·`armU`·`armL`·`pendulumRod`·`pendulumBob` */
export function anchor304(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'anchorGroup';
  const hubGeo = lathe(tubeProfile(0.042, 0.07, 0.02, 0.142), 40);
  hubGeo.rotateX(Math.PI / 2);
  g.add(mesh(hubGeo, darkSteel()));
  const bossGeo = lathe(tubeProfile(0.042, 0.06, 0.178, 0.24), 40);
  bossGeo.rotateX(Math.PI / 2);
  g.add(mesh(bossGeo, darkSteel()));

  // 닻 판 z 0.14~0.18 + 나사 머리 2
  const plateShape = new THREE.Shape();
  plateShape.absarc(0, 0, 0.22, 0, Math.PI * 2, false);
  plateShape.holes.push(circlePath(0, 0, 0.042));
  const plateGeo = extrude(plateShape, 0.04, 0, 32);
  plateGeo.translate(0, 0, 0.16);
  const plate = mesh(plateGeo, darkSteel());
  plate.name = 'anchorPlate';
  g.add(plate);
  for (const sx of [-1, 1]) {
    const sg = new THREE.CylinderGeometry(0.025, 0.025, 0.008, 20);
    sg.rotateX(Math.PI / 2);
    const sc = mesh(sg, brass());
    sc.position.set(0.14 * sx, 0, 0.182);
    g.add(sc);
  }

  // 팔레트 둘 z 0.06~0.18
  const mU = steel();
  const mL = steel();
  const pU = slab(PAL_U, 0.06, 0.18, mU);
  pU.name = 'palletU';
  pU.userData.outline = PAL_U;
  const pL = slab(PAL_L, 0.06, 0.18, mL);
  pL.name = 'palletL';
  pL.userData.outline = PAL_L;
  g.add(pU, pL);

  // 팔: 팔레트 바깥쪽(두께 가운데) 에서 F 까지. z 0.142~0.178(닻 판·팔레트 윗면과 끝면이 겹치지 않게 0.002 안쪽)
  const endU = polF(RU + T / 2, chiOf(0.14));
  const endL = polF(RL + T / 2, chiOf(-0.14));
  g.add(bar(endU, [0, 0], 0.05, 0.142, 0.178, steel(), 'armU'));
  g.add(bar(endL, [0, 0], 0.07, 0.142, 0.178, steel(), 'armL'));

  // 진자: 막대 F(+0.03) → 세계 y 0.60, z 0.20~0.23 / 추 반지름 0.13, z 0.185~0.245
  const by = 0.6 - F[1];
  const rodLen = 0.03 - by;
  const rod = mesh(new THREE.BoxGeometry(0.03, rodLen, 0.03), brass());
  rod.position.set(0, (0.03 + by) / 2, 0.215);
  rod.name = 'pendulumRod';
  g.add(rod);
  const bobGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.06, 48);
  bobGeo.rotateX(Math.PI / 2);
  const bobMat = brass();
  const bob = mesh(bobGeo, bobMat);
  bob.position.set(0, by, 0.215);
  bob.name = 'pendulumBob';
  g.add(bob);
  g.userData.matU = mU;
  g.userData.matL = mL;
  g.userData.bobMat = bobMat;
  return g;
}
