// 349 가운데 막대 평행자 전용 키트 — 상수·닫힌 식 운동(state349)·마디 띠·핀.
// 설계표 docs/mm507-sheets/349.md 의 치수 그대로. 제도판·종이·선·화살표·판 도우미는 k322 것을 가져다 쓴다.
import * as THREE from 'three';
import { brass, darkSteel, steel } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, rodProfile, stadiumShape, tubeProfile } from '../../models/parts/geom';
import { ss } from './k322';

export const K349 = {
  /** 마디 길이(핀 사이) */
  L: 0.48,
  /** 자 A 가운데 줄 z */
  ZA: -0.12,
  /** 자 A·B 의 핀 x */
  XT: [-0.44, 0.44] as [number, number],
  /** 자 너비 */
  W: 0.24,
  H_MAX: 0.74,
  STEP: 0.075,
  PERIOD: 14,
  A_PTS: [[-1.08, -0.24], [1.08, -0.24], [1.08, 0.0], [-0.53, 0.0], [-0.58, 0.05], [-1.08, 0.05]] as [number, number][],
  B_PTS: [[-1.08, 0.12], [1.08, 0.12], [1.08, -0.12], [-0.53, -0.12], [-0.58, -0.17], [-1.08, -0.17]] as [number, number][],
  BAR_PTS: [[-0.7, 0], [-0.465, -0.12], [1.045, -0.12], [1.045, 0.12], [-0.465, 0.12]] as [number, number][]
} as const;

export interface State349 {
  h: number;
  alpha: number;
  J1x: number;
  zM: number;
  zB: number;
  g: [number, number, number];
  opacity: number;
  moving: boolean;
  opening: boolean;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** t 에서의 자세 — h 만 시간표, 나머지는 닫힌 식 */
export function state349(t: number): State349 {
  const P = K349.PERIOD;
  const u = ((t % P) + P) % P;
  const S = K349.STEP;
  let h: number;
  if (u < 0.8) h = 0.74;
  else if (u < 2.0) h = 0.74 - S * ss((u - 0.8) / 1.2);
  else if (u < 3.2) h = 0.665;
  else if (u < 4.4) h = 0.665 - S * ss((u - 3.2) / 1.2);
  else if (u < 5.6) h = 0.59;
  else if (u < 6.8) h = 0.59 - S * ss((u - 5.6) / 1.2);
  else if (u < 10) h = 0.515;
  else if (u < 13) h = 0.515 + 0.225 * ss((u - 10) / 3);
  else h = 0.74;
  const alpha = Math.asin(h / (2 * K349.L));
  const J1x = K349.XT[0] + K349.L * Math.cos(alpha);
  const zM = K349.ZA + h / 2;
  const zB = K349.ZA + h;
  const opacity = u < 9 ? 1 : u < 10 ? 1 - ss(u - 9) : 0;
  const moving = (u >= 0.8 && u < 2) || (u >= 3.2 && u < 4.4) || (u >= 5.6 && u < 6.8) || (u >= 10 && u < 13);
  return {
    h,
    alpha,
    J1x,
    zM,
    zB,
    g: [clamp01((u - 2) / 1.2), clamp01((u - 4.4) / 1.2), clamp01((u - 6.8) / 1.2)],
    opacity,
    moving,
    opening: u >= 10 && u < 13
  };
}

/** 마디 띠(구멍 둘, 길이 0.48, 폭 0.06, 두께 0.02) — 로컬 +x 가 마디 방향, 가운데 y 0, 눕혀 있음 */
export function link349(): THREE.Mesh {
  const s = stadiumShape(0, 0, K349.L, 0, 0.03);
  s.holes.push(circlePath(0, 0, 0.019), circlePath(K349.L, 0, 0.019));
  const geo = extrude(s, 0.02, 0);
  geo.rotateX(-Math.PI / 2);
  return mesh(geo, brass());
}

/** 핀 — 그룹 원점 y 0.288. 몸통 0.235~top(이름 name, 반지름 0.018), 머리 top~top+0.008(반지름 0.03), 와셔(어두운 관 0.019~0.03, y 0.265~0.289) 선택 */
export function pin349(name: string, top: number, washer: boolean): THREE.Group {
  const g = new THREE.Group();
  const o = 0.288;
  const body = mesh(lathe(rodProfile(0.018, 0.235 - o, top - o), 20), steel());
  body.name = name;
  g.add(body);
  g.add(mesh(lathe(rodProfile(0.03, top - o, top + 0.008 - o, 0.001, 0.001), 24), steel()));
  if (washer) g.add(mesh(lathe(tubeProfile(0.019, 0.03, 0.265 - o, 0.289 - o, 0.001), 28), darkSteel()));
  return g;
}
