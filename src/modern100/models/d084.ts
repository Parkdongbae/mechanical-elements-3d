// 084 소화기 — 축압식 분말 소화기. 안전핀→손잡이→밸브→약제의 길. 설계표 docs/modern100-sheets/084.md.
// 식·점의 길은 kit/k084.ts, 절반 회전체는 kit/k043.ts 의 revHalf, 용수철은 kit/spring.ts.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, circlePts, extrude, lathe, mesh, merge, polygonFace, rodProfile, shapeFrom, sweepPlanar, type V2 } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import { revHalf } from '../kit/k043';
import type { ModernModel } from '../types';
import * as K from '../kit/k084';

const CUT = 0xf2c79b;
const BRASS = 0xb99043;
const RED = 0xc93b32;
const PINK = 0xe7aab7;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 drivePostTip 과 같은 방법). 끝점을 돌려준다 */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

/** 세로 힘 화살표(밑변이 원점, +y 로 길게). 길이는 매 프레임 scale 로. 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number): { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh } {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.015, 0.015, 1, 12);
  sg.translate(0, 0.5, 0);
  const shaft = mesh(sg, m);
  const head = mesh(new THREE.ConeGeometry(0.04, 0.075, 16), m);
  head.castShadow = shaft.castShadow = false;
  shaft.renderOrder = head.renderOrder = 8;
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head };
}

/** 화살표 길이(머리 .075 제외한 몸통) */
function setArrowLen(a: { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  a.shaft.scale.y = Math.max(0.01, len - 0.075);
  a.head.position.y = len - 0.0375;
}

export default function buildD084(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 2.4));

  // 단계별 보이기 목록
  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, st: number[]): T => {
    byStage.push({ o, st });
    return o;
  };

  const matRed = paint(RED);
  const matBrass = paint(BRASS, { metalness: 0.55, roughness: 0.38 });
  const matEar = paint(0x8d7441, { metalness: 0.45, roughness: 0.42 });
  const matGray = paint(0x35434d, { roughness: 0.5 });
  const matBlack = paint(0x303942, { roughness: 0.55, grain: false });
  const matDark = paint(0x454f58, { roughness: 0.5, grain: false });

  // ───────────── 소화기 전체(ext 그룹 −0.95,0,0 안. 아래 좌표는 ext 로컬) ─────────────
  const ext = named(new THREE.Group(), 'ext');
  ext.position.set(-0.95, 0, 0);
  g.add(ext);

  // ───────────── 통 ─────────────
  const TANK_SEC: V2[] = [
    [0, 0.18], [0.6, 0.18], [0.6, 1.6], [0.56, 1.75], [0.46, 1.86], [0.36, 1.92], [0.36, 2.0],
    [0.3, 2.0], [0.3, 1.9], [0.41, 1.81], [0.51, 1.71], [0.55, 1.58], [0.55, 0.26], [0, 0.26]
  ];
  const tankSecClosed = [...TANK_SEC, TANK_SEC[0]!];
  const tankFull = reg(named(mesh(lathe(tankSecClosed, 48), matRed), 'tankFull'), [0]);
  const tankHalf = reg(revHalf(TANK_SEC, RED, CUT, 'tank'), [1, 2]);
  ext.add(tankFull, tankHalf);

  // ───────────── 가루 약제(겉 .547 로 살짝 줄여 통 안벽 r .55 과 겹침을 피함) ─────────────
  const powderLow = reg(revHalf([[0, 0.26], [0.547, 0.26], [0.547, 0.36], [0, 0.36]], PINK, PINK, 'powderLow'), [1, 2]);
  const powderHighG = named(new THREE.Group(), 'powderHighG');
  powderHighG.position.y = 0.36;
  const powderHigh = revHalf([[0.09, 0], [0.547, 0], [0.547, 1], [0.09, 1]], PINK, PINK, 'powderHigh');
  powderHigh.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh === true) {
      const mm = m.material as THREE.MeshStandardMaterial;
      mm.polygonOffset = true;
      mm.polygonOffsetFactor = 1;
      mm.polygonOffsetUnits = 1;
    }
  });
  powderHighG.add(powderHigh);
  reg(powderHighG, [1, 2]);
  const powderTop = reg(revHalf([[0.09, 0], [0.547, 0], [0.547, 0.006], [0.09, 0.006]], 0xc97c8d, 0xc97c8d, 'powderTop'), [1, 2]);
  ext.add(powderLow, powderHighG, powderTop);
  addTip('tipPowder', powderHigh, -0.48, 0.6 - 0.36, 0.005);

  // ───────────── 속 관(아래 끝 y .36, 바닥과의 틈 .10) ─────────────
  const dipTube = reg(revHalf([[0.065, 0.36], [0.09, 0.36], [0.09, 1.95], [0.065, 1.95]], 0xdce5e8, 0xdce5e8, 'dipTube'), [1, 2]);
  ext.add(dipTube);
  addTip('tipTube', dipTube, 0.078, 1.12, 0.001);
  addTip('tipTank0', tankFull, -0.42, 1, 0.43);
  addTip('tipTank1', tankHalf, -0.575, 0.65, 0.004);

  // ───────────── 기체 점(움직이지 않는 자리 표시. 크기만 매 프레임) ─────────────
  const GAS_X = [-0.45, -0.33, -0.21, 0.21, 0.33, 0.45];
  const gasDots = reg(
    (() => {
      const n = GAS_X.length * 8;
      const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), paint(0x2f7fd8, { grain: false }), n);
      im.name = 'gasDots';
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = false;
      setMM(im, { kind: 'flow' });
      im.userData.noAO = true;
      let i = 0;
      const M = new THREE.Matrix4();
      for (const y of [0.98, 1.08, 1.18, 1.28, 1.38, 1.48, 1.58, 1.68]) {
        for (const x of GAS_X) {
          M.makeScale(1, 1, 1);
          M.setPosition(x, y, 0.03);
          im.setMatrixAt(i++, M);
        }
      }
      return im;
    })(),
    [1, 2]
  );
  ext.add(gasDots);
  addTip('tipGas', gasDots, -0.45, 1.68, 0.05);

  // ───────────── 밸브 몸(1·2단계 절반 조각. 속은 실제로 비어 있음) ─────────────
  const lowerBody = reg(
    revHalf([[0.09, 1.87], [0.3, 1.87], [0.3, 2.385], [0.11, 2.385], [0.11, 2.3], [0.24, 2.3], [0.24, 1.95], [0.09, 1.95]], BRASS, CUT, 'lowerBody'),
    [1, 2]
  );
  // 중간 조각: 왼쪽 잘린 면(270°)에서 뒤를 지나 오른쪽 잘린 면 36° 전까지. 오른쪽 길은 비워 둔다
  const midSec = [[0.11, 2.385], [0.3, 2.385], [0.3, 2.515], [0.11, 2.515], [0.11, 2.385]] as V2[];
  const midBody = reg(
    named(mesh(lathe(midSec, 48, 126 * K.DEG, 144 * K.DEG), matBrass), 'midBody'),
    [1, 2]
  );
  const midCut = named(
    mesh(polygonFace([[-0.11, 2.515], [-0.3, 2.515], [-0.3, 2.385], [-0.11, 2.385]]), paint(CUT, { roughness: 0.6 })),
    'midCut'
  );
  midCut.castShadow = false;
  midCut.receiveShadow = false;
  midBody.add(midCut);
  const upperBody = reg(
    revHalf([[0.11, 2.515], [0.3, 2.515], [0.3, 2.58], [0.22, 2.66], [0.042, 2.66], [0.042, 2.58], [0.11, 2.58]], BRASS, CUT, 'upperBody'),
    [1, 2]
  );
  const outletBack = reg(named(mesh(boxGeo(0.09, 0.42, 2.385, 2.515, -0.16, -0.065), matBrass), 'outletBack'), [1, 2]);
  // 나가는 관: x .29~.42, 중심 y 2.45, 뒤쪽 절반 관(r .065~.12). 앞은 막지 않는다
  const halfAnnulus = (rOut: number, rIn: number): V2[] => {
    const p: V2[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI + (Math.PI * i) / 12;
      p.push([Math.cos(a) * rOut, Math.sin(a) * rOut]);
    }
    for (let i = 12; i >= 0; i--) {
      const a = Math.PI + (Math.PI * i) / 12;
      p.push([Math.cos(a) * rIn, Math.sin(a) * rIn]);
    }
    return p;
  };
  const outletPipe = reg(
    named(mesh(sweepPlanar([[0.29, 2.45], [0.42, 2.45]], halfAnnulus(0.12, 0.065), false), matBrass), 'outletPipe'),
    [1, 2]
  );
  ext.add(lowerBody, midBody, upperBody, outletBack, outletPipe);
  addTip('tipSeat', lowerBody, 0.19, 2.33, 0.003);
  addTip('tipOutlet', outletPipe, 0.37, 2.54, 0.001);

  // ───────────── 0단계용 온 머리(속 보이지 않음) ─────────────
  const headFull = reg(
    named(
      mesh(
        merge([
          lathe([[0, 1.87], [0.3, 1.87], [0.3, 2.58], [0.22, 2.66], [0.042, 2.66], [0.042, 2.5], [0, 2.5], [0, 1.87]], 48),
          (() => {
            const rod = lathe(rodProfile(0.12, 0, 0.13), 32);
            rod.rotateZ(-Math.PI / 2);
            rod.translate(0.29, 2.45, 0);
            return rod;
          })()
        ]),
        matBrass
      ),
      'headFull'
    ),
    [0]
  );
  ext.add(headFull);

  // ───────────── 귀(안전핀 구멍 −.15, 손잡이 축 구멍 .24)와 축 ─────────────
  const earShape = (): THREE.Shape => {
    const s = shapeFrom([[-0.22, 2.66], [0.3, 2.66], [0.3, 2.98], [-0.22, 2.98]]);
    s.holes.push(circlePath(-0.15, 2.86, 0.0285));
    s.holes.push(circlePath(0.24, 2.86, 0.031));
    return s;
  };
  const earRearGeo = extrude(earShape(), 0.04);
  earRearGeo.translate(0, 0, -0.12);
  const earRear = reg(named(mesh(earRearGeo, matEar), 'rearEar'), [0, 1, 2]);
  const earFrontGeo = extrude(earShape(), 0.04);
  earFrontGeo.translate(0, 0, 0.12);
  const earFront = reg(named(mesh(earFrontGeo, matEar), 'frontEar'), [0]);
  const pivotLong = reg(
    named(mesh((() => { const c = new THREE.CylinderGeometry(0.028, 0.028, 0.28, 16); c.rotateX(Math.PI / 2); return c; })(), steel()), 'leverPivotLong'),
    [0]
  );
  const pivotShort = reg(
    named(mesh((() => { const c = new THREE.CylinderGeometry(0.028, 0.028, 0.23, 16); c.rotateX(Math.PI / 2); return c; })(), steel()), 'leverPivotShort'),
    [1, 2]
  );
  pivotLong.position.set(0.24, 2.86, 0);
  pivotShort.position.set(0.24, 2.86, -0.025);
  ext.add(earRear, earFront, pivotLong, pivotShort);

  // ───────────── 압력계 통로 표시(1·2단계, 자리 방과 계기 옆을 잇는 파란 띠) ─────────────
  const gaugeStrip = reg(
    (() => {
      const m = named(mesh(boxGeo(-0.3, -0.24, 2.155, 2.185, 0.0045, 0.0055), paint(0x1f6fe0, { grain: false })), 'gaugeStrip');
      m.castShadow = false;
      m.receiveShadow = false;
      setMM(m, { kind: 'flow' });
      m.userData.noAO = true;
      return m;
    })(),
    [1, 2]
  );
  ext.add(gaugeStrip);

  // ───────────── 밸브 막대와 마개(valveMover y = −d. 닫힌 때 좌표) ─────────────
  const valveMover = named(new THREE.Group(), 'valveMover');
  const stemGeo = merge([
    lathe(rodProfile(0.04, 2.3, 2.76), 24),
    (() => {
      const h = new THREE.SphereGeometry(0.04, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2);
      h.translate(0, 2.76, 0);
      return h;
    })()
  ]);
  valveMover.add(named(mesh(stemGeo, steel()), 'valveStem'));
  valveMover.add(revHalf([[0, 2.25], [0.16, 2.25], [0.16, 2.3], [0, 2.3]], 0xf08c1e, 0xf08c1e, 'plugRubber'));
  valveMover.add(revHalf([[0, 2.22], [0.16, 2.22], [0.16, 2.25], [0, 2.25]], 0x2f7fd8, 0x2f7fd8, 'plugSeal'));
  addTip('tipStem', valveMover, -0.03, 2.72, 0.027);
  addTip('tipPlug1', valveMover, 0.13, 2.26, 0.002);
  addTip('tipPlug2', valveMover, 0.14, 2.26, 0.002);
  ext.add(valveMover);

  // ───────────── 닫는 용수철(마개 밑에서 위로 민다. 길이 .27 − d) ─────────────
  const closeSpring = coilSpring('closeSpring', 4, 0.12, 0.012, 0x2fae5a);
  closeSpring.group.position.set(0, 1.95, 0);
  closeSpring.group.rotation.z = Math.PI / 2;
  reg(closeSpring.group, [1, 2]);
  ext.add(closeSpring.group);

  // ───────────── 압력계(왼쪽 앞, 짧은 관으로 밸브 몸에 붙음) ─────────────
  const gaugePos: [number, number] = [-0.58, 2.17];
  const gaugeBody = reg(
    named(mesh((() => { const c = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 32); c.rotateX(Math.PI / 2); return c; })(), matBrass), 'gauge'),
    [0, 1, 2]
  );
  gaugeBody.position.set(gaugePos[0], gaugePos[1], 0);
  const gaugeNeck = reg(named(mesh(boxGeo(-0.42, -0.3, 2.14, 2.2, -0.03, 0), matBrass), 'gaugeNeck'), [0, 1, 2]);
  const gaugeFace = reg(
    named(mesh((() => { const c = new THREE.CylinderGeometry(0.155, 0.155, 0.003, 32); c.rotateX(Math.PI / 2); return c; })(), paint(0xeef1f4, { grain: false })), 'gaugeFace'),
    [0, 1, 2]
  );
  gaugeFace.position.set(gaugePos[0], gaugePos[1], 0.0325);
  gaugeFace.castShadow = false;
  gaugeFace.receiveShadow = false;
  const mkBand = (name: string, a0: number, a1: number, color: number): THREE.Mesh => {
    const b = named(mesh(extrude(annularSector(0.105, 0.145, a0 * K.DEG, a1 * K.DEG), 0.002), paint(color, { grain: false })), name);
    b.position.set(gaugePos[0], gaugePos[1], 0.0352);
    b.castShadow = false;
    b.receiveShadow = false;
    return reg(b, [0, 1, 2]);
  };
  const bandY = mkBand('bandYellow', 82.5, 210, 0xf0c43c);
  const bandG = mkBand('bandGreen', 37.5, 82.5, 0x35ac62);
  const bandR = mkBand('bandRed', 0, 37.5, 0xe03a2e);
  const needle = reg(
    named(mesh(boxGeo(0, 0.12, -0.006, 0.006, 0.037, 0.041), paint(0x27313a, { grain: false })), 'needle'),
    [0, 1, 2]
  );
  needle.position.set(gaugePos[0], gaugePos[1], 0);
  ext.add(gaugeBody, gaugeNeck, gaugeFace, bandY, bandG, bandR, needle);
  addTip('tipGauge', gaugeBody, -0.14, 0, 0.035);

  // ───────────── 위 손잡이(축 J = (.24, 2.86) 회전. 만들 때 J 만큼 뺌) ─────────────
  const upperHandle = named(new THREE.Group(), 'upperHandle');
  upperHandle.position.set(0.24, 2.86, 0);
  const uhShape = (): THREE.Shape => {
    const s = shapeFrom([[-1.09, -0.06], [0.06, -0.06], [0.06, 0.06], [-1.09, 0.06]]);
    s.holes.push(circlePath(0, 0, 0.031));
    s.holes.push(circlePath(-0.39, 0, 0.0285));
    return s;
  };
  upperHandle.add(named(mesh(extrude(uhShape(), 0.18), paint(RED)), 'upperHandleMesh'));
  addTip('tipUpHandle', upperHandle, -0.89, 0.02, 0.091);
  addTip('tipUpHandle2', upperHandle, -0.84, -0.02, 0.091);
  addTip('tipPinHole', upperHandle, -0.352, 0, 0.091);
  ext.add(upperHandle);

  // ───────────── 아래 손잡이(오른쪽 끝이 밸브 몸에 조금 끼움) ─────────────
  const lowerHandle = named(mesh(boxGeo(-0.9, -0.28, 2.36, 2.44, -0.09, 0.09), matGray), 'lowerHandle');
  addTip('tipLoHandle', lowerHandle, -0.8, 2.4, 0.091);
  ext.add(lowerHandle);

  // ───────────── 안전핀(구멍 (−.15, 2.86) 을 지나고, 앞 고리는 yz 평면) ─────────────
  const safetyPin = named(new THREE.Group(), 'safetyPin');
  const pinRod = named(
    mesh((() => {
      const c = new THREE.CylinderGeometry(0.028, 0.028, 0.52, 16);
      c.rotateX(Math.PI / 2);
      c.translate(0, 0, 0.04);
      return c;
    })(), paint(0xf2bf32, { metalness: 0.4, roughness: 0.35 })),
    'pinRod'
  );
  pinRod.position.set(-0.15, 2.86, 0);
  const pinRing = named(
    mesh((() => {
      const t = new THREE.TorusGeometry(0.1, 0.014, 10, 28);
      t.rotateY(Math.PI / 2);
      t.translate(0, 0, 0.4);
      return t;
    })(), paint(0xf2bf32, { metalness: 0.4, roughness: 0.35 })),
    'pinRing'
  );
  pinRing.position.set(-0.15, 2.86, 0);
  addTip('tipPinRing', pinRing, 0, 0.1, 0.4);
  // 핀을 뽑는 힘: 고리 앞에서 +z 로 뻗는 납작한 화살표(카메라에서 세모로 보임)
  const pinPull = named(new THREE.Group(), 'pinPull');
  {
    const m = glow(0x7a4fd0, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    const shaft = mesh(boxGeo(-0.015, 0.015, -0.006, 0.006, 0, 0.165), m);
    const headShape = shapeFrom([[-0.04, 0], [0.04, 0], [0, 0.075]]);
    const headGeo = extrude(headShape, 0.012);
    headGeo.rotateX(Math.PI / 2);
    headGeo.translate(0, 0, 0.165);
    const head = mesh(headGeo, m);
    shaft.castShadow = head.castShadow = false;
    shaft.renderOrder = head.renderOrder = 8;
    pinPull.add(shaft, head);
    pinPull.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(pinPull, { kind: 'arrow' });
    pinPull.position.set(-0.15, 2.86, 0.42);
  }
  safetyPin.add(pinRod, pinRing, pinPull);
  ext.add(safetyPin);

  // ───────────── 호스(tail 길을 따라감. 1·2단계 잘린 절반, 0단계 온 관) ─────────────
  const tailAll = K.tailPoints();
  const hoseV2: V2[] = [[0.42, 2.45], ...tailAll.slice(1).map((p) => [p[0], p[1]] as V2)];
  const mkHose = (name: string, from: number, to: number, half: boolean): THREE.Mesh => {
    const pts = hoseV2.slice(from, to);
    const prof = half ? halfAnnulus(0.1, 0.065) : circlePts(0.1, 24);
    return named(mesh(sweepPlanar(pts, prof, false), matBlack), name);
  };
  const hoseNearFull = reg(mkHose('hoseNearFull', 0, 14, false), [0]);
  const hoseFarFull = reg(mkHose('hoseFarFull', 13, hoseV2.length, false), [0]);
  const hoseNearHalf = reg(mkHose('hoseNearHalf', 0, 14, true), [1, 2]);
  const hoseFarHalf = reg(mkHose('hoseFarHalf', 13, hoseV2.length, true), [1, 2]);
  ext.add(hoseNearFull, hoseFarFull, hoseNearHalf, hoseFarHalf);
  addTip('tipHose0', hoseFarFull, 0.8, 1.95, 0.101);
  addTip('tipHose1', hoseFarHalf, 0.883, 1.95, 0.001);

  // ───────────── 노즐(로컬 +x 로 뻗는 관. 안 r .065→.09, 바깥 r .10→.13) ─────────────
  const nozzleGeo = (half: boolean): THREE.BufferGeometry => {
    const NX = 8;
    const NA = half ? 12 : 24;
    const pos: number[] = [];
    const idx: number[] = [];
    const rOut = (u: number): number => 0.1 + 0.03 * u;
    const rIn = (u: number): number => 0.065 + 0.025 * u;
    const phi = (i: number): number => (half ? Math.PI / 2 + (Math.PI * i) / NA : (2 * Math.PI * i) / NA);
    const base = (x: number, r: number, i: number): number => {
      pos.push(x, r * Math.sin(phi(i)), r * Math.cos(phi(i)));
      return pos.length / 3 - 1;
    };
    const rowsO: number[][] = [];
    const rowsI: number[][] = [];
    for (let ix = 0; ix <= NX; ix++) {
      const u = ix / NX;
      const x = 0.06 + 0.44 * u;
      rowsO.push(Array.from({ length: NA + 1 }, (_, i) => base(x, rOut(u), i)));
      rowsI.push(Array.from({ length: NA + 1 }, (_, i) => base(x, rIn(u), i)));
    }
    for (let ix = 0; ix < NX; ix++) {
      for (let i = 0; i < NA; i++) {
        const oA = rowsO[ix]![i]!, oB = rowsO[ix + 1]![i]!, oC = rowsO[ix]![i + 1]!, oD = rowsO[ix + 1]![i + 1]!;
        idx.push(oA, oB, oC, oB, oD, oC);
        const iA = rowsI[ix]![i]!, iB = rowsI[ix + 1]![i]!, iC = rowsI[ix]![i + 1]!, iD = rowsI[ix + 1]![i + 1]!;
        idx.push(iA, iC, iB, iB, iC, iD);
      }
    }
    // 양 끝 단면(테두리 반달 모양)
    const capPts = (u: number): V2[] => {
      const p: V2[] = [];
      for (let i = 0; i <= NA; i++) p.push([Math.sin(phi(i)) * rOut(u), Math.cos(phi(i)) * rOut(u)]);
      for (let i = NA; i >= 0; i--) p.push([Math.sin(phi(i)) * rIn(u), Math.cos(phi(i)) * rIn(u)]);
      return p;
    };
    for (const [u, nx] of [[0, -1], [1, 1]] as [number, number][]) {
      const x = 0.06 + 0.44 * u;
      const flat = capPts(u).map(([y, z]) => new THREE.Vector2(y, z));
      const faces = THREE.ShapeUtils.triangulateShape(flat, []);
      for (const f of faces) {
        const tri = f.map((k) => flat[k]!);
        const cx = (tri[1]!.x - tri[0]!.x) * (tri[2]!.y - tri[0]!.y) - (tri[1]!.y - tri[0]!.y) * (tri[2]!.x - tri[0]!.x);
        const order = cx * nx > 0 ? [0, 1, 2] : [0, 2, 1];
        for (const k of order) {
          pos.push(x, tri[k]!.x, tri[k]!.y);
          idx.push(pos.length / 3 - 1);
        }
      }
    }
    if (half) {
      // z 0 의 잘린 면 둘(자기 색)
      for (const sg of [1, -1] as const) {
        const s = pos.length / 3;
        pos.push(0.06, sg * rIn(0), 0);
        pos.push(0.5, sg * rIn(1), 0);
        pos.push(0.5, sg * rOut(1), 0);
        pos.push(0.06, sg * rOut(0), 0);
        if (sg > 0) idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
        else idx.push(s, s + 2, s + 1, s, s + 3, s + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };
  const nozzleOuter = named(new THREE.Group(), 'nozzleOuter');
  nozzleOuter.position.set(1.05, 1.5, 0);
  const nozzleInner = named(new THREE.Group(), 'nozzleInner');
  nozzleOuter.add(nozzleInner);
  const nozzleFull = reg(named(mesh(nozzleGeo(false), matBlack), 'nozzleFull'), [0]);
  const nozzleHalf = reg(named(mesh(nozzleGeo(true), matBlack), 'nozzleHalf'), [1, 2]);
  const jointFull = reg(
    named(mesh(new THREE.SphereGeometry(0.14, 24, 16), matDark), 'nozzleJointFull'),
    [0]
  );
  const jointHalfMat = paint(0x454f58, { roughness: 0.5, grain: false });
  jointHalfMat.side = THREE.DoubleSide;
  const jointHalf = reg(
    named(mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).rotateX(Math.PI / 2), jointHalfMat), 'nozzleJointHalf'),
    [1, 2]
  );
  nozzleInner.add(nozzleFull, nozzleHalf, jointFull, jointHalf);
  addTip('tipNozzle', nozzleInner, 0.35, 0.103, 0.001);
  ext.add(nozzleOuter);

  // ───────────── 작은 불(세계 좌표. F 로 세 방향 크기, y 는 흔들림을 더 곱함) ─────────────
  const fire = named(new THREE.Group(), 'fire');
  fire.position.set(1.65, 0.18, 0);
  setMM(fire, { kind: 'flow' });
  const fireDisc = mesh((() => {
    const c = new THREE.CylinderGeometry(0.22, 0.22, 0.02, 32);
    c.translate(0, 0.01, 0);
    return c;
  })(), paint(0x27313a, { grain: false }));
  fireDisc.castShadow = false;
  fireDisc.receiveShadow = false;
  fire.add(fireDisc);
  const fireCones: THREE.Mesh[] = [];
  const coneSpec: [number, number, number, number][] = [
    [-0.1, 0.34, 0.1, 0xff7a1a],
    [0, 0.5, 0.13, 0xffca28],
    [0.1, 0.3, 0.1, 0xff7a1a]
  ];
  for (const [cx, h, r, col] of coneSpec) {
    const cone = mesh((() => {
      const c = new THREE.ConeGeometry(r, h, 20);
      c.translate(0, h / 2, 0);
      return c;
    })(), glow(col, 0.9));
    cone.position.set(cx, 0.02, 0);
    cone.castShadow = false;
    cone.receiveShadow = false;
    fire.add(cone);
    fireCones.push(cone);
  }
  g.add(fire);
  const tipFire = addTip('tipFire', fire, 0, 0.02, 0);

  // ───────────── 가루·기체의 점(오른쪽 길 + 왼쪽 길. 세 개마다 하나는 기체 파랑) ─────────────
  const NDOT = 36;
  const mkFlow = (name: string): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 8), paint(0xffffff, { grain: false }), NDOT);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    setMM(im, { kind: 'flow' });
    im.userData.noAO = true;
    const cM = new THREE.Color(0xb62569);
    for (let i = 0; i < NDOT; i++) im.setColorAt(i, cM);
    ext.add(im);
    return im;
  };
  const dotsR = reg(mkFlow('dotsRight'), [1, 2]);
  const dotsL = reg(mkFlow('dotsLeft'), [1, 2]);

  // ───────────── 분사(노즐에서 퍼지는 점 36개. 0·1단계만) ─────────────
  const sprayDots = reg(
    (() => {
      const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 10, 8), paint(0xdb9ba9, { grain: false }), 36);
      im.name = 'sprayDots';
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = false;
      setMM(im, { kind: 'flow' });
      im.userData.noAO = true;
      nozzleInner.add(im);
      return im;
    })(),
    [0, 1]
  );

  // ───────────── 힘 화살표(깊이 검사 끔, renderOrder 8, 2단계는 .65배) ─────────────
  const arrHandT = makeArrow('handCloseTop', 0x7a4fd0);
  const arrHandB = makeArrow('handCloseBot', 0x7a4fd0);
  const arrSpring = makeArrow('springUp', 0x2fae5a);
  const arrPress = makeArrow('pressureUp', 0x1f6fe0);
  const arrGasL = makeArrow('gasDownL', 0x1f6fe0);
  const arrGasR = makeArrow('gasDownR', 0x1f6fe0);
  for (const a of [arrHandT, arrHandB, arrSpring, arrPress, arrGasL, arrGasR]) ext.add(a.grp);

  // ───────────── 이름표(세계 좌표. 34개. gate 는 보이는 시각 조건) ─────────────
  interface TagDef {
    st: number;
    text: string;
    tip: string | null;
    k: number;
    x: number;
    y: number;
    z: number;
    gate?: 'pin' | 'pull' | 'hand' | 'fire' | 'press';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '통', tip: 'tipTank0', k: 0.75, x: -1.85, y: 1.0, z: 0.2 },
    { st: 0, text: '압력계', tip: 'tipGauge', k: 0.7, x: -2.0, y: 2.02, z: 0.2 },
    { st: 0, text: '위 손잡이', tip: 'tipUpHandle', k: 0.7, x: -1.95, y: 3.18, z: 0.1 },
    { st: 0, text: '아래 손잡이', tip: 'tipLoHandle', k: 0.65, x: -2.0, y: 2.5, z: 0.1 },
    { st: 0, text: '호스', tip: 'tipHose0', k: 0.75, x: 0.18, y: 2.45, z: 0.1 },
    { st: 0, text: '노즐', tip: 'tipNozzle', k: 0.75, x: 0.62, y: 1.78, z: 0.1 },
    { st: 0, text: '작은 불', tip: 'tipFire', k: 0.7, x: 1.65, y: 1.15, z: 0, gate: 'fire' },
    { st: 0, text: '안전핀', tip: 'tipPinRing', k: 0.7, x: -0.55, y: 3.1, z: 0.2, gate: 'pin' },
    { st: 0, text: '핀을 뽑는 힘', tip: null, k: 0.6, x: -0.62, y: 2.62, z: 0.6, gate: 'pull' },
    { st: 0, text: '손의 힘', tip: null, k: 0.6, x: -1.35, y: 3.1, z: 0.12, gate: 'hand' },
    { st: 1, text: '통', tip: 'tipTank1', k: 0.6, x: -1.85, y: 0.45, z: 0.1 },
    { st: 1, text: '압력계', tip: 'tipGauge', k: 0.6, x: -2.0, y: 2.05, z: 0.2 },
    { st: 1, text: '위 손잡이', tip: 'tipUpHandle', k: 0.6, x: -1.95, y: 3.15, z: 0.1 },
    { st: 1, text: '호스', tip: 'tipHose1', k: 0.6, x: 0.15, y: 2.62, z: 0.1 },
    { st: 1, text: '노즐', tip: 'tipNozzle', k: 0.6, x: 0.62, y: 1.78, z: 0.1 },
    { st: 1, text: '작은 불', tip: 'tipFire', k: 0.6, x: 1.65, y: 1.15, z: 0, gate: 'fire' },
    { st: 1, text: '가루 약제', tip: 'tipPowder', k: 0.6, x: -1.92, y: 0.75, z: 0.1 },
    { st: 1, text: '누른 기체', tip: 'tipGas', k: 0.6, x: -1.9, y: 1.58, z: 0.1 },
    { st: 1, text: '속 관', tip: 'tipTube', k: 0.6, x: 0.1, y: 1.12, z: 0.1 },
    { st: 1, text: '밸브 마개', tip: 'tipPlug1', k: 0.55, x: 0.25, y: 2.0, z: 0.1 },
    { st: 1, text: '안전핀 구멍', tip: 'tipPinHole', k: 0.55, x: -0.4, y: 3.12, z: 0.1 },
    { st: 1, text: '손의 힘', tip: null, k: 0.5, x: -1.38, y: 3.1, z: 0.12, gate: 'hand' },
    { st: 2, text: '위 손잡이', tip: 'tipUpHandle2', k: 0.36, x: -1.72, y: 3.1, z: 0.1 },
    { st: 2, text: '아래 손잡이', tip: 'tipLoHandle', k: 0.36, x: -1.75, y: 2.28, z: 0.1 },
    { st: 2, text: '밸브 막대', tip: 'tipStem', k: 0.34, x: -1.48, y: 2.62, z: 0.1 },
    { st: 2, text: '안전핀', tip: 'tipPinRing', k: 0.36, x: -1.28, y: 3.12, z: 0.1, gate: 'pin' },
    { st: 2, text: '마개 자리', tip: 'tipSeat', k: 0.36, x: -0.38, y: 2.22, z: 0.1 },
    { st: 2, text: '밸브 마개', tip: 'tipPlug2', k: 0.36, x: -0.38, y: 2.06, z: 0.1 },
    { st: 2, text: '닫는 용수철', tip: 'closeSpringEnd', k: 0.36, x: -1.42, y: 1.8, z: 0.1 },
    { st: 2, text: '나가는 길', tip: 'tipOutlet', k: 0.36, x: -0.25, y: 2.66, z: 0.1 },
    { st: 2, text: '용수철이 미는 힘', tip: null, k: 0.3, x: -0.6, y: 1.97, z: 0.18 },
    { st: 2, text: '압력이 미는 힘', tip: null, k: 0.3, x: -1.29, y: 1.98, z: 0.18, gate: 'press' },
    { st: 2, text: '손의 힘', tip: null, k: 0.32, x: -1.38, y: 3.08, z: 0.12, gate: 'hand' },
    { st: 2, text: '핀 구멍', tip: 'tipPinHole', k: 0.34, x: -0.86, y: 3.12, z: 0.1 }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader');
  ext.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.tip === null ? noLeader : td.tip));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.x, td.y, td.z);
    g.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 매 프레임 적용 ─────────────
  let tm = 0;
  let stage = 0;
  const D = K.newDrive();
  const M4 = new THREE.Matrix4();
  const tmpP: K.P3 = [0, 0, 0];
  const cB = new THREE.Color(0x1f6fe0);
  const cM = new THREE.Color(0xb62569);
  const frac = (x: number): number => x - Math.floor(x);

  // ───────────── 조작(안전핀·손잡이). 자동 움직임과 같은 식·같은 부품을 쓰고, 값만 학생이 정한다 ─────────────
  // mode: auto = 설계표의 시각 식 / manual = 학생 조작 / swap = 다 쓴 소화기를 같은 종류의 다른 것으로 바꾸는 장면
  let mode: 'auto' | 'manual' | 'swap' = 'auto';
  let manual = false;
  let pU = 0; // 학생이 정한 안전핀(0 꽂음 ~ 1 뽑음)
  let gU = 0; // 학생이 정한 손잡이 쥔 정도
  let ps = 0; // 실제 핀 위치(0~1). 0.6 이상이어야 손잡이가 풀림(핀 끝이 손잡이 밖으로 나옴)
  let ge = 0; // 실제 열린 정도 w
  let pinSm = 1;
  let Wm = 0; // 쓴 양(최대 4.8)
  let qM = 0; // 흐른 거리
  let Am = -80 * K.DEG;
  let qOff = 0; // 자동으로 돌아올 때 점의 자리를 이어 주는 값(.42 의 배수만큼 같은 모양)
  let ff = 1; // 약제가 거의 없을 때 흐름이 잦아드는 정도
  let lastAdv = -1e9;
  let sw = 0;
  let swAfter: 'auto' | 'manual' = 'auto';
  let swW = 0;
  let swPz = 0;
  let swPinS0 = 0;
  let swA0 = 0;
  let swKeep = false;
  let swReal = true;
  const PIN_FREE = 0.6; // 핀이 .36 만큼 나오면 끝이 손잡이(앞면 .09)에서 .05 벗어난다
  const wall = (): number => (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
  const move = (x: number, t: number, step: number): number => (Math.abs(t - x) <= step ? t : x + Math.sign(t - x) * step);

  const stepManual = (ds: number, snap: boolean): void => {
    const k = snap ? 1e9 : ds;
    ge = move(ge, ps >= PIN_FREE ? gU : 0, 4 * k);
    ps = move(ps, ge > 0.002 ? Math.max(pU, PIN_FREE) : pU, 2.5 * k);
    pinSm = move(pinSm, 1, 2.5 * k);
    Am = move(Am, -36 * K.DEG, 1.2 * k);
  };
  const settle = (): void => {
    for (let i = 0; i < 3; i++) stepManual(0, true);
  };

  const fillD = (): void => {
    if (mode === 'auto') return;
    if (mode === 'manual') {
      K.usedState(D, ge, Wm, 0, 0);
      D.q = qM;
      D.A = Am;
      D.pz = 0.6 * ps;
      D.pinS = pinSm;
      ff = K.S((4.8 - Wm) / 0.25);
      D.c = -1;
    } else {
      const r = K.S(sw / 2);
      K.usedState(D, ge, swW, r, sw);
      D.q = qM;
      D.A = swA0 + (-80 * K.DEG - swA0) * K.S(sw / 0.8);
      if (swKeep) {
        D.pz = swPz;
        D.pinS = pinSm;
      } else {
        D.pinS = swPinS0 * (1 - K.S(sw / 0.4)) + K.S((sw - 1.4) / 0.4);
        D.pz = sw < 1.4 ? swPz : 0.6 * (1 - K.S((sw - 1.9) / 0.7));
      }
      ff = 1;
      D.c = 12 + sw;
    }
    D.Y = stage === 0 ? 12 * K.DEG * ge * Math.sin((2 * Math.PI * tm) / 1.2) : 0;
  };

  const startSwap = (after: 'auto' | 'manual', real: boolean): void => {
    mode = 'swap';
    swAfter = after;
    sw = 0;
    swW = Wm;
    swPz = 0.6 * ps;
    swKeep = swPz < 0.03;
    swPinS0 = pinSm;
    swA0 = Am;
    swReal = real;
  };

  const takeOver = (): void => {
    K.drive(tm, D, stage === 0);
    qM = D.q + qOff;
    if (D.c >= 12) {
      // 바꾸는 장면 중에 잡으면 그 장면을 끝까지 보여 주고, 새 소화기에서 조작이 이어진다
      mode = 'swap';
      swAfter = 'manual';
      sw = Math.min(2.6, D.c - 12);
      swW = D.W;
      swPz = 0.6;
      swKeep = false;
      swPinS0 = 0;
      swA0 = -36 * K.DEG;
      swReal = true;
      ge = 0;
      ps = 0;
      pinSm = 1;
      Wm = 0;
      Am = -36 * K.DEG;
    } else {
      mode = 'manual';
      ge = D.w;
      ps = D.pz / 0.6;
      pinSm = D.pinS;
      Wm = D.W;
      Am = D.A;
    }
    manual = true;
  };

  const finishSwap = (): void => {
    if (swAfter === 'auto') {
      mode = 'auto';
      manual = false;
      tm += K.mod(14.6 - tm, K.T);
      qOff = K.mod(qM - 3.36, 0.42);
      ge = 0;
      ps = 0;
      pinSm = 1;
      Wm = 0;
      Am = -80 * K.DEG;
      K.drive(tm, D, stage === 0);
      ff = 1;
    } else {
      mode = 'manual';
      Wm = 0;
      ps = 0;
      ge = 0;
      pinSm = 1;
      Am = -80 * K.DEG;
      fillD();
    }
  };

  const advance = (ds: number): void => {
    if (mode === 'manual') {
      stepManual(ds, false);
      const dW = Math.min(ge * ds, 4.8 - Wm);
      Wm += dW;
      qM += 0.7 * dW;
      if (Wm >= 4.8 - 1e-9 && ge < 0.002) startSwap('auto', true);
    }
    if (mode === 'swap') {
      ge = move(ge, 0, 4 * ds);
      if (ge < 0.002) {
        ge = 0;
        sw += ds;
      }
      if (sw >= 2.6) finishSwap();
    }
    fillD();
  };

  const tailLen = K.pathLen(tailAll);
  const upLen = K.pathLen(K.upRPoints(0));
  const rightPts: K.P3[] = [...K.upRPoints(0), ...tailAll.slice(1)];
  const leftPts: K.P3[] = [
    ...K.upRPoints(0).map((p) => [-p[0], p[1], p[2]] as K.P3),
    [-0.07, 2.45, 0.07],
    [0.07, 2.45, 0.07]
  ];
  const rightLen = upLen + tailLen;
  const leftLen = upLen + 0.14;
  const dTube0 = K.pathLen(K.upRPoints(0).slice(0, 4));
  const dTube1 = K.pathLen(K.upRPoints(0).slice(0, 5));

  const putDot = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s: number): void => {
    const sc = s > 0.003 ? s : 0;
    M4.makeScale(sc, sc, sc);
    M4.setPosition(x, y, z);
    im.setMatrixAt(i, M4);
  };
  const endFade = (dist: number, len: number): number => Math.max(0, Math.min(1, dist / 0.08, (len - dist) / 0.08));

  const placeDots = (): void => {
    const qd = D.q + (mode === 'auto' ? qOff : 0);
    const n = Math.floor(qd / 0.14);
    const f = qd - 0.14 * n;
    const up = K.upRPoints(D.d);
    for (let i = 0; i < 9; i++) {
      const p = up[i]!;
      rightPts[i]![0] = p[0];
      rightPts[i]![1] = p[1];
      rightPts[i]![2] = p[2];
      leftPts[i]![0] = -p[0];
      leftPts[i]![1] = p[1];
      leftPts[i]![2] = p[2];
    }
    for (let i = 0; i < NDOT; i++) {
      const dist = 0.14 * i + f;
      const blue = ((((i - n) % 3) + 3) % 3 === 0) ? cB : cM;
      dotsR.setColorAt(i, blue);
      dotsL.setColorAt(i, blue);
      // 오른쪽 점
      if (dist <= rightLen - 0.5) {
        K.pathAt(rightPts, dist, tmpP);
      } else {
        const s = Math.min(0.5, dist - (rightLen - 0.5));
        tmpP[0] = 1.05 + s * Math.cos(D.A) * Math.cos(D.Y);
        tmpP[1] = 1.5 + s * Math.sin(D.A);
        tmpP[2] = -s * Math.cos(D.A) * Math.sin(D.Y);
      }
      let sR = endFade(dist, rightLen);
      if (tmpP[1] >= 2.2 && tmpP[1] <= 2.31 && Math.abs(tmpP[0]) <= 0.2) sR *= Math.min(1, D.d / 0.045);
      if (dist > upLen || tmpP[1] > 2.31) sR *= D.w * ff; // 밸브가 닫히면 나가는 길에 점을 남기지 않는다
      if (stage === 2 && !(tmpP[0] <= 0.42 && tmpP[1] >= 1.87)) sR = 0;
      putDot(dotsR, i, tmpP[0], tmpP[1], tmpP[2], sR);
      // 왼쪽 점
      let sL = endFade(dist, leftLen);
      if (dist >= dTube0 && dist < dTube1) sL = 0;
      if (dist > upLen) sL *= Math.max(0, (leftLen - dist) / 0.14);
      K.pathAt(leftPts, Math.min(dist, leftLen), tmpP);
      if (tmpP[1] >= 2.2 && tmpP[1] <= 2.31 && Math.abs(tmpP[0]) <= 0.2) sL *= Math.min(1, D.d / 0.045);
      if (tmpP[1] > 2.31) sL *= D.w * ff;
      putDot(dotsL, i, tmpP[0], tmpP[1], tmpP[2], sL);
    }
    dotsR.instanceMatrix.needsUpdate = true;
    dotsL.instanceMatrix.needsUpdate = true;
    if (dotsR.instanceColor) dotsR.instanceColor.needsUpdate = true;
    if (dotsL.instanceColor) dotsL.instanceColor.needsUpdate = true;
  };

  const placeSpray = (): void => {
    for (let k = 0; k < 36; k++) {
      const u = frac((tm * 24) / 15 + k / 36);
      const len = 0.5 + 1.45 * u; // 노즐 끝(로컬 x .50)에서 나간다
      const side = 0.16 * u * Math.sin(137.5 * K.DEG * k);
      const fb = 0.16 * u * Math.cos(137.5 * K.DEG * k);
      const yw = 1.5 + len * Math.sin(D.A) + side * Math.cos(D.A);
      const s = D.w * ff * Math.min(1, u / 0.15) * (1 - K.S((u - 0.82) / 0.18)) * (yw < 0.2 ? 0 : 1);
      putDot(sprayDots, k, len, side, fb, s);
    }
    sprayDots.instanceMatrix.needsUpdate = true;
  };

  const handOn = (c: number): boolean => (c >= 4 && c <= 6.4) || (c >= 7.4 && c <= 9.8);

  const apply = (): void => {
    const isAuto = mode === 'auto';
    const pullNow = isAuto ? D.c >= 1 && D.c <= 1.8 : mode === 'manual' && pU > ps + 0.005 && ps < 0.98;
    const handNow = isAuto ? handOn(D.c) : mode === 'manual' && (gU > 0.03 || ge > 0.02);
    const pinTag = isAuto ? D.c < 2.3 || D.c > 13.4 : D.pinS > 0.05;
    upperHandle.rotation.z = D.phi;
    valveMover.position.y = -D.d;
    closeSpring.set(0.27 - D.d);
    powderHighG.scale.y = Math.max(0.001, D.a - 0.1);
    powderTop.position.y = 0.26 + D.a - 0.006;
    safetyPin.position.z = D.pz;
    safetyPin.scale.setScalar(Math.max(0.001, D.pinS));
    safetyPin.visible = D.pinS > 0.01;
    pinPull.visible = (stage === 0 || stage === 2) && pullNow;
    pinPull.scale.setScalar(stage === 2 ? 0.65 : 1);
    nozzleOuter.rotation.y = D.Y;
    nozzleInner.rotation.z = D.A;
    needle.rotation.z = (210 - 150 * D.G) * K.DEG;
    // 기체 점: 가루 윗면보다 높은 점만, 압력이 내려가면 조금 작게
    {
      const lim = 0.26 + D.a + 0.06;
      let i = 0;
      for (const y of [0.98, 1.08, 1.18, 1.28, 1.38, 1.48, 1.58, 1.68]) {
        const s = K.S((y - lim) / 0.06) * (0.4 + (0.6 * D.P) / 9);
        for (const x of GAS_X) {
          M4.makeScale(s, s, s);
          M4.setPosition(x, y, 0.03);
          gasDots.setMatrixAt(i++, M4);
        }
      }
      gasDots.instanceMatrix.needsUpdate = true;
    }
    // 작은 불
    fire.scale.set(D.F, D.F, D.F);
    fire.visible = D.F > 0.001;
    for (let ci = 0; ci < 3; ci++) fireCones[ci]!.scale.y = 1 + 0.08 * Math.sin(4 * Math.PI * tm + ci);
    tipFire.position.set(0, 0.02 + 0.08 * D.F, 0.1 * D.F);
    // 화살표(2단계는 .65배)
    const s2 = stage === 2 ? 0.65 : 1;
    const hand = handNow;
    arrHandT.grp.visible = hand;
    arrHandB.grp.visible = hand;
    if (hand === true) {
      const ct = Math.cos(D.phi);
      const stt = Math.sin(D.phi);
      arrHandT.grp.position.set(0.24 - 0.89 * ct - 0.06 * stt, 2.86 - 0.89 * stt + 0.06 * ct, 0.12);
      arrHandT.grp.rotation.z = Math.PI;
      setArrowLen(arrHandT, 0.24);
      arrHandB.grp.position.set(-0.65, 2.36 - 0.2, 0.12);
      arrHandB.grp.rotation.z = 0;
      setArrowLen(arrHandB, 0.2);
    }
    arrSpring.grp.visible = stage >= 1;
    arrSpring.grp.position.set(0.12, 2.22 - D.d - 0.18, 0.18);
    setArrowLen(arrSpring, 0.18);
    arrPress.grp.visible = stage === 2 && D.w < 0.0001;
    arrPress.grp.position.set(-0.12, 2.22 - D.d - 0.16, 0.18);
    setArrowLen(arrPress, 0.16);
    arrGasL.grp.visible = stage === 1;
    arrGasR.grp.visible = stage === 1;
    arrGasL.grp.scale.setScalar(s2);
    arrGasR.grp.scale.setScalar(s2);
    arrSpring.grp.scale.setScalar(s2);
    arrPress.grp.scale.setScalar(s2);
    arrHandT.grp.scale.setScalar(s2);
    arrHandB.grp.scale.setScalar(s2);
    arrGasL.grp.position.set(-0.32, 0.36 + D.a, 0.05);
    arrGasR.grp.position.set(0.32, 0.36 + D.a, 0.05);
    arrGasL.grp.rotation.z = Math.PI;
    arrGasR.grp.rotation.z = Math.PI;
    setArrowLen(arrGasL, 0.1);
    setArrowLen(arrGasR, 0.1);
    placeDots();
    placeSpray();
    // 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      let vis = td.st === stage;
      if (vis === true && td.gate === 'pin') vis = pinTag;
      else if (vis === true && td.gate === 'pull') vis = pullNow;
      else if (vis === true && td.gate === 'hand') vis = hand;
      else if (vis === true && td.gate === 'fire') vis = D.F > 0.1;
      else if (vis === true && td.gate === 'press') vis = D.w < 0.0001;
      wraps[i]!.visible = vis;
      // 조작 중 핀이 보이는 채로 손의 힘을 보일 때 2단계의 두 이름표가 겹치지 않게 안전핀 이름표를 위로 옮긴다
      if (td.gate === 'pin' && td.st === 2) wraps[i]!.position.set(hand ? -1.1 : td.x, hand ? 3.36 : td.y, td.z);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    for (const b of byStage) b.o.visible = b.st.includes(stage);
    fillD();
    apply();
  };

  K.drive(0, D, true);
  setStage(0);

  const 원리 = [
    '안전핀을 뽑아야 손잡이를 쥘 수 있어요. 손잡이를 쥐면 속의 밸브가 열려요. 기체의 압력이 약제를 관과 노즐로 내보내요. 손을 놓으면 멈춰요.',
    '눌린 기체는 가루의 윗면을 누르고, 가루 사이에도 들어가 섞여요. 가루가 바로 위로 올라가는 것이 아니라, 속 관의 아래 끝으로 들어간 다음 올라가요. 약제가 나가면 기체가 차지하는 공간이 커져 압력이 내려가요.',
    '안전핀은 손잡이의 구멍과 밸브 몸의 구멍을 함께 지나, 손잡이가 축 둘레로 도는 것을 막아요. 손잡이를 쥐면 막대가 마개를 자리 아래로 눌러요. 놓으면 용수철과 통 속의 압력이 마개를 위로 밀어 닫아요.'
  ];
  const pinState = (c: number): string =>
    c >= 1 && c <= 1.8 ? '뽑는 중' : c >= 13.9 && c <= 14.6 ? '넣는 중' : c < 1.9 || c > 14.6 ? '꽂힘' : '빠짐';
  const valveState = (c: number, w: number): string =>
    w > 0.9999 ? '열림' : w < 0.0001 ? '닫힘' : (c >= 3.9 && c <= 5) || (c >= 7.3 && c <= 8) ? '열리는 중' : '닫히는 중';

  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (mode === 'auto') {
      out.push({ label: '안전핀', value: pinState(D.c) });
      out.push({ label: '밸브', value: valveState(D.c, D.w) });
      out.push({ label: '흐름', value: D.w > 0.0001 ? '나가는 중' : '멈춤' });
    } else {
      const pz = D.pz / 0.6;
      out.push({ label: '안전핀', value: pz < 0.02 ? '꽂힘' : pz > 0.98 ? '빠짐' : '일부 뽑힘' });
      out.push({ label: '밸브', value: D.w < 0.0001 ? '닫힘' : D.w > 0.9999 ? '열림' : `일부 열림(${Math.round(100 * D.w)}%)` });
      out.push({ label: '흐름', value: D.w * ff > 0.0001 ? '나가는 중' : '멈춤' });
      if (mode === 'manual' && gU > 0.02 && ps < PIN_FREE) {
        out.push({ label: '손잡이', value: '안전핀이 손잡이의 구멍을 지나고 있어 돌지 못해요. 핀을 먼저 뽑아야 해요.' });
      }
      if (mode === 'manual' && pU < ps - 0.01 && ge > 0.002) {
        out.push({ label: '핀', value: '손잡이를 쥔 채로는 핀을 다시 꽂을 수 없어요. 먼저 손잡이를 놓아야 해요.' });
      }
      if (mode === 'manual' && Wm >= 4.8 - 1e-9) {
        out.push({ label: '약제', value: '이 모형의 약제를 다 썼어요. 손잡이를 놓으면 같은 종류의 다른 소화기로 바뀌어요.' });
      }
      if (mode === 'manual' && Wm < 4.8 - 1e-9) {
        out.push({ label: '쓴 약제(이 모형이 보여 주는 양을 다 쓰면 100%)', value: `${Math.round((100 * Wm) / 4.8)}%` });
      }
    }
    if (stage === 1) {
      out.push({ label: '가루의 높이(처음 = 100%)', value: `${Math.round((100 * D.a) / 1.1)}%` });
      out.push({ label: '압력계가 가리키는 정도(처음 = 100%)', value: `${Math.round(100 * D.G)}%` });
    }
    if (stage === 2) {
      out.push({ label: '마개가 아래로 간 정도', value: `${Math.round(100 * D.w)}%` });
      out.push({ label: '손잡이 쪽이 길어서 밸브 막대보다 더 움직이는 정도(모형)', value: '약 3.4배' });
    }
    if (D.c >= 12 && D.c <= 14.6) {
      out.push({ label: '장면', value: mode === 'swap' && !swReal ? '처음 자세로 돌아가는 중' : '같은 종류의 다른 소화기로 바꾸는 중' });
    }
    if (mode !== 'auto') {
      out.push({ label: '메모', value: '여기서 움직이는 것은 모형이에요. 진짜 소화기는 불이 났을 때 쓰는 방법으로만 쓰고, 장난으로 만지지 마세요.' });
    }
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({
      label: '메모',
      value:
        '불이 나면 먼저 대피하고 안전한 곳에서 119에 신고해요. 아이는 불을 끄려고 남지 마세요. 어른도 불이 작고 나갈 길이 열려 있을 때만, 나갈 길을 등지고 소화기를 써요. 연기가 많거나 불이 커지면 바로 대피해요.'
    });
    out.push({ label: '메모', value: '소화기를 장난으로 쓰거나 사람에게 쏘지 마세요. 시험 삼아 핀을 뽑거나 손잡이를 쥐지 마세요.' });
    out.push({
      label: '메모',
      value:
        '압력계는 초록 범위인지 보고, 통이 녹슬거나 망가지지 않았는지 확인해요. 초록 범위를 벗어나거나 이상하면 만지거나 쓰지 말고 어른에게 알려 점검·교체해요. 제조일부터 10년이 지나면 교체하거나 성능 확인을 받아요. 초록이어도 날짜를 확인해요. 쓴 소화기도 다시 걸어 두기만 하지 말고 새것으로 바꾸거나 전문가에게 점검받아요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '순서는 안전핀 뽑기, 노즐을 불의 아래쪽으로 향하기, 손잡이 쥐기, 빗자루로 쓸듯이 움직이기예요. 바깥에서는 바람도 등져요. 모형에서 불이 작아진다고 실제 불이 꼭 꺼지는 것은 아니에요.'
          : stage === 1
            ? '앞쪽을 잘랐고 파란 점은 기체, 자홍색 점은 가루를 나타내요. 기체는 주로 질소예요. 기체가 나가는 양과 온도를 빼고 압력 × 기체의 부피가 같다고 계산했어요. 압력은 진공을 0으로 잰 값을 썼어요. 실제 압력계는 바깥보다 높은 압력을 보여 줘요. 일부만 뿌렸고 노즐은 가만히 두었어요.'
            : '밸브와 관의 틈을 크게 그리고 앞쪽 귀와 밸브 몸을 잘랐어요. 핀은 앞쪽으로 뽑아요. 초록은 용수철, 파란색은 닫힌 때 통 속 압력이 마개를 미는 힘이에요.'
    });
    out.push({
      label: '메모',
      value:
        '끝에는 같은 종류의 다른 소화기로 바꾸는 과정을 줄여 보였어요. 쓴 소화기의 가루와 압력이 저절로 돌아오는 것은 아니에요. 생김새와 나가는 시간은 제품마다 달라요.'
    });
    return out;
  };

  return {
    group: g,
    stages: [
      {
        id: 'use',
        label: '쓰는 차례',
        hint: '안전핀을 뽑고, 노즐을 불의 아래쪽으로 향하고, 손잡이를 쥐어요. 그다음 빗자루로 쓸듯이 움직여요.',
        view: { pos: [0.25, 2.1, 5.45], target: [0.05, 1.52, 0] }
      },
      {
        id: 'inside',
        label: '약제의 길',
        hint: '눌린 기체와 섞인 가루가 속 관의 어느 끝으로 들어가나요? 손을 놓을 때 점들이 멈추는지도 보세요.',
        view: { pos: [0, 1.85, 5.3], target: [0, 1.58, 0] }
      },
      {
        id: 'valve',
        label: '핀과 밸브',
        hint: '안전핀이 지나는 구멍을 보세요. 핀을 뺀 뒤 손잡이를 쥐면 마개가 아래로, 놓으면 위로 움직여요.',
        view: { pos: [-0.55, 2.8, 2.55], target: [-1.02, 2.45, 0] }
      }
    ],
    setStage,
    notes,
    controls: [
      { id: 'pin', label: '안전핀 뽑은 정도', min: 0, max: 100, step: 5, value: 0, unit: '%' },
      { id: 'grip', label: '손잡이 쥔 정도', min: 0, max: 100, step: 5, value: 0, unit: '%' }
    ],
    presets: [
      { label: '핀 꽂힘', values: { pin: 0, grip: 0 } },
      { label: '꽂힌 채 쥠', values: { pin: 0, grip: 100 } },
      { label: '핀 뽑음', values: { pin: 100, grip: 0 } },
      { label: '반쯤 쥠', values: { pin: 100, grip: 50 } },
      { label: '끝까지 쥠', values: { pin: 100, grip: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pin' && id !== 'grip') return;
      if (mode === 'auto') takeOver();
      else if (mode === 'swap') swAfter = 'manual';
      manual = true;
      const x = Math.max(0, Math.min(100, v)) / 100;
      if (id === 'pin') pU = x;
      else gU = x;
      // 시간이 흐르는 중에는 update 가 부드럽게 따라가고, 멈춘 중에는 바로 그 자세로 간다
      if (mode === 'manual' && wall() - lastAdv > 0.3) settle();
      if (mode === 'manual' && wall() - lastAdv > 0.3) {
        pinSm = 1;
        Am = -36 * K.DEG;
      }
      fillD();
      apply();
    },
    resetControls(): void {
      pU = 0;
      gU = 0;
      if (mode === 'auto') return;
      manual = false;
      if (mode === 'manual') startSwap('auto', Wm > 0.05);
      else swAfter = 'auto';
      fillD();
      apply();
    },
    isManual: () => manual,
    update(dt: number, speed: number): void {
      const ds = dt * speed;
      tm += ds;
      if (ds > 1e-6) lastAdv = wall();
      if (mode === 'auto') K.drive(tm, D, stage === 0);
      else advance(ds);
      apply();
    },
    view: { pos: [0.25, 2.1, 5.45], target: [0.05, 1.52, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
