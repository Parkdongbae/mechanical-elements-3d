// 354 끝없는 홈 십자머리 전용 키트 — 상수·닫힌 식 운동(state354)·홈 윤곽 점 목록·십자머리 묶음·크랭크 묶음.
// 설계표 docs/mm507-sheets/354.md 의 치수 그대로(점 목록은 설계표에서 옮김).
import * as THREE from 'three';
import { brass, darkSteel, ghost, paint, steel } from '../../models/materials';
import { circlePath, circlePts, lathe, mesh, pathFrom, rodProfile, roundedRect, shapeFrom, tubeProfile, hexPrism, type V2 } from '../../models/parts/geom';
import { zExt, zRod } from './k326';

const OUTER_PTS: V2[] = [
  [0.0000, -0.0830], [0.0202, -0.0870], [0.0691, -0.1095], [0.1115, -0.1256],
  [0.1472, -0.1361], [0.1825, -0.1439], [0.2214, -0.1492], [0.2599, -0.1508],
  [0.2956, -0.1485], [0.3300, -0.1424], [0.3630, -0.1317], [0.3919, -0.1172],
  [0.4165, -0.0990], [0.4364, -0.0775], [0.4514, -0.0525], [0.4603, -0.0256],
  [0.4630, 0.0022], [0.4594, 0.0298], [0.4521, 0.0510], [0.4408, 0.0713],
  [0.4259, 0.0899], [0.4083, 0.1059], [0.3871, 0.1200], [0.3638, 0.1314],
  [0.3384, 0.1402], [0.3100, 0.1465], [0.2774, 0.1502], [0.2439, 0.1506],
  [0.2080, 0.1478], [0.1721, 0.1419], [0.1079, 0.1243], [0.0673, 0.1087],
  [0.0202, 0.0870], [-0.0006, 0.0830], [-0.0195, 0.0867], [-0.0841, 0.1156],
  [-0.1439, 0.1353], [-0.2013, 0.1469], [-0.2567, 0.1508], [-0.2941, 0.1487],
  [-0.3290, 0.1426], [-0.3612, 0.1324], [-0.3902, 0.1182], [-0.4149, 0.1004],
  [-0.4351, 0.0792], [-0.4501, 0.0553], [-0.4594, 0.0298], [-0.4630, 0.0022],
  [-0.4603, -0.0256], [-0.4514, -0.0525], [-0.4364, -0.0775], [-0.4165, -0.0990],
  [-0.3919, -0.1172], [-0.3630, -0.1317], [-0.3300, -0.1424], [-0.2956, -0.1485],
  [-0.2599, -0.1508], [-0.2214, -0.1492], [-0.1825, -0.1439], [-0.1472, -0.1361],
  [-0.1115, -0.1256], [-0.0691, -0.1095], [-0.0202, -0.0870]
];

const HOLE_PTS: V2[] = [
  [0.0012, 0.0380], [-0.0154, 0.0393], [-0.0324, 0.0435], [-0.1073, 0.0763],
  [-0.1390, 0.0871], [-0.1715, 0.0957], [-0.2026, 0.1016], [-0.2325, 0.1050],
  [-0.2610, 0.1058], [-0.2888, 0.1040], [-0.3182, 0.0989], [-0.3439, 0.0909],
  [-0.3666, 0.0799], [-0.3859, 0.0661], [-0.4012, 0.0495], [-0.4116, 0.0313],
  [-0.4171, 0.0117], [-0.4175, -0.0086], [-0.4126, -0.0288], [-0.4024, -0.0478],
  [-0.3874, -0.0647], [-0.3681, -0.0790], [-0.3449, -0.0905], [-0.3182, -0.0989],
  [-0.2888, -0.1040], [-0.2567, -0.1058], [-0.2325, -0.1050], [-0.2072, -0.1023],
  [-0.1810, -0.0978], [-0.1554, -0.0918], [-0.1274, -0.0834], [-0.1004, -0.0737],
  [-0.0324, -0.0435], [-0.0166, -0.0395], [0.0000, -0.0380], [0.0166, -0.0395],
  [0.0324, -0.0435], [0.0800, -0.0652], [0.1089, -0.0769], [0.1422, -0.0881],
  [0.1747, -0.0965], [0.2072, -0.1023], [0.2383, -0.1053], [0.2679, -0.1056],
  [0.2966, -0.1030], [0.3207, -0.0983], [0.3436, -0.0910], [0.3635, -0.0817],
  [0.3805, -0.0705], [0.3949, -0.0571], [0.4060, -0.0423], [0.4136, -0.0259],
  [0.4175, -0.0086], [0.4171, 0.0117], [0.4116, 0.0313], [0.4012, 0.0495],
  [0.3859, 0.0661], [0.3666, 0.0799], [0.3439, 0.0909], [0.3182, 0.0989],
  [0.2888, 0.1040], [0.2610, 0.1058], [0.2325, 0.1050], [0.2026, 0.1016],
  [0.1714, 0.0957], [0.1390, 0.0871], [0.1073, 0.0763], [0.0324, 0.0435],
  [0.0166, 0.0395]
];

const ISLAND_R_PTS: V2[] = [
  [0.1209, 0.0000], [0.1568, -0.0131], [0.1909, -0.0222], [0.2250, -0.0280],
  [0.2566, -0.0298], [0.2866, -0.0277], [0.3124, -0.0215], [0.3232, -0.0170],
  [0.3325, -0.0115], [0.3391, -0.0055], [0.3420, 0.0000], [0.3391, 0.0055],
  [0.3325, 0.0115], [0.3232, 0.0170], [0.3124, 0.0215], [0.2866, 0.0277],
  [0.2566, 0.0298], [0.2250, 0.0280], [0.1909, 0.0222], [0.1568, 0.0131]
];

export const K354 = {
  /** 원판 중심(세계) */
  C: [0, 1.71] as V2,
  R: 0.38,
  R_PIN: 0.035,
  DELTA: 0.174533,
  SLOPE: 0.256146,
  AQ: 0.733804,
  PERIOD: 6,
  ROD_HALF: 1.11,
  OUTER: OUTER_PTS,
  HOLE: HOLE_PTS,
  ISLAND_R: ISLAND_R_PTS
} as const;

/** 십자머리 높이 Y(θ) — 삼각파 + 끝 ±10° 포물선(원점 = 홈 원점, C 기준) */
export function yOf354(theta: number): number {
  const TAU = Math.PI * 2;
  const H = Math.PI / 2;
  let p = ((((theta + H) % TAU) + TAU) % TAU) - H;
  if (p > H) p = Math.PI - p;
  const d = K354.DELTA;
  if (p > H - d) return -K354.AQ * (p - H) * (p - H) + K354.R;
  if (p < -H + d) return K354.AQ * (p + H) * (p + H) - K354.R;
  return K354.SLOPE * p;
}

export interface State354 {
  theta: number;
  Y: number;
  pin: V2;
  groove: V2;
}

/** t 에서의 모든 자세 — 원판 각만 시간으로, 십자머리 높이는 닫힌 식 */
export function state354(t: number): State354 {
  const theta = (2 * Math.PI * t) / K354.PERIOD;
  const Y = yOf354(theta);
  const c = K354.R * Math.cos(theta);
  const s = K354.R * Math.sin(theta);
  return { theta, Y, pin: [c, K354.C[1] + s], groove: [c, s - Y] };
}

function mirrorX(pts: readonly V2[]): V2[] {
  return pts.map(([x, y]) => [-x, y] as V2).reverse();
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 십자머리 묶음(원점 = 홈 원점): 바닥판·홈 테·섬 둘·막대 보스·왕복 막대 */
export function crossHead354(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'crossHeadGroup';
  const outer = shapeFrom(K354.OUTER as unknown as V2[]);
  const floor = named(mesh(zExt(shapeFrom(K354.OUTER as unknown as V2[]), 0.035, 0.065, 0.003), darkSteel()), 'grooveFloor');
  outer.holes.push(pathFrom(K354.HOLE as unknown as V2[]));
  const frame = named(mesh(zExt(outer, 0.065, 0.115, 0.004), steel()), 'crossHead');
  const islR = named(mesh(zExt(shapeFrom(K354.ISLAND_R as unknown as V2[]), 0.065, 0.115, 0.004), steel()), 'islandR');
  const islL = named(mesh(zExt(shapeFrom(mirrorX(K354.ISLAND_R)), 0.065, 0.115, 0.004), steel()), 'islandL');
  // 검사용 윤곽: 핀이 늘 홈 안(바깥 벽 HOLE 안, 섬 밖)에 있는지
  frame.userData.outlines = { grooveHole: K354.HOLE as unknown as V2[], islandR: K354.ISLAND_R as unknown as V2[], islandL: mirrorX(K354.ISLAND_R) };
  const bossShape = roundedRect(-0.06, -0.09, 0.06, 0.09, 0.008);
  bossShape.holes.push(circlePath(0, 0, 0.035));
  const boss = named(mesh(zExt(bossShape, -0.045, 0.035, 0.004), steel()), 'rodBoss');
  const rod = named(mesh(lathe(rodProfile(0.035, -K354.ROD_HALF, K354.ROD_HALF, 0.006, 0.006), 32), steel()), 'rod');
  g.add(floor, frame, islR, islL, boss, rod);
  return g;
}

/** 크랭크 묶음(원판 중심 로컬, z 가 앞): 원판 면·테·표시·통·핀·축·칼라·너트 */
export function crank354(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'crankGroup';
  const face = named(mesh(zRod(0.41, 0.135, 0.165), ghost(0xc9b48a, 0.3)), 'diskFace');
  face.castShadow = false;
  const rimGeo = lathe(tubeProfile(0.41, 0.44, 0.13, 0.17, 0.006), 96);
  rimGeo.rotateX(Math.PI / 2);
  const rim = named(mesh(rimGeo, brass()), 'diskRim');
  const mark = named(mesh(new THREE.BoxGeometry(0.06, 0.02, 0.004), paint(0xf2b619)), 'diskMark');
  mark.position.set(-0.425, 0, 0.172);
  const hub = named(mesh(zRod(0.07, 0.13, 0.2), darkSteel()), 'diskHub');
  const pinGeo = zRod(K354.R_PIN, 0.07, 0.15, 0, 0.004);
  const pin = named(mesh(pinGeo, steel()), 'crankPin');
  pin.position.set(K354.R, 0, 0);
  pin.userData.outlines = { pin: circlePts(K354.R_PIN, 24) };
  const shaft = named(mesh(zRod(0.04, 0.13, 0.48, 0, 0.004), steel()), 'diskShaft');
  const collarGeo = lathe(tubeProfile(0.04, 0.06, 0.355, 0.37), 40);
  collarGeo.rotateX(Math.PI / 2);
  const collar = named(mesh(collarGeo, steel()), 'diskCollar');
  const nutGeo = hexPrism(0.1, 0.03, true, true, 0.04);
  nutGeo.rotateX(Math.PI / 2);
  nutGeo.translate(0, 0, 0.445);
  const nut = named(mesh(nutGeo, steel()), 'diskNut');
  g.add(face, rim, mark, hub, pin, shaft, collar, nut);
  return g;
}
