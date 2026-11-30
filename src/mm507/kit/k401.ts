// 401 브라우넬의 사점 없는 크랭크 — 시간표(닫힌 식)와 미끄럼쇠·소용돌이 스프링·막대·발판 부품. 설계표 docs/mm507-sheets/401.md
import * as THREE from 'three';
import { paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom, stadiumShape } from '../../models/parts/geom';

export type V2 = [number, number];

export const K401 = {
  O: [-0.3, 2.4] as V2, // 플라이휠 축
  RC: 0.24, // 크랭크 반지름(손목까지)
  UMAX: 0.1, // 미끄럼쇠 최대 앞섬
  LR: 1.8, // 연결 막대 길이
  Q: [0.3, 0.8] as V2, // 발판 받침
  AL: 0.7, // 받침에서 발판 왼끝
  AR: 0.9, // 받침에서 발판 오른끝
  PERIOD: 6,
  TS: [-0.26, 0.26] as V2, // 멈추개 나사 접선 위치(바퀴 로컬 y)
  A_IN: -0.866302 // 스프링 안 끝 각(rad)
} as const;

const D2R = Math.PI / 180;
const ss = (x: number): number => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

/** 바퀴 각 φ(도) → 미끄럼쇠 앞섬 u(0 ~ 0.10) */
export function slideU401(phiDeg: number): number {
  const p = ((((phiDeg + 90) % 360) + 360) % 360) - 90; // −90 ~ 270
  if (p < 20) return 0;
  if (p < 65) return K401.UMAX * ss((p - 20) / 45);
  if (p < 80) return K401.UMAX;
  if (p < 140) return K401.UMAX * (1 - ss((p - 80) / 60));
  return 0;
}

export type Phase401 = 'rest' | 'pushed' | 'held' | 'spring';

export interface State401 {
  phi: number; // 도
  u: number;
  wristAngle: number; // 도
  W: V2;
  T: V2;
  eps: number; // 도
  F: V2;
  phase: Phase401;
}

export function state401(t: number): State401 {
  const phi = -90 + (360 / K401.PERIOD) * t;
  const u = slideU401(phi);
  const c = Math.cos(phi * D2R);
  const s = Math.sin(phi * D2R);
  const [ox, oy] = K401.O;
  const W: V2 = [ox + K401.RC * c - u * s, oy + K401.RC * s + u * c];
  const [qx, qy] = K401.Q;
  const dx = W[0] - qx;
  const dy = W[1] - qy;
  const d = Math.hypot(dx, dy);
  const a = (K401.AL * K401.AL - K401.LR * K401.LR + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, K401.AL * K401.AL - a * a));
  const bx = qx + (a * dx) / d;
  const by = qy + (a * dy) / d;
  const s1: V2 = [bx - (h * dy) / d, by + (h * dx) / d];
  const s2: V2 = [bx + (h * dy) / d, by - (h * dx) / d];
  const T = s1[0] < s2[0] ? s1 : s2; // x 가 작은 쪽
  const epsRad = Math.atan2(T[1] - qy, qx - T[0]);
  const F: V2 = [qx + K401.AR * Math.cos(epsRad), qy - K401.AR * Math.sin(epsRad)];
  const p = ((((phi + 90) % 360) + 360) % 360) - 90;
  const phase: Phase401 = p < 20 || p >= 140 ? 'rest' : p < 65 ? 'pushed' : p < 80 ? 'held' : 'spring';
  return { phi, u, wristAngle: phi + Math.atan2(u, K401.RC) / D2R, W, T, eps: epsRad / D2R, F, phase };
}

/** 미끄럼쇠 A — 사다리꼴 판 + 홈 둘(구멍). 메시 원점 = 손목 핀 축(미끄럼쇠 묶음 원점), z 0.00~0.03 */
export function slidePlate401(): THREE.Mesh {
  const shape = shapeFrom([
    [-0.07, -0.4],
    [0.07, -0.46],
    [0.07, 0.46],
    [-0.07, 0.4]
  ]);
  for (const ts of K401.TS) {
    shape.holes.push(stadiumShape(0, ts - 0.1, 0, ts, 0.021));
  }
  const geo = extrude(shape, 0.03, 0.002, 24);
  geo.translate(0, 0, 0.015);
  const m = mesh(geo, paint(0xd9a531));
  m.name = 'slideA';
  return m;
}

/** 소용돌이 스프링 관 — 바퀴 로컬, z 0.042 평면. 안 끝 = 앵커 핀, 바깥 끝 = 고리 핀(0.17, u − 0.20) */
export function spiralSpring401(u: number): THREE.BufferGeometry {
  const ex = 0.17;
  const ey = u - 0.2;
  const rE = Math.hypot(ex, ey);
  const angE = Math.atan2(ey, ex);
  const pts: THREE.Vector3[] = [];
  const N = 120;
  for (let i = 0; i <= N; i++) {
    const tau = i / N;
    const r = 0.08 + (rE - 0.08) * tau;
    const ang = K401.A_IN + (angE - K401.A_IN + 4 * Math.PI) * tau;
    pts.push(new THREE.Vector3(r * Math.cos(ang), r * Math.sin(ang), 0.042));
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  return new THREE.TubeGeometry(curve, 360, 0.006, 8, false);
}

/** 연결 막대 — 로컬 +x 로 길이 LR, 납작 막대 폭 0.05 + 양 끝 눈(반지름 0.045, 구멍 0.026), z 0.06~0.09. 메시 원점 = 위 눈 중심 */
export function pitman401(): THREE.Mesh {
  const L = K401.LR;
  const R = 0.045;
  const hw = 0.025;
  const a = Math.asin(hw / R);
  const pts: V2[] = [];
  const arc = (cx: number, a0: number, a1: number, n: number): void => {
    for (let i = 0; i <= n; i++) {
      const th = a0 + ((a1 - a0) * i) / n;
      pts.push([cx + R * Math.cos(th), R * Math.sin(th)]);
    }
  };
  arc(L, Math.PI + a, 3 * Math.PI - a, 40); // 아래 접점 → 오른쪽 눈 바깥 → 위 접점
  arc(0, a, 2 * Math.PI - a, 40); // 위 접점 → 왼쪽 눈 바깥 → 아래 접점
  const shape = shapeFrom(pts);
  shape.holes.push(circlePath(0, 0, 0.026), circlePath(L, 0, 0.026));
  const geo = extrude(shape, 0.03, 0.003, 24);
  geo.translate(0, 0, 0.075);
  const m = mesh(geo, paint(0xb8c0c8, { metalness: 0.5, roughness: 0.3 }));
  m.name = 'pitman';
  return m;
}

const zCyl = (r: number, z0: number, z1: number, cx = 0, cy = 0): THREE.BufferGeometry => {
  const geo = new THREE.CylinderGeometry(r, r, z1 - z0, 32);
  geo.rotateX(Math.PI / 2);
  geo.translate(cx, cy, (z0 + z1) / 2);
  return geo;
};
export { zCyl as zCyl401 };

/** 발판 묶음(원점 = 받침 Q) — 발판 `treadle`, 발 받침판, 끝 핀 `treadlePin`(원점이 핀 축이 되도록 로컬 (−AL, 0) 에 배치) */
export function treadle401(): THREE.Group {
  const g = new THREE.Group();
  const plank = stadiumShape(-K401.AL, 0, K401.AR, 0, 0.035);
  plank.holes.push(circlePath(-K401.AL, 0, 0.021), circlePath(0, 0, 0.021));
  const pg = extrude(plank, 0.06, 0.002, 24);
  pg.translate(0, 0, 0.01);
  const board = mesh(pg, wood(0xb07a3c));
  board.name = 'treadle';
  const padGeo = new THREE.BoxGeometry(0.3, 0.045, 0.1);
  padGeo.translate(0.81, 0.0525, 0.01);
  const pad = mesh(padGeo, wood(0xd2a060));
  pad.name = 'footPad';
  const pin = mesh(merge([zCyl(0.02, -0.025, 0.09), zCyl(0.035, 0.09, 0.105)]), steel());
  pin.name = 'treadlePin';
  pin.position.set(-K401.AL, 0, 0);
  g.add(board, pad, pin);
  return g;
}
