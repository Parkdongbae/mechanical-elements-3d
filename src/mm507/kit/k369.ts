// 369 사이클로이드 면 진자 전용 키트 — 상수·닫힌 식(state369)·사이클로이드 볼·진자 줄 점·추의 길 점선
// 설계표 docs/mm507-sheets/369.md 의 치수·식 그대로. 기구 면 z = 0, 매단 점 O = (0, 3.00).
import * as THREE from 'three';
import { brass, paint } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';

export const K369 = {
  A: 0.6, // 굴림원 반지름
  O: [0, 3.0] as V2,
  ROPE_R: 0.008,
  CHEEK_T: 0.05,
  BOB_R: 0.1,
  T0: 3.0,
  A1: 1.697056,
  A2: 0.820848,
  PERIOD: 24
};

const DEG = Math.PI / 180;
const a = K369.A;
const O = K369.O;

/** 볼 줄 가운데선 P(τ) (오른쪽) */
export function cycP369(tau: number): V2 {
  return [a * (tau - Math.sin(tau)), O[1] - a * (1 - Math.cos(tau))];
}
/** 추의 길 Q(τ) (오른쪽) */
export function cycQ369(tau: number): V2 {
  return [a * (tau + Math.sin(tau)), O[1] - a * (3 + Math.cos(tau))];
}
/** 접선 방향 T(τ) */
export function cycT369(tau: number): V2 {
  return [Math.sin(tau / 2), -Math.cos(tau / 2)];
}
/** 바깥(위) 법선 N(τ) */
export function cycN369(tau: number): V2 {
  return [Math.cos(tau / 2), Math.sin(tau / 2)];
}

export interface State369 {
  A: number;
  s: number;
  tau: number;
  contact: V2;
  bob: V2;
  wrapLen: number;
  big: boolean;
}

const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** t(초) → 자세. s = A·cos(2πt/T0), τ = 2·asin(s/4a) */
export function state369(t: number): State369 {
  const u = ((t % K369.PERIOD) + K369.PERIOD) % K369.PERIOD;
  let A: number;
  if (u < 9) A = K369.A1;
  else if (u < 12) A = K369.A1 + (K369.A2 - K369.A1) * ss((u - 9) / 3);
  else if (u < 21) A = K369.A2;
  else A = K369.A2 + (K369.A1 - K369.A2) * ss((u - 21) / 3);
  const s = A * Math.cos((2 * Math.PI * u) / K369.T0);
  const tau = 2 * Math.asin(Math.max(-1, Math.min(1, s / (4 * a))));
  const sg = tau < 0 ? -1 : 1;
  const at = Math.abs(tau);
  const P = cycP369(at);
  const Q = cycQ369(at);
  return {
    A,
    s,
    tau,
    contact: [sg * P[0], P[1]],
    bob: [sg * Q[0], Q[1]],
    wrapLen: 4 * a * (1 - Math.cos(at / 2)),
    big: A > 1.25
  };
}

/** 볼(고정) — 면 F 를 앞으로, 뒤 B 를 거꾸로 이은 닫힌 xy 윤곽을 z −0.06 ~ 0.06 으로 밀어냄 */
export function cheek369(side: 1 | -1): THREE.Mesh {
  const n = 90; // 2° 걸음
  const front: V2[] = [];
  const back: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const tau = i * 2 * DEG;
    const P = cycP369(tau);
    const N = cycN369(tau);
    front.push([side * (P[0] + K369.ROPE_R * N[0]), P[1] + K369.ROPE_R * N[1]]);
    back.push([side * (P[0] + (K369.ROPE_R + K369.CHEEK_T) * N[0]), P[1] + (K369.ROPE_R + K369.CHEEK_T) * N[1]]);
  }
  const geo = extrude(shapeFrom([...front, ...back.reverse()]), 0.12);
  const m = mesh(geo, brass());
  m.name = side > 0 ? 'cheekR' : 'cheekL';
  return m;
}

/** 진자 줄 점: O 에서 볼 가운데선 P(σ) (감긴 부분) + 곧은 끝 E = Q − 0.10·T (추 겉면) */
export function cordPoints369(tau: number): THREE.Vector3[] {
  const sg = tau < 0 ? -1 : 1;
  const at = Math.abs(tau);
  const pts: THREE.Vector3[] = [];
  const step = 2 * DEG;
  const n = Math.floor(at / step);
  for (let i = 0; i <= n; i++) {
    const P = cycP369(i * step);
    pts.push(new THREE.Vector3(sg * P[0], P[1], 0));
  }
  const Pe = cycP369(at);
  if (at - n * step > 1e-6) pts.push(new THREE.Vector3(sg * Pe[0], Pe[1], 0));
  const Q = cycQ369(at);
  const T = cycT369(at);
  pts.push(new THREE.Vector3(sg * (Q[0] - K369.BOB_R * T[0]), Q[1] - K369.BOB_R * T[1], 0));
  return pts;
}

/** 추의 길 점선 — Q(τ), τ −100° … 100° 2.5° 걸음, 하나 건너 하나 짧은 관 조각, z −0.12 */
export function bobPath369(): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [];
  const pt = (tau: number): THREE.Vector3 => {
    const sg = tau < 0 ? -1 : 1;
    const Q = cycQ369(Math.abs(tau));
    return new THREE.Vector3(sg * Q[0], Q[1], -0.12);
  };
  for (let i = 0; i < 80; i += 2) {
    const p0 = pt((-100 + i * 2.5) * DEG);
    const p1 = pt((-100 + (i + 1) * 2.5) * DEG);
    geos.push(new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 1, 0.006, 6, false));
  }
  const m = mesh(merge(geos), paint(0x2f6fb0));
  m.name = 'bobPath';
  return m;
}
