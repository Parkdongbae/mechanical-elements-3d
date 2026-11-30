// 350 홈 레버 왕복 운동 전용 키트 — 상수·닫힌 식 운동(state350)·레버 윤곽(홈 둘·축 구멍)·안내 a·기둥 윤곽.
// 설계표 docs/mm507-sheets/350.md 의 치수 그대로. z 축 압출 도우미는 k326 것을 가져다 쓴다.
import * as THREE from 'three';
import { paint } from '../../models/materials';
import { circlePath, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';

export const K350 = {
  /** 위 핀(고정) */
  U: [0.21, 1.9] as V2,
  PIVOT_Y: 1.52,
  LOW_Y: 0.8,
  K: 0.345455,
  P0: -0.194182,
  XL_MID: 0.015,
  XL_AMP: 0.975,
  PERIOD: 8
} as const;

/** 레버 바깥 윤곽 오른쪽 반 33점(레버 로컬, 위에서 아래로) */
export const LEVER350: [number, number][] = [
  [0, 0.65], [0.022, 0.647], [0.042, 0.639], [0.06, 0.625], [0.074, 0.607], [0.082, 0.587], [0.085, 0.565], [0.085, 0.37],
  [0.082, 0.348], [0.074, 0.328], [0.06, 0.31], [0.05, 0.302], [0.05, 0.074], [0.064, 0.064], [0.078, 0.045], [0.087, 0.023],
  [0.09, 0], [0.087, -0.023], [0.078, -0.045], [0.064, -0.064], [0.05, -0.074], [0.05, -0.642], [0.06, -0.65], [0.074, -0.667],
  [0.082, -0.688], [0.085, -0.71], [0.085, -1.07], [0.082, -1.092], [0.074, -1.113], [0.06, -1.13], [0.043, -1.144],
  [0.022, -1.152], [0, -1.155]
];

export interface State350 {
  xL: number;
  xP: number;
  dx: number;
  phi: number;
  sU: number;
  sL: number;
}

/** t 에서의 자세 — 아래 핀 x 만 시간으로, 나머지는 닮은 삼각형 닫힌 식 */
export function state350(t: number): State350 {
  const xL = K350.XL_MID - K350.XL_AMP * Math.cos((2 * Math.PI * t) / K350.PERIOD);
  const xP = K350.U[0] + K350.K * (xL - K350.U[0]);
  const dx = xP - K350.P0;
  const phi = Math.atan2(K350.U[0] - xP, K350.U[1] - K350.PIVOT_Y);
  const sU = Math.hypot(K350.U[0] - xP, K350.U[1] - K350.PIVOT_Y);
  const sL = Math.hypot(xL - xP, K350.PIVOT_Y - K350.LOW_Y);
  return { xL, xP, dx, phi, sU, sL };
}

/** 레버 윤곽(로컬 xy): 오른쪽 반 + 뒤집은 왼쪽 반, 홈 둘(반폭 0.032)·축 구멍 0.032 */
export function lever350(): THREE.Shape {
  const pts: V2[] = LEVER350.map(([x, y]) => [x, y] as V2);
  for (let i = LEVER350.length - 2; i >= 1; i--) pts.push([-LEVER350[i]![0], LEVER350[i]![1]]);
  const s = shapeFrom(pts);
  s.holes.push(stadiumShape(0, 0.37, 0, 0.565, 0.032), stadiumShape(0, -1.07, 0, -0.71, 0.032), circlePath(0, 0, 0.032));
  return s;
}

/** 기둥 윤곽(세계 xy, 막대 묶음 dx 0): 막대 윗면 1.07 에서 1.52 까지, 위는 반지름 0.11 반원 */
export function post350(): THREE.Shape {
  const pts: V2[] = [[-0.304, 1.07], [-0.084, 1.07], [-0.084, 1.52]];
  for (let k = 1; k <= 11; k++) {
    const a = (Math.PI * k) / 12;
    pts.push([-0.194 + 0.11 * Math.cos(a), 1.52 + 0.11 * Math.sin(a)]);
  }
  pts.push([-0.304, 1.52]);
  return shapeFrom(pts);
}

/** 안내 a(가운데 x): 기둥 + 막대 구멍 머리(위·아래·뒤·앞 상자 넷) — 구멍 y 0.928~1.072, z −0.052~0.052 */
export function guide350(x: number, name: string): THREE.Mesh {
  const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
    new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const x0 = x - 0.05;
  const x1 = x + 0.05;
  const m = mesh(
    merge([
      b(x0, x1, 0.18, 0.88, -0.1, 0.06),
      b(x0, x1, 1.072, 1.12, -0.1, 0.06),
      b(x0, x1, 0.88, 0.928, -0.1, 0.06),
      b(x0, x1, 0.928, 1.072, -0.1, -0.052),
      b(x0, x1, 0.928, 1.072, 0.052, 0.06)
    ]),
    paint(0x5b6e7a)
  );
  m.name = name;
  return m;
}
