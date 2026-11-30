// 444 몽골피에의 수격 펌프 전용 키트 — 상수·닫힌 식 운동(관 속 물 빠르기·밸브·공기실 수위·압력)·길 따라가기·판 도우미
// 설계표 docs/mm507-sheets/444.md 의 치수·식 그대로. 모든 값은 시간 t 만의 함수(주기 2 초).
import * as THREE from 'three';
import { circlePath, creased, type V2 } from '../../models/parts/geom';

export const K444 = {
  ZC: 0.2, // 세로 축 부품의 그룹 z
  PERIOD: 2,
  V0: 0.8,
  CYC: 0.857735, // 한 주기에 관을 지나는 거리
  DA: (0.8 * 2.8) / Math.PI, // 가속이 끝날 때까지 거리 0.713014
  CY: 1.55, // 공기실 가운데 y
  RI: 0.478, // 물·공기를 채우는 안쪽 반지름
  AVG: 0.240724 // 공기 부피 평균 기준(압력 1)
};

export type V3 = [number, number, number];

/** 0 ~ 1 로 자른 매끈한 걸음 S(x) = x²(3 − 2x) */
export const smooth444 = (x: number): number => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};

export const frac444 = (x: number): number => x - Math.floor(x);
export const tcOf444 = (t: number): number => ((t % 2) + 2) % 2;

/** 관 속 물기둥 빠르기 v(t) (화살표 방향 +) */
export function v444(t: number): number {
  const tc = tcOf444(t);
  if (tc < 1.4) return 0.8 * Math.sin((Math.PI * tc) / 2.8);
  if (tc < 1.8) return 0.8 * (1 - (tc - 1.4) / 0.4);
  return -0.12 * Math.sin((Math.PI * (tc - 1.8)) / 0.2);
}

/** 관을 지난 거리 D(t) */
export function D444(t: number): number {
  const n = Math.floor(t / 2);
  const tc = t - 2 * n;
  let d: number;
  if (tc < 1.4) d = 0.713014 * (1 - Math.cos((Math.PI * tc) / 2.8));
  else if (tc < 1.8) {
    const s = tc - 1.4;
    d = 0.713014 + 0.8 * (s - (s * s) / 0.8);
  } else d = 0.873014 - 0.0076394 * (1 - Math.cos((Math.PI * (tc - 1.8)) / 0.2));
  return n * K444.CYC + d;
}

/** 오른쪽 버림 밸브 닫힘 정도 kw (0 열림 ~ 1 닫힘) */
export function kw444(t: number): number {
  const tc = tcOf444(t);
  if (tc >= 1.35 && tc < 1.4) return smooth444((tc - 1.35) / 0.05);
  if (tc >= 1.4 && tc < 1.8) return 1;
  if (tc >= 1.8 && tc < 1.86) return 1 - smooth444((tc - 1.8) / 0.06);
  return 0;
}

/** 왼쪽 보냄 밸브 열림 정도 kd (0 닫힘 ~ 1 열림) */
export function kd444(t: number): number {
  const tc = tcOf444(t);
  if (tc >= 1.4 && tc < 1.8) return smooth444((tc - 1.4) / 0.05);
  if (tc >= 1.8 && tc < 1.85) return 1 - smooth444((tc - 1.8) / 0.05);
  return 0;
}

/** 공기실 수위 h(t) */
export function level444(t: number): number {
  const tc = tcOf444(t);
  let inflow: number;
  if (tc < 1.4) inflow = 0;
  else if (tc < 1.8) {
    const s = tc - 1.4;
    inflow = 0.8 * (s - (s * s) / 0.8);
  } else inflow = 0.16;
  return 1.58 + inflow - 0.08 * tc;
}

/** 공기 부피 A(h) */
export function airVol444(h: number): number {
  const c = 2.03 - h;
  return (Math.PI * c * c * (1.44 - c)) / 3;
}

/** 공기 압력(평균 1) */
export const press444 = (t: number): number => K444.AVG / airVol444(level444(t));
/** 물줄기 높이 H */
export const jetH444 = (t: number): number => 0.55 * press444(t);

/** 흐름 관 안 길(총 2.954159) 위의 점 — d 는 길 거리 */
export const PIPE_LEN444 = 1.41 + (Math.PI / 2) * 0.2 + 1.23;
export function pipePos444(d: number): [number, number] {
  const a = 1.41;
  const b = a + (Math.PI / 2) * 0.2;
  if (d <= a) return [-1.35, 2.03 - d];
  if (d <= b) {
    const phi = Math.PI + (d - a) / 0.2;
    return [-1.15 + 0.2 * Math.cos(phi), 0.62 + 0.2 * Math.sin(phi)];
  }
  return [-1.15 + (d - b), 0.42];
}

/** 꺾은선 길 — 호장 비율 f(0 ~ 1)의 점 */
export interface Poly444 {
  len: number;
  at(f: number, out: THREE.Vector3): THREE.Vector3;
}
export function poly444(pts: V3[]): Poly444 {
  const cum: number[] = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const len = cum[cum.length - 1]!;
  return {
    len,
    at(f, out) {
      const s = Math.max(0, Math.min(1, f)) * len;
      let i = 1;
      while (i < cum.length - 1 && cum[i]! < s) i++;
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const seg = cum[i]! - cum[i - 1]!;
      const u = seg > 0 ? (s - cum[i - 1]!) / seg : 0;
      return out.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
    }
  };
}

/** 버리는 물 길(z 는 0.20 에서 ±값) — 값 부호 σ 는 쓰는 쪽에서 */
export const WASTE_PATH444: V3[] = [
  [0.08, 0.42, 0.04],
  [0.7, 0.42, 0.103],
  [0.78, 0.43, 0.103],
  [0.78, 0.54, 0.103],
  [0.78, 0.54, 0.04],
  [0.78, 0.66, 0.04],
  [0.78, 0.8, 0.08],
  [0.78, 0.92, 0.11]
];
/** 보내는 물 길(z 도 0.20 에서 ±값) */
export const DELIVER_PATH444: V3[] = [
  [0.08, 0.42, 0.044],
  [0.3, 0.42, 0.044],
  [0.3, 0.665, 0.044],
  [0.3, 0.665, 0.105],
  [0.3, 1.06, 0.105],
  [0.3, 1.16, 0.14],
  [0.3, 1.36, 0.22]
];

// ───────────── 지오메트리 도우미 ─────────────

/** 상자: 각 축의 최소·최대 */
export function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 세로 원기둥(축 = (cx, ·, cz)) */
export function cylY(r: number, y0: number, y1: number, cx = 0, cz = 0, segs = 48): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, segs);
  g.translate(cx, (y0 + y1) / 2, cz);
  return g;
}

/** 가로(x 방향) 원기둥 */
export function cylX(r: number, x0: number, x1: number, y: number, z: number, segs = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, segs);
  g.rotateZ(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, z);
  return g;
}

/** 수평 판(구멍 가능): x0~x1, z0~z1, y0~y1. holes = [cx, cz, r] */
export function plateXZ(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, holes: [number, number, number][] = []): THREE.BufferGeometry {
  const pts: V2[] = [
    [x0, -z1],
    [x1, -z1],
    [x1, -z0],
    [x0, -z0]
  ];
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  for (const [cx, cz, r] of holes) s.holes.push(circlePath(cx, -cz, r));
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 32 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return creased(g, 34);
}

/** 세로 판(x 방향 두께, 구멍 가능): x0~x1, z0~z1, y0~y1. holes = [cz, cy, r] */
export function wallYZ(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, holes: [number, number, number][] = []): THREE.BufferGeometry {
  const s = new THREE.Shape();
  [
    [z0, y0],
    [z1, y0],
    [z1, y1],
    [z0, y1]
  ].forEach(([a, b], i) => (i === 0 ? s.moveTo(a!, b!) : s.lineTo(a!, b!)));
  s.closePath();
  for (const [cz, cy, r] of holes) s.holes.push(circlePath(cz, cy, r));
  const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false, curveSegments: 32 });
  g.rotateY(-Math.PI / 2);
  g.translate(x1, 0, 0);
  return creased(g, 34);
}

/** 다각형(x, y)을 z0 ~ z1 로 압출 */
export function polyZ(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, z0);
  return g;
}

/** 공기실 안(반지름 RI 의 공)을 높이 yb ~ yt 까지 채우는 회전체 — 물·공기 모양 */
export function fillGeo444(yb: number, yt: number, segs = 48): THREE.BufferGeometry {
  const n = 16;
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, yb)];
  for (let i = 0; i <= n; i++) {
    const y = yb + ((yt - yb) * i) / n;
    const dy = y - K444.CY;
    pts.push(new THREE.Vector2(Math.sqrt(Math.max(0, K444.RI * K444.RI - dy * dy)), y));
  }
  pts.push(new THREE.Vector2(0, yt));
  return new THREE.LatheGeometry(pts, segs);
}
