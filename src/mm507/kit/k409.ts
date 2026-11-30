// 409 비례 컴퍼스 전용 키트 — 상수(K409)·닫힌 식 운동(state409)·홈 뚫린 다리(leg409)·바늘(needle409).
// 설계표 docs/mm507-sheets/409.md 의 치수 그대로.
import * as THREE from 'three';
import { paint, steel } from '../../models/materials';
import { extrude, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { ss } from './k322';

export const K409 = {
  L: 2.2, // 다리 길이(바늘 끝 사이)
  M: 0.45, // 주어진 길이(짧은 끝 사이)
  XS: -1.05, // 짧은 끝 세로선 x
  Z0: 0.25, // 가운데 선 z
  SLOT: [0.5, 1.15] as [number, number], // 홈 s 범위
  SLOT_HW: 0.015, // 홈 반폭
  TICKS: [
    [1, 1.1],
    [1.25, 0.9778],
    [1.5, 0.88],
    [1.75, 0.8],
    [2, 0.7333]
  ] as [number, number][], // [비 r, 눈금 s]
  PERIOD: 12
} as const;

export interface State409 {
  r: number; // 비
  b: number; // 축→짧은 끝
  a: number; // 축→긴 끝
  alpha: number; // 반 벌림각(rad)
  O: V2; // 축 (x, z)
  LA: V2; // 긴 끝 A (x, z)
  LB: V2; // 긴 끝 B (x, z)
  longGap: number; // 긴 끝 벌림 = 0.45·r
  copies: number; // 남긴 옮긴 선 수
  fade: number; // 옮긴 선 불투명도(u 11~12 에 1→0)
}

/** 구동 표의 비 r(u) */
function ratio409(u: number): number {
  if (u < 2) return 1;
  if (u < 3.5) return 1 + 0.5 * ss((u - 2) / 1.5);
  if (u < 5) return 1.5;
  if (u < 6.5) return 1.5 + 0.5 * ss((u - 5) / 1.5);
  if (u < 8) return 2;
  if (u < 10) return 2 - ss((u - 8) / 2);
  return 1;
}

/** t 에서의 자세 — 닫힌 식(설계표 동작 절) */
export function state409(t: number): State409 {
  const u = ((t % K409.PERIOD) + K409.PERIOD) % K409.PERIOD;
  const r = ratio409(u);
  const b = K409.L / (1 + r);
  const a = K409.L - b;
  const alpha = Math.asin(K409.M / 2 / b);
  const ca = Math.cos(alpha);
  const sa = Math.sin(alpha);
  const O: V2 = [K409.XS + b * ca, K409.Z0];
  const LA: V2 = [K409.XS + K409.L * ca, K409.Z0 + a * sa];
  const LB: V2 = [K409.XS + K409.L * ca, K409.Z0 - a * sa];
  return {
    r,
    b,
    a,
    alpha,
    O,
    LA,
    LB,
    longGap: 2 * a * sa,
    copies: u < 0.3 ? 0 : u < 3.8 ? 1 : u < 6.8 ? 2 : 3,
    fade: u < 11 ? 1 : 1 - ss((u - 11) / 1)
  };
}

/** 홈 뚫린 다리(로컬 xz = (s, w), 두께 0.03 은 y 0 가운데) */
export function leg409(color: number): THREE.Mesh {
  const pts: V2[] = [
    [0, 0],
    [0.3, 0.05],
    [1.9, 0.05],
    [2.2, 0],
    [1.9, -0.05],
    [0.3, -0.05]
  ];
  const shape = shapeFrom(pts.map(([s, w]) => [s, -w] as V2));
  // 둥근 끝 홈(반원 각 12 걸음) — 구멍
  const slot = new THREE.Path();
  const [s0, s1] = K409.SLOT;
  slot.absarc(s1, 0, K409.SLOT_HW, -Math.PI / 2, Math.PI / 2, false);
  slot.absarc(s0, 0, K409.SLOT_HW, Math.PI / 2, Math.PI * 1.5, false);
  slot.closePath();
  shape.holes.push(slot);
  const geo = extrude(shape, 0.03, 0.002, 12);
  geo.rotateX(-Math.PI / 2);
  return mesh(geo, paint(color));
}

/** 바늘 — 꼭짓점이 원점(바늘 끝)인 아래 향 원뿔, +y 로 높이 h */
export function needle409(h: number, r: number): THREE.Mesh {
  const geo = new THREE.ConeGeometry(r, h, 16);
  geo.rotateX(Math.PI);
  geo.translate(0, h / 2, 0);
  return mesh(geo, steel());
}
