// 463 자동 둑과 배수문 전용 키트 — 수위 H(t)·문짝 각(φ·ψ 접촉 식)·물 다각형 둘·흐름 화살표.
// 설계표 docs/mm507-sheets/463.md 의 식 그대로. 물 수위 H 하나만 시간표, 나머지는 모두 H·t 의 닫힌 식.
import * as THREE from 'three';
import type { V2 } from '../../models/parts/geom';

export const K463 = {
  /** 위 축 · 아래 축(세계) */
  PU: [0.102, 1.5] as V2,
  PL: [0, 0.825] as V2,
  HW: 0.05, // 문짝 반폭
  LU: 0.5, // 위 문짝 축에서 아래 끝
  TU: 1.04, // 위 문짝 축에서 위 끝
  LL: 0.4, // 아래 문짝 축에서 아래 끝
  TL: 0.52, // 아래 문짝 축에서 위 끝
  PERIOD: 14,
  T_OPEN: 5.2728,
  T_CLOSE: 10.0523,
  H_TRIP: 2.5,
  H_BACK: 2.366,
  PHI_MAX: (30 * Math.PI) / 180,
  /** 물이 문짝 면에 묻히는 깊이(면 겹침·번쩍임 방지) */
  BURY: 0.003,
  Z0: -0.162,
  Z1: 0.562
};

const DEG = Math.PI / 180;
const { PU, PL, HW, LU, TU, LL, TL } = K463;

export const ease463 = (s: number): number => {
  const c = Math.max(0, Math.min(1, s));
  return c - Math.sin(2 * Math.PI * c) / (2 * Math.PI);
};
const mod = (a: number, m: number): number => ((a % m) + m) % m;

/** 물 위쪽 수위 H(t) */
export function level463(t: number): number {
  const tc = mod(t, K463.PERIOD);
  return tc < 8.5 ? 1.98 + 0.54 * ease463((tc - 2) / 4) : 2.52 - 0.54 * ease463((tc - 8.5) / 4);
}

/** 위 문짝 각 φ(rad, 시계 +) — 수위의 지레 셈에서 정한 시각표 */
export function phi463(t: number): number {
  const tc = mod(t, K463.PERIOD);
  if (tc < K463.T_OPEN) return 0;
  if (tc < K463.T_CLOSE) return K463.PHI_MAX * ease463((tc - K463.T_OPEN) / 0.8);
  return K463.PHI_MAX - K463.PHI_MAX * ease463((tc - K463.T_CLOSE) / 1.2);
}

/** 흙 몫 q(0.25 ~ 1) */
export function silt463(t: number): number {
  const tc = mod(t, K463.PERIOD);
  if (tc < 5.6) return 0.6 + 0.4 * ease463(tc / 5.6);
  if (tc < 10) return 1 - 0.75 * ease463((tc - 5.6) / 4.4);
  return 0.25 + 0.35 * ease463((tc - 10) / 4);
}

/** 위 문짝 로컬(x, y) → 세계(P_u 둘레 −φ) */
export function rotU463(x: number, y: number, phi: number): V2 {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  return [PU[0] + x * c + y * s, PU[1] - x * s + y * c];
}

/** 아래 문짝 로컬(x, y) → 세계(P_l 둘레 +ψ) */
export function rotL463(x: number, y: number, psi: number): V2 {
  const c = Math.cos(psi);
  const s = Math.sin(psi);
  return [PL[0] + x * c - y * s, PL[1] + x * s + y * c];
}

export interface Leaf463 {
  H: number;
  phi: number;
  psi: number;
  C: V2;
  Mo: number;
  Mr: number;
}

/** 위 문짝 각에서 접촉 식으로 아래 문짝 각 ψ 를 구한다 */
export function psiOf463(phi: number): { psi: number; C: V2 } {
  const C = rotU463(-HW, -LU, phi);
  const dx = C[0] - PL[0];
  const dy = C[1] - PL[1];
  const r = Math.hypot(dx, dy);
  return { psi: Math.atan2(dy, dx) - Math.acos((HW + 0.002) / r), C };
}

/** 수위 H·문짝 각 φ 에서 물 압력의 지레 셈(폭 1, 물 무게 1) */
export function moments463(H: number, phi: number): { Mo: number; Mr: number } {
  const c = Math.cos(phi);
  const wh = (H - PU[1]) / c;
  const uh = Math.min(TU, wh);
  return { Mo: c * ((wh * uh * uh) / 2 - (uh * uh * uh) / 3), Mr: c * ((wh * LU * LU) / 2 + (LU * LU * LU) / 3) };
}

export function leaf463(t: number): Leaf463 {
  const H = level463(t);
  const phi = phi463(t);
  const { psi, C } = psiOf463(phi);
  const { Mo, Mr } = moments463(H, phi);
  return { H, phi, psi, C, Mo, Mr };
}

/** 이웃한 같은 점과 마지막이 처음과 같은 점을 지운다 */
function dedupe(pts: V2[]): V2[] {
  const out: V2[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (q === undefined || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) out.push(p);
  }
  while (out.length > 1) {
    const a = out[0]!;
    const b = out[out.length - 1]!;
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6) break;
    out.pop();
  }
  return out;
}

/** 물 위쪽 다각형(세계). 문짝 면에서 BURY 만큼 안쪽에 묻어 면이 겹치지 않게 한다 */
export function waterUp463(H: number, phi: number, psi: number): V2[] {
  const b = K463.BURY;
  const hx = HW - b;
  const b1 = rotL463(-hx, -LL + b, psi);
  const k1 = rotL463(-hx, TL - b, psi);
  const k2 = rotL463(hx, TL - b, psi);
  const C = rotU463(-hx, -LU + b, phi);
  const ue = Math.min(TU - b, (H - PU[1] - HW * Math.sin(phi)) / Math.cos(phi));
  const e1 = rotU463(-hx, ue, phi);
  return dedupe([
    [-1.93, 0.422],
    [b1[0], 0.422],
    b1,
    k1,
    k2,
    C,
    e1,
    [e1[0], H],
    [-1.93, H]
  ]);
}

/** 물 아래쪽 다각형(세계, 수위 0.62) */
export function waterDown463(psi: number): V2[] {
  const b = K463.BURY;
  const hx = HW - b;
  const b1 = rotL463(-hx, -LL + b, psi);
  const b2 = rotL463(hx, -LL + b, psi);
  const k2 = rotL463(hx, TL - b, psi);
  const u = (0.62 - b2[1]) / (k2[1] - b2[1]);
  const f1: V2 = [b2[0] + (k2[0] - b2[0]) * u, 0.62];
  return dedupe([[b1[0], 0.422], [1.93, 0.422], [1.93, 0.62], f1, b2, b1]);
}

/** 홈 바닥(놋쇠 턱 위)·문짝 꼭대기의 로컬 높이 */
export const SILL463 = 0.404;
export const TOP463 = 1.042;

/**
 * 시간 t 에 턱(로컬 높이 u0)을 넘는 물: 턱 위 깊이 h(0 이면 안 넘침), 나오는 곳의 아래 점 B·위 점 T, 빠르기 v.
 * 깊을수록 두껍고 빠르게(두께 0.8h, 빠르기 0.7 + h — 보기 쉽게 어림한 값)
 */
export function spill463(t: number, u0: number): { h: number; B: V2; T: V2; v: number } {
  const phi = phi463(t);
  const x = HW + 0.005;
  const B = rotU463(x, u0, phi);
  const crest = rotU463(-HW, u0, phi)[1]; // 기울면 왼쪽 모서리가 더 높다
  const h = Math.max(0, level463(t) - crest);
  const yT = Math.max(B[1], crest + 0.8 * h);
  const uT = (yT - PU[1] + x * Math.sin(phi)) / Math.cos(phi);
  return { h, B, T: rotU463(x, uT, phi), v: 0.7 + h };
}

/** 턱을 넘어 포물선으로 떨어지는 물줄기의 옆모습(세계). 나온 때의 자세로 떨어지므로 문짝이 돌 때도 이어진다. 없으면 빈 배열 */
export function nappe463(t: number, u0: number): V2[] {
  const END = 0.618; // 아래쪽 수면 0.62 에 0.002 묻음
  const trace = (key: 'B' | 'T'): V2[] => {
    const out: V2[] = [];
    for (let k = 0; k <= 52; k++) {
      const tau = k * 0.0125;
      const q = spill463(t - tau, u0);
      if (q.h < 0.004) {
        if (out.length > 0) break;
        continue;
      }
      const p: V2 = [q[key][0] + q.v * tau, q[key][1] - 4.9 * tau * tau];
      const last = out[out.length - 1];
      if (p[1] <= END) {
        if (last !== undefined) {
          const f = (last[1] - END) / (last[1] - p[1]);
          out.push([last[0] + (p[0] - last[0]) * f, END]);
        }
        break;
      }
      out.push(p);
    }
    return out;
  };
  const low = trace('B');
  const up = trace('T');
  if (low.length < 2 || up.length < 2) return [];
  const pts: V2[] = [...low, ...up.reverse()];
  const now = spill463(t, u0);
  if (now.h >= 0.004) {
    // 턱 위를 지나는 부분 — 물 위쪽 물과 이어진다
    const phi = phi463(t);
    const H = level463(t);
    const xl = -HW + K463.BURY;
    const ue = Math.min(TU - K463.BURY, (H - PU[1] - HW * Math.sin(phi)) / Math.cos(phi));
    const e1 = rotU463(xl, ue, phi);
    pts.push([e1[0], H]);
    if (ue > u0) pts.push(e1);
    pts.push(rotU463(xl, u0, phi));
  }
  return dedupe(pts);
}

/** 흐름 화살표: 관 r 0.015 + 끝 원뿔(r 0.04, 길이 0.10). 지시선 대상에서 빠지게 kind 'arrow' */
export function flowArrow463(points: THREE.Vector3[], color: number, r = 0.015): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0 });
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, r, 8, false), mat);
  g.add(tube);
  const end = curve.getPoint(1);
  const tan = curve.getTangent(1).normalize();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 16), mat);
  cone.position.copy(end).addScaledVector(tan, -0.02);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  g.add(cone);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  g.userData.mm = { kind: 'arrow' };
  return g;
}

/** 점이 위 문짝 몸 안(여유 pad)인가 — 홈(z 0.05~0.35, 로컬 y 0.40 위)은 비어 있다 */
export function inUpper463(x: number, y: number, z: number, phi: number, pad: number): boolean {
  const dx = x - PU[0];
  const dy = y - PU[1];
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  if (Math.abs(lx) >= HW + pad || ly <= -LU - pad || ly >= TU + pad) return false;
  if (ly > 0.4 && z > 0.05 - pad && z < 0.35 + pad) return false;
  return true;
}

/** 점이 아래 문짝 몸 안(여유 pad)인가 */
export function inLower463(x: number, y: number, psi: number, pad: number): boolean {
  const dx = x - PL[0];
  const dy = y - PL[1];
  const c = Math.cos(psi);
  const s = Math.sin(psi);
  const lx = dx * c + dy * s;
  const ly = -dx * s + dy * c;
  return Math.abs(lx) < HW + pad && ly > -LL - pad && ly < TL + pad;
}

export { DEG as DEG463 };
