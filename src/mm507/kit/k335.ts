// 335 고정식 빔 기관 평행 운동 — 전용 키트 (설계표 docs/mm507-sheets/335.md)
import * as THREE from 'three';
import { circlePath, merge, mesh } from '../../models/parts/geom';
import { paint } from '../../models/materials';
import { circleCross332, flatLink332, type V2 } from './k332';

export const K335 = {
  O: [1.3, 2.5] as V2,
  G: [-1.361, 1.92] as V2,
  OE: 1.75,
  OP: 1.056,
  PN: 0.58,
  GN: 1.605,
  MN: 0.694,
  X_LINE: -0.45,
  PSI_A: 0.201358,
  ROD_LEN: 0.99,
  PERIOD: 6
} as const;

export interface State335 {
  psi: number;
  E: V2;
  P: V2;
  N: V2;
  M: V2;
  delta: number;
}

/** t 에서의 모든 링크 자세 (닫힌 식, 누적 없음) */
export function state335(t: number): State335 {
  const { O, G, OE, OP, PN, GN, X_LINE, PSI_A, PERIOD } = K335;
  const psi = PSI_A * Math.sin((2 * Math.PI * t) / PERIOD);
  const e: V2 = [-Math.cos(psi), -Math.sin(psi)];
  const E: V2 = [O[0] + OE * e[0], O[1] + OE * e[1]];
  const P: V2 = [O[0] + OP * e[0], O[1] + OP * e[1]];
  const N = circleCross332(P, PN, G, GN, [0.244, 1.92]);
  const M: V2 = [E[0] + (N[0] - P[0]), E[1] + (N[1] - P[1])];
  return { psi, E, P, N, M, delta: M[0] - X_LINE };
}

/** 빔 윤곽(원점 O, 끝 E 가 (−1.75, 0)): 다각형 + 끝 눈 + 통의 합집합, 구멍 셋 */
export function beam335(): THREE.Shape {
  const poly = (x: number): number => (x < 0 ? 0.09 + (0.15 * (x + 1.75)) / 1.75 : 0.24 - (0.08 * x) / 0.65);
  const h = (x: number): number => {
    let v = poly(x);
    const c = 0.29 * 0.29 - x * x;
    if (c > 0) v = Math.max(v, Math.sqrt(c));
    return v;
  };
  const xs: number[] = [];
  for (let x = -1.75; x < 0.65 - 1e-9; x += 0.01) xs.push(x);
  xs.push(0.65);
  const s = new THREE.Shape();
  s.moveTo(-1.75, -0.09);
  for (const x of xs.slice(1)) s.lineTo(x, -h(x));
  s.lineTo(0.65, h(0.65));
  for (const x of [...xs].reverse().slice(1)) s.lineTo(x, h(x));
  for (let i = 1; i <= 24; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / 24;
    s.lineTo(-1.75 + 0.09 * Math.cos(a), 0.09 * Math.sin(a));
  }
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.062), circlePath(-1.75, 0, 0.027), circlePath(-K335.OP, 0, 0.027));
  return s;
}

/** 납작 막대 윤곽 — 두 눈, 원점에서 +y 로 len(모델이 -90° 돌려 +x 로 놓는다) */
export function flatLink335(len: number, halfW: number, eyeR: number): THREE.Shape {
  return flatLink332(len, halfW, eyeR, [0, len]);
}

/** 빨간 점 표시: 빔 끝 E 의 호(arcMark)·피스톤 점 M 의 곧은 선(lineMark) */
export function dotMarks335(): THREE.Group {
  const g = new THREE.Group();
  const ZD = 0.262;
  const dot = (x: number, y: number): THREE.BufferGeometry => new THREE.SphereGeometry(0.012, 10, 8).translate(x, y, ZD);
  const arc: THREE.BufferGeometry[] = [];
  for (let d = 166; d <= 194; d += 2) {
    const a = (d * Math.PI) / 180;
    arc.push(dot(K335.O[0] + K335.OE * Math.cos(a), K335.O[1] + K335.OE * Math.sin(a)));
  }
  const line: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 15; k++) line.push(dot(K335.X_LINE, 1.5 + 0.06 * k));
  const a = mesh(merge(arc), paint(0xd8362f));
  a.name = 'arcMark';
  const l = mesh(merge(line), paint(0xd8362f));
  l.name = 'lineMark';
  g.add(a, l);
  return g;
}
