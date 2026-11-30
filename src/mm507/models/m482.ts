// 482 가스 압력 조절기(파워스의 특허) — 본관 압력이 세지면 넓은 컵 H 가 떠오르고, 지렛대 d 가 밸브 D 를 수은 속으로 눌러
// 홈 b 의 틈을 좁힌다. 그래서 본관 압력이 변해도 버너로 가는 가스(불꽃)는 그대로이다.
// 본관 압력 m(t) 하나만 시간표, 나머지는 모두 m 의 닫힌 식(키트 k482 state482). 설계표 docs/mm507-sheets/482.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { setMM } from '../kit/mm';
import { zExt } from '../kit/k336';
import { along482, archTube482, flowArrow482, skirt482, state482, type V2 } from '../kit/k482';
import { circlePath, lathe, merge, mesh, shapeFrom, stadiumShape, tubeProfile } from '../../models/parts/geom';
import { brass, copper, glow, paint, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const frac = (x: number): number => x - Math.floor(x);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
type Box6 = [number, number, number, number, number, number];
const boxes = (list: Box6[]): THREE.BufferGeometry => merge(list.map((b) => boxGeo(...b)));

/** z 축 원기둥(CylinderGeometry — 끝면이 둥근 판) */
function cylZ(r: number, z0: number, z1: number, cx: number, cy: number, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}
/** y 축 원기둥 */
function cylY(r: number, y0: number, y1: number, cx: number, cz: number, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, seg);
  g.translate(cx, (y0 + y1) / 2, cz);
  return g;
}

/** 표시용(물·가스·수은·불꽃) 표식 — 화살표를 꺼도 남게 kind 'flow' */
const flow = <T extends THREE.Object3D>(o: T): T => setMM(o, { kind: 'flow' });

/** 두 점 사이 길쭉한 구멍(반지름 r 인 두 반원) */
function slotPath(xa: number, xb: number, r: number): THREE.Path {
  const p = new THREE.Path();
  p.absarc(xa, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  p.lineTo(xb, -r);
  p.absarc(xb, 0, r, -Math.PI / 2, Math.PI / 2, false);
  p.closePath();
  return p;
}

/** 가스 점 길 A·B·C(B 는 틈 가운데 높이 yg 에 따라 바뀜) */
const PATH_A: V2[] = [
  [1.05, 0.51],
  [0.14, 0.51],
  [0.14, 1.97],
  [0.205, 2.0]
];
const pathB = (yg: number): V2[] => [
  [0.205, 2.0],
  [0.265, 1.99],
  [0.265, yg],
  [0.36, yg],
  [0.36, 2.4]
];
const PATH_C: V2[] = [
  [0.36, 2.4],
  [-0.7, 2.4],
  [-0.8, 1.5],
  [-1.0, 1.09],
  [-1.79, 1.09],
  [-1.79, 1.2]
];

const NDOTS = 84;
const CYCLE = 10.5;

export default function buildM482(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 몸(회청, 한 메시) ──
  const body = mesh(
    boxes([
      [-1.6, -1.47, 1.37, 2.72, -0.22, 0.42],
      [0.62, 0.75, 1.37, 2.72, -0.22, 0.42],
      [-1.47, -1.3, 1.37, 1.52, -0.22, 0.42],
      [-0.2, 0.62, 1.37, 1.52, -0.22, 0.27],
      [-0.2, -0.028, 1.37, 1.52, 0.27, 0.42],
      [0.228, 0.62, 1.37, 1.52, 0.27, 0.42],
      [0.4, 0.46, 1.52, 1.96, -0.22, 0.42]
    ]),
    paint(0x56697a)
  );
  body.name = 'body';
  g.add(body);

  // ── F 방(옅은 회청) ──
  const chamberF = mesh(
    boxes([
      [-1.3, -1.22, 1.18, 1.96, -0.22, 0.42],
      [-1.3, -1.22, 0.88, 1.0, -0.22, 0.42],
      [-1.22, -0.32, 0.88, 0.95, -0.22, 0.42],
      [-0.32, -0.2, 0.88, 1.96, -0.22, 0.42]
    ]),
    paint(0x8fa0ab)
  );
  chamberF.name = 'chamberF';
  g.add(chamberF);

  // ── 뒤판 ──
  const backPlate = mesh(
    boxes([
      [-1.59, 0.74, 1.38, 2.9, -0.245, -0.218],
      [-1.29, -0.21, 0.89, 1.38, -0.245, -0.218]
    ]),
    paint(0xdfe4e2)
  );
  backPlate.name = 'backPlate';
  g.add(backPlate);

  // ── 구멍 F 테 · 나가는 관 · 받침 ──
  const portF = mesh(
    boxes([
      [-1.225, -1.205, 0.985, 1.0, -0.1, 0.425],
      [-1.225, -1.205, 1.18, 1.195, -0.1, 0.425]
    ]),
    paint(0xf2b619)
  );
  portF.name = 'portF';
  const outletDuct = mesh(
    boxes([
      [-1.9, -1.3, 1.18, 1.22, -0.1, 0.418],
      [-1.9, -1.3, 0.96, 1.0, -0.1, 0.418],
      [-1.9, -1.86, 1.0, 1.18, -0.1, 0.418],
      [-1.86, -1.3, 1.0, 1.18, -0.1, -0.08]
    ]),
    paint(0x8fa0ab)
  );
  outletDuct.name = 'outletDuct';
  const outletPost = mesh(boxGeo(-1.84, -1.74, 0.18, 0.962, 0.05, 0.27), wood(0x7a5a3a));
  outletPost.name = 'outletPost';
  g.add(portF, outletDuct, outletPost);

  // ── 버너(보충) + 불꽃 ──
  const burner = mesh(lathe(tubeProfile(0.025, 0.045, 1.215, 1.56), 32), brass());
  burner.name = 'burner';
  burner.position.set(-1.79, 0, 0.2);
  g.add(burner);
  const flameMatOut = glow(0x3a7bff, 0.9);
  flameMatOut.transparent = true;
  flameMatOut.opacity = 0.55;
  flameMatOut.depthWrite = false;
  const flameOut = mesh(new THREE.ConeGeometry(0.055, 0.22, 24).translate(-1.79, 1.555 + 0.11, 0.2), flameMatOut);
  flameOut.name = 'flame';
  const flameIn = mesh(new THREE.ConeGeometry(0.03, 0.12, 20).translate(-1.79, 1.556 + 0.06, 0.2), glow(0xffd34a, 1));
  flameIn.name = 'flame';
  flameOut.castShadow = false;
  flameIn.castShadow = false;
  g.add(flow(flameOut), flow(flameIn));

  // ── 뚜껑 ──
  const lidPts: V2[] = [
    [-1.66, 2.66],
    [-1.6, 2.66],
    [-1.6, 2.72],
    [-1.47, 2.72],
    [-1.47, 2.73],
    [-1.1, 2.8],
    [-0.75, 2.84],
    [-0.523, 2.85],
    [-0.523, 3.18],
    [-0.477, 3.18],
    [-0.477, 2.85],
    [-0.2, 2.84],
    [0.2, 2.8],
    [0.62, 2.73],
    [0.62, 2.72],
    [0.75, 2.72],
    [0.75, 2.66],
    [0.81, 2.66],
    [0.81, 2.8],
    [0.35, 2.9],
    [0.0, 2.95],
    [-0.38, 2.97],
    [-0.38, 3.02],
    [-0.4, 3.19],
    [-0.45, 3.25],
    [-0.55, 3.25],
    [-0.6, 3.19],
    [-0.62, 3.02],
    [-0.62, 2.97],
    [-0.85, 2.95],
    [-1.2, 2.9],
    [-1.66, 2.8]
  ];
  const lid = mesh(zExt(shapeFrom(lidPts), -0.22, 0.42), paint(0x3d4c59));
  lid.name = 'lid';
  g.add(lid);

  // ── 입구관 E ──
  const pipeE = mesh(lathe(tubeProfile(0.08, 0.13, 0.6, 1.96), 48, Math.PI / 2, Math.PI), copper());
  pipeE.name = 'pipeE';
  pipeE.position.set(0.1, 0, 0.42);
  const pipeECut = mesh(boxes([[-0.03, 0.02, 0.6, 1.96, 0.42, 0.426], [0.18, 0.23, 0.6, 1.96, 0.42, 0.426]]), paint(0xf2a65a));
  pipeECut.name = 'pipeECut';
  const flangeE = mesh(boxes([[-0.11, -0.02, 0.98, 1.06, 0.3, 0.418], [0.22, 0.31, 0.98, 1.06, 0.3, 0.418]]), copper());
  flangeE.name = 'flangeE';
  g.add(pipeE, pipeECut, flangeE);

  // ── 안내 살 셋(보충) ──
  const ribGeos: THREE.BufferGeometry[] = [];
  for (const psiDeg of [45, 90, 150]) {
    const psi = psiDeg * DEG;
    const rc = (0.12 + 0.197) / 2;
    const b = new THREE.BoxGeometry(0.077, 0.3, 0.016);
    b.rotateY(psi);
    b.translate(0.1 + rc * Math.cos(psi), 1.75, 0.42 - rc * Math.sin(psi));
    ribGeos.push(b);
  }
  const guideRibs = mesh(merge(ribGeos), steel());
  guideRibs.name = 'guideRibs';
  g.add(guideRibs);

  // ── 들어오는 관 ──
  const supplyDuct = mesh(
    boxes([
      [-0.03, 0.02, 0.38, 0.602, 0.29, 0.418],
      [0.02, 1.05, 0.38, 0.42, 0.29, 0.418],
      [0.228, 1.05, 0.6, 0.64, 0.29, 0.418],
      [-0.03, 1.05, 0.38, 0.64, 0.27, 0.292]
    ]),
    copper()
  );
  supplyDuct.name = 'supplyDuct';
  const supplyBlocks = mesh(boxes([[-0.03, 0.1, 0.18, 0.382, 0.27, 0.41], [0.85, 1.0, 0.18, 0.382, 0.27, 0.41]]), wood(0x7a5a3a));
  supplyBlocks.name = 'supplyBlocks';
  g.add(supplyDuct, supplyBlocks);

  // ── 몸 받침 ──
  const pedestal = mesh(
    boxes([
      [-1.1, -0.42, 0.18, 0.882, -0.15, 0.35],
      [0.5, 0.66, 0.18, 1.372, -0.2, 0.02]
    ]),
    wood(0x8a6a48)
  );
  pedestal.name = 'pedestal';
  g.add(pedestal);

  // ── 본관 압력계(보충) ──
  const gaugeStem = mesh(cylY(0.02, 0.635, 0.76, 0.88, 0.35, 20), brass());
  gaugeStem.name = 'gaugeStem';
  const gaugeCase = mesh(cylZ(0.15, 0.32, 0.38, 0.88, 0.9, 48), brass());
  gaugeCase.name = 'gaugeCase';
  const gaugeFace = mesh(cylZ(0.135, 0.378, 0.386, 0.88, 0.9, 48), paint(0xf7f3e6));
  gaugeFace.name = 'gaugeFace';
  const markGeos: THREE.BufferGeometry[] = [];
  for (const a of [210, 150, 90, 30, -30]) {
    const b = new THREE.BoxGeometry(0.03, 0.008, 0.004);
    b.rotateZ(a * DEG);
    b.translate(0.88 + 0.115 * Math.cos(a * DEG), 0.9 + 0.115 * Math.sin(a * DEG), 0.387);
    markGeos.push(b);
  }
  const gaugeMarks = mesh(merge(markGeos), paint(0x1a1a1a));
  gaugeMarks.name = 'gaugeMarks';
  const needleGroup = new THREE.Group();
  needleGroup.name = 'gaugeNeedleG';
  needleGroup.position.set(0.88, 0.9, 0.392);
  const gaugeNeedle = mesh(boxGeo(-0.02, 0.1, -0.007, 0.007, -0.003, 0.003), paint(0xd8261c));
  gaugeNeedle.name = 'gaugeNeedle';
  needleGroup.add(gaugeNeedle);
  const gaugeHub = mesh(cylZ(0.016, 0.38, 0.4, 0.88, 0.9, 24), steel());
  gaugeHub.name = 'gaugeHub';
  g.add(gaugeStem, gaugeCase, gaugeFace, gaugeMarks, needleGroup, gaugeHub);

  // ── 수은(은빛, 표시용) + 수은 면 줄 ──
  const mercuryMat = steel({ color: 0xdde6ee, metalness: 0.5, roughness: 0.2 });
  mercuryMat.emissive = new THREE.Color(0xbfcbd6); // 환경 반사가 약해도 회색 상자가 아니라 밝은 은빛으로
  mercuryMat.emissiveIntensity = 0.22;
  const mercury = mesh(
    boxes([
      [-1.47, -1.3, 1.52, 1.86, -0.215, 0.415],
      [0.46, 0.62, 1.52, 1.86, -0.215, 0.415],
      [-0.2, 0.4, 1.52, 1.86, -0.215, 0.27],
      [-0.2, -0.028, 1.52, 1.86, 0.27, 0.415],
      [0.228, 0.4, 1.52, 1.86, 0.27, 0.415]
    ]),
    mercuryMat
  );
  mercury.name = 'mercury';
  g.add(flow(mercury));
  const lineX: [number, number][] = [
    [-1.468, -1.4],
    [-1.37, -1.302],
    [0.462, 0.525],
    [0.555, 0.618],
    [-0.198, -0.125],
    [-0.095, -0.032],
    [0.235, 0.295],
    [0.325, 0.398]
  ];
  const mercuryLine = mesh(boxes(lineX.map(([a, b]) => [a, b, 1.855, 1.865, 0.4155, 0.4185] as Box6)), paint(0x2b5fd0));
  mercuryLine.name = 'mercuryLine';
  g.add(mercuryLine);

  // ── 컵 H 묶음(y = s) ──
  const cupH = new THREE.Group();
  cupH.name = 'cupH';
  const cupShell = mesh(
    boxes([
      [-1.397, 0.552, 2.44, 2.47, -0.213, 0.428],
      [-1.397, -1.373, 1.6, 2.44, -0.213, 0.428],
      [0.528, 0.552, 1.6, 2.44, -0.213, 0.428]
    ]),
    paint(0x2e8b57)
  );
  cupShell.name = 'cupShell';
  const cupNut = mesh(boxGeo(-0.57, -0.43, 2.41, 2.5, 0.18, 0.436), brass());
  cupNut.name = 'cupNut';
  const stem = mesh(cylY(0.02, 2.0, 2.95, -0.5, 0.25, 24), steel());
  stem.name = 'stem';
  const pinCup = mesh(cylZ(0.018, 0.235, 0.505, -0.5, 2.03, 24), brass());
  pinCup.name = 'pinCup';
  const headCup = mesh(cylZ(0.03, 0.489, 0.501, -0.5, 2.03, 24), brass());
  headCup.name = 'pinHeads';
  cupH.add(cupShell, cupNut, stem, pinCup, headCup);
  g.add(cupH);

  // ── 지렛대 d(원점 = 고정 핀) ──
  const leverD = new THREE.Group();
  leverD.name = 'leverD';
  leverD.position.set(-0.2, 2.12, 0);
  const barShape = stadiumShape(-0.31, 0, 0.31, 0, 0.09);
  barShape.holes.push(circlePath(0, 0, 0.0205), slotPath(-0.316, -0.298, 0.0205), slotPath(0.298, 0.316, 0.0205));
  const leverBar = mesh(zExt(barShape, 0.455, 0.485), paint(0x2f6db5));
  leverBar.name = 'leverBar';
  leverD.add(leverBar);
  g.add(leverD);

  // ── 지렛대 받침(고정) · 고정 핀 ──
  const leverPost = mesh(boxGeo(-0.28, -0.155, 1.95, 2.17, 0.28, 0.43), paint(0x7a5a9c));
  leverPost.name = 'leverPost';
  const pinFixed = mesh(cylZ(0.018, 0.35, 0.505, -0.2, 2.12, 24), brass());
  pinFixed.name = 'pinFixed';
  const headFixed = mesh(cylZ(0.03, 0.489, 0.501, -0.2, 2.12, 24), brass());
  headFixed.name = 'pinHeads';
  g.add(leverPost, pinFixed, headFixed);

  // ── 밸브 D 묶음(y = −s) ──
  const valveD = new THREE.Group();
  valveD.name = 'valveD';
  const valveMat = paint(0xd8432f);
  const vShell = skirt482({ rIn: 0.2, rOut: 0.22, yTop: 2.335, yLow: 1.78, yLip: 2.08, half: 0.1, notches: [0, 120], from: 0, to: 180 });
  vShell.translate(0.1, 0, 0.42);
  const valveShell = mesh(vShell, valveMat);
  valveShell.name = 'valveShell';
  const valveTop = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 48, 1, false, Math.PI / 2, Math.PI).translate(0.1, 2.345, 0.42), valveMat);
  valveTop.name = 'valveTop';
  const valveCut = mesh(
    boxes([
      [-0.12, 0.32, 2.33, 2.36, 0.418, 0.43],
      [-0.12, -0.1, 1.78, 2.33, 0.418, 0.43],
      [0.3, 0.32, 2.08, 2.33, 0.418, 0.43]
    ]),
    paint(0xffb199)
  );
  valveCut.name = 'valveCut';
  const valveLug = mesh(boxGeo(0.07, 0.13, 2.175, 2.335, 0.3, 0.345), brass());
  valveLug.name = 'valveLug';
  const pinValve = mesh(cylZ(0.018, 0.31, 0.505, 0.1, 2.21, 24), brass());
  pinValve.name = 'pinValve';
  const headValve = mesh(cylZ(0.03, 0.489, 0.501, 0.1, 2.21, 24), brass());
  headValve.name = 'pinHeads';
  const notchRim = mesh(boxGeo(0.285, 0.339, 2.072, 2.1, 0.405, 0.434), paint(0xffe14a));
  notchRim.name = 'notchRim';
  valveD.add(valveShell, valveTop, valveCut, valveLug, pinValve, headValve, notchRim);
  g.add(valveD);

  // ── 밸브 바깥 그림(고정 전시, 1.5 배) ──
  const viewPost = mesh(boxGeo(1.43, 1.57, 0.18, 1.112, 0.2, 0.34), wood(0x7a5a3a));
  viewPost.name = 'viewPost';
  const viewPlate = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 48).translate(1.5, 1.13, 0.27), wood(0x8a6a48));
  viewPlate.name = 'viewPlate';
  const vv = skirt482({ rIn: 0.3, rOut: 0.33, yTop: 1.98, yLow: 1.149, yLip: 1.6, half: 0.15, notches: [7, 127, 247], from: 0, to: 360 });
  vv.translate(1.5, 0, 0.27);
  const valveView = mesh(vv, valveMat);
  valveView.name = 'valveView';
  const valveViewTop = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.045, 48).translate(1.5, 1.9975, 0.27), valveMat);
  valveViewTop.name = 'valveViewTop';
  const noteMat = (): THREE.MeshPhysicalMaterial => paint(0xffe14a);
  const viewNotchA = mesh(archTube482(247, 0.334, 0.15, 1.16, 1.6).translate(1.5, 0, 0.27), noteMat());
  viewNotchA.name = 'viewNotchA';
  const viewNotchB = mesh(archTube482(7, 0.334, 0.15, 1.16, 1.6).translate(1.5, 0, 0.27), noteMat());
  viewNotchB.name = 'viewNotchB';
  const viewHole = mesh(cylZ(0.04, 0.596, 0.604, 1.5, 1.8, 24), paint(0x1a1a1a));
  viewHole.name = 'viewHole';
  const edgeC = skirt482({ rIn: 0.325, rOut: 0.334, yTop: 1.19, yLow: 1.152, yLip: 1.152, half: 0.001, notches: [], from: 185, to: 218 });
  edgeC.translate(1.5, 0, 0.27);
  const viewEdgeC = mesh(edgeC, paint(0x2b5fd0));
  viewEdgeC.name = 'viewEdgeC';
  g.add(viewPost, viewPlate, valveView, valveViewTop, viewNotchA, viewNotchB, viewHole, viewEdgeC);

  // ── 가스 색(두께 없는 판) ──
  const planes = (rects: [number, number, number, number][], z: number): THREE.BufferGeometry =>
    merge(
      rects.map(([x0, x1, y0, y1]) => {
        const p = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
        p.translate((x0 + x1) / 2, (y0 + y1) / 2, z);
        return p;
      })
    );
  const gasMat = (color: number, opacity: number): THREE.MeshStandardMaterial => {
    const m = glow(color, 0.45);
    m.transparent = true;
    m.opacity = opacity;
    m.depthWrite = false;
    m.side = THREE.DoubleSide;
    return m;
  };
  const gasMainMat = gasMat(0xffe08a, 0.5);
  const gasMain = mesh(
    planes(
      [
        [0.022, 0.178, 0.6, 1.96],
        [0.022, 1.048, 0.422, 0.598]
      ],
      0.36
    ),
    gasMainMat
  );
  gasMain.name = 'gasMain';
  gasMain.castShadow = false;
  const gasOut = mesh(planes([[-1.218, -0.322, 0.952, 1.958]], -0.15), gasMat(0xffe08a, 0.35));
  gasOut.name = 'gasOut';
  gasOut.castShadow = false;
  g.add(flow(gasMain), flow(gasOut));
  const cLo = new THREE.Color(0xffe08a);
  const cHi = new THREE.Color(0xd2481a);

  // ── 가스 점 84 ──
  const dotGeo = new THREE.SphereGeometry(0.016, 10, 8);
  const dotMat = glow(0xff8a1f, 0.8);
  const dots: THREE.Mesh[] = [];
  for (let j = 0; j < NDOTS; j++) {
    const d = mesh(dotGeo, dotMat);
    d.name = 'gasDots';
    d.castShadow = false;
    flow(d);
    dots.push(d);
    g.add(d);
  }

  // ── 진짜 화살표: 들어오는 쪽 하나 ──
  const arrowIn = flowArrow482([v3(1.36, 0.51, 0.4), v3(1.1, 0.51, 0.4)], 0x2fae5a);
  arrowIn.name = 'arrowIn';
  g.add(arrowIn);

  // ── 이름표 열둘(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('H 뒤집힌 컵', v3(-1.55, 3.12, 0.5)), 'cupShell'),
    leaderTo(tag('D 조절 밸브', v3(0.4, 3.42, 0.5)), 'valveCut'),
    leaderTo(tag('d 지렛대', v3(-1.95, 2.6, 0.6)), 'leverBar'),
    leaderTo(tag('E 입구관', v3(0.1, 0.1, 0.75)), 'pipeECut'),
    leaderTo(tag('F 출구', v3(-1.65, 0.62, 0.6)), 'portF'),
    leaderTo(tag('b 홈', v3(1.25, 2.21, 0.6)), 'viewNotchA'),
    leaderTo(tag('b 옆 홈', v3(1.95, 2.56, 0.6)), 'viewNotchB'),
    leaderTo(tag('c 아래 끝', v3(1.92, 0.82, 0.6)), 'viewEdgeC'),
    leaderTo(tag('D 바깥 모양', v3(1.8, 2.95, 0.6)), 'valveView'),
    leaderTo(tag('수은', v3(-2.2, 1.44, 0.5)), 'mercuryLine'),
    leaderTo(tag('본관 압력계', v3(1.8, 0.2, 0.6)), 'gaugeFace'),
    leaderTo(tag('버너', v3(-2.15, 2.05, 0.5)), 'burner')
  );

  // ── 자세: 시간 t 만의 결정적 함수 ──
  let cur = state482(0);
  const apply = (): void => {
    cur = state482(t);
    const { m, s, alpha } = cur;
    cupH.position.y = s;
    valveD.position.y = -s;
    leverD.rotation.z = alpha;
    needleGroup.rotation.z = 210 * DEG - 240 * DEG * m;
    gasMainMat.color.copy(cLo).lerp(cHi, m);
    gasMainMat.emissive.copy(gasMainMat.color);

    // 가스 점: 입구 → E → 밸브 속 → 홈 틈(테 밑·수은 면 위) → 컵 밑 → F 방 → 구멍 F → 버너
    const yg = 1.86 + (0.22 - s) / 2;
    const pB = pathB(yg);
    for (let j = 0; j < NDOTS; j++) {
      const tau = CYCLE * frac(j / NDOTS + mod(t, CYCLE) / CYCLE);
      let p: V2;
      let z = 0.4;
      if (tau < 4.0) p = along482(PATH_A, tau / 4.0);
      else if (tau < 5.0) p = along482(pB, tau - 4.0);
      else {
        p = along482(PATH_C, (tau - 5.0) / 5.5);
        z = Math.min(0.4, Math.max(0.2, 0.4 + (p[0] + 0.8)));
      }
      const d = dots[j]!;
      d.position.set(p[0], p[1], z);
      // 나가는 관 윗판(y 1.18) 속으로는 들어가지 않게 — 버너 밑에서 사라짐
      d.visible = !(tau >= 5.0 && p[0] < -1.7 && p[1] > 1.16);
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [0.0, 2.1, 6.1], target: [0.0, 1.68, 0.2] },
    notes: () => {
      const tc = mod(t, 12);
      const dir = tc >= 2 && tc < 5 ? '올라감' : tc >= 7 && tc < 10 ? '내려감' : '멈춤';
      return [
        { label: '본관 압력', value: (100 * cur.m).toFixed(0) + ' 퍼센트' },
        { label: '컵 H', value: dir },
        { label: '홈 b 의 열린 넓이', value: cur.area.toFixed(0) + ' 퍼센트' },
        {
          label: '메모',
          value: '압력이 세지면 넓은 컵 H 가 떠오르고, 지렛대 d 가 밸브 D 를 수은 속으로 눌러 홈 b 의 틈을 좁힌다. 그래서 본관 압력이 변해도 버너 불꽃은 그대로이다'
        },
        { label: '메모', value: '컵 H 의 아래 끝과 밸브의 긴 아래 끝 c 는 늘 수은에 잠겨 가스가 새지 않는다. 압력계와 버너는 판화에 없는 보충' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
