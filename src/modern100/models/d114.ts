// 114 전동 칫솔 — 모터 축 끝의 치우친 핀이 흔들 팔의 홈을 밀어, 한쪽으로 도는 회전을 솔 축의 좌우 흔들림으로 바꾼다.
// 설계표 docs/modern100-sheets/114.md · 식은 kit/k114.ts. 모든 움직임은 모터 각 φ = π·t 만의 닫힌 식(T = 2 초).
// 0단계는 온전한 손잡이(fullG), 1·2단계는 앞쪽을 잘라 낸 손잡이(cutG: z ≥ 0.10 을 뺌 — 아래 「제작 결과」 참고). 음수 scale 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, merge, mesh, roundedRect, stadiumShape } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k114';
import { MdTone } from '../sound';

const CUT = 0xf2c79b;
const ORANGE = 0xf08c1e;
const BLUE = 0x2f7fd8;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// 껍데기 단면(모양 좌표 = (x, w), w = −z)
const X_OUT = 0.34;
const X_IN = 0.3;
const W_BACK = 0.62; // 뒤(z −0.62)
const W_BACK_IN = 0.58;
const W_FRONT = -0.28; // 앞(z +0.28)
const W_FRONT_IN = -0.24;
const R_OUT = 0.14;
const R_IN = 0.1;
/** 1·2단계에서 껍데기를 자르는 자리(z = 0.10 보다 앞쪽을 뺀다) */
const W_CUT = -0.1;
const CUT_Z = -W_CUT;

/** 모양(x, w)을 y0~y1 높이의 기둥으로 세운다(모양의 w → 세계 −z) */
function prism(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, 16);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 뒤쪽 겉모양을 따라 W_CUT 까지 그리는 열린 윤곽의 앞 절반(바닥 판·윗 판 반쪽) */
function halfOuter(): THREE.Shape {
  const s = new THREE.Shape();
  const cy = W_BACK - R_OUT;
  s.moveTo(-X_OUT, W_CUT);
  s.lineTo(-X_OUT, cy);
  s.absarc(-X_OUT + R_OUT, cy, R_OUT, Math.PI, Math.PI / 2, true);
  s.lineTo(X_OUT - R_OUT, W_BACK);
  s.absarc(X_OUT - R_OUT, cy, R_OUT, Math.PI / 2, 0, true);
  s.lineTo(X_OUT, W_CUT);
  s.closePath();
  return s;
}

/** 앞을 자른 벽의 왼쪽 옆벽 + 뒷벽(x ≤ +0.20 까지) */
function wallLeftBack(): THREE.Shape {
  const s = new THREE.Shape();
  const cy = W_BACK - R_OUT;
  s.moveTo(-X_OUT, W_CUT);
  s.lineTo(-X_OUT, cy);
  s.absarc(-X_OUT + R_OUT, cy, R_OUT, Math.PI, Math.PI / 2, true);
  s.lineTo(X_OUT - R_OUT, W_BACK);
  s.lineTo(X_OUT - R_OUT, W_BACK_IN);
  s.lineTo(-X_IN + R_IN, W_BACK_IN);
  s.absarc(-X_IN + R_IN, cy, R_IN, Math.PI / 2, Math.PI, false);
  s.lineTo(-X_IN, W_CUT);
  s.closePath();
  return s;
}

/** 앞을 자른 벽의 오른쪽 옆벽(뒤 모서리의 둥근 곳까지, x ≥ +0.20) — 2단계에서는 속이 보이게 뺀다 */
function wallRight(): THREE.Shape {
  const s = new THREE.Shape();
  const cy = W_BACK - R_OUT;
  s.moveTo(X_OUT, W_CUT);
  s.lineTo(X_OUT, cy);
  s.absarc(X_OUT - R_OUT, cy, R_OUT, 0, Math.PI / 2, false);
  s.lineTo(X_OUT - R_OUT, W_BACK_IN);
  s.absarc(X_IN - R_IN, cy, R_IN, Math.PI / 2, 0, true);
  s.lineTo(X_IN, W_CUT);
  s.closePath();
  return s;
}

/** 흔들 팔: 솔 축 둘레 통(r .09) + 뒤쪽(−z)으로 뻗는 판(폭 ±.09, 끝 r .55). 솔 축 구멍 r .04, 긴 홈(x ±.035, r .19~.51) */
function rockerShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.09, 0.55);
  s.lineTo(0.09, 0);
  s.absarc(0, 0, 0.09, 0, -Math.PI, true);
  s.lineTo(-0.09, 0.55);
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.04));
  s.holes.push(stadiumShape(0, 0.225, 0, 0.475, 0.035));
  return s;
}

/** 두 점을 잇는 가는 원기둥(선) */
function wireGeo(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, 10);
  const dir = b.clone().sub(a).normalize();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir));
  const mid = a.clone().add(b).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, len: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const headL = 0.06;
  const sl = Math.max(0.01, len - headL);
  const sg = new THREE.CylinderGeometry(0.012, 0.012, sl, 10);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.035, headL, 14);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - headL / 2, 0, 0);
  for (const g of [sg, hg]) {
    const o = mesh(g, m);
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    grp.add(o);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 모터가 도는 쪽(위에서 보아 반시계) 호 화살표: 반지름 .20, 120°, 앞쪽 왼쪽에서 오른쪽으로. 그룹 원점 = 모터 축 */
function makeTurnArrow(): THREE.Group {
  const grp = named(new THREE.Group(), 'motorTurn');
  const m = glow(0xffffff, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const th0 = (-120 * Math.PI) / 180;
  const th1 = 0;
  const arc = extrude(annularSector(0.19, 0.21, th0, th1), 0.008, 0, 24);
  arc.rotateX(-Math.PI / 2);
  // 모양 각 θ 의 세계 자리 = (r cosθ, −r sinθ), 가는 쪽(반시계) = (−sinθ, −cosθ)
  const px = 0.2 * Math.cos(th1);
  const pz = -0.2 * Math.sin(th1);
  const t = v3(-Math.sin(th1), 0, -Math.cos(th1));
  const head = new THREE.ConeGeometry(0.04, 0.1, 14);
  head.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), t));
  head.translate(px + t.x * 0.05, 0, pz + t.z * 0.05);
  for (const g of [arc, head]) {
    const o = mesh(g, m);
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    grp.add(o);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

interface TagDef {
  stage: number;
  text: string;
  x: number;
  y: number;
  z: number;
  k: number;
  tip: THREE.Object3D | null;
  /** 빨간 힘 화살표 끝 바로 옆을 따라간다(화살표가 숨으면 같이 숨는다) */
  force?: boolean;
}

export default function buildD114(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.4, 2.6));

  // ───────────── 재질 ─────────────
  const matCharger = paint(0xc9d3db);
  const matShell = paint(0xdfe7ee);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matButton = paint(0x2fae5a);
  const matBattery = paint(0x3d6b4f);
  const matMotor = paint(0x8a96a0, { metalness: 0.5 });
  const matBracket = paint(0x8a96a0);
  const matSteel = steel();
  const matCrank = paint(ORANGE);
  const matPin = paint(0xc96a12);
  const matRocker = paint(BLUE);
  const matNeck = paint(0xeef2f5);
  const matHead = paint(0xf4f6f8);
  const matWhite = paint(0xf4f6f8);
  const matSky = paint(0x5aa6e0);
  const matRed = paint(0xd8362f);
  const matBlack = paint(0x23262b);

  const fullG = named(new THREE.Group(), 'fullShell'); // 0단계
  const cutG = named(new THREE.Group(), 'cutShell'); // 1·2단계 벽
  const cutTopG = named(new THREE.Group(), 'cutTop'); // 1단계 윗 판(2단계는 위에서 보려고 뺀다)
  const rightWallG = named(new THREE.Group(), 'cutRightWall'); // 1단계 오른쪽 벽(2단계는 오른쪽에서 보려고 뺀다)
  const backCapG = named(new THREE.Group(), 'cutBackCap'); // 2단계 뒷벽 끝의 잘린 면
  const innerG = named(new THREE.Group(), 'inner'); // 1·2단계 고정 속 부품
  const crankG = named(new THREE.Group(), 'crankUnit'); // 모터 축에서 도는 묶음
  const swingG = named(new THREE.Group(), 'swingUnit'); // 솔 축에서 흔들리는 묶음
  const headG = named(new THREE.Group(), 'headUnit');
  const arrowG = named(new THREE.Group(), 'arrows');
  const tagRoot = named(new THREE.Group(), 'tags');
  crankG.position.set(0, 0, K.MOTOR_Z);
  g.add(fullG, cutG, cutTopG, rightWallG, backCapG, innerG, crankG, swingG, arrowG, tagRoot);

  // 지시선이 닿는 자리: 늘 보이는 부품의 면 위에 보이지 않는 작은 삼각형을 둔다(drivePostTip 방식)
  const tipMesh = (name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh => {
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
  };

  // ═════════ 늘 보이는 것: 충전 받침, 바닥 판 ═════════
  const charger = named(mesh(cylGeo('y', 0.62, 0.18, 0.3, 0, -0.17, 48), matCharger), 'charger');
  g.add(charger);
  const outerFull = (): THREE.Shape => roundedRect(-X_OUT, W_FRONT, X_OUT, W_BACK, R_OUT);
  // 바닥 판 y .30~.34 — 1·2단계에서도 자르지 않고 둔다(전지가 앉는다)
  g.add(named(mesh(prism(outerFull(), 0.3, 0.34), matShell), 'shellFloor'));

  // ═════════ 0단계: 온전한 손잡이 ═════════
  {
    const wall = outerFull();
    wall.holes.push(roundedRect(-X_IN, W_FRONT_IN, X_IN, W_BACK_IN, R_IN));
    fullG.add(named(mesh(prism(wall, 0.34, 2.0), matShell), 'shellWall'));
    const top = outerFull();
    top.holes.push(circlePath(0, 0, 0.05));
    fullG.add(named(mesh(prism(top, 2.0, 2.05), matShell), 'shellTop'));
    fullG.add(named(mesh(cylGeo('z', 0.07, 0.275, 0.3, 0, 1.3, 24), matButton), 'button'));
  }

  // ═════════ 1·2단계: 앞을 자른 손잡이(잘린 면은 살구색) ═════════
  {
    cutG.add(named(mesh(prism(wallLeftBack(), 0.34, 2.0), matShell), 'shellWallCut'));
    const capL = named(mesh(boxGeo(-X_OUT, -X_IN, 0.34, 2.0, CUT_Z, CUT_Z + 0.004), matCut), 'shellWallCapL');
    capL.castShadow = false;
    cutG.add(capL);
    rightWallG.add(named(mesh(prism(wallRight(), 0.34, 2.0), matShell), 'shellWallRight'));
    const capR = named(mesh(boxGeo(X_IN, X_OUT, 0.34, 2.0, CUT_Z, CUT_Z + 0.004), matCut), 'shellWallCapR');
    capR.castShadow = false;
    rightWallG.add(capR);
    // 2단계에서 오른쪽 벽을 빼면 드러나는 뒷벽 끝(x 0.20)도 잘린 면이다
    const capBack = named(mesh(boxGeo(X_OUT - R_OUT, X_OUT - R_OUT + 0.004, 0.34, 2.0, -W_BACK, -W_BACK_IN), matCut), 'shellWallCapBack');
    capBack.castShadow = false;
    backCapG.add(capBack);
    const top = halfOuter();
    top.holes.push(circlePath(0, 0, 0.05));
    cutTopG.add(named(mesh(prism(top, 2.0, 2.05), matShell), 'shellTopCut'));
    const topCap = named(mesh(boxGeo(-X_OUT, X_OUT, 2.0, 2.05, CUT_Z, CUT_Z + 0.004), matCut), 'shellTopCap');
    topCap.castShadow = false;
    cutTopG.add(topCap);
  }

  // ═════════ 속의 고정 부품 ═════════
  // 전지(축 (0, z −.17), y .34~.98) + 플러스 끝
  innerG.add(named(mesh(cylGeo('y', 0.15, 0.34, 0.98, 0, -0.17, 40), matBattery), 'battery'));
  innerG.add(named(mesh(cylGeo('y', 0.05, 0.975, 1.01, 0, -0.17, 20), matSteel), 'batteryPlus'));
  // 선 둘: 빨강(+) x +.065, 검정(−) x −.065 — 전지 윗면에서 모터 아랫면으로
  const wireA = [v3(0.065, 0.975, -0.17), v3(-0.065, 0.975, -0.17)];
  const wireB = [v3(0.065, 1.11, K.MOTOR_Z), v3(-0.065, 1.11, K.MOTOR_Z)];
  innerG.add(named(mesh(wireGeo(wireA[0]!, wireB[0]!, 0.012), matRed), 'wireRed'));
  innerG.add(named(mesh(wireGeo(wireA[1]!, wireB[1]!, 0.012), matBlack), 'wireBlack'));
  // 모터 받침(뒤 안벽 −.58 에 묻고, 모터 겉에 .005 묻힌다)과 모터
  innerG.add(named(mesh(boxGeo(-0.1, 0.1, 1.15, 1.45, -0.59, -0.47), matBracket), 'motorBracket'));
  innerG.add(named(mesh(cylGeo('y', 0.16, 1.1, 1.52, 0, K.MOTOR_Z, 40), matMotor), 'motor'));
  // 아래 축받이: 고리 r .04~.08, y 1.62~1.68 + 양옆 막대(옆 안벽에 .01 묻는다)
  {
    const ring = new THREE.Shape();
    ring.absarc(0, 0, 0.08, 0, Math.PI * 2, false);
    ring.holes.push(circlePath(0, 0, 0.04));
    // 받침 막대는 왼쪽 하나만 둔다: 오른쪽 막대는 1단계 카메라(오른쪽 앞)에서 크랭크 원판과 핀을 가렸다(검증 때 그림으로 확인)
    innerG.add(named(mesh(merge([prism(ring, 1.62, 1.68), boxGeo(-0.31, -0.07, 1.62, 1.68, -0.03, 0.03)]), matBracket), 'lowBush'));
  }

  // ═════════ 모터 축에서 도는 묶음(crankG: 원점 = 모터 축, rotation.y = φ) ═════════
  crankG.add(named(mesh(cylGeo('y', 0.025, 1.52, 1.61, 0, 0, 16), matSteel), 'motorShaft'));
  crankG.add(named(mesh(cylGeo('y', 0.16, 1.6, 1.66, 0, 0, 48), matCrank), 'crankDisk'));
  const mark = named(mesh(cylGeo('y', 0.02, 1.659, 1.665, -0.13, 0, 16), paint(0xffffff)), 'crankMark');
  mark.castShadow = false;
  crankG.add(mark);
  // 치우친 핀: 모터 축에서 0.12(로컬 +z), y 1.65~1.86
  crankG.add(named(mesh(cylGeo('y', 0.03, 1.65, 1.86, 0, K.R_PIN, 20), matPin), 'pin'));

  // ═════════ 솔 축에서 흔들리는 묶음(swingG: 원점 = 솔 축, rotation.y = −α) ═════════
  const rocker = named(mesh(prism(rockerShape(), 1.72, 1.8), matRocker), 'rocker');
  swingG.add(rocker);
  // 솔 축은 무광 회색: steel() 의 반사 줄무늬가 가까이서 나사산처럼 보였다(검증 때 그림으로 확인)
  swingG.add(named(mesh(cylGeo('y', 0.04, 1.62, 2.76, 0, 0, 20), paint(0xa9b4be, { roughness: 0.45 })), 'brushShaft'));
  swingG.add(named(mesh(cylGeo('y', 0.1, 2.08, 2.76, 0, 0, 32, 0.07), matNeck), 'neck'));
  swingG.add(headG);
  {
    const plate = extrude(roundedRect(-0.11, 2.75, 0.11, 3.15, 0.06), 0.08, 0.006, 16);
    plate.translate(0, 0, -0.01);
    headG.add(named(mesh(plate, matHead), 'headPlate'));
    const white: THREE.BufferGeometry[] = [];
    const sky: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 5; k++) {
      for (const sx of [-1, 1]) {
        const tuft = cylGeo('z', 0.025, 0.025, 0.2, sx * 0.05, 2.8 + 0.075 * k, 16);
        ((k + (sx > 0 ? 1 : 0)) % 2 === 0 ? white : sky).push(tuft);
      }
    }
    headG.add(named(mesh(merge(white), matWhite), 'bristleWhite'));
    headG.add(named(mesh(merge(sky), matSky), 'bristleSky'));
  }

  // ═════════ 전류의 노란 점(흐름 표시) ═════════
  const N_DOT = 6;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), glow(0xffd23e, 0.9), N_DOT * 2);
  dots.name = 'currentDots';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  innerG.add(dots);

  // ═════════ 화살표 ═════════
  const pinPush = makeArrow('pinPush', 0xe03a2e, 0.12);
  const motorTurn = makeTurnArrow();
  motorTurn.position.set(0, 1.68, K.MOTOR_Z);
  arrowG.add(pinPush, motorTurn);

  // ───────────── 이름표 ─────────────
  const tips = {
    head0: tipMesh('tipHead0', headG, 0.05, 3.1, 0.2), // 솔 다발 끝
    handle0: tipMesh('tipHandle0', fullG, 0.2, 1.1, 0.28), // 껍데기 앞면
    charger0: tipMesh('tipCharger0', charger, -0.45, 0.3, 0.1), // 충전 받침 윗면
    motor1: tipMesh('tipMotor1', innerG, -0.113, 1.3, -0.237), // 모터 겉(앞·왼쪽 45°)
    pin1: tipMesh('tipPin1', crankG, 0, 1.86, K.R_PIN), // 핀 위 끝(핀을 따라간다)
    rocker1: tipMesh('tipRocker1', swingG, -0.065, 1.8, -0.4), // 흔들 팔 윗면(홈 왼쪽 띠)
    shaft1: tipMesh('tipShaft1', swingG, 0.04, 1.95, 0), // 솔 축 오른쪽 면
    battery1: tipMesh('tipBattery1', innerG, -0.106, 0.65, -0.064), // 전지 겉(앞·왼쪽 45°)
    pin2: tipMesh('tipPin2', crankG, 0, 1.86, K.R_PIN),
    groove2: tipMesh('tipGroove2', swingG, -0.06, 1.8, -0.45), // 홈 가장자리 옆 띠
    disk2: tipMesh('tipDisk2', innerG, 0.16, 1.63, K.MOTOR_Z), // 크랭크 원판 둘레(돌지 않는 부모)
    shaft2: tipMesh('tipShaft2', swingG, 0, 1.9, 0.04) // 솔 축 앞면
  };
  const TAGS: TagDef[] = [
    { stage: 0, text: '솔 머리', x: 0.85, y: 3.05, z: 0.3, k: 0.64, tip: tips.head0 },
    { stage: 0, text: '손잡이', x: 0.95, y: 1.1, z: 0.3, k: 0.64, tip: tips.handle0 },
    { stage: 0, text: '충전 받침', x: -1.05, y: 0.35, z: 0.5, k: 0.6, tip: tips.charger0 },
    { stage: 1, text: '모터', x: -1.0, y: 1.3, z: -0.17, k: 0.58, tip: tips.motor1 },
    { stage: 1, text: '치우친 핀', x: 0.95, y: 1.95, z: 0, k: 0.56, tip: tips.pin1 },
    { stage: 1, text: '흔들 팔', x: -1.0, y: 1.9, z: 0, k: 0.56, tip: tips.rocker1 },
    { stage: 1, text: '솔 축', x: 0.85, y: 2.3, z: 0.2, k: 0.56, tip: tips.shaft1 },
    { stage: 1, text: '전지', x: -1.0, y: 0.65, z: -0.17, k: 0.56, tip: tips.battery1 },
    { stage: 2, text: '치우친 핀', x: 0.55, y: 2.05, z: -0.25, k: 0.46, tip: tips.pin2 },
    { stage: 2, text: '흔들 팔의 홈', x: -0.6, y: 1.98, z: -0.4, k: 0.46, tip: tips.groove2 },
    { stage: 2, text: '크랭크 원판', x: 0.55, y: 1.62, z: -0.55, k: 0.44, tip: tips.disk2 },
    { stage: 2, text: '솔 축', x: -0.5, y: 1.95, z: 0.2, k: 0.44, tip: tips.shaft2 },
    { stage: 2, text: '핀이 미는 힘', x: 0.8, y: 2.4, z: 0.2, k: 0.42, tip: null, force: true }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 지시선 없음(힘 이름표): 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.x, def.y, def.z);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0; // 자동 움직임의 시각 — 모터 각 φ = π·tm
  let pd = 0; // 전류 점의 시각(자동으로 움직이는 동안만 쌓인다 — 조작 중이나 정지에서는 그 자리에 멈춘다)
  let stage = 0;
  let manual = false;
  let phiM = 0; // 조작 값(라디안)
  let phi = 0;
  let alpha = 0;
  let pushOn = false;
  const M4 = new THREE.Matrix4();
  const P = new THREE.Vector3();

  const apply = (): void => {
    phi = manual ? phiM : K.motorAngle(tm);
    alpha = K.swingAngle(phi);
    crankG.rotation.y = phi;
    swingG.rotation.y = -alpha;

    // 전류 점: 빨간 선은 전지 → 모터, 검은 선은 모터 → 전지, 1초에 선 길이의 0.6
    if (dots.visible) {
      for (let w = 0; w < 2; w++) {
        for (let i = 0; i < N_DOT; i++) {
          let u = (i / N_DOT + 0.6 * pd) % 1;
          if (w === 1) u = 1 - u;
          P.copy(wireA[w]!).lerp(wireB[w]!, u);
          M4.makeTranslation(P.x, P.y, P.z);
          dots.setMatrixAt(w * N_DOT + i, M4);
        }
      }
      dots.instanceMatrix.needsUpdate = true;
    }

    // 핀이 홈 벽을 미는 힘(2단계, 자동일 때만, 팔이 거의 안 움직일 때는 숨김)
    const rate = K.swingRate(phi);
    pushOn = stage === 2 && !manual && Math.abs(rate) >= 0.05;
    pinPush.visible = pushOn;
    let tipX = 0;
    let tipZ = 0;
    let dx = 0;
    let dz = 0;
    if (pushOn) {
      const sgn = rate > 0 ? 1 : -1;
      dx = sgn * Math.cos(alpha); // α 가 커지는 쪽 = (cos α, sin α)
      dz = sgn * Math.sin(alpha);
      const [px, pz] = K.pinXZ(phi);
      pinPush.position.set(px, 1.84, pz);
      pinPush.rotation.y = Math.atan2(-dz, dx);
      tipX = px + dx * 0.12;
      tipZ = pz + dz * 0.12;
    }
    motorTurn.visible = stage === 2 && !manual;

    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (vis && def.force === true) {
        // 화살표 끝 옆, 카메라 쪽(+z)으로 한 칸 — 「치우친 핀」 이름표와 겹치지 않는다
        if (pushOn) w.position.set(tipX + dx * 0.2, 1.9, tipZ + 0.12);
        vis = pushOn;
      }
      w.visible = vis;
    }
  };

  const setStage = (s: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(s)));
    fullG.visible = stage === 0;
    cutG.visible = stage >= 1;
    cutTopG.visible = stage === 1;
    rightWallG.visible = stage === 1;
    backCapG.visible = stage === 2;
    innerG.visible = stage >= 1;
    crankG.visible = stage >= 1;
    rocker.visible = stage >= 1;
    dots.visible = stage === 1;
    apply();
  };
  setStage(0);

  // ── 소리: 자동으로 움직이는 동안 웅 하는 낮은 소리(실제 높이를 흉내 낸 것이 아니다) ──
  const tone = new MdTone('sine');

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '모터 각도', value: `${Math.round(K.deg360(phi)) % 360}°` });
    out.push({ label: '솔이 기운 각', value: `${(alpha / K.DEG).toFixed(1)}° (왼쪽이 +)` });
    out.push({ label: '흔들리는 범위', value: '±20°(이 모형)' });
    out.push({ label: '핀이 축에서 떨어진 거리', value: '0.12(두 축 사이 0.35)' });
    const principle = [
      '모터는 한쪽으로 계속 돌지만, 솔 머리는 좌우로 흔들려요. 속의 핀과 흔들 팔이 회전을 흔들림으로 바꿔요.',
      '핀은 모터 축에서 조금 떨어져 있어서 원을 그려요. 흔들 팔의 홈은 핀의 옆 움직임만 받아 팔과 솔 축을 기울여요.',
      '핀이 앞뒤로 움직일 때는 홈 속을 미끄러지기만 하고, 옆으로 움직일 때 홈 벽을 밀어요. 그래서 솔 축은 한 바퀴에 한 번 왼쪽, 한 번 오른쪽으로 가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '손잡이를 약 2배 굵게, 흔들림을 크게, 모터를 아주 느리게 그렸어요. 실제로는 1초에 수십 번 이상 흔들려요.' });
    out.push({ label: '메모', value: '제품마다 속 구조가 달라요. 자석의 힘으로 떨게 하는 칫솔도 있어요.' });
    out.push({ label: '메모', value: '이 모형에서는 팔이 한쪽으로 갈 때(모터 각 140°)와 돌아올 때(220°)의 시간이 조금 달라요.' });
    if (stage >= 1) out.push({ label: '메모', value: '속을 보이려고 손잡이 앞쪽을 잘라 냈어요(잘린 면은 살구색). 「핀과 흔들 팔」에서는 위와 오른쪽에서 보이게 윗 판과 오른쪽 벽도 뺐어요. 그래서 솔 축은 아래 축받이에만 걸려 보여요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      {
        id: 'look',
        label: '흔들리는 솔',
        hint: '모터는 한쪽으로만 도는데, 솔 머리는 왼쪽 오른쪽으로 왔다 갔다 해요.',
        view: { pos: [1.7, 2.1, 4.6], target: [0, 1.65, -0.1] }
      },
      {
        id: 'inside',
        label: '속 보기',
        hint: '주황 핀은 원을 그리며 돌고, 파란 흔들 팔과 솔 축은 좌우로만 흔들려요.',
        view: { pos: [1.1, 2.5, 3.5], target: [0, 1.45, -0.17] }
      },
      {
        id: 'crank',
        label: '핀과 흔들 팔',
        hint: '핀이 홈 속을 미끄러지며 팔을 밀어요. 핀이 홈 끝에 가까울수록 팔이 가장 많이 기울어요.',
        view: { pos: [0.75, 2.55, 1.15], target: [0, 1.76, -0.2] }
      }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'angle', label: '모터 각도', min: 0, max: 360, step: 15, value: 0, unit: '°' }],
    presets: [
      { label: '가운데', values: { angle: 0 } },
      { label: '솔 왼쪽 끝', values: { angle: 70 } },
      { label: '반대쪽 가운데', values: { angle: 180 } },
      { label: '솔 오른쪽 끝', values: { angle: 290 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'angle') return;
      manual = true;
      phiM = (Math.max(0, Math.min(360, v)) * Math.PI) / 180;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      tm = phiM / K.OMEGA; // 손으로 둔 자리에서 이어서 돈다
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const sp = Math.max(0, speed);
      if (!manual) {
        tm += dt * sp;
        pd += dt * sp;
      }
      apply();
      tone.set(170, !manual && sp > 0 ? 0.12 : 0);
    },
    view: { pos: [1.7, 2.1, 4.6], target: [0, 1.65, -0.1] },
    dispose(): void {
      tone.dispose();
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
