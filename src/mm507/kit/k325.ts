// 325 평행사변형 평행자 전용 키트 — 상수·닫힌 식 운동(state325)·구멍 둘 흔들 팔·핀.
// 설계표 docs/mm507-sheets/325.md 의 치수 그대로. 눕힌 제도판·종이·선·화살표는 k322 것을 쓴다.
import * as THREE from 'three';
import { brass, steel } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, rodProfile, stadiumShape } from '../../models/parts/geom';
import { ss } from './k322';

export const K325 = {
  L: 1.16,
  P: 0.625,
  XB: -0.08,
  Z_F: 0.55,
  RULER_W: 0.26,
  B_PINS: [[0.17, 0.55], [0.795, 0.55]] as [number, number][],
  H_STEPS: [0.64, 0.53, 0.42, 0.31] as number[],
  PERIOD: 14,
  LINE_Z: [-0.226, -0.116, -0.006, 0.104] as number[],
  PIN_Y: 0.288
} as const;

export interface State325 {
  h: number;
  theta: number;
  xA: number;
  zA: number;
  g: [number, number, number];
  opacity: number;
  moving: boolean;
  opening: boolean;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** t 에서의 자세 — 닫힌 식(구동 표) */
export function state325(t: number): State325 {
  const P = K325.PERIOD;
  const u = ((t % P) + P) % P;
  let h: number;
  if (u < 0.8) h = 0.64;
  else if (u < 2) h = 0.64 - 0.11 * ss((u - 0.8) / 1.2);
  else if (u < 3.2) h = 0.53;
  else if (u < 4.4) h = 0.53 - 0.11 * ss((u - 3.2) / 1.2);
  else if (u < 5.6) h = 0.42;
  else if (u < 6.8) h = 0.42 - 0.11 * ss((u - 5.6) / 1.2);
  else if (u < 10) h = 0.31;
  else if (u < 13) h = 0.31 + 0.33 * ss((u - 10) / 3);
  else h = 0.64;
  const theta = Math.asin(h / K325.L);
  const opacity = u < 9 ? 1 : u < 10 ? 1 - ss(u - 9) : 0;
  const moving = (u >= 0.8 && u < 2) || (u >= 3.2 && u < 4.4) || (u >= 5.6 && u < 6.8) || (u >= 10 && u < 13);
  return {
    h,
    theta,
    xA: K325.B_PINS[0]![0] + 0.875 - K325.L * Math.cos(theta),
    zA: K325.Z_F - h,
    g: [clamp01((u - 2) / 1.2), clamp01((u - 4.4) / 1.2), clamp01((u - 6.8) / 1.2)],
    opacity,
    moving,
    opening: u >= 10 && u < 13
  };
}

/** 구멍 둘 납작 팔(길이 1.16, 폭 0.06, 두께 0.02). 로컬 +x 가 팔 방향, 그룹 안 가운데 y 0 */
export function swingArm325(): THREE.Mesh {
  const s = stadiumShape(0, 0, K325.L, 0, 0.03);
  s.holes.push(circlePath(0, 0, 0.019), circlePath(K325.L, 0, 0.019));
  const geo = extrude(s, 0.02, 0);
  geo.rotateX(-Math.PI / 2);
  return mesh(geo, brass());
}

/** 핀 — 그룹 원점 y 0.288, 몸통 반지름 0.018 y 0.235~0.287(이름 name), 머리 반지름 0.03 y 0.287~0.295 */
export function pin325(name: string): THREE.Group {
  const g = new THREE.Group();
  const o = K325.PIN_Y;
  const body = mesh(lathe(rodProfile(0.018, 0.235 - o, 0.287 - o), 20), steel());
  body.name = name;
  g.add(body);
  g.add(mesh(lathe(rodProfile(0.03, 0.287 - o, 0.295 - o, 0.001, 0.001), 24), steel()));
  return g;
}
