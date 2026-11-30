// 459 풍차 왕복 우물 펌프 — 키트: 시간 t 만의 닫힌 식(state459), 두레박 물 면, 흐름 화살표
// 설계표 docs/mm507-sheets/459.md 「구동」「동작」 절 식 그대로
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { setMM } from './mm';

const DEG = Math.PI / 180;
const mod = (a: number, m: number): number => ((a % m) + m) % m;

export const K459 = {
  XB: 0.66, // 두레박 줄 x
  RP: 0.3, // 도르래 줄 중심 반지름
  XW: 0.36, // 웜 바퀴·도르래 중심 x
  YW: 2.4,
  NW: 1.6, // 풍차 초당 바퀴
  V: (0.3 * 2 * Math.PI * 1.6) / 16, // 줄 빠르기 0.188496
  PT: 1.7,
  PB: 1.7 - ((0.3 * 2 * Math.PI * 1.6) / 16) * 5, // 0.75752
  T: 10,
  TR: 5,
  SNAP: 0.3,
  YK: 2.88, // 이음 K 높이
  YS: 1.53, // 걸음 위 웜 축 아래 끝 높이
  YR: 1.8649, // 걸쇠 핀 높이
  LD: 0.34, // 걸쇠 아래 팔 길이
  PIN_HALF: 0.032, // 팔 반두께 + 핀 반지름
  RAIL_K: 1.5458, // 두레박 기울기 시작 높이 (P − RAIL_K = k)
  DISP_T: 4.5871, // 쏟는 물 보이기 시작(tc)
  WELL_WATER: 0.85
} as const;

// 두레박 기울기: 귀 막대 접촉
const RL = 0.155;
const BB = 0.04;
const RR = Math.hypot(RL, BB);
const PH = Math.atan2(BB, RL);

export function tilt459(P: number): number {
  const k = P - K459.RAIL_K;
  if (k <= BB) return 0;
  return Math.asin(Math.min(k, RR * 0.9999) / RR) - PH;
}

// 물 단면(2D 폭 0.24 · 안 높이 0.23)
const D = 0.24;
const H = 0.23;
const AF = 0.048;
export function cap459(psi: number): number {
  const s = Math.tan(psi);
  if (s < 1e-9) return D * H;
  return D * s <= H ? 0.0552 - 0.0288 * s : 0.0529 / (2 * s);
}
const AREM = cap459(60 * DEG);

/** 왼쪽 두레박 줄 높이 P_L(t) */
export function PL459(t: number): number {
  const tc = mod(t, K459.T);
  return tc < K459.TR ? K459.PB + K459.V * tc : K459.PT - K459.V * (tc - K459.TR);
}

/** 걸쇠 접촉각 ρ_c(P): 왼쪽 두레박(P)의 치는 핀이 걸쇠 왼팔 밑면에 닿는 각 */
function rhoC(P: number): number {
  const a = tilt459(P);
  const px = -K459.XB + 0.165 * Math.cos(a) + 0.02 * Math.sin(a);
  const py = P + 0.165 * Math.sin(a) - 0.02 * Math.cos(a);
  const dx = Math.abs(px);
  const dy = py - K459.YR;
  return Math.asin(Math.min(1, K459.PIN_HALF / Math.hypot(dx, dy))) - Math.atan2(-dy, dx);
}

// 걸쇠 최대각 ρ0: 물린 바퀴 ↔ 웜 축 거리 0.30 이 되는 각(이분법)
function distAxis(xs: number): number {
  const dx = xs;
  const dy = K459.YS - K459.YK;
  return Math.abs(K459.XW * dy - (K459.YW - K459.YK) * dx) / Math.hypot(dx, dy);
}
function solveRho0(): number {
  let lo = 0;
  let hi = 60 * DEG;
  for (let i = 0; i < 80; i++) {
    const m = (lo + hi) / 2;
    if (distAxis(K459.LD * Math.sin(m)) > 0.3) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
export const RHO0 = solveRho0(); // ≈ 28.58°

const g = (s: number): number => s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);

function rho459(t: number): number {
  const tc = mod(t, K459.T);
  const { SNAP, TR } = K459;
  if (tc < SNAP) return -RHO0 * g(tc / SNAP);
  if (tc < TR) return Math.max(-RHO0, rhoC(PL459(tc)));
  if (tc < TR + SNAP) return RHO0 * g((tc - TR) / SNAP);
  const pr = K459.PB + K459.PT - PL459(tc);
  return Math.min(RHO0, -rhoC(pr));
}

// 두레박 물 몫 A(tc 는 이 두레박 기준)
function tIn(): number {
  // P < 0.90 이 되는 때(오를 때·내려갈 때) — 우물 물 0.85 + 테 0.05
  return K459.TR + (K459.PT - 0.9) / K459.V;
}
const T_IN = tIn(); // 9.2441
const T_OUT = (0.9 - K459.PB) / K459.V; // 0.7559
function bucketA(tc: number, psi: number): number {
  const c = mod(tc, K459.T);
  if (c >= T_IN || c < T_OUT) return AREM + (AF - AREM) * Math.min(1, mod(c - T_IN, K459.T) / 0.6);
  if (c < K459.TR) return Math.min(AF, cap459(psi));
  return AREM;
}

export interface State459 {
  tc: number;
  PL: number;
  PR: number;
  psiL: number;
  psiR: number;
  rho: number;
  xs: number;
  thW: number;
  phi: number;
  AL: number;
  AR: number;
  /** 물린 바퀴: +1 오른쪽 바퀴(왼쪽 두레박 오름) · −1 왼쪽 바퀴 */
  engaged: 1 | -1;
}

export function state459(t: number): State459 {
  const tc = mod(t, K459.T);
  const PL = PL459(tc);
  const PR = K459.PB + K459.PT - PL;
  const psiL = tilt459(PL);
  const psiR = tilt459(PR);
  const rho = rho459(tc);
  const xs = -K459.LD * Math.sin(rho);
  const thW = Math.atan2(xs, K459.YK - K459.YS);
  const phi = -(PL - K459.PB) / K459.RP;
  return {
    tc,
    PL,
    PR,
    psiL,
    psiR,
    rho,
    xs,
    thW,
    phi,
    AL: bucketA(tc, psiL),
    AR: bucketA(tc + 5, psiR),
    engaged: tc < K459.TR ? 1 : -1
  };
}

/** 쏟는 물이 아직 보이는 구간인가(두레박 기준 tc) */
export function pouring459(tcOwn: number): boolean {
  const c = mod(tcOwn, K459.T);
  return c >= K459.DISP_T && c < K459.TR;
}

/** 두레박 물 면(로컬 바닥 기준 y, 바깥 −x). x 는 바깥이 −x 가 되게 넣는다 */
export function waterSurface459(A: number, psi: number, x: number): number {
  const s = Math.tan(psi);
  let y: number;
  if (A >= 0.0288 * s) y = 0.02 + A / 0.24 - x * s;
  else {
    const w = Math.sqrt((2 * A) / s);
    y = 0.02 + s * (-0.12 + w - x);
  }
  return Math.max(0.02, Math.min(0.25, y));
}

/**
 * 두레박 물 메시: CylinderGeometry(0.115, 0.108, 1, 24, 1) — 아래 고리 y −0.28, 위 고리 꼭짓점마다 물 면 식.
 * sign −1 = 왼쪽 두레박(바깥 −x), +1 = 오른쪽(바깥 +x → 식에는 −x 를 넣음)
 */
export function makeBucketWater459(material: THREE.Material): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(0.115, 0.108, 1, 24, 1);
  const m = mesh(geo, material);
  m.castShadow = false;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const bottom = new Set<number>();
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0) bottom.add(i);
  m.userData.bottomIdx = bottom;
  return m;
}
export function bucketWater459(m: THREE.Mesh, A: number, psi: number, sign: -1 | 1): void {
  const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    if (!(m.userData.bottomIdx as Set<number>).has(i)) {
      const x = pos.getX(i);
      const xs = sign < 0 ? x : -x;
      pos.setY(i, Math.max(-0.28, Math.min(-0.05, waterSurface459(A, psi, xs) - 0.3)));
    } else {
      pos.setY(i, -0.28);
    }
  }
  pos.needsUpdate = true;
  m.geometry.computeVertexNormals();
  m.geometry.computeBoundingSphere();
}
/** 흐름 화살표: 점열을 관(r 0.015)으로 잇고 끝에 원뿔. 표시용(kind 'arrow'), 층 1 */
export function flowArrow459(points: THREE.Vector3[], color = 0x2f7fd8): THREE.Group {
  const grp = new THREE.Group();
  const mat = glow(color, 0.9);
  const up = new THREE.Vector3(0, 1, 0);
  const coneLen = 0.09;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const dir = b.clone().sub(a);
    const full = dir.length();
    dir.normalize();
    const len = i + 2 === points.length ? Math.max(0.01, full - coneLen) : full;
    const geo = new THREE.CylinderGeometry(0.015, 0.015, len, 12);
    const m = mesh(geo, mat);
    m.position.copy(a).addScaledVector(dir, len / 2);
    m.quaternion.setFromUnitVectors(up, dir);
    m.castShadow = false;
    grp.add(m);
    if (i + 2 === points.length) {
      const cone = mesh(new THREE.ConeGeometry(0.04, coneLen, 14), mat);
      cone.position.copy(b).addScaledVector(dir, -coneLen / 2);
      cone.quaternion.setFromUnitVectors(up, dir);
      cone.castShadow = false;
      grp.add(cone);
    }
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}
