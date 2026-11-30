// 332 선박용 측면 레버 평행 운동 — 전용 키트 (설계표 docs/mm507-sheets/332.md)
import * as THREE from 'three';
import { circleIntersect } from './misc';
import { circlePath, merge, mesh } from '../../models/parts/geom';
import { glow } from '../../models/materials';

export type V2 = [number, number];

export const K332 = {
  A: [-0.98, 0.64] as V2,
  F: [1.608, 2.335] as V2,
  AP1: 0.893,
  AP2: 1.8,
  C_LEN: 1.695,
  B_LEN: 1.695,
  L: 2.24,
  X0: 0.82,
  PHI_A: 0.15708,
  PERIOD: 6
} as const;

/** 두 원 교점 중 near 에 가까운 것 */
export function circleCross332(c1: V2, r1: number, c2: V2, r2: number, near: V2): V2 {
  const a = circleIntersect(c1, r1, c2, r2, true);
  const b = circleIntersect(c1, r1, c2, r2, false);
  if (!a && !b) return near;
  if (!a) return b!;
  if (!b) return a;
  const da = Math.hypot(a[0] - near[0], a[1] - near[1]);
  const db = Math.hypot(b[0] - near[0], b[1] - near[1]);
  return da <= db ? a : b;
}

export interface State332 {
  phi: number;
  P1: V2;
  P2: V2;
  C: V2;
  D: V2;
  E: V2;
  u: V2;
  delta: number;
}

/** t 에서의 모든 링크 자세 (닫힌 식, 누적 없음) */
export function state332(t: number): State332 {
  const { A, F, AP1, AP2, C_LEN, B_LEN, L, X0, PHI_A, PERIOD } = K332;
  const phi = PHI_A * Math.sin((2 * Math.PI * t) / PERIOD);
  const e: V2 = [Math.cos(phi), Math.sin(phi)];
  const P1: V2 = [A[0] + AP1 * e[0], A[1] + AP1 * e[1]];
  const P2: V2 = [A[0] + AP2 * e[0], A[1] + AP2 * e[1]];
  const C = circleCross332(P1, C_LEN, F, B_LEN, [-0.087, 2.335]);
  const u: V2 = [(C[0] - P1[0]) / C_LEN, (C[1] - P1[1]) / C_LEN];
  const D: V2 = [P1[0] + L * u[0], P1[1] + L * u[1]];
  const E: V2 = [P2[0] + L * u[0], P2[1] + L * u[1]];
  return { phi, P1, P2, C, D, E, u, delta: E[0] - X0 };
}

/** 납작 막대 윤곽 — 원점에서 +y 로 len. 길이 방향 holes(y 목록) 자리마다 눈(반지름 eyeR)과 구멍(0.027), 몸 반폭 halfW */
export function flatLink332(len: number, halfW: number, eyeR: number, holes: number[], holeR = 0.027): THREE.Shape {
  const ys = [...holes].sort((p, q) => p - q);
  const th0 = Math.acos(halfW / eyeR);
  const arc = (yc: number, a0: number, a1: number, out: V2[]): void => {
    const n = Math.max(6, Math.ceil((Math.abs(a1 - a0) / Math.PI) * 24));
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      out.push([eyeR * Math.cos(a), yc + eyeR * Math.sin(a)]);
    }
  };
  const pts: V2[] = [];
  ys.forEach((yc, i) => {
    arc(yc, i === 0 ? -Math.PI / 2 : -th0, i === ys.length - 1 ? Math.PI / 2 : th0, pts);
  });
  for (let i = ys.length - 1; i >= 0; i--) {
    arc(ys[i]!, i === ys.length - 1 ? Math.PI / 2 : Math.PI - th0, i === 0 ? Math.PI * 1.5 : Math.PI + th0, pts);
  }
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  for (const y of ys) s.holes.push(circlePath(0, y, holeR));
  void len;
  return s;
}

/** 측면 레버 윤곽(원점 A, +x 가 P2 쪽): 다각형 + 보스 원 + 끝 원의 합집합, 구멍 셋 */
export function leverShape332(): THREE.Shape {
  const poly = (x: number): number => (x < 0 ? 0.2 + (0.04 * (x + 0.6)) / 0.6 : 0.24 - (0.12 * x) / 1.8);
  const h = (x: number): number => {
    let v = poly(x);
    const c0 = 0.28 * 0.28 - x * x;
    if (c0 > 0) v = Math.max(v, Math.sqrt(c0));
    const c1 = 0.14 * 0.14 - (x - 1.8) * (x - 1.8);
    if (c1 > 0) v = Math.max(v, Math.sqrt(c1));
    return v;
  };
  const xs: number[] = [];
  for (let x = -0.6; x < 1.8 - 1e-9; x += 0.01) xs.push(x);
  xs.push(1.8);
  const s = new THREE.Shape();
  s.moveTo(-0.6, -h(-0.6));
  for (const x of xs.slice(1)) s.lineTo(x, -h(x));
  for (let i = 1; i <= 24; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / 24;
    s.lineTo(1.8 + 0.14 * Math.cos(a), 0.14 * Math.sin(a));
  }
  for (const x of [...xs].reverse()) s.lineTo(x, h(x));
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.062), circlePath(K332.AP1, 0, 0.027), circlePath(1.8, 0, 0.027));
  return s;
}

/** z 방향 원통 핀: 몸 반지름 r(z0~z1), 앞 머리(hz0~hz1, 반지름 0.04), 선택 뒤 머리 */
export function pin332(z0: number, z1: number, headZ1: number, rear?: [number, number], r = 0.025): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cyl = (rad: number, a: number, b: number): THREE.BufferGeometry => {
    const g = new THREE.CylinderGeometry(rad, rad, b - a, 28).rotateX(Math.PI / 2);
    g.translate(0, 0, (a + b) / 2);
    return g;
  };
  parts.push(cyl(r, z0, z1 + 0.001), cyl(0.04, z1, headZ1));
  if (rear) parts.push(cyl(0.04, rear[0], rear[1]));
  return merge(parts);
}

/** 왕복 쌍화살(위로 향한 화살 하나 = 몸통 + 머리). 원점 = 화살 가운데 */
export function arrowUp332(len = 0.24): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0xd8362f);
  const shaft = mesh(new THREE.CylinderGeometry(0.012, 0.012, len * 0.6, 12), mat);
  shaft.position.y = -len * 0.2;
  const head = mesh(new THREE.ConeGeometry(0.036, len * 0.4, 16), mat);
  head.position.y = len * 0.3;
  g.add(shaft, head);
  return g;
}
