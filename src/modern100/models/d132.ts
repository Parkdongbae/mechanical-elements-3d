// 132 돌아가는 레이저 거리 센서 — 모터가 벨트로 머리를 돌리고, 머리의 레이저가 짧은 빛을 내면 벽에서 돌아온 빛을 받는 렌즈가 받는다.
// 빛이 다녀온 시간 Δt 로 거리(= 빛의 빠르기 × Δt ÷ 2)를 셈해 방향마다 점을 찍는다. 문틈으로 나간 빛은 돌아오지 않아 점이 없다.
// 설계표 docs/modern100-sheets/132.md · 식은 kit/k132.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 6 초).
// 조작(상자 자리)은 모든 단계에서 되고, 정지 중에도 빛 끝·notes 가 바로 바뀐다(점 지도는 머리가 그 방향을 다시 지날 때 바뀐다).
// 좌표는 세계 좌표(바닥 틀 윗면 y .18, 센서 머리 축이 원점). 머리 rotation.y = a, 빛의 방향 dir(a) = (cos a, 0, −sin a).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, roundedRect, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k132';

const DEG = K.DEG;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 평면 모양(x, y=세계 z)을 y0~y1 높이의 수평 입체로 */
function prism(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, 32);
  g.rotateX(Math.PI / 2); // 모양 (x, y) → 세계 (x, ·, z = y), 두께 → −y(가운데 기준)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 반지름 rIn~rOut, 높이 y0~y1 의 고리(축 y, 원점) */
function ringY(rIn: number, rOut: number, y0: number, y1: number, segs = 64): THREE.BufferGeometry {
  return lathe(
    [
      [rIn, y0],
      [rOut, y0],
      [rOut, y1],
      [rIn, y1],
      [rIn, y0]
    ],
    segs
  );
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.015, 0.015, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.04, 0.09, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.045, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const a = { grp, bar, head };
  setArrowLen(a, 0.3);
  return a;
}

function setArrowLen(a: { bar: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  const l = Math.max(0.01, len - 0.09);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

/** 단위 길이 원기둥(축 x, 0 → 1): scale.x 로 길이를 준다 */
function unitBar(r: number, color: number, intensity: number, name: string): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r, 1, 10);
  g.rotateZ(-Math.PI / 2);
  g.translate(0.5, 0, 0);
  const m = named(mesh(g, glow(color, intensity)), name);
  m.castShadow = false;
  m.receiveShadow = false;
  m.userData.noAO = true;
  return m;
}

/** 시간 판 위의 봉우리: 가우스 꼴(폭 σ = .03), 높이 h, 가운데 x = 0, 바닥 y = 0.95 */
function peakGeo(h: number): THREE.BufferGeometry {
  const sg = 0.03;
  const n = 36;
  const pts: [number, number][] = [];
  for (let k = 0; k <= n; k++) {
    const x = -3 * sg + (6 * sg * k) / n;
    pts.push([x, h * Math.exp(-(x * x) / (2 * sg * sg))]);
  }
  pts.push([3 * sg, 0], [-3 * sg, 0]);
  const g = extrude(shapeFrom(pts), 0.008, 0, 4);
  g.translate(0, 0.95, -1.594);
  return g;
}

/** 시간 판 앞면의 축 그림(캔버스): 1 칸 = 1ns 의 작은 눈금, 5ns 마다 큰 눈금과 숫자. 1000 픽셀 = 세계 1 */
function axisTexture(): THREE.CanvasTexture {
  const W = 1520;
  const H = 720;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  x.fillStyle = '#f4f6f7';
  x.fillRect(0, 0, W, H);
  const px = (wx: number): number => (wx + 1.86) * 1000;
  const py = (wy: number): number => (1.56 - wy) * 1000;
  x.strokeStyle = '#27313a';
  x.fillStyle = '#27313a';
  x.lineWidth = 6;
  x.beginPath();
  x.moveTo(px(K.nsX(0)), py(0.95));
  x.lineTo(px(K.nsX(20)), py(0.95));
  x.stroke();
  x.lineWidth = 4;
  for (let ns = 0; ns <= 20; ns++) {
    const big = ns % 5 === 0;
    const h = big ? 26 : 13;
    x.beginPath();
    x.moveTo(px(K.nsX(ns)), py(0.95) - h);
    x.lineTo(px(K.nsX(ns)), py(0.95) + h);
    x.stroke();
  }
  x.font = 'bold 64px sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'top';
  for (let ns = 0; ns <= 20; ns += 5) x.fillText(String(ns), px(K.nsX(ns)), py(0.95) + 38);
  x.fillText('ns', px(K.nsX(20)) + 62, py(0.95) - 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

interface TagDef {
  stage: number;
  text: string;
  k: number;
  pos: [number, number, number];
  target: string | null;
  /** 머리 로컬 좌표(머리의 자식) */
  onHead?: boolean;
  /** 움직이는 이름표 자리 */
  dyn?: 'beam' | 'beam2' | 'ret' | 'box' | 'retPeak';
  /** 문틈이면 보이는가(true), 닿는 곳이면 보이는가(false). 없으면 늘 */
  gapOnly?: boolean;
  hitOnly?: boolean;
}

export default function buildD132(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.4));

  // ───────────── 재질 ─────────────
  const matWall = paint(0xb8c9d6, { metalness: 0, roughness: 0.6 });
  const matPillar = paint(0x7d8a96, { metalness: 0, roughness: 0.55 });
  const matBox = paint(0xc98a4b, { metalness: 0, roughness: 0.75 });
  const matTape = paint(0xe0c79a, { metalness: 0, roughness: 0.6 });
  const matBase = paint(0x3a434c, { metalness: 0.1, roughness: 0.55 });
  matBase.side = THREE.DoubleSide;
  const matMotor = paint(0x56606a);
  const matPulley = paint(0x9aa6b0, { metalness: 0.4, roughness: 0.4 });
  const matBelt = paint(0x27313a, { metalness: 0, roughness: 0.7 });
  const matMark = paint(0x9aa6b0, { metalness: 0, roughness: 0.5 });
  const matShell = paint(0x4d5a64, { metalness: 0.1, roughness: 0.5 });
  matShell.side = THREE.DoubleSide;
  const matBoard = paint(0x2f8a4f, { metalness: 0, roughness: 0.5 });
  const matChip = paint(0x1f262d, { metalness: 0, roughness: 0.5 });
  const matEmit = paint(0x8a2a2a, { metalness: 0, roughness: 0.5 });
  const matEmitLens = paint(0xf6c6c6, { metalness: 0, roughness: 0.3 });
  const matRecv = paint(0x27313a, { metalness: 0, roughness: 0.5 });
  const matRecvLens = paint(0x9fc7e8, { metalness: 0, roughness: 0.25 });
  const matRecvChip = paint(0x2f3a45, { metalness: 0, roughness: 0.5 });
  const matSteel = steel();
  const matWhite = paint(0xf5f5f5, { metalness: 0, roughness: 0.5 });
  const matBoardW = paint(0xf4f6f7, { metalness: 0, roughness: 0.6 });
  const matFrame = paint(0x4d5a64, { metalness: 0, roughness: 0.6 });

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geo, mat), name);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = mk(geo, mat, name);
    parent.add(m);
    return m;
  };

  // ───────────── 방: 벽·기둥·상자 ─────────────
  // 벽은 조각마다 따로 둔다(한 덩어리로 묶으면 방 안 전체가 한 상자로 잡혀 이름표가 가린다고 잘못 잡힌다)
  add(boxGeo(1.9, 1.96, 0.18, 0.6, -1.56, 1.56), matWall, 'wallRight');
  add(boxGeo(-1.96, -1.9, 0.18, 0.6, -1.56, 1.56), matWall, 'wallLeft');
  // 앞 벽은 위에서 비스듬히 볼 때 안쪽 면의 거리 점(y .48)이 벽에 가려지므로 y .515 까지만 그린다(잘라 낸 윗면은 살구색). 빛의 면 .48·닿은 자리 원판(.45~.51)은 벽 안에 든다
  add(boxGeo(-1.9, 1.9, 0.18, 0.511, 1.5, 1.56), matWall, 'wallFront');
  add(boxGeo(-1.9, 1.9, 0.511, 0.515, 1.5, 1.56), paint(0xf2c79b, { metalness: 0, roughness: 0.7 }), 'wallFrontCut');
  add(boxGeo(-1.9, 0.6, 0.18, 0.6, -1.56, -1.5), matWall, 'wallBackLeft'); // 뒤 벽 문틈 왼쪽(문틈 x 0.60~1.20)
  add(boxGeo(1.2, 1.9, 0.18, 0.6, -1.56, -1.5), matWall, 'wallBackRight');
  add(cylGeo('y', K.PILLAR.r, 0.18, 0.75, K.PILLAR.x, K.PILLAR.z, 56), matPillar, 'pillar');

  const boxG = named(new THREE.Group(), 'boxG');
  g.add(boxG);
  {
    const zc = (K.BOX.z0 + K.BOX.z1) / 2;
    boxG.add(mk(boxGeo(-K.BOX.half, K.BOX.half, K.BOX.y0, K.BOX.y1, K.BOX.z0, K.BOX.z1), matBox, 'box'));
    // 위 테이프 띠: 상자 윗면을 가로지르는 띠(윗면 위로 .004)
    boxG.add(mk(boxGeo(-K.BOX.half, K.BOX.half, K.BOX.y1, K.BOX.y1 + 0.004, zc - 0.03, zc + 0.03), matTape, 'tape'));
  }

  // ───────────── 받침(속 보기에서는 윗판과 축 고리를 치운다) ─────────────
  {
    const outer = roundedRect(-0.26, -0.22, 0.46, 0.22, 0.06);
    const wallShape = roundedRect(-0.26, -0.22, 0.46, 0.22, 0.06);
    wallShape.holes.push(roundedRect(-0.24, -0.2, 0.44, 0.2, 0.04));
    add(merge([prism(outer, 0.18, 0.2), prism(wallShape, 0.2, 0.3)]), matBase, 'base');
  }
  const topG = named(new THREE.Group(), 'baseTop');
  g.add(topG);
  {
    const lid = roundedRect(-0.26, -0.22, 0.46, 0.22, 0.06);
    lid.holes.push(circlePath(0, 0, 0.03));
    topG.add(mk(prism(lid, 0.3, 0.32), matBase, 'baseLid'));
    topG.add(mk(ringY(0.03, 0.14, 0.32, 0.34, 48), matPulley, 'bearing'));
  }

  // ───────────── 모터와 모터 풀리(머리의 .126/.046 ≈ 2.74배, 벨트 두께 가운데 줄 빠르기가 같게) ─────────────
  add(cylGeo('y', 0.07, 0.2, 0.24, 0.3, 0, 40), matMotor, 'motor');
  add(cylGeo('y', 0.015, 0.24, 0.298, 0.3, 0, 16), matSteel, 'motorAxle');
  const motorG = named(new THREE.Group(), 'motorPulleyG');
  motorG.position.set(0.3, 0, 0);
  g.add(motorG);
  motorG.add(mk(ringY(0.015, 0.04, 0.24, 0.296, 32), matPulley, 'motorPulley'));
  motorG.add(mk(cylGeo('y', 0.008, 0.296, 0.3, 0.03, 0, 12), matWhite, 'motorPulleyDot'));

  // ───────────── 벨트: 두 풀리를 감는 납작 띠(두께 .012, 폭 y .255~.285, 넓은 면이 테에 닿는다) ─────────────
  {
    const N = 360;
    const o = { x: 0, z: 0, ang: 0 };
    const outerPts: K.V2[] = [];
    const innerPts: K.V2[] = [];
    for (let k = 0; k < N; k++) {
      const s = (K.BELT_LEN * k) / N;
      K.beltPoint(s, K.BELT_T / 2, o);
      outerPts.push([o.x, o.z]);
      K.beltPoint(s, -K.BELT_T / 2, o);
      innerPts.push([o.x, o.z]);
    }
    const shape = shapeFrom(outerPts);
    shape.holes.push(shapeFrom(innerPts));
    add(prism(shape, 0.255, 0.285), matBelt, 'belt');
  }
  const NMARK = 6;
  const marks: THREE.Mesh[] = [];
  const marksG = named(new THREE.Group(), 'beltMarks'); // 벨트 위 밝은 표시 6개를 한 묶음으로(벨트 한 부품의 무늬)
  g.add(marksG);
  for (let i = 0; i < NMARK; i++) {
    const m = mk(boxGeo(-0.015, 0.015, 0.262, 0.278, 0, 0.004), matMark, `beltMark${i + 1}`);
    m.castShadow = false;
    marksG.add(m);
    marks.push(m);
  }

  // ───────────── 도는 머리(rotation.y = a): 풀리·축·회로판·레이저·받는 렌즈·덮개 ─────────────
  const headG = named(new THREE.Group(), 'headG');
  g.add(headG);
  headG.add(mk(ringY(0.03, 0.12, 0.24, 0.296, 64), matPulley, 'headPulley'));
  headG.add(mk(cylGeo('y', 0.012, 0.296, 0.3, 0.1, 0, 12), matWhite, 'headPulleyDot'));
  headG.add(mk(cylGeo('y', 0.03, 0.2, 0.355, 0, 0, 24), matSteel, 'headShaft'));
  headG.add(mk(cylGeo('y', 0.17, 0.35, 0.36, 0, 0, 56), matBoard, 'board'));
  headG.add(mk(boxGeo(-0.1, -0.02, 0.36, 0.375, -0.06, 0.02), matChip, 'timerChip'));
  // 레이저(내는 곳): 몸 + 앞 렌즈. 받는 렌즈 통 위에 얹혀 있다
  headG.add(mk(boxGeo(0.07, 0.16, 0.46, 0.5, -0.025, 0.025), matEmit, 'emitter'));
  headG.add(mk(cylGeo('x', 0.022, 0.16, 0.195, 0.48, 0, 20), matEmitLens, 'emitterLens'));
  // 받는 렌즈: 통, 렌즈 원판, 뒤의 빛 받는 칩
  headG.add(mk(cylGeo('x', 0.05, 0.06, 0.19, 0.41, 0, 28), matRecv, 'receiver'));
  headG.add(mk(cylGeo('x', 0.045, 0.19, 0.198, 0.41, 0, 28), matRecvLens, 'receiverLens'));
  headG.add(mk(boxGeo(0.045, 0.06, 0.39, 0.43, -0.02, 0.02), matRecvChip, 'receiverChip'));
  // 덮개: 앞쪽(+x) ±35° 는 빛이 드나드는 창(터 있음)
  const shellG = named(new THREE.Group(), 'shellG');
  headG.add(shellG);
  {
    const w = 35 * DEG;
    shellG.add(
      mk(
        merge([
          prism(annularSector(0.18, 0.2, w, 2 * Math.PI - w), 0.34, 0.54), // 창 밖의 옆면
          prism(annularSector(0.18, 0.2, -w, w), 0.34, 0.36), // 창 아래 띠
          prism(annularSector(0.18, 0.2, -w, w), 0.52, 0.54), // 창 위 띠
          ringY(0.15, 0.18, 0.34, 0.35, 64), // 안쪽 턱: 회로판을 받친다
          cylGeo('y', 0.2, 0.54, 0.56, 0, 0, 64) // 위 뚜껑
        ]),
        matShell,
        'headShell'
      )
    );
  }

  // ───────────── 시간 판(다녀온 시간 단계) ─────────────
  const timeG = named(new THREE.Group(), 'timePanel');
  g.add(timeG);
  const axisTex = axisTexture();
  {
    timeG.add(mk(boxGeo(-1.9, -0.3, 0.8, 1.6, -1.64, -1.6), matBoardW, 'timeBoard'));
    timeG.add(
      mk(
        merge([
          boxGeo(-1.9, -0.3, 1.56, 1.6, -1.6, -1.592),
          boxGeo(-1.9, -0.3, 0.8, 0.84, -1.6, -1.592),
          boxGeo(-1.9, -1.86, 0.84, 1.56, -1.6, -1.592),
          boxGeo(-0.34, -0.3, 0.84, 1.56, -1.6, -1.592)
        ]),
        matFrame,
        'timeFrame'
      )
    );
    timeG.add(mk(merge([cylGeo('y', 0.025, 0.18, 0.8, -1.85, -1.62, 16), cylGeo('y', 0.025, 0.18, 0.8, -0.35, -1.62, 16)]), matFrame, 'timeLegs'));
    const matAxis = paint(0xffffff, { metalness: 0, roughness: 0.6 });
    matAxis.map = axisTex;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.72), matAxis);
    plane.name = 'timeAxis';
    plane.position.set(-1.1, 1.2, -1.598);
    plane.castShadow = false;
    plane.receiveShadow = true;
    plane.userData.noAO = true;
    setMM(plane, { kind: 'flow' }); // 판 위의 눈금 그림 — 부품이 아닌 표시
    timeG.add(plane);
  }
  const peakOut = named(mesh(peakGeo(0.35), glow(0xff3b30, 0.9)), 'peakOut');
  peakOut.position.x = K.nsX(0);
  const peakRet = named(mesh(peakGeo(0.2), glow(0xff8fa3, 0.9)), 'peakReturn');
  for (const p of [peakOut, peakRet]) {
    p.castShadow = false;
    p.receiveShadow = false;
    p.userData.noAO = true;
    setMM(p, { kind: 'flow' });
    timeG.add(p);
  }

  // ───────────── 빛: 나가는 빛, 닿은 자리, 돌아오는 빛, 거리 점 ─────────────
  const beamG = named(new THREE.Group(), 'beamG');
  beamG.position.y = K.BEAM_Y;
  g.add(beamG);
  const beam = unitBar(0.006, 0xff3b30, 1.0, 'beam');
  beam.position.x = K.BEAM_R0;
  const beamOut = unitBar(0.006, 0xa8403a, 0.55, 'beamOutside'); // 문틈 밖으로 나간 빛(돌아오지 않는다): 어둡게
  for (const b of [beam, beamOut]) setMM(b, { kind: 'flow' });
  beamG.add(beam, beamOut);

  const spotG = named(new THREE.Group(), 'hitSpot');
  g.add(spotG);
  {
    const sm = glow(0xff6a5e, 1.0);
    sm.side = THREE.DoubleSide;
    const disc = named(mesh(new THREE.CircleGeometry(0.03, 24), sm), 'hitSpotDisc');
    disc.castShadow = false;
    disc.receiveShadow = false;
    disc.userData.noAO = true;
    spotG.add(disc);
    setMM(spotG, { kind: 'flow' });
  }

  const retG = named(new THREE.Group(), 'returnLine');
  g.add(retG);
  const NDASH = 8;
  const dashes: THREE.Mesh[] = [];
  {
    const dg = new THREE.CylinderGeometry(0.009, 0.009, 1, 8);
    dg.rotateX(Math.PI / 2);
    const dm = glow(0xff7a96, 0.6);
    for (let i = 0; i < NDASH; i++) {
      const d = named(mesh(dg, dm), `returnDash${i + 1}`);
      d.scale.z = 0.07;
      d.castShadow = false;
      d.receiveShadow = false;
      d.userData.noAO = true;
      retG.add(d);
      dashes.push(d);
    }
    setMM(retG, { kind: 'flow' });
  }

  // 거리 점 180개(InstancedMesh): 색은 나이에 따라 붉은색 → 옅은 분홍
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 8), dotMat, K.NDOT);
  dots.name = 'scanDots';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  g.add(dots);
  const PAL_N = 64;
  const palette: THREE.Color[] = [];
  for (let i = 0; i < PAL_N; i++) {
    const f = i / (PAL_N - 1);
    const c0 = new THREE.Color(0xff3b30);
    palette.push(c0.lerp(new THREE.Color(0xf0c0bb), f));
  }
  for (let k = 0; k < K.NDOT; k++) dots.setColorAt(k, palette[0]!);

  // 상자를 옮기는 힘(보라 화살표, 움직이는 동안만)
  const push = makeArrow('boxPush', PURPLE);
  g.add(push.grp);

  // ───────────── 지시선 끝(보이지 않는 작은 삼각형) ─────────────
  tipMesh('tipShell', g, 0, 0.45, 0.2);
  const tipBeam = tipMesh('tipBeam', g, 0, K.BEAM_Y, 0);
  const tipBeam2 = tipMesh('tipBeam2', g, 0, K.BEAM_Y, 0);
  const tipRet = tipMesh('tipRet', g, 0, K.RET_Y, 0); // 돌아오는 빛 위 75% 자리 — 그 빛이 보이는 「다녀온 시간」 단계에서만 옮긴다
  const tipDot = tipMesh('tipDot', g, 0, K.BEAM_Y, 0);
  tipMesh('tipBox', boxG, 0, K.BOX.y1 + 0.004, (K.BOX.z0 + K.BOX.z1) / 2);
  tipMesh('tipEmitter', headG, 0.196, 0.48, 0);
  tipMesh('tipLens', headG, 0.199, 0.41, 0);
  tipMesh('tipChip', headG, -0.06, 0.375, -0.02);
  tipMesh('tipMotor', g, 0.3, 0.225, 0.07);
  {
    // 벨트 앞쪽 곧은 가닥의 한가운데, 바깥 면
    const o = { x: 0, z: 0, ang: 0 };
    K.beltPoint(K.BELT_FRONT_MID, K.BELT_T / 2, o);
    tipMesh('tipBelt', g, o.x, 0.27, o.z);
  }

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    // 342° 쪽(상자가 어디 있어도 빛이 오른 벽까지 길게 가는 방향)에 두어 「레이저 빛」 이름표와 겹치지 않게 한다
    { stage: 0, text: '도는 머리', k: 0.62, pos: [0.62, 1.05, 0.2], target: 'tipShell' },
    { stage: 0, text: '레이저 빛', k: 0.58, pos: [0, 0, 0], target: 'tipBeam', dyn: 'beam' },
    { stage: 0, text: '거리 점 지도', k: 0.6, pos: [-1.55, 0.95, 1.3], target: 'tipDot' },
    { stage: 0, text: '상자(손으로 옮김)', k: 0.58, pos: [K.BOX_X0, 1.0, 1.1], target: 'tipBox', dyn: 'box' },
    { stage: 0, text: '문틈: 빛이 돌아오지 않음', k: 0.62, pos: [0.9, 0.95, -1.25], target: null },
    // 머리 속 이름표는 머리와 함께 돈다. 레이저·받는 렌즈는 같은 세로줄(로컬 z 0)에 위아래로 쌓아 어느 각에서도 겹치지 않게 한다
    { stage: 1, text: '레이저(빛을 냄)', k: 0.5, pos: [0.16, 0.88, 0], target: 'tipEmitter', onHead: true },
    { stage: 1, text: '받는 렌즈', k: 0.5, pos: [0.1, 0.68, 0], target: 'tipLens', onHead: true },
    { stage: 1, text: '시간 재는 칩', k: 0.48, pos: [-0.3, 0.8, -0.16], target: 'tipChip', onHead: true },
    { stage: 1, text: '돌림 모터', k: 0.5, pos: [0.64, 0.66, 0.4], target: 'tipMotor' },
    { stage: 1, text: '벨트', k: 0.5, pos: [0.0, 0.64, 0.55], target: 'tipBelt' },
    { stage: 2, text: '나간 빛', k: 0.52, pos: [0, 0, 0], target: 'tipBeam2', dyn: 'beam2' },
    { stage: 2, text: '돌아온 빛', k: 0.52, pos: [0, 0, 0], target: 'tipRet', dyn: 'ret', hitOnly: true },
    { stage: 2, text: '빛이 다녀온 시간', k: 0.7, pos: [-1.1, 1.78, -1.6], target: null },
    { stage: 2, text: '나간 때', k: 0.6, pos: [K.nsX(0) + 0.1, 1.38, -1.58], target: null },
    { stage: 2, text: '돌아온 때', k: 0.6, pos: [0, 1.23, -1.58], target: null, dyn: 'retPeak', hitOnly: true },
    { stage: 2, text: '돌아온 빛 없음', k: 0.62, pos: [-1.0, 1.15, -1.58], target: null, gapOnly: true }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 지시선 없는 이름표: 대상을 빈 자기 자식 그룹으로 정해 자동 고르기를 막는다
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    (def.onHead === true ? headG : tagRoot).add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1; // update 를 아직 못 받았거나 멈춘 상태면 조작이 바로 목표 자세로 간다
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  // 상자 조작: 손으로 옮기는 동안만 보라 화살표. 옮길 때는 지금 자리에서 목표로 S 곡선 0.6 초
  const MOVE_T = 0.6;
  let mt = 0; // 조작 시계(정지 중에는 가지 않는다)
  let manual = false;
  let returning = false;
  let boxX = K.BOX_X0;
  let boxFrom = K.BOX_X0;
  let boxTo = K.BOX_X0;
  let boxT0 = 0;
  let moving = false;
  let pushDir = 1;
  const sCurve = (u: number): number => u * u * (3 - 2 * u);
  const boxNow = (): number => (moving ? boxFrom + (boxTo - boxFrom) * sCurve(K.clamp((mt - boxT0) / MOVE_T, 0, 1)) : boxX);

  // 거리 점: 머리가 점 k 의 각을 지나는 순간 그 방향의 거리를 새로 잰다
  const dk = new Float32Array(K.NDOT);
  const dkOk = new Uint8Array(K.NDOT);
  const cosK = new Float32Array(K.NDOT);
  const sinK = new Float32Array(K.NDOT);
  for (let k = 0; k < K.NDOT; k++) {
    cosK[k] = Math.cos(K.dotAngle(k));
    sinK[k] = -Math.sin(K.dotAngle(k));
  }
  /** 「거리 점 지도」 이름표가 가리키는 점: k = 104(208°, 왼쪽 벽 앞쪽 — 앞 벽 안쪽 면은 카메라에서 벽에 가려 보이지 않는다) */
  const MAPDOT = 104;
  let aPrev = Number.NaN;
  /** 정지 중 조작으로 점 지도를 한꺼번에 다시 그렸는가(다시 재생하면 지운다) */
  let remapped = false;
  const measure = (k: number, bx: number): void => {
    const h = K.ray(K.dotAngle(k), bx);
    dk[k] = h.d;
    dkOk[k] = h.ok ? 1 : 0;
  };
  const sweepDots = (a: number, bx: number): void => {
    if (Number.isNaN(aPrev) || a < aPrev || a - aPrev > Math.PI / 2) {
      for (let k = 0; k < K.NDOT; k++) measure(k, bx);
    } else {
      const step = 2 * DEG;
      const k0 = Math.floor(aPrev / step + 1e-9);
      const k1 = Math.floor(a / step + 1e-9);
      for (let kk = k0 + 1; kk <= k1; kk++) measure(((kk % K.NDOT) + K.NDOT) % K.NDOT, bx);
    }
    aPrev = a;
  };

  let curHit: K.Hit = K.ray(0, K.BOX_X0);
  let curA = 0;
  const M4 = new THREE.Matrix4();
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const qq = new THREE.Quaternion();
  const Zaxis = new THREE.Vector3(0, 0, 1);
  const bo = { x: 0, z: 0, ang: 0 };

  const apply = (): void => {
    // 상자
    if (moving && mt - boxT0 >= MOVE_T) {
      boxX = boxTo;
      moving = false;
      if (returning) {
        manual = false;
        returning = false;
      }
    }
    const bx = boxNow();
    boxG.position.x = bx;

    const a = K.headAngle(tm);
    curA = a;
    headG.rotation.y = a;
    motorG.rotation.y = K.motorAngle(a);
    const dx = Math.cos(a);
    const dz = -Math.sin(a);

    // 벨트 표시(두께 가운데 줄 빠르기 R·a — 머리 풀리·모터 풀리 모두와 맞는다)
    const s0 = K.beltS(a);
    for (let i = 0; i < NMARK; i++) {
      K.beltPoint(s0 + (i * K.BELT_LEN) / NMARK, K.BELT_T / 2, bo);
      marks[i]!.position.set(bo.x, 0, bo.z);
      marks[i]!.rotation.y = bo.ang;
    }

    // 나가는 빛과 닿은 자리
    const hit = K.ray(a, bx);
    curHit = hit;
    beamG.rotation.y = a;
    beam.scale.x = hit.d - K.BEAM_R0;
    beamOut.visible = !hit.ok;
    if (!hit.ok) {
      beamOut.position.x = hit.d;
      beamOut.scale.x = hit.dBeam - hit.d;
    }
    spotG.visible = hit.ok;
    if (hit.ok) {
      spotG.position.set(hit.p[0] + hit.n[0] * 0.004, K.BEAM_Y, hit.p[1] + hit.n[1] * 0.004);
      spotG.rotation.y = Math.atan2(hit.n[0], hit.n[1]);
    }

    // 돌아오는 빛(다녀온 시간 단계): 닿은 자리 → 받는 렌즈(r .20, y .41). 점선이 렌즈 쪽으로 흘러간다
    const retShow = stage === 2 && hit.ok;
    retG.visible = retShow;
    const lensX = K.BEAM_R0 * dx;
    const lensZ = K.BEAM_R0 * dz;
    if (retShow) {
      vA.set(hit.p[0] + hit.n[0] * 0.004, K.BEAM_Y, hit.p[1] + hit.n[1] * 0.004);
      vB.set(lensX, K.RET_Y, lensZ).sub(vA);
      const len = vB.length();
      vB.multiplyScalar(1 / len);
      qq.setFromUnitVectors(Zaxis, vB);
      retG.position.copy(vA);
      retG.quaternion.copy(qq);
      for (let i = 0; i < NDASH; i++) {
        const f = (((i / NDASH + 0.4 * tm) % 1) + 1) % 1;
        const sd = f * len;
        const d = dashes[i]!;
        d.visible = sd > 0.04 && sd < len - 0.04;
        d.position.z = sd;
      }
    }

    // 점 지도
    sweepDots(a, bx);
    for (let k = 0; k < K.NDOT; k++) {
      const age = K.dotAge(a, k);
      if (dkOk[k] === 0) {
        M4.makeScale(0, 0, 0);
      } else {
        const sc = K.dotScale(age);
        const r = dk[k]! - 0.02;
        M4.makeScale(sc, sc, sc);
        M4.setPosition(r * cosK[k]!, K.BEAM_Y, r * sinK[k]!);
      }
      dots.setMatrixAt(k, M4);
      dots.setColorAt(k, palette[Math.round(K.dotFrac(age) * (PAL_N - 1))]!);
    }
    dots.instanceMatrix.needsUpdate = true;
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
    {
      const r = dk[MAPDOT]! - 0.02;
      tipDot.position.set(r * cosK[MAPDOT]!, K.BEAM_Y, r * sinK[MAPDOT]!);
    }

    // 상자를 미는 힘(보라): 움직이는 동안, 뒤쪽 옆면 가운데에서 가는 쪽으로
    const showPush = moving && !stopped();
    push.grp.visible = showPush;
    if (moving) pushDir = boxTo >= boxFrom ? 1 : -1;
    if (showPush) {
      push.grp.position.set(bx - pushDir * K.BOX.half, 0.4, (K.BOX.z0 + K.BOX.z1) / 2);
      push.grp.rotation.y = pushDir > 0 ? 0 : Math.PI;
    }

    // 보이기
    shellG.visible = stage !== 1;
    topG.visible = stage !== 1;
    timeG.visible = stage === 2;

    // 닿은 자리·시간 판 봉우리
    const ns = hit.ok ? K.roundTripNs(hit.d) : 0;
    peakRet.visible = hit.ok;
    peakRet.position.x = K.nsX(ns);

    // 이름표와 지시선 끝
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (def.hitOnly === true) vis = vis && hit.ok;
      if (def.gapOnly === true) vis = vis && !hit.ok;
      if (def.dyn === 'beam') {
        // 빛 길이의 3/4 자리(벽이면 1.1 넘게 떨어져 「도는 머리」 이름표와 겹치지 않는다)
        const s = 0.75 * hit.d;
        w.position.set(s * dx, K.BEAM_Y + 0.3, s * dz);
        tipBeam.position.set(s * dx, K.BEAM_Y, s * dz);
      } else if (def.dyn === 'beam2') {
        const s = 0.85 * hit.d;
        w.position.set(s * dx, K.BEAM_Y + 0.3, s * dz);
        tipBeam2.position.set(s * dx, K.BEAM_Y, s * dz);
      } else if (def.dyn === 'ret') {
        // 돌아오는 빛 위의 한 점(닿은 자리에서 렌즈 쪽으로 75%). 이름표는 그 위쪽(빛의 면보다 높게)에 둔다
        const f = 0.75;
        vC.set(hit.p[0] * (1 - f) + lensX * f, K.BEAM_Y + (K.RET_Y - K.BEAM_Y) * f, hit.p[1] * (1 - f) + lensZ * f);
        if (retShow) tipRet.position.copy(vC); // 다른 단계에서는 쓰지 않으므로 옮기지 않는다
        w.position.set(vC.x, 0.66, vC.z + 0.12);
      } else if (def.dyn === 'box') {
        w.position.set(bx, 1.0, 1.1);
      } else if (def.dyn === 'retPeak') {
        w.position.set(K.nsX(ns), 1.21, -1.58);
      }
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const setControl = (id: string, v: number): void => {
    if (id !== 'box') return;
    const to = K.clamp(v, K.BOX_MIN, K.BOX_MAX);
    const now = boxNow();
    manual = true;
    returning = false;
    if (stopped()) {
      // 정지 중이거나 아직 움직인 적이 없으면 바로 목표 자리. 머리가 돌지 않으므로 옛 점이 상자와 어긋나지 않게 점 지도도 바로 다시 그린다
      moving = false;
      boxX = to;
      aPrev = Number.NaN;
      remapped = true;
    } else if (Math.abs(to - now) < 1e-4) {
      moving = false;
      boxX = to;
    } else {
      boxFrom = now;
      boxTo = to;
      boxT0 = mt;
      moving = true;
    }
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const h = curHit;
    out.push({ label: '머리 방향', value: `${K.mod(curA / DEG, 360).toFixed(0)}°` });
    out.push({ label: '잰 거리', value: h.ok ? `${h.d.toFixed(2)} m` : '돌아온 빛 없음' });
    out.push({ label: '빛이 다녀온 시간', value: h.ok ? `${K.roundTripNs(h.d).toFixed(1)}ns(10억분의 1초)` : '돌아온 빛 없음' });
    out.push({ label: '머리', value: '6초에 한 바퀴(실제는 1초에 여러 바퀴)' });
    out.push({ label: '상자 자리', value: `${boxNow().toFixed(1)} m` });
    const principle = [
      '머리가 돌며 방향마다 거리를 재어 점을 찍어요. 한 바퀴를 돌면 둘레의 모양이 점으로 나타나요.',
      '레이저가 아주 짧은 빛을 내고, 받는 렌즈가 벽에서 돌아온 빛을 모아 칩에 비춰요. 칩은 나간 때와 돌아온 때의 차이를 재요.',
      '빛은 1초에 약 30만 km 를 가요. 다녀온 시간에 빛의 빠르기를 곱하고 둘로 나누면 거리예요. 1m 는 약 6.7ns 걸려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '색', value: '빨간 선은 나가는 빛, 분홍 점선은 벽에서 흩어져 돌아오는 빛(렌즈 쪽으로 흘러가요)이에요. 문틈 밖으로 이어지는 어두운 붉은 선은 방 밖으로 나가 돌아오지 않는 빛이에요. 점은 머리가 지나간 뒤 조금씩 옅어져요. 보라 화살표는 손이 상자를 미는 힘이에요.' });
    out.push({ label: '메모', value: '센서를 약 4배 크게, 머리를 아주 느리게 그렸어요. 점은 한 바퀴에 180개만 찍었어요.' });
    out.push({ label: '메모', value: '실제 빛은 대개 눈에 보이지 않는 적외선이에요. 보이게 빨갛게 그렸어요.' });
    out.push({ label: '메모', value: '도는 머리로 전기를 넘기는 부분과 덮개 유리를 뺐어요. 비스듬히 돌아온 빛의 자리로 거리를 셈하는 센서도 있어요.' });
    if (stage === 0) {
      out.push({ label: '메모', value: '앞 벽 안쪽의 점이 보이게 앞 벽을 빛 높이 바로 위에서 잘라 낮게 그렸어요(살구색 윗면).' });
    }
    if (stage === 1) {
      out.push({ label: '메모', value: '속이 보이게 머리 덮개와 받침 윗판(과 축 고리)을 치웠어요. 머리는 축 하나에 얹혀 돌아요.' });
    }
    if (stage === 2) {
      out.push({ label: '메모', value: '빛이 다녀오는 시간은 10억분의 1초 단위라 눈으로 볼 수 없어요. 분홍 점선이 흘러가는 모습은 아주 느리게 그린 것이고, 판에 나간 때와 돌아온 때를 나란히 그렸어요.' });
    }
    if (remapped && stopped()) {
      out.push({ label: '메모', value: '멈춰 있는 동안 상자를 옮겨서 점 지도를 새 자리로 한꺼번에 다시 그렸어요. 실제 센서는 머리가 그 방향을 다시 지날 때 점을 고쳐요.' });
    } else if (Math.abs(boxNow() - K.BOX_X0) > 0.005 || manual) {
      out.push({ label: '메모', value: '상자를 옮기면 빛이 닿는 자리는 바로 바뀌고, 점 지도는 머리가 그 방향을 다시 지날 때 바뀌어요. 그래서 옛 자리의 점이 잠깐 남아요.' });
    }
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'map', label: '둘레 거리 지도', hint: '빨간 빛이 돌며 벽까지의 거리를 재어 점을 찍어요. 문틈에서는 빛이 돌아오지 않아 점이 없어요.', view: { pos: [0.0, 5.6, 2.0], target: [0.0, 0.3, -0.05] } },
      { id: 'inside', label: '머리 속', hint: '레이저가 빛을 내고, 아래의 받는 렌즈가 돌아온 빛을 받아요. 모터가 벨트로 머리를 돌려요.', view: { pos: [-0.42, 1.55, 1.08], target: [0.1, 0.36, 0.0] } },
      { id: 'time', label: '다녀온 시간', hint: '판에서 나간 때와 돌아온 때의 간격을 보세요. 먼 벽일수록 간격이 길어요.', view: { pos: [0.2, 3.3, 3.5], target: [-0.4, 0.75, -0.4] } }
    ],
    setStage,
    controls: [{ id: 'box', label: '상자 자리(왼쪽 −1.3 · 오른쪽 1.3)', min: K.BOX_MIN, max: K.BOX_MAX, step: 0.1, value: K.BOX_X0, unit: 'm' }],
    presets: [
      { label: '왼쪽', values: { box: -1.0 } },
      { label: '가운데', values: { box: 0 } },
      { label: '오른쪽', values: { box: 1.0 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual || returning) return;
      const now = boxNow();
      if (stopped() || Math.abs(now - K.BOX_X0) < 1e-4) {
        moving = false;
        boxX = K.BOX_X0;
        manual = false;
        if (stopped()) {
          aPrev = Number.NaN; // 정지 중이면 점 지도도 바로 다시 그린다
          remapped = true;
        }
      } else {
        returning = true;
        boxFrom = now;
        boxTo = K.BOX_X0;
        boxT0 = mt;
        moving = true;
      }
      apply();
    },
    isManual: () => manual && !returning,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      if (speed > 0 && dt > 0) remapped = false;
      tm += dt * speed;
      mt += dt * speed;
      apply();
    },
    view: { pos: [0.0, 5.6, 2.0], target: [0.0, 0.3, -0.05] },
    dispose(): void {
      axisTex.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
