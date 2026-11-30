// 346 탁자형 기관 전용 키트 — 상수·닫힌 식 운동(state346)·홈 안내·꺾쇠·크랭크 팔·연결봉 윤곽·실린더.
// 설계표 docs/mm507-sheets/346.md 의 치수 그대로. z 축 도우미(zExt·zRod·zTube·zHex)는 k326 것을 가져다 쓴다.
import * as THREE from 'three';
import { bronze, castIron, darkSteel, ghost } from '../../models/materials';
import { circlePath, hexPrism, lathe, merge, mesh, shapeFrom, stadiumShape, tubeProfile, rodProfile, type V2 } from '../../models/parts/geom';

export const K346 = {
  /** 크랭크 축 중심(세계) */
  SHAFT: [0, 0.78] as V2,
  /** 기구 가운데 깊이 */
  ZC: 0.27,
  CRANK_R: 0.28,
  ROD_L: 1.7,
  /** 앞 연결봉 가운데 깊이와 기구 가운데의 차 */
  ROD_DZ: 0.4,
  PERIOD: 6,
  /** 십자머리 가운데 → 피스톤 위 면 */
  PISTON_DROP: 0.78,
  /** 십자머리 몸 반높이 */
  XH_HH: 0.06
} as const;

export interface State346 {
  theta: number;
  P: V2;
  Yc: number;
  psi: number;
  pistonTop: number;
}

/** t 에서의 자세 — 크랭크 각만 시간으로, 나머지는 닫힌 식 */
export function state346(t: number): State346 {
  const theta = Math.PI + (2 * Math.PI * t) / K346.PERIOD;
  const P: V2 = [K346.CRANK_R * Math.cos(theta), K346.SHAFT[1] + K346.CRANK_R * Math.sin(theta)];
  const Yc = P[1] + Math.sqrt(K346.ROD_L * K346.ROD_L - P[0] * P[0]);
  const psi = Math.atan2(P[0], Yc - P[1]);
  return { theta, P, Yc, psi, pistonTop: Yc - K346.PISTON_DROP };
}

/** 거꾸로 선 U 홈 안내 윤곽(세계 xy) */
export function guide346(): THREE.Shape {
  const pts: V2[] = [[-0.135, 2.06], [-0.075, 2.06]];
  for (let k = 0; k <= 12; k++) {
    const a = Math.PI * (1 - k / 12); // 안쪽 호: 180° → 0°, 15° 간격
    pts.push([0.075 * Math.cos(a), 2.92 + 0.075 * Math.sin(a)]);
  }
  pts.push([0.075, 2.06], [0.135, 2.06]);
  for (let k = 0; k <= 12; k++) {
    const a = (Math.PI * k) / 12; // 바깥 호: 0° → 180°
    pts.push([0.135 * Math.cos(a), 2.92 + 0.135 * Math.sin(a)]);
  }
  return shapeFrom(pts);
}

/** 축 받침 꺾쇠 윤곽(세계 xy): 윗면 1.20, 아래가 반원(반지름 0.10), 축 구멍 0.052 */
export function hanger346(): THREE.Shape {
  const cy = K346.SHAFT[1];
  const pts: V2[] = [[-0.1, 1.2], [0.1, 1.2]];
  for (let k = 0; k <= 12; k++) {
    const a = -(Math.PI * k) / 12; // 0° → −180°, −15° 간격
    pts.push([0.1 * Math.cos(a), cy + 0.1 * Math.sin(a)]);
  }
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, cy, 0.052));
  return s;
}

/** 크랭크 팔 윤곽(크랭크 축 로컬 xy): 축 (0,0)·핀 (0.28,0) — 스타디움(반폭 0.12)이 끝 원 0.075·0.06 을 품는다 */
export function crankArm346(): THREE.Shape {
  return stadiumShape(0, 0, K346.CRANK_R, 0, 0.12);
}

/** 옆 연결봉 윤곽: 위 눈 (0,0)·아래 눈 (0,−len), 핀 구멍 0.037 둘 */
export function conRod346(len: number): THREE.Shape {
  const s = stadiumShape(0, 0, 0, -len, 0.07);
  s.holes.push(circlePath(0, 0, 0.037), circlePath(0, -len, 0.037));
  return s;
}

/** 실린더(고정, 축 (0,·,ZC)): 밑 덮개·반투명 몸통·위 덮개·볼트 6·누르개 */
export function cylinder346(): THREE.Group {
  const g = new THREE.Group();
  const bottom = mesh(lathe(rodProfile(0.3, 1.28, 1.32, 0, 0.006), 64), castIron());
  bottom.name = 'cylBottom';
  const wall = mesh(lathe(tubeProfile(0.21, 0.25, 1.32, 2.0), 64), ghost(0x9fb4c8, 0.35));
  wall.castShadow = false;
  wall.name = 'cylinder';
  const top = mesh(lathe(tubeProfile(0.037, 0.3, 2.0, 2.06, 0.006), 64), castIron());
  top.name = 'cylTop';
  const gland = mesh(lathe(tubeProfile(0.037, 0.065, 2.06, 2.12, 0.004), 40), bronze());
  gland.name = 'gland';
  const bolts: THREE.BufferGeometry[] = [];
  for (const deg of [30, 90, 150, 210, 270, 330]) {
    const b = hexPrism(0.035, 0.02, false, true, 0);
    const a = (deg * Math.PI) / 180;
    b.translate(0.27 * Math.cos(a), 2.07, 0.27 * Math.sin(a));
    bolts.push(b);
  }
  const boltMesh = mesh(merge(bolts), darkSteel());
  boltMesh.name = 'cylBolts';
  for (const m of [bottom, wall, top, gland, boltMesh]) m.position.z = K346.ZC;
  g.add(bottom, wall, top, gland, boltMesh);
  return g;
}
