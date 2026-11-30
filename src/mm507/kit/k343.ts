// 343 직립 기관 평행 운동 전용 키트 — 상수·닫힌 식 운동(state343)·막대 윤곽·받침 윤곽·핀·플라이휠.
// 설계표 docs/mm507-sheets/343.md 의 치수 그대로.
import * as THREE from 'three';
import { castIron, steel, paint } from '../../models/materials';
import { circlePath, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { zHex, zRod, zTube } from './k326';

export const K343 = {
  /** 크랭크 축 중심 */
  C: [0, 2.72] as V2,
  CRANK_R: 0.22,
  ROD_L: 1.2,
  /** 반지름 막대 고정 핀 (왼쪽 위, 오른쪽 아래) */
  LP: [-0.68, 1.82] as V2,
  RP: [0.68, 1.22] as V2,
  ARM: 0.68,
  LINK: 0.6,
  ZC: 0.15,
  PERIOD: 6
} as const;

export interface State343 {
  theta: number;
  P: V2;
  M: V2;
  E1: V2;
  E2: V2;
  beta: number;
  g: number;
  aL: number;
  aR: number;
  /** 오른쪽(아래) 반지름 막대 길이 오차 |E2 − Rp| − 0.68 */
  err: number;
}

/** t 에서의 모든 자세 — 크랭크 각만 시간으로, 나머지는 닫힌 식 */
export function state343(t: number): State343 {
  const theta = (2 * Math.PI * t) / K343.PERIOD;
  const P: V2 = [K343.CRANK_R * Math.cos(theta), K343.C[1] + K343.CRANK_R * Math.sin(theta)];
  const M: V2 = [0, P[1] - Math.sqrt(K343.ROD_L * K343.ROD_L - P[0] * P[0])];
  const [lx, ly] = K343.LP;
  const wx = M[0] - lx;
  const wy = M[1] - ly;
  const d = Math.hypot(wx, wy);
  const half = K343.LINK / 2;
  const a = (K343.ARM * K343.ARM - half * half + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, K343.ARM * K343.ARM - a * a));
  const mx = lx + (a * wx) / d;
  const my = ly + (a * wy) / d;
  const E1: V2 = [mx + (h * -wy) / d, my + (h * wx) / d];
  const E2: V2 = [2 * M[0] - E1[0], 2 * M[1] - E1[1]];
  const beta = Math.atan2(M[1] - P[1], M[0] - P[0]);
  const g = Math.atan2(E1[1] - E2[1], E1[0] - E2[0]);
  const aL = Math.atan2(E1[1] - ly, E1[0] - lx);
  const aR = Math.atan2(E2[1] - K343.RP[1], E2[0] - K343.RP[0]);
  const err = Math.hypot(E2[0] - K343.RP[0], E2[1] - K343.RP[1]) - K343.ARM;
  return { theta, P, M, E1, E2, beta, g, aL, aR, err };
}

/** 납작 막대 윤곽: 원점 (0,0) → (L,0), 스타디움(반폭 w) + 눈 원 + 구멍 0.032 둘(눈 자리 목록 xs) */
export function link343(L: number, w: number, eye: number, xs: number[] = [0, L]): THREE.Shape {
  const s = stadiumShape(0, 0, L, 0, w);
  void eye; // 눈 원(반지름 eye)은 반폭 w 보다 작아 스타디움 안에 들어 윤곽이 같다
  for (const x of xs) s.holes.push(circlePath(x, 0, 0.032));
  return s;
}

/** 받침 윤곽(세계 xy): 반지름 막대 고정 핀 둘레 반원 받침 + 구멍 0.032. 기둥 쪽 0.02 가 기둥 속에 박힘 */
export function bracket343(side: 'L' | 'R'): THREE.Shape {
  const arc = (c: V2, a0: number, a1: number): V2[] => {
    const pts: V2[] = [];
    const n = Math.round(Math.abs(a1 - a0) / 15);
    for (let k = 0; k <= n; k++) {
      const a = ((a0 + ((a1 - a0) * k) / n) * Math.PI) / 180;
      pts.push([c[0] + 0.07 * Math.cos(a), c[1] + 0.07 * Math.sin(a)]);
    }
    return pts;
  };
  let s: THREE.Shape;
  let c: V2;
  if (side === 'L') {
    c = K343.LP;
    s = shapeFrom([[-0.8, 1.75], ...arc(c, -90, 90), [-0.8, 1.89]]);
  } else {
    c = K343.RP;
    s = shapeFrom([[0.8, 1.15], ...arc(c, 270, 90), [0.8, 1.29]]);
  }
  s.holes.push(circlePath(c[0], c[1], 0.032));
  return s;
}

/** 축 받침 윤곽: 사각 + 위 반원(반지름 0.16, 원점 C) + 축 구멍 0.052 */
export function pedestal343(): THREE.Shape {
  const [cx, cy] = K343.C;
  const pts: V2[] = [[-0.16, 2.59], [0.16, 2.59]];
  for (let k = 0; k <= 12; k++) {
    const a = (k * 15 * Math.PI) / 180;
    pts.push([cx + 0.16 * Math.cos(a), cy + 0.16 * Math.sin(a)]);
  }
  const s = shapeFrom(pts);
  s.holes.push(circlePath(cx, cy, 0.052));
  return s;
}

/**
 * 핀 한 개(원점 = 핀 축 (x, y), z 는 세계 그대로): 몸 반지름 0.03 z0~z1, 받침 고리(바깥 0.05, 깊이 spacer[0]~spacer[1]),
 * 앞 너트 z1−0.025~z1. 한 메시(steel).
 */
export function pin343(z0: number, z1: number, spacer?: [number, number]): THREE.Group {
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [zRod(0.03, z0, z1, 0, 0.003, 28), zHex(0.06, z1 - 0.025, z1, 0.03)];
  if (spacer) {
    parts.push(zTube(0.03, 0.05, spacer[0], spacer[1], 0, 40));
  }
  g.add(mesh(merge(parts), steel()));
  return g;
}

/** 크랭크 로컬 좌표 플라이휠: 테(flywheel)·바퀴살 4(flywheelSpokes)·통(flywheelHub)·앞면 노란 표시 */
export function flywheel343(): THREE.Group {
  const g = new THREE.Group();
  const rim = mesh(zTube(0.47, 0.55, -0.24, -0.16, 0.008, 96), castIron());
  rim.name = 'flywheel';
  const mark = mesh(new THREE.BoxGeometry(0.08, 0.03, 0.006), paint(0xf2b619));
  mark.name = 'flywheelMark';
  mark.position.set(0.51, 0, -0.157);
  rim.add(mark);
  const spokes: THREE.BufferGeometry[] = [];
  for (const deg of [45, 135, 225, 315]) {
    const b = new THREE.BoxGeometry(0.36, 0.06, 0.04); // r 0.11~0.47, z −0.22~−0.18
    b.translate(0.29, 0, -0.2);
    b.rotateZ((deg * Math.PI) / 180);
    spokes.push(b);
  }
  const spokeMesh = mesh(merge(spokes), castIron());
  spokeMesh.name = 'flywheelSpokes';
  const hub = mesh(zTube(0.05, 0.11, -0.26, -0.1, 0, 48), castIron());
  hub.name = 'flywheelHub';
  g.add(rim, spokeMesh, hub);
  return g;
}
