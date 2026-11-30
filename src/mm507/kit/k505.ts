// 505 내접·외접 유성 기어 전용 키트 — 결정적 상태 state505(t), 홈 다섯 고리 윤곽, 양끝 홈 표시 막대 윤곽
// 설계표 docs/mm507-sheets/505.md 「구동」「부품과 치수」 그대로
import * as THREE from 'three';
import { involuteOutline } from '../../models/parts/gears';
import { pathFrom, type V2 } from '../../models/parts/geom';

const TAU = Math.PI * 2;

/** 0~1 로 자른 뒤 가속·등속·감속 (a = 0.1) */
export function ramp505(u: number): number {
  const x = Math.min(1, Math.max(0, u));
  const a = 0.1;
  const v = 1 / (1 - a);
  if (x < a) return (v * x * x) / (2 * a);
  if (x > 1 - a) return 1 - (v * (1 - x) * (1 - x)) / (2 * a);
  return v * (x - a / 2);
}

export function ss505(u: number): number {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
}

export interface State505 {
  /** 한 주기(22 초) 안의 시각 */
  q: number;
  p1: number;
  p2: number;
  phi: number;
  alpha: number;
  gamma: number;
  s: number;
}

/** 시간 t 만의 함수: 팔 φ, A 각 α, C 각 γ, 고정쇠 s */
export function state505(t: number): State505 {
  const k = Math.floor(t / 22);
  const q = t - 22 * k;
  const p1 = TAU * (k + ramp505(q / 9));
  const p2 = TAU * (k + ramp505((q - 11) / 9));
  const phi = Math.PI / 4 + p1 + p2;
  const alpha = 3.5 * p2;
  const gamma = 1.4 * p1;
  const s = -0.035 + 0.07 * (ss505((q - 9) / 2) - ss505((q - 20) / 2));
  return { q, p1, p2, phi, alpha, gamma, s };
}

/** 고리 C 의 한 면 윤곽: 바깥은 원 r 0.93 에 36° + 72°·j 마다 네모 홈, 구멍은 안쪽 이(40 개) */
export function ringShape505(): THREE.Shape {
  const R = 0.93;
  const half = 0.022;
  const rEdge = Math.sqrt(R * R - half * half); // 0.92974
  const rBot = 0.885;
  const deg = Math.PI / 180;
  const notches: number[] = [];
  for (let j = 0; j < 5; j++) notches.push((36 + 72 * j) * deg);
  const pol = (r: number, lat: number, a: number): V2 => [r * Math.cos(a) - lat * Math.sin(a), r * Math.sin(a) + lat * Math.cos(a)];
  const pts: V2[] = [];
  const step = 1.5 * deg;
  const n = Math.round(360 / 1.5);
  const nearNotch = (a: number): number | null => {
    for (const c of notches) {
      let d = a - c;
      d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
      if (Math.abs(d) < 1.4 * deg) return c;
    }
    return null;
  };
  // 각 순서대로 돌며 원 위 점을 놓고, 홈 가운데에 닿으면 홈 네 점을 넣는다
  const done = new Set<number>();
  for (let i = 0; i < n; i++) {
    const a = i * step;
    const c = nearNotch(a);
    if (c === null) {
      pts.push([R * Math.cos(a), R * Math.sin(a)]);
      continue;
    }
    if (!done.has(c)) {
      done.add(c);
      pts.push(pol(rEdge, -half, c), pol(rBot, -half, c), pol(rBot, half, c), pol(rEdge, half, c));
    }
  }
  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  shape.holes.push(pathFrom(involuteOutline(40, 0.844, 0.754, 0)));
  return shape;
}

/** 표시 막대 윤곽(반시계 20 점, 양끝의 홈이 바깥쪽으로 열림) */
export function pointerShape505(): THREE.Shape {
  const pts: V2[] = [
    [-1.0, -0.025], [1.0, -0.025], [1.0, -0.06], [1.08, -0.06], [1.08, -0.022],
    [1.035, -0.022], [1.035, 0.022], [1.08, 0.022], [1.08, 0.06], [1.0, 0.06],
    [1.0, 0.025], [-1.0, 0.025], [-1.0, 0.06], [-1.08, 0.06], [-1.08, 0.022],
    [-1.035, 0.022], [-1.035, -0.022], [-1.08, -0.022], [-1.08, -0.06], [-1.0, -0.06],
  ];
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}
