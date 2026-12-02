// 007 딸깍 점화기 — 시각만의 닫힌 식(주기 8초)과 전선 길, 이어 붙인 관 모양 도우미.
// 설계표 docs/modern100-sheets/007.md
import * as THREE from 'three';
import { merge } from '../../models/parts/geom';

export const T = 8;
export const TR = 2.864998; // 걸쇠가 풀림(s = 0.30)
export const TH = TR + 0.1; // 망치가 결정을 때림
export const TC = 5.494134; // 돌아오는 망치가 걸쇠 위로 올라섬
export const T_UP = 4.6; // 손을 떼기 시작
export const S_MAX = 0.32;

/** 부드러운 걸음 S(x) = x²(3 − 2x), x 는 0~1 로 자른다 */
export const S = (x: number): number => {
  const c = x < 0 ? 0 : x > 1 ? 1 : x;
  return c * c * (3 - 2 * c);
};

export const mod = (a: number, b: number): number => ((a % b) + b) % b;

/** 단추가 내려간 양 s (0 ~ 0.32) */
export function sOf(p: number): number {
  if (p < 1) return 0;
  if (p < 3.2) return S_MAX * S((p - 1) / 2.2);
  if (p < T_UP) return S_MAX;
  if (p < 5.6) return S_MAX * (1 - S(p - T_UP));
  return 0;
}

/** 결정이 눌린 양 e (0 ~ 0.02) */
export function eOf(p: number): number {
  const u = p - TH;
  return u >= 0 && u <= 0.16 ? 0.02 * Math.sin((Math.PI * u) / 0.16) : 0;
}

/** 망치가 내려간 양 d (0 ~ 0.29) */
export function dOf(p: number, s: number): number {
  if (p < TR) return Math.min(s, 0.01);
  if (p < TH) {
    const x = (p - TR) / 0.1;
    return 0.01 + 0.26 * x * x;
  }
  if (p < T_UP) return 0.27 + eOf(p);
  return Math.min(0.27, s);
}

/** 걸쇠가 오른쪽으로 빠진 양 r = max(rLeg, rBack) */
export function rOf(p: number, s: number, d: number): number {
  const rLeg = Math.max(0, s - 0.24);
  let rBack = 0;
  if (p >= T_UP) {
    if (d > 0.16) rBack = 0;
    else if (d > 0.1) rBack = 0.16 - d;
    else if (p < TC) rBack = 0.06;
    else rBack = 0.06 * (1 - S((p - TC) / 0.06));
  }
  return Math.max(rLeg, rBack);
}

// ───────────── 조작(2026-12-02): 단추를 누른 깊이를 학생이 정한다 ─────────────
/** 걸쇠가 풀리는 단추 깊이(s = 0.30, 자동 움직임의 tR 과 같은 자세) */
export const S_FIRE = 0.3;

/** S 의 거꾸로: S(x) = y 가 되는 x (0~1) */
export function sInv(y: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (S(m) < y) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/**
 * 망치가 한 번 풀린 뒤(걸쇠가 안 걸려 있는 동안) 망치의 내려간 양 d 만으로 정해지는 걸쇠의 빠진 양.
 * 자동 움직임의 rBack 과 같은 식을 시간 대신 d 로 쓴 것: d > 0.16 → 0 / 0.10 < d ≤ 0.16 → 0.16 − d /
 * 0.01 < d ≤ 0.10 → 0.06 / d ≤ 0.01 → 0.06·(1 − S((0.01 − d)/0.01)) (망치 턱이 걸쇠 위로 올라서면 걸쇠가 다시 들어옴)
 */
export function rBackOfD(d: number): number {
  if (d > 0.16) return 0;
  if (d > 0.1) return 0.16 - d;
  if (d > 0.01) return 0.06;
  return 0.06 * (1 - S((0.01 - d) / 0.01));
}

export type P3 = [number, number, number];

export const WIRE_A: P3[] = [
  [-0.52, 0.42, 0],
  [0.62, 0.42, 0],
  [0.62, 1.3, 0]
];
export const WIRE_B: P3[] = [
  [-0.56, 0.905, 0],
  [0.42, 0.905, 0],
  [0.42, 1.75, 0],
  [1.9, 1.75, 0],
  [1.9, 1.3, 0],
  [1.78, 1.3, 0]
];

/** 전류 점의 길: wireA → 틈 → wireB 거꾸로 */
export const CHARGE_PATH: P3[] = [...WIRE_A, [1.14, 1.3, 0], [1.26, 1.3, 0], [1.78, 1.3, 0], ...WIRE_B.slice().reverse().slice(1)];
// WIRE_B 거꾸로의 첫 점은 (1.78,1.30,0) — 틈 오른쪽 끝과 같으므로 한 번만 넣었다.

export interface PathLen {
  pts: P3[];
  cum: number[];
  L: number;
}
export function pathLen(pts: P3[]): PathLen {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return { pts, cum, L: cum[cum.length - 1]! };
}

/** 길 위 거리 q(0 ~ L)의 점을 out 에 */
export function pathAt(pl: PathLen, q: number, out: P3): void {
  let i = 1;
  while (i < pl.cum.length - 1 && pl.cum[i]! < q) i++;
  const a = pl.pts[i - 1]!;
  const b = pl.pts[i]!;
  const l = pl.cum[i]! - pl.cum[i - 1]!;
  const f = l > 0 ? (q - pl.cum[i - 1]!) / l : 0;
  out[0] = a[0] + (b[0] - a[0]) * f;
  out[1] = a[1] + (b[1] - a[1]) * f;
  out[2] = a[2] + (b[2] - a[2]) * f;
}

const UP = new THREE.Vector3(0, 1, 0);

/** 점을 구간 원기둥과 꼭짓점 공으로 이은 한 덩어리 지오메트리 */
export function tubeGeo(pts: P3[], r: number, segs = 8): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const D = new THREE.Vector3();
  const Q = new THREE.Quaternion();
  for (let i = 0; i + 1 < pts.length; i++) {
    A.set(...pts[i]!);
    B.set(...pts[i + 1]!);
    D.subVectors(B, A);
    const len = D.length();
    if (len < 1e-9) continue;
    const c = new THREE.CylinderGeometry(r, r, len, segs, 1);
    Q.setFromUnitVectors(UP, D.clone().normalize());
    c.applyQuaternion(Q);
    c.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    parts.push(c);
  }
  for (const p of pts) {
    const s = new THREE.SphereGeometry(r, segs, 6);
    s.translate(p[0], p[1], p[2]);
    parts.push(s);
  }
  return merge(parts);
}

/** 화살표(+y 로 뻗음): 원기둥 r 0.022 + 원뿔 r 0.06 높이 0.12, 전체 길이 len */
export function arrowGeo(len: number): THREE.BufferGeometry {
  const hl = 0.12;
  const sh = new THREE.CylinderGeometry(0.022, 0.022, len - hl, 12);
  sh.translate(0, (len - hl) / 2, 0);
  const hd = new THREE.ConeGeometry(0.06, hl, 16);
  hd.translate(0, len - hl / 2, 0);
  return merge([sh, hd]);
}
