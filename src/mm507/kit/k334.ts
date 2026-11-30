// 334 랙과 부채꼴 톱니 평행 운동 전용 키트 — 상수, 운동식(state334), 톱니 부채꼴(sector334), 세로 랙(rack334), 빔 틀(beam334), 사슬(chain334).
// 설계표 docs/mm507-sheets/334.md 의 치수·식을 그대로 옮겼다. 자세는 t(초)의 절대 함수다.
import * as THREE from 'three';
import { annularSector, circlePath, extrude, merge, roundedRect, shapeFrom, stadiumShape } from '../../models/parts/geom';
import { involuteOutline } from '../../models/parts/gears';

type V2 = [number, number];
const PI = Math.PI;
const TAU = PI * 2;
const DEG = PI / 180;

export const K334 = {
  F: [0.9, 1.55] as V2,
  RS: 1.5,
  MODULE: 0.03,
  PITCH: 0.094248,
  RD: 0.675,
  ROLLER_R: 0.135,
  ROLLER_C: [-0.8745, 1.55] as V2,
  RACK_X: -0.6,
  PUMP_X: 0.225,
  PHI_A: 0.20944,
  H0: 0.3,
  PERIOD: 6
} as const;
const K = K334;

export interface State334 {
  /** 빔 각(rad, 반시계 +) */
  phi: number;
  /** 랙 이동(위 +) = −1.50·φ */
  yr: number;
  /** 롤러 각(rad) = yr / 0.135 */
  rollerAngle: number;
  /** 사슬 곧은 길이 */
  h: number;
  /** 사슬이 활꼴 머리에 감긴 각(도) = 29° − φ° */
  wrapDeg: number;
}

export function state334(t: number): State334 {
  const phi = -K.PHI_A * Math.cos((TAU * t) / K.PERIOD);
  const yr = -K.RS * phi;
  return { phi, yr, rollerAngle: yr / K.ROLLER_R, h: K.H0 + K.RD * phi, wrapDeg: 29 - phi / DEG };
}

const polar = (r: number, a: number): V2 => [r * Math.cos(a), r * Math.sin(a)];

/** 톱니 부채꼴 띠(로컬 원점 = 빔 중심 F). 이 12, 극각 158.4° ~ 201.6°, 피치 1.50·이끝 1.53·이뿌리 1.4625·안쪽 1.40 */
export function sectorOutline334(): V2[] {
  const full = involuteOutline(100, 1.53, 1.4625, PI / 100);
  const lo = 158.4 * DEG;
  const hi = 201.6 * DEG;
  const eps = 1e-6;
  const inRange = full
    .map((p) => ({ p, a: ((Math.atan2(p[1], p[0]) % TAU) + TAU) % TAU }))
    .filter((q) => q.a >= lo - eps && q.a <= hi + eps)
    .sort((x, y) => x.a - y.a)
    .map((q) => q.p);
  const clean: V2[] = [];
  for (const p of inRange) {
    const q = clean[clean.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) clean.push(p);
  }
  const arc: V2[] = [];
  const n = 22;
  for (let i = 0; i <= n; i++) arc.push(polar(1.4, hi - ((hi - lo) * i) / n));
  return [...clean, ...arc];
}

export function sector334(): THREE.Shape {
  return shapeFrom(sectorOutline334());
}

/** 세로 랙 윤곽(원점 = 피치선 위 이 j = 0 가운데). 이 18, 이끝 x 0.03, 이뿌리 x −0.0375, 뒷면 x −0.1375 */
export function rackOutline334(): V2[] {
  const outline: V2[] = [[-0.1375, -0.95], [-0.0375, -0.95]];
  for (let j = -9; j <= 8; j++) {
    const yj = K.PITCH * j;
    outline.push([-0.0375, yj - 0.03627], [0.03, yj - 0.0117], [0.03, yj + 0.0117], [-0.0375, yj + 0.03627]);
  }
  outline.push([-0.0375, 0.8], [-0.1375, 0.8]);
  return outline;
}

export function rack334(): THREE.Shape {
  return shapeFrom(rackOutline334());
}

/** 빔 판 + 버팀대 셋을 한 덩어리로(z −0.055 ~ 0.055, 로컬 원점 = F) */
export function beam334(): THREE.BufferGeometry {
  const plate = roundedRect(-1.0, -0.08, 0.95, 0.18, 0.01);
  plate.holes.push(circlePath(0, 0, 0.062));
  const geos = [extrude(plate, 0.11, 0.004)];
  // 버팀대는 판보다 0.001 얇게(같은 면 겹침 방지) — 끝은 부채꼴 테 안쪽 1.40 을 넘어 테에 묻힘
  const struts: [number, number, number, number][] = [
    [-1.0, 0.18, -1.3203, 0.4805],
    [-1.0, 0.05, -1.405, 0],
    [-0.85, -0.08, -1.3203, -0.4805]
  ];
  for (const [x1, y1, x2, y2] of struts) geos.push(extrude(stadiumShape(x1, y1, x2, y2, 0.035), 0.108, 0));
  return merge(geos);
}

/** 사슬 = F 중심 원호 띠(세계각 151° + φ → 180°, 반지름 0.662~0.688) + 곧은 띠(x −0.688~−0.662, y −h~0). 로컬 원점 = F, z 가운데 0, 두께 0.06 */
export function chain334(phi: number): THREE.BufferGeometry {
  const h = K.H0 + K.RD * phi;
  const a0 = 151 * DEG + phi;
  const arc = extrude(annularSector(0.662, 0.688, a0, PI), 0.06, 0, 24);
  const band = extrude(shapeFrom([[-0.688, -h], [-0.662, -h], [-0.662, 0], [-0.688, 0]]), 0.06, 0);
  return merge([arc, band]);
}
