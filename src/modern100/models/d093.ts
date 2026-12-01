// 093 게임 조종 막대 — 막대가 기운 방향을 서로 직각인 두 틀의 회전(좌우 틀·앞뒤 틀)으로 나누어 재고,
// 막대 아래의 둥근 접시와 용수철 하나가 어느 쪽으로 기울어도 막대를 가운데로 되돌린다.
// 설계표 docs/modern100-sheets/093.md · 식은 kit/k093.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 14초)과 조작 값(좌우·앞뒤 %)으로 정한다.
// 좌표: x 오른쪽, y 위, 앞쪽(화면 안쪽·화면 위쪽) = −z. 1~3단계 부품은 두 축이 만나는 점 C = (−0.62, 1.30, 0) 에 둔 mech 그룹의 로컬(C 가 원점).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import type { CameraView } from '../../scene/SceneSetup';
import { glow, paint, plastic } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, roundedRect, shapeFrom, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import { coilSpring } from '../kit/spring';
import * as K from '../kit/k093';

const { DEG } = K;
const TAU = Math.PI * 2;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const named = <T extends THREE.Object3D>(o: T, n: string): T => {
  o.name = n;
  return o;
};
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const HAND = 0x7a4fd0;
const FORCE = 0xe03a2e;
const GOLD = 0xe1b64a;
const DOT = 0x4ae07d;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
function cylY(r: number, y0: number, y1: number, x: number, z: number, segs = 24): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, segs);
  g.translate(x, (y0 + y1) / 2, z);
  return g;
}
function cylX(r: number, x0: number, x1: number, y: number, z: number, segs = 24): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, segs);
  g.rotateZ(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, z);
  return g;
}
function cylZ(r: number, z0: number, z1: number, x: number, y: number, segs = 24): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, (z0 + z1) / 2);
  return g;
}
/** 지시선이 닿는 자리: 보이지 않는 작은 삼각형(d019 의 drivePostTip 과 같은 방식) */
function addTip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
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

/** 위쪽 반고리 조각(모양은 xy 평면, 두께는 z, 가운데 z = c). 각은 +x 에서 +y 쪽으로 잰다(위 = 90°) */
function arcStrip(r0: number, r1: number, a0: number, a1: number, depth: number, c: number): THREE.BufferGeometry {
  const g = extrude(annularSector(r0, r1, a0, a1), depth, 0, 48);
  g.translate(0, 0, c);
  return g;
}

/** 틀 한 쌍: 반고리 + 가운데 홈(위쪽에서 ±slot). 양 옆 띠(.085 ≤ |w| ≤ .15)와 가운데 띠 둘을 합쳐 홈이 실제로 빈다. along: 'x' 면 두께가 x, 'z' 면 두께가 z */
function slottedRing(r0: number, r1: number, slot: number, along: 'x' | 'z'): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const a0 = (90 - slot) * DEG;
  const a1 = (90 + slot) * DEG;
  for (const sg of [-1, 1]) parts.push(arcStrip(r0, r1, 0, Math.PI, 0.065, sg * 0.1175));
  parts.push(arcStrip(r0, r1, 0, a0, 0.17, 0), arcStrip(r0, r1, a1, Math.PI, 0.17, 0));
  const g = merge(parts);
  if (along === 'x') g.rotateY(Math.PI / 2); // (X, Y, Z) → 세계 (Z, Y, −X): 두께 z → x
  return g;
}

/** 각도 재는 판의 윤곽: 판 x ±.34·y −.14~.38 과 줄기 x ±.14·y −1.00~−.14 를 한 윤곽으로, 가운데에 축 구멍 r .063 */
function boardShape(): THREE.Shape {
  const s = shapeFrom([[-0.14, -1], [0.14, -1], [0.14, -0.14], [0.34, -0.14], [0.34, 0.38], [-0.34, 0.38], [-0.34, -0.14], [-0.14, -0.14]]);
  s.holes.push(circlePath(0, 0, 0.063));
  return s;
}
function bearingShape(): THREE.Shape {
  const s = shapeFrom([[-0.14, -1], [0.14, -1], [0.14, 0.16], [-0.14, 0.16]]);
  s.holes.push(circlePath(0, 0, 0.063));
  return s;
}

/** 위에서 본 평평한 화살표: +x 로 향하고 폭은 y, 두께는 z. 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, len: number, color: number): THREE.Group {
  const HL = 0.1;
  const HW = 0.055;
  const SW = 0.018;
  const sh = new THREE.Shape();
  sh.moveTo(0, -SW);
  sh.lineTo(len - HL, -SW);
  sh.lineTo(len - HL, -HW);
  sh.lineTo(len, 0);
  sh.lineTo(len - HL, HW);
  sh.lineTo(len - HL, SW);
  sh.lineTo(0, SW);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: false });
  geo.translate(0, 0, -0.007);
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  mat.side = THREE.DoubleSide;
  const m = mesh(geo, mat);
  m.castShadow = false;
  m.receiveShadow = false;
  m.renderOrder = 8;
  const grp = named(new THREE.Group(), name);
  grp.add(m);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

export default function buildD093(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.8));

  // ───────────── 재질 ─────────────
  const P = (c: number, o: { roughness?: number; metalness?: number } = {}): THREE.MeshStandardMaterial => plastic(c, { grain: false, ...o });
  const matBase = P(0x8ea3b0);
  const matBearing = P(0x6f8798);
  const matBoard = P(0xb9d8d6);
  const matTrack = P(0x20262c, { roughness: 0.7 });
  const matGold = paint(GOLD, { roughness: 0.35, metalness: 0.3 });
  const matOuter = P(BLUE);
  const matWiperLR = P(0x155da8);
  const matInner = P(ORANGE);
  const matWiperFB = P(0xb85d08);
  const matPin = paint(0xf2c230, { roughness: 0.4, metalness: 0.2 });
  const matStick = P(0x35434d, { roughness: 0.5 });
  const matGrip = P(0x6b7d89, { roughness: 0.6 });
  const matDish = P(0x7fc08a);
  const matGate = P(0xc9d5dc);
  const matScreen = P(0x142c3c, { roughness: 0.6 });
  const matScreenFoot = P(0x4a5a66);
  const matCircle = P(0x2d4558, { roughness: 0.7 });
  const matLine = P(0x6f879a, { roughness: 0.7 });
  const matDot = glow(DOT, 0.9);
  const matPad = P(0x7188a0);
  const matPadDark = P(0x2b3640, { roughness: 0.8 });
  const matButton = P(0xd6dde2);

  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };
  const grp = (parent: THREE.Object3D, name: string, x = 0, y = 0, z = 0): THREE.Group => {
    const o = named(new THREE.Group(), name);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };

  // ───────────── 1~3단계: mech (C 가 원점) ─────────────
  const mech = grp(g, 'mech', K.C[0], K.C[1], K.C[2]);
  add(mech, boxGeo(-1.1, 1.1, -1.12, -1.0, -1.05, 1.05), matBase, 'basePlate');

  // 축 받침 둘(왼쪽: 앞뒤 틀의 축, 뒤쪽: 좌우 틀의 축). 구멍 r .063, 축 r .06
  {
    const sg = extrude(bearingShape(), 0.1, 0, 32);
    sg.rotateY(Math.PI / 2);
    sg.translate(-0.97, 0, 0);
    add(mech, sg, matBearing, 'sideBearing');
    const rg = extrude(bearingShape(), 0.1, 0, 32);
    rg.translate(0, 0, -0.97);
    add(mech, rg, matBearing, 'rearBearing');
  }

  // 좌우 쪽(z 쪽) 한 벌: 저항판 + 저항 띠 + 좌우 홈 틀 + 팔. 2단계에서는 통째로 숨긴다
  const lrSet = grp(mech, 'lrSet');
  const boardLR = add(lrSet, extrude(boardShape(), 0.1, 0, 32).translate(0, 0, 0.97), matBoard, 'boardLR');
  const trackLR = grp(lrSet, 'trackLR');
  const trackBand = (): THREE.BufferGeometry => extrude(annularSector(0.19, 0.26, 60 * DEG, 120 * DEG), 0.004, 0, 16).translate(0, 0, 1.022);
  const trackDots = (): THREE.BufferGeometry =>
    merge([-1, 1].map((s) => cylZ(0.025, 1.02, 1.0245, s * 0.225 * Math.sin(30 * DEG), 0.225 * Math.cos(30 * DEG), 20)));
  add(trackLR, trackBand(), matTrack, 'trackLRBand');
  add(trackLR, trackDots(), matGold, 'trackLRDots');

  const outerFrame = grp(lrSet, 'outerFrame');
  {
    // 반고리 r .68~.75(yz 평면, 두께 x ±.15) + 축 r .06(z .68~1.10, −1.02~−.68)
    const body = merge([slottedRing(0.68, 0.75, 32, 'x'), cylZ(0.06, 0.68, 1.1, 0, 0), cylZ(0.06, -1.02, -0.68, 0, 0)]);
    add(outerFrame, body, matOuter, 'outerFrameBody');
  }
  const wiperLR = grp(outerFrame, 'wiperLR');
  {
    const disc = new THREE.Shape();
    disc.absarc(0, 0, 0.07, 0, TAU, false);
    disc.holes.push(circlePath(0, 0, 0.06));
    const arm = merge([extrude(disc, 0.03, 0, 32).translate(0, 0, 1.055), boxGeo(-0.02, 0.02, 0.06, 0.27, 1.04, 1.07)]);
    add(wiperLR, arm, matWiperLR, 'wiperLRArm');
    add(wiperLR, boxGeo(-0.0125, 0.0125, 0.2, 0.25, 1.024, 1.04), matGold, 'wiperLRTip');
  }

  // 앞뒤 쪽(x 쪽) 한 벌
  const boardFB = add(mech, extrude(boardShape(), 0.1, 0, 32).rotateY(Math.PI / 2).translate(0.97, 0, 0), matBoard, 'boardFB');
  const trackFB = grp(mech, 'trackFB');
  add(trackFB, trackBand().rotateY(Math.PI / 2), matTrack, 'trackFBBand');
  add(trackFB, trackDots().rotateY(Math.PI / 2), matGold, 'trackFBDots');

  const innerFrame = grp(mech, 'innerFrame');
  {
    // 반고리 r .50~.57(xy 평면, 두께 z ±.15) + 아래 두 막대(핀 구멍 r .035) + 끝막이 둘 + 축 r .06(x .50~1.10, −1.02~−.50)
    const parts: THREE.BufferGeometry[] = [slottedRing(0.5, 0.57, 34, 'z')];
    for (const sg of [-1, 1]) {
      const bs = shapeFrom([[-0.535, -0.07], [0.535, -0.07], [0.535, 0.07], [-0.535, 0.07]]);
      bs.holes.push(circlePath(0, 0, 0.035));
      parts.push(extrude(bs, 0.065, 0, 32).translate(0, 0, sg * 0.1175));
      parts.push(boxGeo(sg * 0.5, sg * 0.57, -0.07, 0.07, -0.15, 0.15));
    }
    parts.push(cylX(0.06, 0.5, 1.1, 0, 0), cylX(0.06, -1.02, -0.5, 0, 0));
    add(innerFrame, merge(parts), matInner, 'innerFrameBody');
  }
  const wiperFB = grp(innerFrame, 'wiperFB');
  {
    const disc = new THREE.Shape();
    disc.absarc(0, 0, 0.07, 0, TAU, false);
    disc.holes.push(circlePath(0, 0, 0.06));
    const arm = merge([extrude(disc, 0.03, 0, 32).translate(0, 0, 1.055), boxGeo(-0.02, 0.02, 0.06, 0.27, 1.04, 1.07)]).rotateY(Math.PI / 2);
    add(wiperFB, arm, matWiperFB, 'wiperFBArm');
    add(wiperFB, boxGeo(-0.0125, 0.0125, 0.2, 0.25, 1.024, 1.04).rotateY(Math.PI / 2), matGold, 'wiperFBTip');
  }
  const stickPin = add(innerFrame, cylZ(0.035, -0.17, 0.17, 0, 0, 24), matPin, 'stickPin');

  // 조종 막대(앞뒤 틀의 자식, 핀 둘레로 −G 만큼 돈다)
  const stick = grp(innerFrame, 'stick');
  {
    const arc: V2[] = [];
    for (let i = 1; i <= 8; i++) arc.push([0.29 + 0.05 * Math.cos((i / 8) * (Math.PI / 2)), 1.37 + 0.05 * Math.sin((i / 8) * (Math.PI / 2))]);
    const prof: V2[] = [[0, -0.8], [0.05, -0.8], [0.05, -0.42], [0.22, -0.42], [0.22, -0.36], [0.07, -0.36], [0.07, 1.25], [0.34, 1.25], [0.34, 1.37], ...arc, [0, 1.42]];
    add(stick, lathe(prof, 48), matStick, 'stickBody');
    const ring = (r0: number, r1: number): THREE.BufferGeometry => lathe([[r0, 1.42], [r1, 1.42], [r1, 1.426], [r0, 1.426], [r0, 1.42]], 48);
    add(stick, merge([ring(0.12, 0.14), ring(0.2, 0.22), ring(0.26, 0.28)]), matGrip, 'stickHeadRings');
  }
  // 둥근 접시(막대를 따라 미끄러진다, y = −s)
  const dish = grp(stick, 'dish');
  {
    const prof: V2[] = [[0, 0], [0.47, 0]];
    for (let i = 1; i <= 8; i++) prof.push([0.47 + 0.03 * Math.cos(-Math.PI / 2 + (i / 8) * (Math.PI / 2)), 0.03 + 0.03 * Math.sin(-Math.PI / 2 + (i / 8) * (Math.PI / 2))]);
    prof.push([0.5, 0.06], [0.1, 0.06], [0.1, 0.3], [0.053, 0.3], [0.053, 0.06], [0, 0.06], [0, 0]);
    add(dish, lathe(prof, 64), matDish, 'dishBody');
  }
  // 가운데 되돌림 용수철(막대의 받침 밑면 y −.42 에서 접시 윗면 y .06 까지)
  const spring = coilSpring('centerSpring', 5, 0.16, 0.014, 0xd65a9a);
  spring.group.name = 'centerSpringG';
  spring.group.position.set(0, -0.42, 0);
  spring.group.rotation.z = -Math.PI / 2;
  stick.add(spring.group);

  // 둥근 구멍: 고리 + 네 45° 팔 + 네 기둥(한 덩어리)
  {
    const parts: THREE.BufferGeometry[] = [lathe([[0.4391, 0.86], [0.52, 0.86], [0.52, 0.9], [0.4391, 0.9], [0.4391, 0.86]], 96)];
    for (let k = 0; k < 4; k++) parts.push(boxGeo(0.5, 1.11, 0.86, 0.9, -0.025, 0.025).rotateY((45 + 90 * k) * DEG));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cylY(0.03, -1.0, 0.9, sx * 0.8, sz * 0.8, 16));
    add(mech, merge(parts), matGate, 'gateRing');
  }

  // ───────────── 작은 화면(1·3단계, 세계 좌표) ─────────────
  const dotScreen = grp(g, 'dotScreen');
  add(dotScreen, boxGeo(0.8, 1.76, 1.02, 1.98, -0.3, -0.24), matScreen, 'dotScreenPanel');
  add(dotScreen, boxGeo(1.23, 1.33, 0.23, 1.1, -0.36, -0.3), matScreenFoot, 'dotScreenPole');
  add(dotScreen, boxGeo(1.0, 1.56, 0.18, 0.23, -0.48, -0.18), matScreenFoot, 'dotScreenBase');
  add(dotScreen, cylZ(0.433, -0.24, -0.237, 1.28, 1.5, 64), matCircle, 'dotScreenCircle');
  add(dotScreen, merge([boxGeo(1.28 - 0.433, 1.28 + 0.433, 1.495, 1.505, -0.237, -0.235), boxGeo(1.275, 1.285, 1.5 - 0.433, 1.5 + 0.433, -0.237, -0.235)]), matLine, 'dotScreenCross');
  const smallDot = grp(dotScreen, 'screenDot');
  add(smallDot, cylZ(0.045, -0.005, 0.005, 0, 0, 24), matDot, 'screenDotBody');

  // ───────────── 0단계: 겉모습 ─────────────
  // 0단계 부품은 서로 떨어진 세 덩어리로 둔다(한 그룹에 묶으면 상자가 비어 있는 곳까지 덮는다)
  const lookPad = grp(g, 'lookPad');
  {
    const ps = roundedRect(-1.55, -1.0, 1.55, 0.45, 0.4);
    ps.holes.push(circlePath(-0.75, -0.25, 0.2635));
    add(lookPad, extrude(ps, 0.62, 0, 48).rotateX(-Math.PI / 2).translate(0, 0.49, 0), matPad, 'pad');
    add(lookPad, cylY(0.26, 0.18, 0.2, -0.75, 0.25, 40), matPadDark, 'padHoleFloor');
    const bt: THREE.BufferGeometry[] = [];
    for (const [dx, dz] of [[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]] as [number, number][]) bt.push(cylY(0.1, 0.8, 0.86, 0.8 + dx, 0.25 + dz, 28));
    add(lookPad, merge(bt), matButton, 'buttons');
  }
  const smallOuter = grp(g, 'smallStickOuter', -0.75, 0.26, 0.25);
  const smallInner = grp(smallOuter, 'smallStickInner');
  {
    const arc: V2[] = [];
    for (let i = 1; i <= 6; i++) arc.push([0.184 + 0.02 * Math.cos((i / 6) * (Math.PI / 2)), 0.832 + 0.02 * Math.sin((i / 6) * (Math.PI / 2))]);
    add(smallInner, lathe([[0, -0.052], [0.042, -0.052], [0.042, 0.75], [0.204, 0.75], [0.204, 0.832], ...arc, [0, 0.852]], 40), matStick, 'smallStickBody');
  }
  const lookScreen = grp(g, 'lookScreen');
  add(lookScreen, boxGeo(-0.85, 0.85, 1.0, 2.7, -1.06, -1.0), matScreen, 'lookScreenPanel');
  add(lookScreen, boxGeo(-0.08, 0.08, 0.24, 1.1, -1.14, -1.06), matScreenFoot, 'lookScreenPole');
  add(lookScreen, boxGeo(-0.4, 0.4, 0.18, 0.24, -1.25, -0.9), matScreenFoot, 'lookScreenBase');
  add(lookScreen, cylZ(0.742, -1.0, -0.997, 0, 1.85, 72), matCircle, 'lookScreenCircle');
  add(lookScreen, merge([boxGeo(-0.742, 0.742, 1.845, 1.855, -0.997, -0.995), boxGeo(-0.005, 0.005, 1.85 - 0.742, 1.85 + 0.742, -0.997, -0.995)]), matLine, 'lookScreenCross');
  const lookDot = grp(lookScreen, 'lookDot', 0, 1.85, -0.985);
  add(lookDot, cylZ(0.075, -0.01, 0.01, 0, 0, 32), matDot, 'lookDotBody');

  // ───────────── 화살표 ─────────────
  const thumb0 = makeArrow('thumbForce0', 0.42, HAND);
  const thumb1 = makeArrow('thumbForce1', 0.38, HAND);
  const plateForce = makeArrow('plateForce', 0.38, FORCE);
  g.add(thumb0, thumb1, plateForce);

  // ───────────── 이름표 ─────────────
  const tagRoot = grp(g, 'tags');
  const noLeader = grp(g, 'noLeader');
  const wrapsByStage: THREE.Group[][] = [[], [], [], []];
  const TAGSCALE = [0.72, 0.62, 0.56, 0.56];
  const addTag = (st: number, text: string, base: [number, number, number], target: string | null, scale = TAGSCALE[st]!): THREE.Group => {
    const w = named(new THREE.Group(), `tagWrap_${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    w.position.set(...base);
    w.scale.set(scale, scale, 1);
    tagRoot.add(w);
    wrapsByStage[st]!.push(w);
    return w;
  };
  // 지시선이 닿는 자리(부모의 로컬 좌표)
  addTip(smallInner, 'tipSmallStick', 0, 0.853, 0);
  addTip(lookPad.getObjectByName('pad')!, 'tipPad', 1.2, 0.801, 0.6);
  addTip(lookScreen, 'tipLookScreen', -0.78, 2.5, -0.999);
  addTip(lookDot, 'tipLookDot', 0, 0, 0.0101);
  addTip(stick, 'tipStickHead', 0, 1.425, 0);
  addTip(outerFrame, 'tipOuterFrame', -0.12, 0.431, 0.6156);
  addTip(innerFrame, 'tipInnerFrame', -0.5168, 0.1385, 0.151);
  addTip(boardLR, 'tipBoardLR', 0.28, -0.08, 1.021);
  addTip(boardFB, 'tipBoardFB', 1.021, -0.05, 0.28);
  addTip(smallDot, 'tipScreenDot', 0, 0, 0.0051);
  addTip(stick, 'tipStickColumn', 0, 1.05, 0.071);
  addTip(mech.getObjectByName('gateRing')!, 'tipGateRing', 0.3, 0.88, 0.425);
  addTip(innerFrame, 'tipInnerFrame2', -0.5027, 0.183, 0.151);
  addTip(stickPin, 'tipPin', 0.01, 0.01, 0.171);
  const springTip = addTip(stick, 'tipSpring', 0, -0.7, 0.175);
  addTip(dish, 'tipDish', 0, 0.035, 0.501);
  addTip(mech.getObjectByName('basePlate')!, 'tipBasePlate', -0.7, -1.06, 1.051);
  addTip(outerFrame, 'tipOuterAxle', 0, 0.03, 1.101);
  addTip(innerFrame, 'tipInnerAxle', 1.101, 0, 0.03);
  addTip(trackLR, 'tipTrackLR', -0.0915, 0.2056, 1.0245);
  addTip(wiperLR, 'tipWiperLR', 0, 0.15, 1.072);
  addTip(wiperFB, 'tipWiperFB', 1.072, 0.15, 0);

  // 0단계(5개)
  addTag(0, '조종 막대', [-1.62, 1.85, 0.25], 'tipSmallStick');
  addTag(0, '조종기', [1.45, 1.32, 0.6], 'tipPad');
  addTag(0, '화면', [-1.35, 2.62, -0.9], 'tipLookScreen');
  addTag(0, '움직이는 점', [1.42, 2.45, -0.9], 'tipLookDot');
  const tagPush0 = addTag(0, '손이 미는 힘', [0, 0, 0], null, 0.62);
  // 1단계(7개)
  addTag(1, '조종 막대', [-1.98, 1.96, 0.4], 'tipStickHead');
  addTag(1, '좌우 홈 틀', [-2.0, 1.0, 0.6], 'tipOuterFrame');
  addTag(1, '앞뒤 홈 틀', [-2.02, 1.55, 0.2], 'tipInnerFrame');
  addTag(1, '좌우 각도 재는 부품', [0.62, 0.6, 1.2], 'tipBoardLR', 0.56);
  addTag(1, '앞뒤 각도 재는 부품', [1.35, 1.0, 0.5], 'tipBoardFB', 0.56);
  addTag(1, '움직이는 점', [1.32, 2.3, -0.3], 'tipScreenDot');
  const tagPush1 = addTag(1, '손이 미는 힘', [0, 0, 0], null, 0.56);
  // 2단계(9개)
  addTag(2, '조종 막대', [-1.85, 2.08, 0.3], 'tipStickColumn');
  addTag(2, '둥근 구멍', [0.45, 2.4, 0], 'tipGateRing');
  addTag(2, '앞뒤 홈 틀', [-2.0, 1.62, 0], 'tipInnerFrame2');
  addTag(2, '막대를 잇는 핀', [0.68, 1.62, 0.2], 'tipPin');
  addTag(2, '가운데 되돌림 용수철', [0.72, 0.95, 0.2], 'tipSpring');
  addTag(2, '둥근 접시', [-1.95, 0.88, 0.2], 'tipDish');
  addTag(2, '바닥판', [-1.95, 0.5, 0.3], 'tipBasePlate');
  const tagPlate = addTag(2, '바닥판이 미는 힘', [0, 0, 0], null, 0.5);
  const tagPush2 = addTag(2, '손이 미는 힘', [0, 0, 0], null, 0.5);
  // 3단계(6개)
  addTag(3, '좌우 홈 틀의 축', [-1.55, 1.4, 1.0], 'tipOuterAxle');
  addTag(3, '앞뒤 홈 틀의 축', [1.2, 0.72, 1.15], 'tipInnerAxle');
  addTag(3, '검은 저항 띠', [-1.45, 2.05, 0.9], 'tipTrackLR');
  addTag(3, '좌우 팔', [-1.35, 0.8, 1.3], 'tipWiperLR');
  addTag(3, '앞뒤 팔', [1.42, 1.02, 0.5], 'tipWiperFB');
  addTag(3, '움직이는 점', [1.42, 2.4, -0.3], 'tipScreenDot');

  // ───────────── 상태와 장면 ─────────────
  const views: CameraView[] = [
    { pos: [0.25, 3.0, 4.75], target: [0, 1.22, -0.05] },
    { pos: [0.75, 3.95, 4.95], target: [0.02, 1.48, 0.05] },
    { pos: [-0.62, 1.95, 4.75], target: [-0.62, 1.5, 0] },
    { pos: [1.75, 2.6, 4.55], target: [-0.02, 1.45, 0.25] }
  ];
  const viewDir = views.map((v) => v3(v.target[0] - v.pos[0], v.target[1] - v.pos[1], v.target[2] - v.pos[2]).normalize());

  let tm = 0;
  let stage = 0;
  let manual = false;
  let phiKeep = 0;
  let over = false;
  let cNow = 0;
  const CTL0 = { lr: 50, fb: 50 };
  const ctl = { lr: CTL0.lr, fb: CTL0.fb };
  const pose = K.newPose();
  let pushNow = false;

  const aX = v3(0, 0, 0);
  const aN = v3(0, 0, 0);
  const aY = v3(0, 0, 0);
  const aM = new THREE.Matrix4();
  const tmpH = v3(0, 0, 0);
  const tmpP = v3(0, 0, 0);
  const HsV = v3(0, 0, 0);
  const HcV = v3(0, 0, 0);
  const UP = v3(0, 1, 0);
  /** 화살표를 점 p 에서 방향 d(단위)로 둔다. 납작한 면은 카메라 쪽을 향하게 해 어느 쪽으로 가도 세모로 보인다 */
  const putArrow = (a: THREE.Group, p: THREE.Vector3, d: THREE.Vector3): void => {
    a.position.copy(p);
    aX.copy(d);
    aN.copy(viewDir[stage]!).multiplyScalar(-1);
    aN.addScaledVector(aX, -aN.dot(aX));
    if (aN.lengthSq() < 1e-4) {
      aN.set(0, 1, 0);
      aN.addScaledVector(aX, -aN.dot(aX));
    }
    aN.normalize();
    aY.crossVectors(aN, aX);
    aM.makeBasis(aX, aY, aN);
    a.quaternion.setFromRotationMatrix(aM);
  };

  const apply = (): void => {
    const c = K.mod(tm, K.PERIOD);
    cNow = c;
    let m: number;
    let phi: number;
    if (manual) {
      const r = K.manualMP(ctl.lr, ctl.fb, phiKeep);
      m = r.m;
      phi = r.phi;
      over = r.over;
      phiKeep = phi;
    } else {
      m = K.autoM(c);
      phi = K.autoPhi(c);
      over = false;
    }
    const p = K.poseOf(m, phi, pose);
    pushNow = manual ? m > 0.05 : K.autoPush(c, m);

    outerFrame.rotation.z = -p.A;
    innerFrame.rotation.x = -p.B;
    stick.rotation.z = -p.G;
    smallOuter.rotation.x = -p.B;
    smallInner.rotation.z = -p.G;
    dish.position.y = -p.s;
    spring.set(p.s - 0.48);
    springTip.position.y = -(p.s + 0.36) / 2;
    const Ad = p.A / DEG;
    const Bd = p.B / DEG;
    smallDot.position.set(1.28 + (0.42 * Ad) / 22, 1.5 + (0.42 * Bd) / 22, -0.23);
    lookDot.position.set((0.72 * Ad) / 22, 1.85 + (0.72 * Bd) / 22, -0.985);

    // 손이 미는 힘(보라): 머리 윗면 가운데에서 기운 쪽으로
    const hx = Math.cos(phi);
    const hz = -Math.sin(phi);
    tmpH.set(hx, 0, hz);
    thumb0.visible = stage === 0 && pushNow;
    thumb1.visible = (stage === 1 || (stage === 2 && Math.abs(hx) > 0.3)) && pushNow;
    tagPush0.visible = thumb0.visible;
    tagPush1.visible = stage === 1 && pushNow;
    tagPush2.visible = stage === 2 && thumb1.visible;
    const Hs = HsV.set(-0.75 + 0.852 * p.nx, 0.26 + 0.852 * p.ny, 0.25 + 0.852 * p.nz);
    const Hc = HcV.set(K.C[0] + 1.42 * p.nx, K.C[1] + 1.42 * p.ny, K.C[2] + 1.42 * p.nz);
    if (thumb0.visible) putArrow(thumb0, Hs, tmpH);
    if (thumb1.visible) putArrow(thumb1, Hc, tmpH);
    if (tagPush0.visible) tagPush0.position.set(Hs.x + 0.78 * hx, Hs.y - 0.26 * hz, Hs.z);
    if (tagPush1.visible) tagPush1.position.set(Hc.x + 0.72 * hx, Hc.y - 0.26 * hz, Hc.z + 0.38 * hz);
    if (tagPush2.visible) tagPush2.position.set(Hc.x + 0.84 * hx, Hc.y, Hc.z + 0.38 * hz);

    // 바닥판이 접시를 미는 힘(빨강): 실제 닿는 점에서 위로
    const pf = stage === 2 && m > 0.1;
    plateForce.visible = pf;
    tagPlate.visible = pf;
    if (pf) {
      tmpP.set(K.C[0] + p.xc * Math.cos(phi), K.C[1] - 1.0, K.C[2] - p.xc * Math.sin(phi));
      putArrow(plateForce, tmpP, UP);
      tagPlate.position.set(tmpP.x + 0.56, tmpP.y + 0.38 + 0.02, tmpP.z + 0.1);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    lookPad.visible = stage === 0;
    smallOuter.visible = stage === 0;
    lookScreen.visible = stage === 0;
    mech.visible = stage >= 1;
    lrSet.visible = stage !== 2;
    dotScreen.visible = stage === 1 || stage === 3;
    for (let k = 0; k < 4; k++) for (const w of wrapsByStage[k]!) w.visible = k === stage;
    apply();
  };
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const p = pose;
    out.push({ label: '좌우 틀의 각(오른쪽 +)', value: `${(p.A / DEG).toFixed(1)}°` });
    out.push({ label: '앞뒤 틀의 각(앞쪽 +)', value: `${(p.B / DEG).toFixed(1)}°` });
    out.push({ label: '막대가 실제로 기운 각', value: `${(22 * p.m).toFixed(1)}°` });
    if (manual && over) out.push({ label: '둘레', value: '둥근 구멍에 닿아 더 기울지 않음' });
    if (stage === 2) {
      out.push({ label: '용수철이 줄어든 길이(끝까지 = 100%)', value: `${Math.round((100 * (1 - p.s)) / K.SHORT_MAX)}%` });
      out.push({ label: '접시', value: p.m < 0.001 ? '평평하게 닿음' : '기운 쪽 가장자리만 닿음' });
    }
    if (stage === 3) {
      out.push({ label: '좌우 신호(가운데 = 50%)', value: `${(50 + (50 * (p.A / DEG)) / 30).toFixed(0)}%` });
      out.push({ label: '앞뒤 신호(가운데 = 50%)', value: `${(50 + (50 * (p.B / DEG)) / 30).toFixed(0)}%` });
    }
    let now: string;
    if (manual) now = p.m < 0.001 ? '가운데' : '고른 자리에서 손으로 붙듦';
    else now = K.autoRelease(cNow) ? '손을 놓아 용수철이 되돌리는 중' : pushNow ? '손으로 미는 중' : '가운데에서 쉼';
    out.push({ label: '지금', value: now });
    const principle = [
      '막대의 기울기를 좌우 각과 앞뒤 각으로 나누어 재요. 두 값을 합치면 점이 어느 쪽으로 얼마나 움직일지 알 수 있어요.',
      '파란 틀은 좌우로, 주황 틀은 앞뒤로만 돌아요. 앞뒤로만 밀면 막대가 파란 틀의 홈을 따라 지나가서 파란 틀은 돌지 않아요. 좌우로만 밀면 주황 틀의 홈을 따라가요. 비스듬히 밀면 두 틀이 함께 돌아요.',
      '막대가 기울면 접시의 가장자리가 바닥판에 닿아요. 접시가 막대를 따라 올라가며 용수철을 눌러요. 바닥판은 기운 쪽의 가장자리를 위로 밀어 막대를 세우려고 해요. 접시가 둥글어서 모든 방향에서 같아요.',
      '팔의 끝이 저항 띠에 닿는 자리가 바뀌면 전압도 바뀌어요. 파란 팔은 좌우 값을, 주황 팔은 앞뒤 값을 정해요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '22도와 저항 띠의 크기는 모형 값이에요. 틀과 틈을 크게 그리고 케이스와 전선을 뺐어요. 실제 모양과 되돌리는 방법은 제품마다 달라요.' });
    out.push({ label: '메모', value: '가변 저항 대신 자석과 홀 센서로 각도를 재는 막대도 있어요. 자석과 센서는 서로 닿지 않아요.' });
    const memo = [
      '손을 뗀 뒤의 작은 떨림을 뺐어요. 게임마다 점이나 인물이 움직이는 빠르기는 달라요.',
      '비스듬히 끝까지 밀면 두 틀은 각각 15.9도 돌아요. 22도의 절반씩은 아니에요. 막대의 좌우 자리가 같아도 앞뒤로 더 기울면 좌우 틀은 조금 더 돌아요. 막대는 주황 틀과 핀으로 이어져 있어요. 그래서 이 모형의 막대는 자기 둘레로 빙글 돌지 않아요.',
      '파란 틀과 앞쪽 부품을 빼고 속을 보였어요. 빨간 화살표는 바닥판이 접시를 미는 힘이에요. 길이는 힘의 크기가 아니에요. 어떤 제품은 틀마다 되돌림 용수철을 따로 써요.',
      '저항 띠가 닳거나 먼지가 끼면 가운데 값이 바뀔 수 있어요. 그러면 손을 떼도 화면의 인물이 움직일 수 있는데, 이것을 쏠림 현상이라고 해요. 닿지 않는 센서를 써도 막대가 가운데로 돌아오지 않으면 쏠림이 생길 수 있어요. 가운데의 아주 작은 움직임을 무시하도록 정한 제품도 있어요.'
    ];
    out.push({ label: '메모', value: memo[stage]! });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '막대와 화면', hint: '막대를 미는 쪽으로 화면의 점이 움직여요. 손을 떼면 막대와 점이 가운데로 돌아와요.', view: views[0]! },
      { id: 'frames', label: '두 홈 틀', hint: '오른쪽으로 밀 때와 앞쪽으로 밀 때 어느 틀이 도나요? 비스듬히 밀면 어떻게 되나요?', view: views[1]! },
      { id: 'return', label: '가운데로 되돌리기', hint: '막대가 기울면 접시의 한쪽만 바닥판에 닿아요. 어느 쪽으로 기울어도 용수철이 줄어드나요?', view: views[2]! },
      { id: 'sensors', label: '각도 재기', hint: '팔의 끝이 검은 저항 띠의 어디에 닿는지 보세요. 두 값이 화면의 점을 움직여요.', view: views[3]! }
    ],
    setStage,
    controls: [
      { id: 'lr', label: '좌우로 민 정도(오른쪽 +)', min: -100, max: 100, step: 10, value: CTL0.lr, unit: '%' },
      { id: 'fb', label: '앞뒤로 민 정도(앞쪽 +)', min: -100, max: 100, step: 10, value: CTL0.fb, unit: '%' }
    ],
    presets: [
      { label: '가운데', values: { lr: 0, fb: 0 } },
      { label: '오른쪽', values: { lr: 100, fb: 0 } },
      { label: '앞쪽', values: { lr: 0, fb: 100 } },
      { label: '비스듬히', values: { lr: 100, fb: 100 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'lr' && id !== 'fb') return;
      if (!manual) {
        manual = true;
        ctl.lr = CTL0.lr;
        ctl.fb = CTL0.fb;
      }
      if (id === 'lr') ctl.lr = value;
      else ctl.fb = value;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      ctl.lr = CTL0.lr;
      ctl.fb = CTL0.fb;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
