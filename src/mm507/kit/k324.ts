// 324 가위 모양 평행자 전용 키트 — 상수·닫힌 식 운동(state324)·홈 난 자·구멍 셋 팔·핀.
// 설계표 docs/mm507-sheets/324.md 의 치수 그대로. 눕힌 제도판·종이·선·화살표는 k322 것을 쓴다.
import * as THREE from 'three';
import { brass, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, rodProfile, shapeFrom, stadiumShape, tubeProfile } from '../../models/parts/geom';
import { flatShape322, ss } from './k322';

export const K324 = {
  L: 1.7,
  Z_F: 0.55,
  X_FIX: 0.85,
  RULER_W: 0.25,
  SLOT: [-0.85, -0.5] as [number, number],
  SLOT_R: 0.022,
  H_STEPS: [0.64, 0.52, 0.4, 0.28] as number[],
  PERIOD: 14,
  LINE_Z: [-0.221, -0.101, 0.019, 0.139] as number[],
  PIN_Y: 0.288
} as const;

export interface State324 {
  h: number;
  xS: number;
  zB: number;
  cx: number;
  cz: number;
  psi1: number;
  psi2: number;
  g: [number, number, number];
  opacity: number;
  moving: boolean;
  opening: boolean;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** t 에서의 자세 — 닫힌 식(구동 표) */
export function state324(t: number): State324 {
  const P = K324.PERIOD;
  const u = ((t % P) + P) % P;
  let h: number;
  if (u < 0.8) h = 0.64;
  else if (u < 2) h = 0.64 - 0.12 * ss((u - 0.8) / 1.2);
  else if (u < 3.2) h = 0.52;
  else if (u < 4.4) h = 0.52 - 0.12 * ss((u - 3.2) / 1.2);
  else if (u < 5.6) h = 0.4;
  else if (u < 6.8) h = 0.4 - 0.12 * ss((u - 5.6) / 1.2);
  else if (u < 10) h = 0.28;
  else if (u < 13) h = 0.28 + 0.36 * ss((u - 10) / 3);
  else h = 0.64;
  const Lx = Math.sqrt(K324.L * K324.L - h * h);
  const xS = K324.X_FIX - Lx;
  const opacity = u < 9 ? 1 : u < 10 ? 1 - ss(u - 9) : 0;
  const moving = (u >= 0.8 && u < 2) || (u >= 3.2 && u < 4.4) || (u >= 5.6 && u < 6.8) || (u >= 10 && u < 13);
  return {
    h,
    xS,
    zB: K324.Z_F - h,
    cx: (K324.X_FIX + xS) / 2,
    cz: K324.Z_F - h / 2,
    psi1: -Math.atan2(h, Lx),
    psi2: Math.atan2(-h, -Lx),
    g: [clamp01((u - 2) / 1.2), clamp01((u - 4.4) / 1.2), clamp01((u - 6.8) / 1.2)],
    opacity,
    moving,
    opening: u >= 10 && u < 13
  };
}

/** 로컬 z 가운데 0 의 홈 난 자(x ±1.0, z ±0.125, y 0.225~0.265) */
export function slottedRuler324(color: number): THREE.Mesh {
  const s = shapeFrom([[-1, 0.125], [-1, -0.125], [1, -0.125], [1, 0.125]]);
  s.holes.push(stadiumShape(K324.SLOT[0], 0, K324.SLOT[1], 0, K324.SLOT_R));
  return flatShape322(s, 0.04, 0.225, paint(color));
}

/** 구멍 셋 납작 팔(길이 1.70, 폭 0.06, 두께 0.02). 로컬 +x 가 팔 방향, 그룹 안 가운데 y 0 */
export function crossArm324(): THREE.Mesh {
  const s = stadiumShape(0, 0, K324.L, 0, 0.03);
  s.holes.push(circlePath(0, 0, 0.019), circlePath(K324.L / 2, 0, 0.019), circlePath(K324.L, 0, 0.019));
  const geo = extrude(s, 0.02, 0);
  geo.rotateX(-Math.PI / 2);
  return mesh(geo, brass());
}

/** 핀 — 그룹 원점 y 0.288. 몸통 yBot~yTop(이름 name), 머리 yTop~yTop+0.008(붉은 머리 선택), 와셔 0.265~0.289(관 0.019~0.032) 선택 */
export function pin324(yBot: number, yTop: number, redHead: boolean, washer: boolean, name: string): THREE.Group {
  const g = new THREE.Group();
  const o = K324.PIN_Y;
  const body = mesh(lathe(rodProfile(0.018, yBot - o, yTop - o), 20), steel());
  body.name = name;
  g.add(body);
  g.add(mesh(lathe(rodProfile(0.03, yTop - o, yTop + 0.008 - o, 0.001, 0.001), 24), redHead ? paint(0xc8553d) : steel()));
  if (washer) g.add(mesh(lathe(tubeProfile(0.019, 0.032, 0.265 - o, 0.289 - o, 0.001), 28), steel()));
  return g;
}
