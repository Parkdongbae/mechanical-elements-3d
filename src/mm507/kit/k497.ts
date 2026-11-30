// 497 원심 송풍기 전용 키트 — 상수·다각형 K497, 몸통 묶음 casing497(), 날개차 rotor497(), 공기 점 닫힌 식 airDot497().
// 설계표 docs/mm507-sheets/497.md 의 치수·식 그대로. 몸통·날개차 좌표는 축 가운데 W = (−0.30, 1.75) 를 원점으로 적는다.
import * as THREE from 'three';
import { brass, castIron, darkSteel, glass, paint, steel, wood } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const D2R = Math.PI / 180;

/** 공용 상수 — 축 가운데 W, 공기 점 주기 T(초)·개수 N, 팔·날개 다각형(반시계, 판화 자세 = 0°) */
export const K497 = {
  W: [-0.30, 1.75] as [number, number],
  T: 7.2,
  N: 90,
  ARM_PTS: [
    [0.1854, -0.0749], [0.3375, -0.0414], [0.4597, -0.0161], [0.5329, 0.0128],
    [0.5848, 0.0305], [0.6362, 0.05], [0.688, 0.0694], [0.7408, 0.0861],
    [0.795, 0.0978], [0.8186, 0.137], [0.7839, 0.1595], [0.6834, 0.1515],
    [0.5693, 0.1107], [0.453, 0.0799], [0.3299, 0.0823], [0.1732, 0.1]
  ] as V2[],
  BLADE_PTS: [
    [0.5471, -0.0208], [0.5997, -0.0029], [0.6517, 0.0168], [0.7024, 0.0358],
    [0.7521, 0.0516], [0.8012, 0.0622], [0.8501, 0.0658], [0.8994, 0.0608],
    [0.9495, 0.0459], [1.0002, 0.0201], [1.052, -0.0178], [1.078, 0.0178],
    [1.0233, 0.0576], [0.9659, 0.0867], [0.9081, 0.1039], [0.8508, 0.1098],
    [0.795, 0.1058], [0.7408, 0.0941], [0.688, 0.0774], [0.6362, 0.058],
    [0.5848, 0.0385], [0.5329, 0.0208]
  ] as V2[]
};

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 앞·뒤 옆판 공용 윤곽(반시계): 원 반지름 1.19 각 −26°~270° 를 4° 간격 + 주둥이 상단 모서리 */
function plateShape(): THREE.Shape {
  const pts: V2[] = [];
  for (let k = 0; k <= 74; k++) {
    const a = (-26 + 4 * k) * D2R;
    pts.push([1.19 * Math.cos(a), 1.19 * Math.sin(a)]);
  }
  pts.push([1.88, -1.19], [1.88, -0.565], [1.07, -0.565]);
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, 0, 0.478)); // 옆면 둥근 구멍
  return s;
}

/** 다각형을 aDeg 로 돌린 점 목록 */
function rotPts(pts: V2[], aDeg: number): V2[] {
  if (aDeg === 0) return pts;
  const c = Math.cos(aDeg * D2R);
  const s = Math.sin(aDeg * D2R);
  return pts.map(([x, y]) => [x * c - y * s, x * s + y * c]);
}

/** 몸통(casing) + 받침대(plinth) — 모두 고정. casing 안 좌표는 W 원점 */
export function casing497(): THREE.Group {
  const root = new THREE.Group();
  const casing = new THREE.Group();
  casing.name = 'casing';
  casing.position.set(K497.W[0], K497.W[1], 0);
  const iron = (): THREE.MeshStandardMaterial => castIron({ color: 0x3f4a57 });
  // 둥근 벽: 반지름 1.165~1.205, 각 −26°~270°, z ±0.17
  const wall = mesh(extrude(annularSector(1.165, 1.205, -0.45379, 4.71239), 0.34), iron());
  wall.name = 'casingWall';
  // 아랫벽(주둥이 아랫벽으로 이어짐) · 주둥이 윗벽 · 입술
  const floor = mesh(boxGeo(-0.005, 1.89, -1.205, -1.165, -0.17, 0.17), iron());
  floor.name = 'floorWall';
  const spoutTop = mesh(boxGeo(1.062, 1.89, -0.585, -0.545, -0.17, 0.17), iron());
  spoutTop.name = 'spoutTop';
  const lipGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.34, 24);
  lipGeo.rotateX(Math.PI / 2);
  const lip = mesh(lipGeo, iron());
  lip.name = 'lip';
  lip.position.set(1.062, -0.545, 0);
  // 주둥이 끝 테(한 메시: 위·아래 밴드)
  const flange = mesh(
    merge([boxGeo(1.86, 1.91, -0.585, -0.46, -0.2, 0.2), boxGeo(1.86, 1.91, -1.29, -1.165, -0.2, 0.2)]),
    paint(0xb5432c)
  );
  flange.name = 'spoutFlange';
  // 뒤 옆판(크림색, 구멍 0.478) z −0.20~−0.168
  const backMat = paint(0xf1e6c8);
  backMat.emissive.setHex(0xf1e6c8); // 벽 그늘이 얼룩처럼 도드라지지 않게 조금 밝힌다
  backMat.emissiveIntensity = 0.3;
  const backPlate = mesh(extrude(plateShape(), 0.032), backMat);
  backPlate.name = 'backPlate';
  backPlate.position.z = -0.184;
  // 앞 투명판 z 0.170~0.180 (유리는 그늘을 버린다)
  const frontMat = glass(0xdff1ff, 0.05); // 맑게: 번쩍임·뒷면 겹침 없이
  frontMat.clearcoat = 0;
  frontMat.roughness = 0.9;
  frontMat.side = THREE.FrontSide;
  const frontPlate = mesh(extrude(plateShape(), 0.01), frontMat);
  frontPlate.name = 'frontPlate';
  frontPlate.position.z = 0.175;
  frontPlate.castShadow = false;
  // 미리보기가 castShadow 를 다시 켜도 그늘(뒤 옆판의 얼룩)이 생기지 않게 — 그림자 지도에 깊이를 쓰지 않는다
  frontPlate.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, colorWrite: false, depthWrite: false });
  // 구멍 테 둘(파랑) — rotateX(π/2) 로 lathe 축 y → z
  const inletFrontGeo = lathe(tubeProfile(0.478, 0.525, 0.165, 0.205, 0.008), 64);
  inletFrontGeo.rotateX(Math.PI / 2);
  const inletFront = mesh(inletFrontGeo, paint(0x1565c0));
  inletFront.name = 'inletFront';
  const inletBackGeo = lathe(tubeProfile(0.478, 0.525, -0.175, -0.155, 0.004), 64);
  inletBackGeo.rotateX(Math.PI / 2);
  const inletBack = mesh(inletBackGeo, paint(0x1565c0));
  inletBack.name = 'inletBack';
  // 베어링(뒤판 앞면 z −0.30 에 붙음)
  const bearingGeo = lathe(tubeProfile(0.102, 0.19, -0.3, -0.15, 0.006), 48);
  bearingGeo.rotateX(Math.PI / 2);
  const bearing = mesh(bearingGeo, darkSteel());
  bearing.name = 'bearing';
  // 베어링 세로 다리 둘(한 메시) — 안쪽 끝은 베어링에, 바깥 끝은 뒤 옆판에 묻힘
  const legs = mesh(
    merge([boxGeo(-0.1, 0.1, 0.17, 0.5, -0.195, -0.16), boxGeo(-0.1, 0.1, -0.5, -0.17, -0.195, -0.16)]),
    paint(0x6b7480)
  );
  legs.name = 'bearingLegs';
  casing.add(wall, floor, spoutTop, lip, flange, backPlate, frontPlate, inletFront, inletBack, bearing, legs);
  // 받침대(세계 좌표 다각형, z ±0.16) — 윗변이 몸통 바깥(반지름 1.205)에 0.01 물림
  const plinth = mesh(
    extrude(
      shapeFrom([
        [-0.709, 0.18], [0.9, 0.18], [0.9, 0.555], [-0.3, 0.555],
        [-0.404, 0.56], [-0.508, 0.573], [-0.609, 0.596], [-0.709, 0.627]
      ]),
      0.32
    ),
    wood(0x6e4a2a)
  );
  plinth.name = 'plinth';
  root.add(casing, plinth);
  return root;
}

/** 날개차 그룹(name rotor, 위치 W) — 축·축 통·팔 셋·날개 셋. rotation.z = θ 로 돌린다 */
export function rotor497(): THREE.Group {
  const rotor = new THREE.Group();
  rotor.name = 'rotor';
  rotor.position.set(K497.W[0], K497.W[1], 0);
  // 축: z −0.29~0.18 (뒤쪽은 베어링 속으로)
  const shaftGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.47, 40);
  shaftGeo.rotateX(Math.PI / 2);
  shaftGeo.translate(0, 0, -0.055);
  const shaft = mesh(shaftGeo, steel());
  shaft.name = 'shaft';
  // 축 앞면 노란 표시
  const mark = mesh(boxGeo(0.02, 0.09, -0.012, 0.012, 0.178, 0.186), paint(0xf2b619));
  mark.name = 'shaftMark';
  // 축 통(통짜, z ±0.12) — 축이 지나가며 함께 돈다
  const hubGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.24, 48);
  hubGeo.rotateX(Math.PI / 2);
  const hub = mesh(hubGeo, brass());
  hub.name = 'hub';
  // 팔 셋(한 메시, z ±0.05) — 날개의 앞쪽 면에 0.008 물림
  const arms = mesh(merge([0, 120, 240].map((a) => extrude(shapeFrom(rotPts(K497.ARM_PTS, a)), 0.1))), paint(0x2e3540));
  arms.name = 'arms';
  // 날개 셋(한 메시, z ±0.14)
  const bladeMat = paint(0xe0560f);
  bladeMat.clearcoat = 0; // 비스듬한 옆면이 하늘빛을 반사해 분홍으로 바래지 않게
  bladeMat.roughness = 0.75;
  bladeMat.specularIntensity = 0.15;
  const blades = mesh(merge([0, 120, 240].map((a) => extrude(shapeFrom(rotPts(K497.BLADE_PTS, a)), 0.28))), bladeMat);
  blades.name = 'blades';
  rotor.add(shaft, mark, hub, arms, blades);
  return rotor;
}

export interface AirDot497 {
  /** 단계 ①들어옴 ②날개 사이 ③벽 따라 ④주둥이 */
  stage: 1 | 2 | 3 | 4;
  x: number;
  y: number;
  z: number;
  color: number;
  visible: boolean;
}

const C_IN = 0x39c6f0; // 들어올 때 밝은 하늘색
const C_MID = 0x1769d2; // 날개 사이 파랑
const C_OUT = 0x0a2f9e; // 벽·주둥이 짙은 남색

function mixHex(a: number, b: number, k: number): number {
  const u = Math.max(0, Math.min(1, k));
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  return (Math.round(ar + (br - ar) * u) << 16) | (Math.round(ag + (bg - ag) * u) << 8) | Math.round(ab + (bb - ab) * u);
}

const frac = (v: number): number => v - Math.floor(v);
const mod = (a: number, m: number): number => a - m * Math.floor(a / m);

/** 날개차 각 θ(라디안) — 반시계, 한 바퀴 3 초, t 0 = 판화 자세 56° */
export function state497(t: number): { theta: number } {
  return { theta: (56 + 120 * t) * D2R };
}

/** 공기 점 j 의 자리·색·보임(축 가운데 좌표, 모두 t 의 닫힌 식). ①들어옴 ②날개 사이 ③벽 따라 ④주둥이 */
export function airDot497(j: number, t: number): AirDot497 {
  const a = mod(t - 0.08 * j, K497.T); // 나이
  const ts = t - a; // 나온 때
  // 배치 상수 둘은 점이 벽·주둥이에서 줄지어 뭉치지 않게 고른 값(서로 겹친 점 24% → 5%, 날개·벽과의 거리는 그대로 0.0419·0.045)
  const psi = 60 * (frac(0.835765 * j) + 0.5) + 120 * (j % 3); // 날개 사이 가운데 ±30°
  const f = frac(0.432767 * j + 0.13);
  const zj = 0.09 * (2 * frac(0.754877 * j) - 1);
  const phi = (tau: number): number => 56 + 120 * tau + psi;
  if (a < 0.6) {
    // ① 들어옴: 각 고정, 반지름 0.36, z0(앞 0.70/뒤 −0.28) → z_j
    const ang = phi(ts + 0.6) * D2R;
    const z0 = j % 2 === 0 ? 0.7 : -0.28;
    return { stage: 1, x: 0.36 * Math.cos(ang), y: 0.36 * Math.sin(ang), z: z0 + (zj - z0) * (a / 0.6), color: C_IN, visible: true };
  }
  const alphaE = mod(phi(ts + 1.6), 360); // 나갈 때의 각
  let d: number;
  let g: number;
  if (alphaE >= 270 && alphaE <= 326) {
    d = 0;
    g = (alphaE - 270) / 56;
  } else {
    d = mod(270 + 35 * f - alphaE, 360);
    g = f;
  }
  if (a < 1.6) {
    // ② 날개 사이: 날개와 함께 돌며 바깥으로 밀려남
    const vv = a - 0.6;
    const r = 0.36 + 0.76 * vv * vv;
    const ang = phi(t) * D2R;
    return { stage: 2, x: r * Math.cos(ang), y: r * Math.sin(ang), z: zj, color: mixHex(C_IN, C_MID, vv), visible: true };
  }
  const pressed = mixHex(C_MID, C_OUT, Math.min(1, (a - 1.6) / 0.8));
  if (a < 1.6 + d / 100) {
    // ③ 벽을 따라 돎
    const ang = (alphaE + 100 * (a - 1.6)) * D2R;
    return { stage: 3, x: 1.12 * Math.cos(ang), y: 1.12 * Math.sin(ang), z: zj, color: pressed, visible: true };
  }
  // ④ 주둥이: p(벽) → q(주둥이 끝) → 밖으로 뿜음 → 숨김
  const b = a - 1.6 - d / 100;
  const px = 1.12 * Math.cos((alphaE + d) * D2R);
  const py = 1.12 * Math.sin((alphaE + d) * D2R);
  const qx = 1.9;
  const qy = -1.09 + 0.44 * g;
  const l = Math.hypot(qx - px, qy - py);
  const s = 1.6 * b;
  if (s < l) {
    const u = s / l;
    return { stage: 4, x: px + (qx - px) * u, y: py + (qy - py) * u, z: zj, color: pressed, visible: true };
  }
  if (s < l + 0.3) return { stage: 4, x: 1.9 + s - l, y: qy, z: zj, color: pressed, visible: true };
  return { stage: 4, x: 0, y: 0, z: zj, color: pressed, visible: false };
}
