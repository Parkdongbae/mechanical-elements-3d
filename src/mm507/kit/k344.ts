// 344 요동 기관 전용 키트 — 상수·닫힌 식 운동(state344)·크랭크 받침 윤곽·실린더 묶음·피스톤 묶음.
// 설계표 docs/mm507-sheets/344.md 의 치수 그대로.
import * as THREE from 'three';
import { bronze, brass, castIron, darkSteel, ghost, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { zRod, zTube } from './k326';

export const K344 = {
  O: [0, 1.12] as V2,
  C: [0, 2.72] as V2,
  CRANK_R: 0.4,
  ROD_L: 1.62,
  ZC: 0.25,
  PERIOD: 6,
  TH0: 4.06141
} as const;

export interface State344 {
  theta: number;
  P: V2;
  s: number;
  gamma: number;
  pistonLocal: number;
}

/** t 에서의 모든 자세 — 크랭크 각만 시간으로, 나머지는 닫힌 식 */
export function state344(t: number): State344 {
  const theta = K344.TH0 + (2 * Math.PI * t) / K344.PERIOD;
  const P: V2 = [K344.CRANK_R * Math.cos(theta), K344.C[1] + K344.CRANK_R * Math.sin(theta)];
  const dy = P[1] - K344.O[1];
  const s = Math.hypot(P[0], dy);
  const gamma = Math.atan2(dy, P[0]) - Math.PI / 2;
  return { theta, P, s, gamma, pistonLocal: s - K344.ROD_L };
}

/** 크랭크 축 받침 막대 윤곽(세계 xy) + 축 구멍 0.052 */
export function crankBeam344(): THREE.Shape {
  const [cx, cy] = K344.C;
  const pts: V2[] = [[-1.07, 2.495], [1.07, 2.495], [1.07, 2.635], [0.16, 2.635]];
  for (let k = 0; k <= 12; k++) {
    const a = (k * 15 * Math.PI) / 180;
    pts.push([cx + 0.16 * Math.cos(a), cy + 0.16 * Math.sin(a)]);
  }
  pts.push([-0.16, 2.635], [-1.07, 2.635]);
  const s = shapeFrom(pts);
  s.holes.push(circlePath(cx, cy, 0.052));
  return s;
}

function at(m: THREE.Mesh, name: string, z = 0): THREE.Mesh {
  m.name = name;
  m.position.z = z;
  return m;
}

/** 실린더 묶음(로컬 +y 가 크랭크 쪽, 원점 = 트러니언): 벽(반투명)·덮개 둘·누르개·트러니언 보스·트러니언 */
export function cylinder344(): THREE.Group {
  const g = new THREE.Group();
  const Z = K344.ZC;
  const wall = at(mesh(lathe(tubeProfile(0.28, 0.31, -0.5, 0.5), 64), ghost(0x9fb4c8, 0.35)), 'cylinder', Z);
  wall.castShadow = false;
  g.add(
    wall,
    at(mesh(lathe(tubeProfile(0.037, 0.35, 0.5, 0.56, 0.008), 64), castIron()), 'cylTop', Z),
    at(mesh(lathe(rodProfile(0.35, -0.56, -0.5, 0.008, 0), 64), castIron()), 'cylBottom', Z),
    at(mesh(lathe(tubeProfile(0.037, 0.07, 0.56, 0.64, 0.006), 40), bronze()), 'gland', Z),
    at(mesh(zRod(0.08, -0.098, -0.045, 0, 0, 48), brass()), 'trunnionBoss'),
    at(mesh(merge([zRod(0.05, -0.26, -0.098, 0, 0, 40), zTube(0.05, 0.08, -0.26, -0.24, 0, 40)]), steel()), 'trunnion')
  );
  return g;
}

/** 피스톤 묶음(원점 = 크랭크 핀 중심, 로컬 −y 가 트러니언 쪽): 눈·막대·피스톤·고리 홈 */
export function piston344(): THREE.Group {
  const g = new THREE.Group();
  const Z = K344.ZC;
  const piston = at(mesh(lathe(rodProfile(0.278, -1.655, -1.585, 0.006, 0.006), 64), brass()), 'piston', Z);
  for (const y of [-1.611, -1.635]) piston.add(mesh(lathe(tubeProfile(0.276, 0.2785, y, y + 0.006, 0), 64), darkSteel()));
  g.add(
    at(mesh(zTube(0.037, 0.075, 0.22, 0.28, 0, 40), steel()), 'rodEye'),
    at(mesh(lathe(rodProfile(0.035, -1.585, -0.07, 0, 0.004), 32), steel()), 'pistonRod', Z),
    piston
  );
  return g;
}
