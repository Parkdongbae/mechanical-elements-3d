// 407 뾰족 아치 그리는 기구 전용 키트 — 상수·닫힌 식 운동(state407)·아치 막대 윤곽·가로 막대·받침 조각
// 설계표 docs/mm507-sheets/407.md 의 식·치수 그대로
import * as THREE from 'three';
import { paint } from '../../models/materials';
import { extrude, mesh, shapeFrom, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;

export const K407 = {
  XJ: -0.6,
  ZS: 0.65,
  S: 0.892 * (Math.PI / 3),
  W: 0.05,
  OFF: 0.008,
  PIN_Z: 0.72,
  TH0: 40 * DEG,
  TH1: 60 * DEG,
  A_END: 57.77 * DEG,
  APEX: [-0.15, -0.1294] as [number, number],
  PERIOD: 14,
  /** 판 높이 */
  Y_BAR0: 0.228,
  Y_HBAR1: 0.268
} as const;
const K = K407;

const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export interface State407 {
  theta: number;
  R: number;
  Cx: number;
  Pt: [number, number];
  K: [number, number];
  xs: number;
  Lc: number;
  /** 손 연필 각(rad) — 그리는 동안(4.5 ~ 14) 외에는 0 */
  alphaP: number;
  /** 끝 연필 누름 0 ~ 1 (1 이면 끝 y 0.226) */
  tipDown: number;
  drawing: boolean;
}

export function state407(t: number): State407 {
  const P = K.PERIOD;
  const u = ((t % P) + P) % P;
  let theta = K.TH0;
  if (u < 1) theta = K.TH0;
  else if (u < 4) theta = K.TH0 + (K.TH1 - K.TH0) * ss((u - 1) / 3);
  else if (u < 11) theta = K.TH1;
  else if (u < 13) theta = K.TH1 - (K.TH1 - K.TH0) * ss((u - 11) / 2);
  const R = K.S / theta;
  const Cx = K.XJ + K.OFF + R;
  const n: [number, number] = [-Math.cos(theta), -Math.sin(theta)];
  const Pt: [number, number] = [Cx + (R + K.OFF) * n[0], K.ZS + (R + K.OFF) * n[1]];
  const Kp: [number, number] = [Cx + (R - 0.025) * n[0], K.ZS + (R - 0.025) * n[1]];
  let alphaP = 0;
  if (u >= 5 && u < 9) alphaP = K.A_END * ss((u - 5) / 4);
  else if (u >= 9) alphaP = K.A_END;
  const tipDown = u >= 4 && u < 4.5 ? Math.sin((Math.PI * (u - 4)) / 0.5) : 0;
  return { theta, R, Cx, Pt, K: Kp, xs: Kp[0], Lc: K.PIN_Z - Kp[1], alphaP, tipDown, drawing: u >= 4.5 && u < 9.5 };
}

/** 손 연필·자취 보조 값(시간표 u) */
export interface Pen407 {
  /** 손 연필이 보이는가 */
  penVisible: boolean;
  /** 손 연필 들림(y 더하기, 0 ~ 0.12) */
  lift: number;
  /** 꼭대기 점이 나타났는가 */
  apexOn: boolean;
  /** 자취·꼭대기 점 투명도 */
  fade: number;
}

export function pen407(t: number): Pen407 {
  const P = K.PERIOD;
  const u = ((t % P) + P) % P;
  let lift = 0;
  if (u < 5) lift = 0.12 * (1 - ss((u - 4.5) / 0.5));
  else if (u >= 9) lift = 0.12 * ss((u - 9) / 0.5);
  return {
    penVisible: u >= 4.5 && u < 9.5,
    lift,
    apexOn: u >= 4.25,
    fade: u >= 13 ? 1 - (u - 13) : 1
  };
}

/** 아치 막대 윤곽(xz) — 밑동 + 바깥 호 + 안쪽 호. 겹치는 점은 뺐다 */
export function archBarShape407(theta: number): [number, number][] {
  const R = K.S / theta;
  const Cx = K.XJ + K.OFF + R;
  const pts: [number, number][] = [[K.XJ + K.OFF, 0.73]];
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const a = (theta * i) / N;
    pts.push([Cx - R * Math.cos(a), K.ZS - R * Math.sin(a)]);
  }
  for (let i = N; i >= 0; i--) {
    const a = (theta * i) / N;
    pts.push([Cx - (R - K.W) * Math.cos(a), K.ZS - (R - K.W) * Math.sin(a)]);
  }
  pts.push([K.XJ + K.OFF + K.W, 0.73]);
  return pts;
}

/** xz 다각형 판(두께 th, y0 부터) — 모양 좌표 (x, −z) 로 그려 눕힌다 */
export function plate407(pts: [number, number][], y0: number, th: number, holes: [number, number][][] = [], c = 0): THREE.BufferGeometry {
  const sh = shapeFrom(pts.map(([x, z]) => [x, -z] as V2));
  for (const h of holes) {
    const p = new THREE.Path();
    h.forEach(([x, z], i) => (i === 0 ? p.moveTo(x, -z) : p.lineTo(x, -z)));
    p.closePath();
    sh.holes.push(p);
  }
  const geo = extrude(sh, th, c, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y0 + th / 2, 0);
  return geo;
}

/** 아치 막대 입체(y 0.228 ~ 0.258) */
export function archBarGeo407(theta: number): THREE.BufferGeometry {
  return plate407(archBarShape407(theta), K.Y_BAR0, 0.03);
}

/** 홈 뚫린 가로 막대(고정) */
export function hBar407(): THREE.Mesh {
  const hole: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / 12;
    hole.push([0 + 0.025 * Math.cos(a), K.PIN_Z + 0.025 * Math.sin(a)]);
  }
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / 12;
    hole.push([-0.35 + 0.025 * Math.cos(a), K.PIN_Z + 0.025 * Math.sin(a)]);
  }
  const geo = plate407([[-0.75, 0.65], [0.2, 0.65], [0.2, 0.79], [-0.75, 0.79]], K.Y_BAR0, 0.04, [hole], 0.002);
  const m = mesh(geo, paint(0x5a3a22));
  m.name = 'hBar';
  return m;
}

/** 계단 꼴 받침 조각 */
export function fulcrum407(): THREE.Mesh {
  const pts: [number, number][] = [[-0.54, 0.65], [-0.54, 0.615], [-0.515, 0.615]];
  for (let i = 1; i <= 8; i++) {
    const s = i / 8;
    pts.push([-0.515 + 0.075 * s, 0.615 + 0.035 * s * s]);
  }
  const m = mesh(plate407(pts, K.Y_BAR0, 0.04, [], 0.002), paint(0x8b5a2b));
  m.name = 'fulcrum';
  return m;
}
