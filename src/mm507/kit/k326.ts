// 326 미끄럼 안내 평행 운동 전용 키트 — 상수·닫힌 식 운동(state326)·틀·축 받침·연결 막대 윤곽·실린더·플라이휠.
// 설계표 docs/mm507-sheets/326.md 의 치수 그대로. 327 이 같은 크랭크·실린더·플라이휠 수치를 다시 쓴다.
import * as THREE from 'three';
import { bronze, castIron, darkSteel, ghost, paint } from '../../models/materials';
import { circlePath, extrude, hexPrism, lathe, merge, mesh, rodProfile, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';

export const K326 = {
  /** 크랭크 축 중심(세계) */
  C: [0, 2.29] as V2,
  CRANK_R: 0.25,
  ROD_L: 0.95,
  /** 기구 가운데 깊이(틀 앞뒤 −0.05~0.15) */
  Z0: 0.05,
  PERIOD: 6,
  /** 미끄럼쇠 핀 → 피스톤 위 면 */
  PISTON_DROP: 0.77,
  /** 미끄럼쇠 몸 반높이 */
  SLIDE_HH: 0.09
} as const;

export interface State326 {
  theta: number;
  P: V2;
  Sy: number;
  beta: number;
  pistonTop: number;
}

/** t 에서의 모든 자세 — 크랭크 각만 시간으로, 나머지는 닫힌 식 */
export function state326(t: number): State326 {
  const theta = (2 * Math.PI * t) / K326.PERIOD;
  const P: V2 = [K326.CRANK_R * Math.cos(theta), K326.C[1] + K326.CRANK_R * Math.sin(theta)];
  const Sy = P[1] - Math.sqrt(K326.ROD_L * K326.ROD_L - P[0] * P[0]);
  const beta = Math.atan2(P[0], P[1] - Sy);
  return { theta, P, Sy, beta, pistonTop: Sy - K326.PISTON_DROP };
}

// ── z 축 도우미(모델 쪽에서도 쓴다) ──

/** 모양을 z0~z1 깊이로 압출 */
export function zExt(shape: THREE.Shape | THREE.Shape[], z0: number, z1: number, c = 0, seg = 24): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, seg);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** z 축 원통(깊이 z0~z1, 끝 모따기 c0·c1) */
export function zRod(r: number, z0: number, z1: number, c0 = 0, c1 = 0, segs = 40): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, z0, z1, c0, c1), segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/** z 축 관 */
export function zTube(rIn: number, rOut: number, z0: number, z1: number, c = 0, segs = 48): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1, c), segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/** z 축 육각 너트(깊이 z0~z1) */
export function zHex(af: number, z0: number, z1: number, bore = 0): THREE.BufferGeometry {
  const g = hexPrism(af, z1 - z0, true, true, bore);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

// ── 윤곽 ──

/** 틀 윤곽(세계 xy): 넓은 다리 둘 + 아치(실린더 자리) + 세로 홈이 난 위로 좁아지는 기둥 + 갓 */
export function frame326(): THREE.Shape {
  const pts: V2[] = [[-0.5, 0.18], [-0.3, 0.18], [-0.3, 0.95], [-0.115, 0.95], [-0.115, 1.7]];
  for (let k = 1; k < 12; k++) {
    const a = Math.PI * (1 - k / 12); // 홈 윗등: 반지름 0.115 반원, 180°→0° 15° 간격(끝점은 다음 점과 같아 뺌)
    pts.push([0.115 * Math.cos(a), 1.7 + 0.115 * Math.sin(a)]);
  }
  pts.push([0.115, 1.7], [0.115, 0.95], [0.3, 0.95], [0.3, 0.18], [0.5, 0.18], [0.34, 1.9], [0.42, 1.95], [0.42, 1.98], [-0.42, 1.98], [-0.42, 1.95], [-0.34, 1.9]);
  return shapeFrom(pts);
}

/** 축 받침 윤곽(세계 xy): 사각 + 위가 반원(반지름 0.13), 축 구멍 0.052 */
export function pedestal326(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.15, 1.98);
  s.lineTo(0.15, 1.98);
  s.lineTo(0.15, K326.C[1]);
  s.absarc(0, K326.C[1], 0.13, 0, Math.PI, false);
  s.lineTo(-0.15, K326.C[1]);
  s.closePath();
  s.holes.push(circlePath(0, K326.C[1], 0.052));
  return s;
}

/** 연결 막대 윤곽: 아래 눈(0,0)·위 눈(0,len) — 스타디움(반폭 0.07)이 눈 원(0.065)을 품고, 핀 구멍 0.037 둘 */
export function conRod326(len: number): THREE.Shape {
  const s = stadiumShape(0, 0, 0, len, 0.07);
  s.holes.push(circlePath(0, 0, 0.037), circlePath(0, len, 0.037));
  return s;
}

/** 실린더(고정, 축 (0,·,Z0)): 반투명 벽 + 밑·위 덮개 + 볼트 6 + 패킹 누르개 */
export function cylinder326(): THREE.Group {
  const g = new THREE.Group();
  const wall = mesh(lathe(tubeProfile(0.2, 0.24, 0.22, 0.84), 64), ghost(0x9fb4c8, 0.35));
  wall.castShadow = false; // 반투명 벽은 그림자 없이 — 피스톤이 보이게
  wall.name = 'cylinder';
  const bottom = mesh(lathe(rodProfile(0.27, 0.18, 0.22, 0, 0.008), 64), castIron());
  bottom.name = 'cylBottom';
  const top = mesh(lathe(tubeProfile(0.037, 0.27, 0.84, 0.88, 0.008), 64), castIron());
  top.name = 'cylTop';
  const gland = mesh(lathe(tubeProfile(0.037, 0.07, 0.88, 0.98, 0.006), 40), bronze());
  gland.name = 'gland';
  const bolts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const b = hexPrism(0.035, 0.02, false, true, 0);
    const a = (k * Math.PI) / 3;
    b.translate(0.235 * Math.cos(a), 0.89, 0.235 * Math.sin(a));
    bolts.push(b);
  }
  const boltMesh = mesh(merge(bolts), darkSteel());
  boltMesh.name = 'cylBolts';
  for (const m of [wall, bottom, top, gland, boltMesh]) m.position.z = K326.Z0;
  g.add(wall, bottom, top, gland, boltMesh);
  return g;
}

/** 플라이휠(크랭크 축 로컬 좌표): 테 + 바퀴살 4 + 통 + 앞면 노란 표시 */
export function flywheel326(): THREE.Group {
  const g = new THREE.Group();
  const rim = mesh(zTube(0.9, 0.98, -0.18, -0.1, 0.01, 96), castIron());
  rim.name = 'flywheel';
  const mark = mesh(new THREE.BoxGeometry(0.1, 0.03, 0.006), paint(0xf2b619));
  mark.name = 'flywheelMark';
  mark.position.set(0.94, 0, -0.097);
  rim.add(mark);
  const spokes: THREE.BufferGeometry[] = [];
  for (const deg of [45, 135, 225, 315]) {
    const b = new THREE.BoxGeometry(0.78, 0.07, 0.06); // r 0.12~0.90, 폭 0.07, z −0.17~−0.11
    b.translate(0.51, 0, -0.14);
    b.rotateZ((deg * Math.PI) / 180);
    spokes.push(b);
  }
  const spokeMesh = mesh(merge(spokes), castIron());
  spokeMesh.name = 'flywheelSpokes';
  const hub = mesh(zTube(0.05, 0.12, -0.2, -0.08, 0, 48), castIron());
  hub.name = 'flywheelHub';
  g.add(rim, spokeMesh, hub);
  return g;
}
