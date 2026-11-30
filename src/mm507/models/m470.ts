// 470 증기 해머 — 손잡이를 밀면 긴 막대·지레가 밸브 마개를 올려 증기가 피스톤 밑으로 들어가 해머를 들어 올리고,
// 손잡이를 당기면 마개가 내려 증기가 배기 관으로 빠지며 해머가 제 무게로 떨어져 달군 쇠를 친다(불꽃).
// 손잡이 각 η(t) 하나만 시간표, 나머지는 기하와 t 의 닫힌 식(키트 k470 state470).
// 설계표 docs/mm507-sheets/470.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { setMM } from '../kit/mm';
import { K470, NIN470, NOUT470, NSPARK470, frameLeg470, state470 } from '../kit/k470';
import { zExt, zRod, zTube } from '../kit/k336';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, castIron, copper, darkSteel, glass, glow, paint, rubber, steel } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 밑면 y0 에서 위로 1 인 단위 상자(원점 = 밑면 가운데) — scale 로 늘려 쓴다 */
function unitBox(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  return g;
}

/** xz 평면 모양(세계 (x, z))을 y0~y1 두께로 눕힘 */
function flatExt(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 축이 x 인 관 */
function xTube(rIn: number, rOut: number, x0: number, x1: number, y: number, z: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, x0, x1), 40);
  g.rotateZ(-Math.PI / 2);
  g.translate(0, y, z);
  return g;
}

/** 축이 y 인 관(세계 위치 (x, z)) */
function yTube(rIn: number, rOut: number, y0: number, y1: number, x: number, z: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, y0, y1), 40);
  g.translate(x, 0, z);
  return g;
}

/** 아주 옅은 유리·증기 — 광택막·뒷면·주변 반사를 꺼 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.6;
  m.envMapIntensity = 0.25;
  return m;
}

/** 증기 속 부품·점을 증기보다 나중에 그려 색이 묻히지 않게 */
function crispInSteam(root: THREE.Object3D, names: string[]): void {
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh !== true) return;
      (m.material as THREE.Material).transparent = true;
      m.renderOrder = 3;
    });
  });
}

const flow = <T extends THREE.Object3D>(o: T): T => setMM(o, { kind: 'flow' });

/** 해머 화살표(원기둥 + 원뿔), 원점 = 가운데, +y 가 화살 끝 */
function hammerArrow(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'arrowHammer';
  const mat = glow(0xd8362f, 0.85);
  const len = 0.26;
  const head = 0.1;
  const shaft = new THREE.CylinderGeometry(0.022, 0.022, len - head, 16);
  shaft.translate(0, -len / 2 + (len - head) / 2, 0);
  const cone = new THREE.ConeGeometry(0.06, head, 20);
  cone.translate(0, len / 2 - head / 2, 0);
  g.add(mesh(shaft, mat), mesh(cone, mat));
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow' });
  return g;
}

/** ㄱ자 손잡이 판 윤곽: 왼쪽 팔(−0.59 ~ 0, 반폭 0.030) + 위 팔(0 ~ 0.50, 반폭 0.020) 을 한 몸으로 */
function handArmShape(): THREE.Shape {
  const pts: V2[] = [];
  const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): void => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  pts.push([-0.59, -0.03]);
  const aR = Math.atan2(Math.sqrt(0.03 * 0.03 - 0.02 * 0.02), 0.02);
  arc(0, 0, 0.03, -Math.PI / 2, aR, 10); // 오른쪽 끝 둥근 곳 → 위 팔 오른쪽 변
  arc(0, 0.5, 0.02, 0, Math.PI, 12); // 위 팔 끝
  pts.push([-0.02, 0.03]);
  arc(-0.59, 0, 0.03, Math.PI / 2, (3 * Math.PI) / 2, 14); // 왼쪽 끝
  const sh = shapeFrom(pts);
  sh.holes.push(circlePath(0, 0, 0.026), circlePath(-0.59, 0, 0.021));
  return sh;
}

export default function buildM470(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const { F, G } = K470;

  // ── 틀: 다리 둘 · 윗들보 · 가로판 · 관 받침 ──
  const frameMat = (): THREE.Material => paint(0x98a1a8);
  const frameLegs = mesh(merge([zExt(frameLeg470(-1), -0.22, -0.04), zExt(frameLeg470(1), -0.22, -0.04)]), frameMat());
  frameLegs.name = 'frameLegs';
  const topBeam = mesh(boxGeo(-0.96, 0.96, 3.02, 3.1, -0.22, -0.04), frameMat());
  topBeam.name = 'topBeam';
  const platShape = shapeFrom([
    [-0.7, -0.215],
    [0.7, -0.215],
    [0.7, 0.335],
    [-0.7, 0.335]
  ]);
  platShape.holes.push(circlePath(0, 0.16, 0.042));
  const platform = mesh(flatExt(platShape, 2.0, 2.08), paint(0x5c6b78));
  platform.name = 'platform';
  const pipeSaddles = mesh(merge([boxGeo(-0.955, -0.895, 2.07, 2.101, -0.05, 0.2), boxGeo(-0.955, -0.895, 2.55, 2.581, -0.05, 0.2)]), castIron({ color: 0x7c8794 }));
  pipeSaddles.name = 'pipeSaddles';
  g.add(frameLegs, topBeam, platform, pipeSaddles);

  // ── 실린더·밸브 상자(고정) ──
  const cylOutline: V2[] = [
    [-0.65, 2.08],
    [0.35, 2.08],
    [0.35, 3.2],
    [-0.35, 3.2],
    [-0.35, 2.73],
    [-0.65, 2.73]
  ];
  const cylBack = mesh(zExt(shapeFrom(cylOutline), -0.04, 0), paint(0x1f3a55)); // 흰 증기가 또렷하도록 짙은 남색
  cylBack.name = 'cylBack';
  const cylGlass = mesh(zExt(shapeFrom(cylOutline), 0.32, 0.335), clearGlass(0xcfe8ff, 0.05));
  cylGlass.name = 'cylGlass';
  cylGlass.castShadow = false;
  const wallGeos: THREE.BufferGeometry[] = [
    boxGeo(0.3, 0.35, 2.08, 3.2, 0, 0.32),
    zExt(
      shapeFrom([
        [-0.46, 2.46],
        [-0.3, 2.18],
        [-0.3, 3.2],
        [-0.35, 3.2],
        [-0.35, 2.73],
        [-0.46, 2.73]
      ]),
      0,
      0.32
    ),
    zExt(
      shapeFrom([
        [-0.46, 2.08],
        [-0.3, 2.08],
        [-0.46, 2.34]
      ]),
      0,
      0.32
    ),
    boxGeo(-0.65, -0.6, 2.08, 2.115, 0, 0.32),
    boxGeo(-0.65, -0.6, 2.195, 2.595, 0, 0.32),
    boxGeo(-0.65, -0.6, 2.675, 2.69, 0, 0.32)
  ];
  const cylWalls = mesh(merge(wallGeos), paint(0x8fa0ae));
  cylWalls.name = 'cylWalls';
  const lidShape = shapeFrom([
    [-0.65, 0],
    [-0.46, 0],
    [-0.46, 0.32],
    [-0.65, 0.32]
  ]);
  lidShape.holes.push(circlePath(-0.53, 0.16, 0.015));
  const chestLid = mesh(flatExt(lidShape, 2.69, 2.73), paint(0x8fa0ae));
  chestLid.name = 'chestLid';
  const chestGland = mesh(yTube(0.015, 0.035, 2.73, 2.77, -0.53, 0.16), brass());
  chestGland.name = 'chestGland';
  const topRim = mesh(
    merge([boxGeo(-0.37, 0.37, 3.1, 3.2, 0.337, 0.365), boxGeo(-0.37, -0.352, 3.1, 3.2, 0, 0.365), boxGeo(0.352, 0.37, 3.1, 3.2, 0, 0.365)]),
    brass()
  );
  topRim.name = 'topRim';
  const stuffingBox = mesh(yTube(0.042, 0.1, 1.78, 2.0, 0, 0.16), brass());
  stuffingBox.name = 'stuffingBox';
  const glandRim = mesh(yTube(0.042, 0.14, 1.72, 1.78, 0, 0.16), darkSteel());
  glandRim.name = 'glandRim';
  g.add(cylBack, cylWalls, chestLid, chestGland, topRim, stuffingBox, glandRim, cylGlass);

  // ── 증기 관·배기 관 ──
  const steamPipe = mesh(xTube(0.04, 0.054, -1.45, -0.63, 2.155, 0.16), clearGlass(0xe0b080, 0.3));
  steamPipe.name = 'steamPipe';
  steamPipe.castShadow = false;
  const steamPipeEnd = mesh(xTube(0.054, 0.085, -1.47, -1.42, 2.155, 0.16), copper());
  steamPipeEnd.name = 'steamPipeEnd';
  const steamFlange = mesh(xTube(0.054, 0.085, -0.68, -0.65, 2.155, 0.16), copper());
  steamFlange.name = 'steamFlange';
  const corner = new THREE.SphereGeometry(0.054, 20, 14);
  corner.translate(-1.12, 2.635, 0.16);
  const exhaustPipe = mesh(merge([xTube(0.04, 0.054, -1.12, -0.63, 2.635, 0.16), yTube(0.04, 0.054, 2.635, 2.98, -1.12, 0.16), corner]), clearGlass(0xdfeaf2, 0.3));
  exhaustPipe.name = 'exhaustPipe';
  exhaustPipe.castShadow = false;
  const exhaustEnd = mesh(yTube(0.054, 0.08, 2.94, 2.98, -1.12, 0.16), darkSteel());
  exhaustEnd.name = 'exhaustEnd';
  const exhaustFlange = mesh(xTube(0.054, 0.08, -0.68, -0.65, 2.635, 0.16), darkSteel());
  exhaustFlange.name = 'exhaustFlange';
  g.add(steamPipe, steamPipeEnd, steamFlange, exhaustPipe, exhaustEnd, exhaustFlange);

  // ── 지레 받침 팔 · 받침 핀 ──
  const leverBracket = mesh(boxGeo(0.06, 0.14, 2.88, 3.12, 0.337, 0.363), castIron({ color: 0x66707b }));
  leverBracket.name = 'leverBracket';
  const pivotF = mesh(zRod(0.025, 0.337, 0.46), steel());
  pivotF.name = 'pivotF';
  pivotF.position.set(F[0], F[1], 0);
  const collarF = mesh(zTube(0.025, 0.04, 0.363, 0.398), steel());
  collarF.name = 'collarF';
  collarF.position.set(F[0], F[1], 0);
  g.add(leverBracket, pivotF, collarF);

  // ── 해머·피스톤 묶음(position.y = h) ──
  const hammerGroup = new THREE.Group();
  hammerGroup.name = 'hammerGroup';
  g.add(hammerGroup);
  const piston = mesh(boxGeo(-0.297, 0.297, 2.19, 2.29, 0.004, 0.316), paint(0xd8432f));
  piston.name = 'piston';
  const pistonRings = mesh(merge([boxGeo(-0.2995, -0.295, 2.22, 2.26, 0.006, 0.314), boxGeo(0.295, 0.2995, 2.22, 2.26, 0.006, 0.314)]), rubber({ color: 0x222222 }));
  pistonRings.name = 'pistonRings';
  const rodGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.3, 32);
  rodGeo.translate(0, 1.55, 0.16);
  const pistonRod = mesh(rodGeo, steel());
  pistonRod.name = 'pistonRod';
  const hammerCollar = mesh(boxGeo(-0.16, 0.16, 0.862, 0.912, 0.03, 0.29), steel());
  hammerCollar.name = 'hammerCollar';
  const hammer = mesh(
    zExt(
      shapeFrom([
        [-0.19, 0.442],
        [0.19, 0.442],
        [0.23, 0.5],
        [0.26, 0.862],
        [-0.26, 0.862],
        [-0.23, 0.5]
      ]),
      0,
      0.32
    ),
    darkSteel()
  );
  hammer.name = 'hammer';
  const hammerMark = mesh(boxGeo(-0.15, 0.15, 0.64, 0.67, 0.318, 0.324), paint(0xf2b619));
  hammerMark.name = 'hammerMark';
  hammerGroup.add(piston, pistonRings, pistonRod, hammerCollar, hammer, hammerMark);

  // ── 모루·달군 쇠(고정) ──
  const anvil = mesh(
    zExt(
      shapeFrom([
        [-0.5, 0.18],
        [0.5, 0.18],
        [0.47, 0.27],
        [0.42, 0.3],
        [-0.42, 0.3],
        [-0.47, 0.27]
      ]),
      -0.1,
      0.42
    ),
    castIron({ color: 0x4d5560 })
  );
  anvil.name = 'anvil';
  const workpiece = mesh(boxGeo(-0.2, 0.2, 0.3, 0.44, 0.04, 0.28), glow(0xff6a1a, 0.9));
  workpiece.name = 'workpiece';
  g.add(anvil, workpiece);

  // ── 밸브 묶음(위치 (−0.53, 2.40 + s)) ──
  const valveGroup = new THREE.Group();
  valveGroup.name = 'valveGroup';
  valveGroup.position.set(-0.53, 2.4, 0);
  g.add(valveGroup);
  const valvePlug = mesh(boxGeo(-0.0685, 0.0685, -0.06, 0.06, 0.004, 0.316), paint(0xe0b020));
  valvePlug.name = 'valvePlug';
  const vrod = new THREE.CylinderGeometry(0.014, 0.014, 0.505, 20);
  vrod.translate(0, 0.055 + 0.2525, 0.16);
  const valveRod = mesh(vrod, steel());
  valveRod.name = 'valveRod';
  const valvePin = mesh(zRod(0.016, 0.146, 0.46), steel());
  valvePin.name = 'valvePin';
  valvePin.position.set(0, 0.53, 0);
  valveGroup.add(valvePlug, valveRod, valvePin);

  // ── 밸브 지레(위치 F, rotation.z = ψ) ──
  const valveLever = new THREE.Group();
  valveLever.name = 'valveLever';
  valveLever.position.set(F[0], F[1], 0);
  g.add(valveLever);
  const leverShape = stadiumShape(-0.68, 0, 0.71, 0, 0.034);
  leverShape.holes.push(circlePath(0, 0, 0.026), circlePath(0.71, 0, 0.021), stadiumShape(-0.646, 0, -0.625, 0, 0.0165));
  const leverBar = mesh(zExt(leverShape, 0.4, 0.44), paint(0x2f9e6b));
  leverBar.name = 'leverBar';
  const pinT = mesh(zRod(0.02, 0.395, 0.495), steel());
  pinT.name = 'pinT';
  pinT.position.set(K470.RT, 0, 0);
  valveLever.add(leverBar, pinT);

  // ── 긴 막대(위치 B) ──
  const longRod = new THREE.Group();
  longRod.name = 'longRod';
  g.add(longRod);
  const rodShape = stadiumShape(0, 0, 0, K470.LROD, 0.024);
  rodShape.holes.push(circlePath(0, 0, 0.021), circlePath(0, K470.LROD, 0.021));
  const longRodBar = mesh(zExt(rodShape, 0.45, 0.48), paint(0x3b7fd0));
  longRodBar.name = 'longRodBar';
  longRod.add(longRodBar);

  // ── ㄱ자 손잡이(위치 G, rotation.z = η) ──
  const handLever = new THREE.Group();
  handLever.name = 'handLever';
  handLever.position.set(G[0], G[1], 0);
  g.add(handLever);
  const handArm = mesh(zExt(handArmShape(), 0.4, 0.44), paint(0xb04a2f));
  handArm.name = 'handArm';
  const neck = new THREE.CylinderGeometry(0.018, 0.018, 0.04, 16);
  neck.translate(0, 0.5, 0.42);
  const handNeck = mesh(neck, steel());
  handNeck.name = 'handNeck';
  const ball = new THREE.SphereGeometry(0.05, 28, 20);
  ball.translate(0, 0.55, 0.42);
  const handBall = mesh(ball, paint(0x222831));
  handBall.name = 'handBall';
  const pinB = mesh(zRod(0.02, 0.395, 0.495), steel());
  pinB.name = 'pinB';
  pinB.position.set(-K470.AB, 0, 0);
  handLever.add(handArm, handNeck, handBall, pinB);

  // ── 손잡이 받침(선반·기둥·핀·멈춤 팔·멈춤 핀) ──
  const handShelf = mesh(boxGeo(0.96, 1.6, 0.42, 0.46, -0.215, 0.395), paint(0x5c6b78));
  handShelf.name = 'handShelf';
  const handPost = mesh(boxGeo(1.36, 1.44, 0.46, 0.9, 0.3, 0.38), castIron({ color: 0x66707b }));
  handPost.name = 'handPost';
  const pivotG = mesh(zRod(0.025, 0.3, 0.46), steel());
  pivotG.name = 'pivotG';
  pivotG.position.set(G[0], G[1], 0);
  const collarG = mesh(zTube(0.025, 0.04, 0.38, 0.398), steel());
  collarG.name = 'collarG';
  collarG.position.set(G[0], G[1], 0);
  const stopArm = mesh(boxGeo(0.96, 1.6, 0.995, 1.045, -0.213, 0.385), paint(0x5c6b78));
  stopArm.name = 'stopArm';
  const stopPin = (x: number): THREE.BufferGeometry => {
    const q = zRod(0.015, 0.38, 0.445);
    q.translate(x, 1.02, 0);
    return q;
  };
  const stopPins = mesh(merge([stopPin(1.3169), stopPin(1.4831)]), brass());
  stopPins.name = 'stopPins';
  g.add(handShelf, handPost, pivotG, collarG, stopArm, stopPins);

  // ── 증기(반투명 몸체: 늘 'flow') ──
  const steamMat = clearGlass(0xffffff, 0.75); // 실린더·구멍(상태에 따라 색 바뀜)
  const steamCylinder = mesh(unitBox(), steamMat);
  steamCylinder.name = 'steamCylinder';
  steamCylinder.position.set(0, 2.082, 0.16);
  const steamPort = mesh(
    zExt(
      shapeFrom([
        [-0.46, 2.342],
        [-0.3, 2.082],
        [-0.3, 2.178],
        [-0.46, 2.458]
      ]),
      0.006,
      0.314
    ),
    steamMat
  );
  steamPort.name = 'steamPort';
  const steamChest = mesh(unitBox(), clearGlass(0xffffff, 0.75));
  steamChest.name = 'steamChest';
  steamChest.position.set(-0.53, 2.082, 0.16);
  const exhaustChest = mesh(unitBox(), clearGlass(0x7fc0ea, 0.35));
  exhaustChest.name = 'exhaustChest';
  exhaustChest.position.set(-0.53, 2.462, 0.16);
  [steamCylinder, steamPort, steamChest, exhaustChest].forEach((m) => {
    m.castShadow = false;
    flow(m);
    g.add(m);
  });

  // ── 증기 입자 · 불꽃(표시용) ──
  const dotGeo = new THREE.SphereGeometry(0.026, 12, 8);
  const inMat = glow(0xffffff, 0.9);
  const outMat = glow(0x8fd0f5, 0.6); // 빠지는(힘 빠진) 증기 = 하늘빛
  const dotsIn: THREE.Mesh[] = [];
  const dotsOut: THREE.Mesh[] = [];
  for (let i = 0; i < NIN470; i++) {
    const m = flow(mesh(dotGeo, inMat));
    m.name = 'dotsIn';
    m.castShadow = false;
    dotsIn.push(m);
    g.add(m);
  }
  for (let i = 0; i < NOUT470; i++) {
    const m = flow(mesh(dotGeo, outMat));
    m.name = 'dotsOut';
    m.castShadow = false;
    dotsOut.push(m);
    g.add(m);
  }
  const sparkGeo = new THREE.SphereGeometry(0.028, 10, 8);
  const sparkMat = glow(0xffd23a, 1);
  const sparks: THREE.Mesh[] = [];
  for (let j = 0; j < NSPARK470; j++) {
    const m = flow(mesh(sparkGeo, sparkMat));
    m.name = 'sparks';
    m.castShadow = false;
    sparks.push(m);
    g.add(m);
  }

  // ── 해머 화살표 ──
  const arrowHammer = hammerArrow();
  g.add(arrowHammer);

  crispInSteam(g, ['valveGroup', 'piston', 'pistonRings', 'pistonRod', 'dotsIn', 'dotsOut']);

  // ── 이름표 열하나(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('배기 관', v3(-1.75, 3.05, 0.5)), 'exhaustEnd'),
    leaderTo(tag('밸브 마개', v3(-1.75, 2.5, 0.5)), 'valvePlug'),
    leaderTo(tag('증기 관', v3(-1.85, 1.8, 0.5)), 'steamPipeEnd'),
    leaderTo(tag('피스톤', v3(1.55, 2.45, 0.5)), 'piston'),
    leaderTo(tag('밸브 지레', v3(1.45, 3.1, 0.5)), 'leverBar'),
    leaderTo(tag('긴 막대', v3(1.65, 1.95, 0.5)), 'longRodBar'),
    leaderTo(tag('손잡이', v3(1.98, 1.55, 0.5)), 'handBall'),
    leaderTo(tag('패킹 상자', v3(-0.68, 1.62, 0.6)), 'stuffingBox'),
    leaderTo(tag('해머', v3(-1.8, 1.15, 0.5)), 'hammer'),
    leaderTo(tag('달군 쇠', v3(-1.9, 0.62, 0.5)), 'workpiece'),
    leaderTo(tag('모루', v3(1.9, 0.28, 0.6)), 'anvil')
  );

  // ── 자세: 시간 t 만의 결정적 함수 ──
  const GREY = new THREE.Color(0x7fc0ea);
  const WHITE = new THREE.Color(0xffffff);
  let st = state470(0);
  const apply = (): void => {
    st = state470(t);
    const { eta, B, T, psi, s, h } = st;
    handLever.rotation.z = eta;
    longRod.position.set(B[0], B[1], 0);
    longRod.rotation.z = Math.atan2(T[1] - B[1], T[0] - B[0]) - Math.PI / 2;
    valveLever.rotation.z = psi;
    valveGroup.position.y = 2.4 + s;
    hammerGroup.position.y = h;

    // 증기 몸체
    const open = s > 0.005;
    steamMat.color.copy(open ? WHITE : GREY);
    steamMat.opacity = open ? 0.75 : 0.4;
    steamCylinder.scale.set(0.596, 0.106 + h, 0.308);
    steamChest.scale.set(0.136, 0.256 + s, 0.308);
    exhaustChest.scale.set(0.136, 0.226 - s, 0.308);
    exhaustChest.position.y = 2.462 + s;

    st.dotsIn.forEach((d, i) => {
      dotsIn[i]!.visible = d.on;
      dotsIn[i]!.position.set(d.x, d.y, 0.16);
      dotsIn[i]!.scale.setScalar(d.size);
    });
    st.dotsOut.forEach((d, i) => {
      dotsOut[i]!.visible = d.on;
      dotsOut[i]!.position.set(d.x, d.y, 0.16);
      dotsOut[i]!.scale.setScalar(d.size);
    });
    st.sparks.forEach((p, j) => {
      sparks[j]!.visible = p.on;
      sparks[j]!.position.set(p.x, p.y, p.z);
      sparks[j]!.scale.setScalar(Math.max(1e-3, p.size));
    });

    // 해머 화살표: 빠르기 > 0.05 위, < −0.05 아래, 아니면 숨김
    if (st.vh > 0.05) {
      arrowHammer.visible = true;
      arrowHammer.rotation.z = 0;
    } else if (st.vh < -0.05) {
      arrowHammer.visible = true;
      arrowHammer.rotation.z = Math.PI;
    } else {
      arrowHammer.visible = false;
    }
    arrowHammer.position.set(0.46, 0.66 + h, 0.34);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.05, 1.95, 6.1], target: [0.05, 1.68, 0.15] },
    notes: () => {
      const { tau, eta, s, h } = st;
      const e = eta / DEG;
      return [
        { label: '손잡이', value: e > 1 ? '증기 넣기' : e < -1 ? '증기 빼기' : '바꾸는 중' },
        { label: '밸브', value: s > 0.005 ? '열림 — 증기가 피스톤 밑으로' : s < -0.005 ? '배기로 열림 — 증기가 빠짐' : '구멍을 막음' },
        { label: '해머', value: tau < 0.35 || tau >= 2.5316 ? '달군 쇠 위' : tau < 1.8992 ? '올라감' : '떨어짐' },
        { label: '해머 높이', value: h.toFixed(2) },
        { label: '메모', value: '증기는 해머를 들어 올리기만 한다. 증기를 빼면 해머가 제 무게로 떨어져 내리친다' },
        { label: '메모', value: '증기를 뺀 뒤에도 올라가던 기세로 조금 더 올랐다가 떨어진다. 손잡이로 증기를 더 일찍 빼면 낮게 올라가 약하게 친다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
