// 406 포물선 그리는 장치 전용 키트 — 상수·닫힌 식 운동(state406)·포물선 식·직각자 그룹·자취 띠
// 설계표 docs/mm507-sheets/406.md 의 식·치수 그대로
import * as THREE from 'three';
import { brass, paint } from '../../models/materials';
import { extrude, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { markAnchor } from './mm';

export const K406 = {
  ZD: -0.12,
  F: [0, 0.18] as [number, number],
  FOCAL: 0.15,
  HALF_BASE: 0.6245,
  BASE_Z: 0.68,
  ANCHOR_Z: 0.735,
  THREAD: 0.855,
  OFF: 0.008,
  LIFT: 0.08,
  PEN_UP: 0.2,
  PERIOD: 18,
  XM: 0.045
} as const;
const K = K406;

const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** 포물선 z(x) = 0.03 + x²/0.6 */
export function parabolaZ406(x: number): number {
  return 0.03 + (x * x) / 0.6;
}

export interface State406 {
  xe: number;
  e: number;
  phi: number;
  lift: number;
  pen: number;
  zP: number;
  EP: number;
  PF: number;
  drawing: boolean;
}

/** t 에서의 자세 — 닫힌 식(구동 표, 주기 18 s) */
export function state406(t: number): State406 {
  const P = K.PERIOD;
  const u = ((t % P) + P) % P;
  const H = K.HALF_BASE;
  const M = K.XM;
  const span = H - M; // 0.5795
  let xe = -H;
  let off = -K.OFF; // e = xe + off
  let phi = 0;
  let lift = 0;
  let pen = 0;
  if (u < 1) {
    // 왼쪽 끝에서 쉼
  } else if (u < 6) xe = -H + span * ss((u - 1) / 5);
  else if (u < 6.5) {
    xe = -M;
    pen = K.PEN_UP * ss((u - 6) / 0.5);
  } else if (u < 7) {
    xe = -M;
    lift = K.LIFT * ss((u - 6.5) / 0.5);
    pen = K.PEN_UP;
  } else if (u < 8) {
    xe = -M;
    phi = -Math.PI * ss(u - 7);
    lift = K.LIFT;
    pen = K.PEN_UP;
  } else if (u < 8.5) {
    const s = ss((u - 8) / 0.5);
    xe = -M + 2 * M * s;
    off = -K.OFF + 2 * K.OFF * s;
    phi = -Math.PI;
    lift = K.LIFT;
    pen = K.PEN_UP;
  } else if (u < 9) {
    xe = M;
    off = K.OFF;
    phi = -Math.PI;
    lift = K.LIFT * (1 - ss((u - 8.5) / 0.5));
    pen = K.PEN_UP;
  } else if (u < 9.5) {
    xe = M;
    off = K.OFF;
    phi = -Math.PI;
    pen = K.PEN_UP * (1 - ss((u - 9) / 0.5));
  } else if (u < 14.5) {
    xe = M + span * ss((u - 9.5) / 5);
    off = K.OFF;
    phi = -Math.PI;
  } else if (u < 15.5) {
    xe = H;
    off = K.OFF;
    phi = -Math.PI;
  } else if (u < 16) {
    const s = ss((u - 15.5) / 0.5);
    xe = H;
    off = K.OFF;
    phi = -Math.PI;
    lift = K.LIFT * s;
    pen = K.PEN_UP * s;
  } else if (u < 17) {
    const s = ss(u - 16);
    xe = H - 2 * H * s;
    off = K.OFF * (1 - 2 * s);
    phi = -Math.PI * (1 - s);
    lift = K.LIFT;
    pen = K.PEN_UP;
  } else if (u < 17.5) {
    lift = K.LIFT * (1 - ss((u - 17) / 0.5));
    pen = K.PEN_UP;
  } else {
    pen = K.PEN_UP * (1 - ss((u - 17.5) / 0.5));
  }
  const zP = parabolaZ406(xe);
  const EP = K.ANCHOR_Z - zP;
  const PF = Math.hypot(xe - K.F[0], zP - K.F[1]);
  const drawing = (u >= 1 && u < 6) || (u >= 9.5 && u < 14.5);
  return { xe, e: xe + off, phi, lift, pen, zP, EP, PF, drawing };
}

export interface Span406 {
  left: [number, number] | null; // 왼쪽 자취 x 범위
  right: [number, number] | null; // 오른쪽 자취 x 범위
  opacity: number;
}

/** t 에서 종이에 남아 있는 자취의 x 범위와 투명도 */
export function span406(t: number): Span406 {
  const P = K.PERIOD;
  const u = ((t % P) + P) % P;
  const H = K.HALF_BASE;
  const M = K.XM;
  const xe = state406(t).xe;
  let left: [number, number] | null = null;
  let right: [number, number] | null = null;
  if (u >= 1 && u < 6) left = [-H, xe];
  else if (u >= 6 && u < 17) left = [-H, -M];
  if (u >= 9.5 && u < 14.5) right = [M, xe];
  else if (u >= 14.5 && u < 17) right = [-M, H]; // 다 그린 포물선은 꼭짓점 틈까지 이어 보여 줌
  const opacity = u >= 16 && u < 17 ? 1 - ss(u - 16) : u >= 17 || u < 1 ? 0 : 1;
  if (u >= 17 || u < 1) return { left: null, right: null, opacity: 0 };
  return { left, right, opacity };
}

/** 직각자 그룹 — 원점이 날의 그리는 가장자리 선(높이 가운데), 로컬 y 위아래 대칭. 로컬 (0.008, ·, 0.735) 에 매듭 핀 */
export function square406(): THREE.Group {
  const g = new THREE.Group();
  const pts: V2[] = [
    [0, -0.118], [0, 0.725], [0.016, 0.725], [0.016, 0.745], [-0.08, 0.745], [-0.08, -0.038], [-0.38, -0.038], [-0.38, -0.118]
  ];
  const geo = extrude(shapeFrom(pts.map(([x, z]) => [x, -z] as V2)), 0.04, 0.002);
  geo.rotateX(-Math.PI / 2);
  const blade = mesh(geo, paint(0xb0763a));
  blade.name = 'squareBlade';
  g.add(blade);
  const pin = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.044, 14), brass());
  pin.name = 'threadAnchor';
  pin.position.set(K.OFF, 0, K.ANCHOR_Z);
  markAnchor(pin);
  g.add(pin);
  return g;
}

/** 평평한 띠(폭 0.010, y 0.2215~0.226) — 점열은 (x, z) */
export function traceRibbon406(pts: [number, number][], mat?: THREE.Material): THREE.Mesh {
  const n = pts.length;
  const pos: number[] = [];
  const idx: number[] = [];
  const y0 = 0.2215;
  const y1 = 0.226;
  const hw = 0.005;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    let dx = b[0] - a[0];
    let dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const nx = -dz * hw;
    const nz = dx * hw;
    const [x, z] = pts[i]!;
    pos.push(x + nx, y1, z + nz, x - nx, y1, z - nz, x + nx, y0, z + nz, x - nx, y0, z - nz);
  }
  for (let i = 0; i + 1 < n; i++) {
    const a = i * 4;
    const b = a + 4;
    // 윗면, 왼쪽 옆, 오른쪽 옆
    idx.push(a, b, a + 1, a + 1, b, b + 1);
    idx.push(a, a + 2, b, b, a + 2, b + 2);
    idx.push(a + 1, b + 1, a + 3, b + 1, b + 3, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = mesh(geo, mat ?? paint(0x1e3a8a));
  m.castShadow = false;
  return m;
}
