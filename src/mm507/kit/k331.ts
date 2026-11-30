// 331 홈 십자머리 기관 전용 키트 — 상수·닫힌 식 운동(state331)·십자머리 윤곽·홈 있는 기둥.
// 설계표 docs/mm507-sheets/331.md 의 치수 그대로.
import * as THREE from 'three';
import { mesh, merge, roundedRect, shapeFrom, type V2 } from '../../models/parts/geom';

export const K331 = {
  /** 크랭크 축 중심(세계) */
  C: [0, 1.95] as V2,
  R: 0.25,
  PERIOD: 4,
  SLOT_HW: 0.37,
  SLOT_HH: 0.085,
  BLOCK_HW: 0.1,
  BLOCK_HH: 0.083,
  PILLAR_IN: 0.45,
  ROD_LEN: 0.91
} as const;

export interface State331 {
  theta: number;
  W: V2;
  Yc: number;
  pistonTop: number;
}

/** t 에서의 모든 자세 — 크랭크 각만 시간으로, 나머지는 닫힌 식(스카치 요크) */
export function state331(t: number): State331 {
  const theta = Math.PI + (2 * Math.PI * t) / K331.PERIOD;
  const W: V2 = [K331.R * Math.cos(theta), K331.C[1] + K331.R * Math.sin(theta)];
  return { theta, W, Yc: W[1], pistonTop: W[1] - 1.08 };
}

/** 십자머리 윤곽(로컬, 원점 = 홈 가운데): 바깥 + 아래 타원호 아치 + 가로 홈 구멍 */
export function crossHead331(): THREE.Shape {
  const pts: V2[] = [[-0.496, 0.16], [0.496, 0.16], [0.496, -0.33], [0.36, -0.33]];
  for (let d = 10; d < 180; d += 10) {
    const p = (d * Math.PI) / 180;
    pts.push([0.36 * Math.cos(p), -0.33 + 0.16 * Math.sin(p)]);
  }
  pts.push([-0.36, -0.33], [-0.496, -0.33]);
  const s = shapeFrom(pts);
  (s as THREE.Shape & { userData?: unknown }).userData = { outline: pts };
  s.holes.push(roundedRect(-K331.SLOT_HW, -K331.SLOT_HH, K331.SLOT_HW, K331.SLOT_HH, 0.01));
  return s;
}

/** 홈 있는 기둥(오른쪽 기준, side −1 이면 x 거울): 뒷벽·앞 볼·뒤 볼·머리를 한 메시로 */
export function pillar331(side: 1 | -1, mat: THREE.Material): THREE.Mesh {
  const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
    new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(side * (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const m = mesh(
    merge([
      b(0.5, 0.575, 0.18, 2.63, -0.165, 0.16),
      b(0.45, 0.5, 0.18, 2.63, 0.124, 0.16),
      b(0.45, 0.5, 0.18, 2.63, -0.165, -0.004),
      b(0.43, 0.595, 2.58, 2.63, -0.165, 0.16)
    ]),
    mat
  );
  m.name = side === 1 ? 'pillarR' : 'pillarL';
  return m;
}
