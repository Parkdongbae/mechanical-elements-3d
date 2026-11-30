// 345 거꾸로 요동(진자) 기관 전용 키트 — 상수·닫힌 식 운동(state345)·크랭크 받침 윤곽·실린더 묶음·피스톤 묶음.
// 설계표 docs/mm507-sheets/345.md 의 치수 그대로.
import * as THREE from 'three';
import { bronze, brass, castIron, darkSteel, ghost, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { zRod, zTube } from './k326';

export const K345 = {
  O: [0, 3.0] as V2,
  C: [0, 0.8] as V2,
  CRANK_R: 0.41,
  ROD_L: 1.81,
  ZC: 0.26,
  PERIOD: 6,
  TH0: 2.66337
} as const;

export interface State345 {
  theta: number;
  P: V2;
  s: number;
  gamma: number;
  pistonLocal: number;
}

/** t 에서의 모든 자세 — 크랭크 각만 시간으로, 나머지는 닫힌 식 */
export function state345(t: number): State345 {
  const theta = K345.TH0 + (2 * Math.PI * t) / K345.PERIOD;
  const P: V2 = [K345.CRANK_R * Math.cos(theta), K345.C[1] + K345.CRANK_R * Math.sin(theta)];
  const dy = P[1] - K345.O[1];
  const s = Math.hypot(P[0], dy);
  const gamma = Math.atan2(dy, P[0]) + Math.PI / 2;
  return { theta, P, s, gamma, pistonLocal: -(s - K345.ROD_L) };
}

/** 크랭크 받침 윤곽(세계 xy) + 축 구멍 0.052 */
export function crankStand345(): THREE.Shape {
  const [cx, cy] = K345.C;
  const pts: V2[] = [[-0.3, 0.18], [0.3, 0.18], [0.16, 0.8]];
  for (let k = 1; k <= 12; k++) {
    const a = (k * 15 * Math.PI) / 180;
    pts.push([cx + 0.16 * Math.cos(a), cy + 0.16 * Math.sin(a)]);
  }
  const s = shapeFrom(pts);
  s.holes.push(circlePath(cx, cy, 0.052));
  return s;
}

function at(m: THREE.Mesh, name: string, z = 0): THREE.Mesh {
  m.name = name;
  m.position.z = z;
  return m;
}

/** 실린더 묶음(원점 = 트러니언, 로컬 −y 가 크랭크 쪽) */
export function cylinder345(): THREE.Group {
  const g = new THREE.Group();
  const Z = K345.ZC;
  const wall = at(mesh(lathe(tubeProfile(0.3, 0.33, -0.9, 0.1), 64), ghost(0x9fb4c8, 0.35)), 'cylinder', Z);
  wall.castShadow = false;
  g.add(
    wall,
    at(mesh(lathe(rodProfile(0.37, 0.1, 0.16, 0, 0.008), 64), castIron()), 'cylTop', Z),
    at(mesh(lathe(tubeProfile(0.037, 0.37, -0.96, -0.9, 0.008), 64), castIron()), 'cylBottom', Z),
    at(mesh(lathe(tubeProfile(0.037, 0.07, -1.04, -0.96, 0.006), 40), bronze()), 'gland', Z),
    at(mesh(zRod(0.08, -0.128, -0.05, 0, 0, 48), brass()), 'trunnionBoss'),
    at(mesh(merge([zRod(0.05, -0.27, -0.128, 0, 0, 40), zTube(0.05, 0.08, -0.27, -0.25, 0, 40)]), steel()), 'trunnion')
  );
  return g;
}

/** 피스톤 묶음(원점 = 크랭크 핀 중심, 로컬 +y 가 트러니언 쪽) */
export function piston345(): THREE.Group {
  const g = new THREE.Group();
  const Z = K345.ZC;
  const piston = at(mesh(lathe(rodProfile(0.298, 1.775, 1.845, 0.006, 0.006), 64), brass()), 'piston', Z);
  for (const y of [1.79, 1.824]) piston.add(mesh(lathe(tubeProfile(0.296, 0.2985, y, y + 0.006, 0), 64), darkSteel()));
  g.add(
    at(mesh(zTube(0.037, 0.075, 0.23, 0.29, 0, 40), steel()), 'rodEye'),
    at(mesh(lathe(rodProfile(0.035, 0.07, 1.775, 0.004, 0), 32), steel()), 'pistonRod', Z),
    piston
  );
  return g;
}
