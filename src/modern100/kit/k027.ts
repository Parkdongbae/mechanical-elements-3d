// 027 줌 렌즈의 홈 통 — 시각만의 닫힌 식·렌즈식(순수 계산)과 홈 통(slottedTube)·조각 고리 지오메트리(three). 설계표 docs/modern100-sheets/027.md
// 좌표: 광축은 x(찍는 쪽이 +x), 둘레의 각 α 는 +z 에서 0°, 위(+y)가 90°. 점 = (x, r·sin α, r·cos α).
// 통을 rotation.x = −θ 로 돌리면 통의 각 a 는 세계 각 α = a + θ 가 된다(α 가 커지는 쪽이 rotation.x 의 −쪽).
import * as THREE from 'three';
import { creased, lathe, type V2 } from '../../models/parts/geom';

export type { V2 };
export const PI = Math.PI;
export const DEG = PI / 180;
export const T = 12; // 되풀이 주기(초)
export const MM_PER_UNIT = 58.333; // 1 단위 = 58.33mm
export const F1 = -1.5; // 앞 묶음의 초점 거리(오목)
export const F2 = 0.8; // 뒤 묶음의 초점 거리(볼록)
export const PIN_ALPHA = 60; // 핀의 둘레 각(고정 통의 곧은 홈)
export const HALF_SENSOR = 0.308571; // 가로 18mm
export const OPT: readonly [number, number, number] = [-1.85, 1.35, 0];
export const SLOT_A0 = -34.6; // 비스듬한 홈이 있는 통의 각 범위
export const SLOT_A1 = 64.6;
export const SLOT_HALF = 0.054; // 핀 반지름 0.050 + 틈
export const R_SLOT_MID = 0.69; // 홈 통의 가운데 반지름
export const STRAIGHT_HALF = 4.99; // 곧은 홈의 반폭(도)
export const STRAIGHT_X0 = 1.066;
export const STRAIGHT_X1 = 2.474;
export const PIN_R = 0.05;
export const SENSOR_X = 0;
export const RAY_X0 = 3.95; // 빛이 그려지기 시작하는 x
export const RAY_H = 0.26; // 뒤 렌즈에서 빛줄기의 높이

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

/** x − sin(2πx)/(2π): 시작과 끝의 기울기가 0 인 0→1 */
export const S = (x: number): number => {
  const u = clamp01(x);
  return u - Math.sin(2 * PI * u) / (2 * PI);
};
const dS = (x: number): number => (x <= 0 || x >= 1 ? 0 : 1 - Math.cos(2 * PI * x));

/** 줌 고리를 돌린 정도 u(0 = 넓게, 1 = 크게 — 90°) — 시각 t 만의 식 */
export function uOf(t: number): number {
  const c = mod(t, T);
  return S((c - 1) / 4.5) - S((c - 6.8) / 4.5);
}
/** du/dt */
export function duOf(t: number): number {
  const c = mod(t, T);
  return (dS((c - 1) / 4.5) - dS((c - 6.8) / 4.5)) / 4.5;
}

export interface Lens {
  F: number; // 합친 초점 거리 0.6·2^u
  x1: number; // 앞 묶음의 자리
  x2: number; // 뒤 묶음의 자리(= 센서까지의 거리)
  d: number; // 두 묶음 사이
  dx1: number; // u 에 대한 도함수
  dx2: number;
}
export const newLens = (): Lens => ({ F: 0.6, x1: 2.42, x2: 1.12, d: 1.3, dx1: 0, dx2: 0 });
/** 관계식: F = 0.6·2^u, x2 = f2(1 − F/f1), d = f1 + f2 − f1·f2/F, x1 = x2 + d */
export function lensAt(u: number, o: Lens): Lens {
  const F = 0.6 * 2 ** u;
  const dF = F * Math.LN2;
  const x2 = F2 * (1 - F / F1);
  const d = F1 + F2 - (F1 * F2) / F;
  o.F = F;
  o.x2 = x2;
  o.d = d;
  o.x1 = x2 + d;
  o.dx2 = (F2 / -F1) * dF;
  o.dx1 = o.dx2 - (1.2 * dF) / (F * F);
  return o;
}
/** 가로로 보이는 각(도) */
export const fovDeg = (F: number): number => (2 * Math.atan(HALF_SENSOR / F)) / DEG;

/** 빛줄기 한 줄(높이 h∈{−1,0,1})의 꺾은선 꼭짓점 4개 (x, y): 먼 곳 → 앞 렌즈 → 뒤 렌즈 → 센서 */
export function rayPoints(h: number, L: Lens): [number, number][] {
  const y1 = (h * RAY_H * -F1) / (-F1 + L.d);
  const y2 = h * RAY_H;
  return [
    [RAY_X0, y1],
    [L.x1, y1],
    [L.x2, y2],
    [SENSOR_X, 0]
  ];
}

/** 얇은 렌즈 둘로 빛을 실제로 꺾어 센서(x = 0)에서의 높이를 돌려준다. 입사: 높이 y0, 광축과의 기울기 slope0(+x 쪽으로 가며 y 가 커지면 +) */
export function traceToSensor(y0: number, slope0: number, L: Lens): number {
  // 빛은 −x 쪽으로 간다. s = −x, 기울기 m = dy/ds. 입사 기울기 slope0 는 dy/dx 이므로 m = −slope0. y0 는 앞 렌즈 자리에서의 높이
  let y = y0;
  let m = -slope0;
  m -= y / F1; // 앞 렌즈
  y += m * (L.x1 - L.x2);
  m -= y / F2; // 뒤 렌즈
  y += m * (L.x2 - SENSOR_X);
  return y;
}

// ───────────── 홈 ─────────────
/** 핀 k(1 = 앞, 2 = 뒤)의 자리 x_k(u) 와 u 에 대한 도함수 */
export function pinX(k: 1 | 2, u: number): { x: number; dx: number } {
  const L = lensAt(u, newLens());
  return k === 1 ? { x: L.x1, dx: L.dx1 } : { x: L.x2, dx: L.dx2 };
}
/** 비스듬한 홈의 가운데선 G 와 반폭 W — v = (60° − a)/90°. 범위 밖은 접선을 곧게 늘린다 */
export function slotAt(k: 1 | 2, v: number): { G: number; W: number } {
  const vv = clamp01(v);
  const p = pinX(k, vv);
  const G = p.x + (v - vv) * p.dx;
  const s = p.dx / ((PI / 2) * R_SLOT_MID);
  return { G, W: SLOT_HALF * Math.sqrt(1 + s * s) };
}
export const vOfA = (a: number): number => (PIN_ALPHA - a) / 90;

export interface Hole {
  a0: number;
  a1: number;
  lo: (a: number) => number;
  hi: (a: number) => number;
}
/** 홈 통에 뚫는 비스듬한 홈 */
export function slantHole(k: 1 | 2): Hole {
  return {
    a0: SLOT_A0,
    a1: SLOT_A1,
    lo: (a) => {
      const s = slotAt(k, vOfA(a));
      return s.G - s.W;
    },
    hi: (a) => {
      const s = slotAt(k, vOfA(a));
      return s.G + s.W;
    }
  };
}
/** 고정 통에 뚫는 곧은 홈(α 60° ± 4.99°) */
export const straightHole = (): Hole => ({ a0: PIN_ALPHA - STRAIGHT_HALF, a1: PIN_ALPHA + STRAIGHT_HALF, lo: () => STRAIGHT_X0, hi: () => STRAIGHT_X1 });

// ───────────── 지오메트리 ─────────────
type P3 = [number, number, number];
const pt = (x: number, r: number, a: number): P3 => [x, r * Math.sin(a * DEG), r * Math.cos(a * DEG)];
const radial = (a: number): P3 => [0, Math.sin(a * DEG), Math.cos(a * DEG)];
const tang = (a: number): P3 => [0, Math.cos(a * DEG), -Math.sin(a * DEG)];
const neg = (p: P3): P3 => [-p[0], -p[1], -p[2]];

/** 삼각형 모음: 법선이 hint 쪽을 보도록 감는 방향을 정한다 */
class Soup {
  pos: number[] = [];
  tri(a: P3, b: P3, c: P3, h: P3): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-24) return;
    const q = nx * h[0] + ny * h[1] + nz * h[2] < 0 ? [a, c, b] : [a, b, c];
    for (const p of q) this.pos.push(p[0]!, p[1]!, p[2]!);
  }
  quad(a: P3, b: P3, c: P3, d: P3, h: P3): void {
    this.tri(a, b, c, h);
    this.tri(a, c, d, h);
  }
  geometry(crease = 36): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    return creased(g, crease);
  }
}

function buildRing(rIn: number, rOut: number, xa: number, xb: number, holes: Hole[], A0: number, A1: number, step: number): THREE.BufferGeometry {
  const m = new Soup();
  const full = A1 - A0 >= 360 - 1e-9;
  const n = Math.max(1, Math.ceil((A1 - A0) / step - 1e-9));
  const raw: number[] = [];
  for (let i = 0; i <= n; i++) raw.push(A0 + ((A1 - A0) * i) / n);
  for (const h of holes) raw.push(h.a0, h.a1);
  raw.sort((p, q) => p - q);
  const ang: number[] = [];
  for (const a of raw) if (ang.length === 0 || a - ang[ang.length - 1]! > 1e-7) ang.push(a);
  const segsOf = (lo: number[], hi: number[]): [number, number][] => {
    const out: [number, number][] = [];
    let x = xa;
    for (let i = 0; i < lo.length; i++) {
      out.push([x, lo[i]!]);
      x = hi[i]!;
    }
    out.push([x, xb]);
    return out;
  };
  for (let j = 0; j + 1 < ang.length; j++) {
    const L = ang[j]!;
    const R = ang[j + 1]!;
    const am = (L + R) / 2;
    const open = holes.filter((h) => h.a0 < am && am < h.a1).sort((p, q) => p.lo(am) - q.lo(am));
    const loL = open.map((h) => h.lo(L));
    const hiL = open.map((h) => h.hi(L));
    const loR = open.map((h) => h.lo(R));
    const hiR = open.map((h) => h.hi(R));
    const sL = segsOf(loL, hiL);
    const sR = segsOf(loR, hiR);
    const rad = radial(am);
    for (let i = 0; i < sL.length; i++) {
      const a = sL[i]!;
      const b = sR[i]!;
      m.quad(pt(a[0], rOut, L), pt(a[1], rOut, L), pt(b[1], rOut, R), pt(b[0], rOut, R), rad);
      m.quad(pt(a[0], rIn, L), pt(a[1], rIn, L), pt(b[1], rIn, R), pt(b[0], rIn, R), neg(rad));
    }
    if (open.length === 0 || (loL[0]! > xa && loR[0]! > xa)) m.quad(pt(xa, rIn, L), pt(xa, rOut, L), pt(xa, rOut, R), pt(xa, rIn, R), [-1, 0, 0]);
    if (open.length === 0 || (hiL[open.length - 1]! < xb && hiR[open.length - 1]! < xb)) m.quad(pt(xb, rIn, L), pt(xb, rOut, L), pt(xb, rOut, R), pt(xb, rIn, R), [1, 0, 0]);
    for (let i = 0; i < open.length; i++) {
      m.quad(pt(loL[i]!, rIn, L), pt(loL[i]!, rOut, L), pt(loR[i]!, rOut, R), pt(loR[i]!, rIn, R), [1, 0, 0]); // 홈의 작은 x 쪽 벽: 홈 안(+x)을 본다
      m.quad(pt(hiL[i]!, rIn, L), pt(hiL[i]!, rOut, L), pt(hiR[i]!, rOut, R), pt(hiR[i]!, rIn, R), [-1, 0, 0]);
    }
  }
  if (!full) {
    const a0 = ang[0]!;
    const a1 = ang[ang.length - 1]!;
    m.quad(pt(xa, rIn, a0), pt(xb, rIn, a0), pt(xb, rOut, a0), pt(xa, rOut, a0), neg(tang(a0)));
    m.quad(pt(xa, rIn, a1), pt(xb, rIn, a1), pt(xb, rOut, a1), pt(xa, rOut, a1), tang(a1));
  }
  // 구멍이 시작하는 각 a0 와 끝나는 각 a1 의 반지름 방향 벽
  for (const h of holes) {
    const l0 = h.lo(h.a0);
    const h0 = h.hi(h.a0);
    m.quad(pt(l0, rIn, h.a0), pt(h0, rIn, h.a0), pt(h0, rOut, h.a0), pt(l0, rOut, h.a0), tang(h.a0));
    const l1 = h.lo(h.a1);
    const h1 = h.hi(h.a1);
    m.quad(pt(l1, rIn, h.a1), pt(h1, rIn, h.a1), pt(h1, rOut, h.a1), pt(l1, rOut, h.a1), neg(tang(h.a1)));
  }
  return m.geometry();
}

/**
 * 구멍이 뚫린 통(안쪽 반지름 rIn, 바깥 rOut, x 가 xa ~ xb). 한 바퀴를 step(≤1.5°)씩 나누고 모든 구멍의 a0·a1 도 나눔 점에 넣는다.
 * 칸마다 열린 구멍의 x 구간을 빼고 남은 구간을 바깥면·안쪽면으로 잇고, 구멍의 옆벽·시작/끝 각의 반지름 방향 벽·양 끝면으로 닫힌 덩어리를 만든다.
 */
export function slottedTube(rIn: number, rOut: number, xa: number, xb: number, holes: Hole[], step = 1.5): THREE.BufferGeometry {
  return buildRing(rIn, rOut, xa, xb, holes, -180, 180, step);
}
/** 각 a0 ~ a1(도)만 남긴 통 조각(닫힌 덩어리) */
export function sectorSolid(rIn: number, rOut: number, a0: number, a1: number, xa: number, xb: number, step = 3): THREE.BufferGeometry {
  return buildRing(rIn, rOut, xa, xb, [], a0, a1, step);
}
/** 각 목록마다 x 가 lo[i] ~ hi[i], 반지름 r0 ~ r1 인 띠(닫힌 덩어리) */
export function ribbon(r0: number, r1: number, ang: number[], lo: number[], hi: number[]): THREE.BufferGeometry {
  const m = new Soup();
  const n = ang.length - 1;
  for (let i = 0; i < n; i++) {
    const L = ang[i]!;
    const R = ang[i + 1]!;
    const rad = radial((L + R) / 2);
    m.quad(pt(lo[i]!, r1, L), pt(hi[i]!, r1, L), pt(hi[i + 1]!, r1, R), pt(lo[i + 1]!, r1, R), rad);
    m.quad(pt(lo[i]!, r0, L), pt(hi[i]!, r0, L), pt(hi[i + 1]!, r0, R), pt(lo[i + 1]!, r0, R), neg(rad));
    m.quad(pt(lo[i]!, r0, L), pt(lo[i]!, r1, L), pt(lo[i + 1]!, r1, R), pt(lo[i + 1]!, r0, R), [-1, 0, 0]);
    m.quad(pt(hi[i]!, r0, L), pt(hi[i]!, r1, L), pt(hi[i + 1]!, r1, R), pt(hi[i + 1]!, r0, R), [1, 0, 0]);
  }
  const a0 = ang[0]!;
  const a1 = ang[n]!;
  m.quad(pt(lo[0]!, r0, a0), pt(hi[0]!, r0, a0), pt(hi[0]!, r1, a0), pt(lo[0]!, r1, a0), neg(tang(a0)));
  m.quad(pt(lo[n]!, r0, a1), pt(hi[n]!, r0, a1), pt(hi[n]!, r1, a1), pt(lo[n]!, r1, a1), tang(a1));
  return m.geometry();
}

/** 광축이 x 인 관(바깥·안쪽·양 끝면) */
export function tubeX(rIn: number, rOut: number, xa: number, xb: number, segs = 72): THREE.BufferGeometry {
  const prof: V2[] = [
    [rIn, xa],
    [rOut, xa],
    [rOut, xb],
    [rIn, xb],
    [rIn, xa]
  ];
  const g = lathe(prof, segs);
  g.rotateZ(-PI / 2);
  return g;
}

/** 렌즈 단면(r, x). 오목(앞): 가운데 0.04·가장자리 0.10, 볼록(뒤): 가운데 0.12·가장자리 0.03 */
export const LENS_R = 0.47;
export function lensProfile(concave: boolean): V2[] {
  const front = (r: number): number => {
    const q = (r / LENS_R) * (r / LENS_R);
    return concave ? 0.02 + 0.03 * q : 0.06 - 0.045 * q;
  };
  const p: V2[] = [];
  const N = 10;
  for (let k = 0; k <= N; k++) p.push([(LENS_R * k) / N, -front((LENS_R * k) / N)]);
  for (let k = N; k >= 0; k--) p.push([(LENS_R * k) / N, front((LENS_R * k) / N)]);
  return p;
}
export function lensGeo(concave: boolean): THREE.BufferGeometry {
  const g = lathe(lensProfile(concave), 72);
  g.rotateZ(-PI / 2);
  return g;
}
