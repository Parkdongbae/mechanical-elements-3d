// 107 손톱깎이 — 누름 지레가 혹으로 윗날 판을 누르고, 이음을 받침점으로 휘는 날 판이 손톱을 자른다.
// 설계표 docs/modern100-sheets/107.md · 식은 kit/k107.ts. 자동 T = 6초, 조작 누르기는 모든 단계에서 위치만으로 그린다.
// 0·1단계는 온 모습, 2단계는 z ≤ 0 반쪽(잘린 면 살구색). 지레는 받침점 PV 둘레로 rotation.z = α.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { darkSteel, glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, splitZ } from '../kit/k001b';
import { mdPluck } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k107';

const CUT = 0xf2c79b; // 잘린 면 살구색
const ORANGE = 0xf08c1e;
const BLUE = 0x2f7fd8;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 drivePostTip 과 같은 방법) */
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

/** z = 0 에서 +z 를 향하는 잘린 면 판(ShapeGeometry) */
function capMesh(shape: THREE.Shape | THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh {
  const geo = shape instanceof THREE.BufferGeometry ? shape : new THREE.ShapeGeometry(shape, 24);
  const m = named(new THREE.Mesh(geo, mat), name);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}
const capRect = (x0: number, x1: number, y0: number, y1: number): THREE.Shape =>
  shapeFrom([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);

/** 휘는 부품: base 위치를 저장해 두고 de 가 바뀔 때 y 만 다시 쓴다(새 지오메트리를 만들지 않는다) */
interface Bend {
  mesh: THREE.Mesh;
  base: Float32Array;
}
function grabBend(m: THREE.Mesh, list: Bend[]): void {
  const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
  list.push({ mesh: m, base: new Float32Array(pos.array as Float32Array) });
}
function bendAll(list: Bend[], de: number): void {
  for (const b of list) {
    const pos = b.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const x0 = b.base[i]!;
      arr[i] = x0;
      arr[i + 1] = b.base[i + 1]! - K.plateDrop(x0, de);
      arr[i + 2] = b.base[i + 2]!;
    }
    pos.needsUpdate = true;
    b.mesh.geometry.computeVertexNormals();
    b.mesh.geometry.computeBoundingSphere();
  }
}

/** 힘 화살표: 몸통·촉을 따로 두고 매 프레임 길이를 scale 로 정한다. dir −1 = 아래, +1 = 위 */
function makeArrow(name: string, color: number, dir: 1 | -1): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 10), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.036, 1, 12), m), `${name}Head`);
  if (dir < 0) head.geometry.rotateX(Math.PI);
  for (const me of [shaft, head]) {
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}
/** 화살표 길이(꼬리는 그룹 원점, dir 쪽으로 뻗는다) */
function setArrow(grp: THREE.Group, len: number): void {
  const h = Math.min(0.07, Math.max(0.02, 0.5 * len));
  const s = Math.max(0.001, len - h);
  const shaft = grp.children[0] as THREE.Mesh;
  const head = grp.children[1] as THREE.Mesh;
  const up = grp.name.endsWith('Up');
  shaft.scale.set(1, s, 1);
  shaft.position.y = (up ? 1 : -1) * (s / 2);
  head.scale.set(1, h, 1);
  head.position.y = (up ? 1 : -1) * (s + h / 2);
}

/** 거리 막대(길이 1 상자를 scale.x 로 늘린다) + 양 끝 아래로 0.06 눈금 */
function makeBar(mat: THREE.Material, y: number, z: number): THREE.Group {
  const grp = new THREE.Group();
  grp.name = `bar${y}_${z}`;
  const bar = named(mesh(boxGeo(0, 1, -0.0125, 0.0125, -0.0125, 0.0125), mat), `${grp.name}Line`);
  bar.position.set(0, y, z);
  bar.userData.noAO = true;
  const tickGeo = boxGeo(-0.008, 0.008, -0.06, 0, -0.008, 0.008);
  const tickGeo2 = tickGeo.clone();
  const t0 = named(mesh(tickGeo, mat), `${grp.name}Tick0`);
  const t1 = named(mesh(tickGeo2, mat), `${grp.name}Tick1`);
  for (const t of [t0, t1]) {
    t.position.set(0, y, z);
    t.userData.noAO = true;
  }
  grp.add(bar, t0, t1);
  setMM(grp, { kind: 'flow' });
  return grp;
}
function setBar(grp: THREE.Group, x0: number, x1: number): void {
  const bar = grp.children[0] as THREE.Mesh;
  bar.scale.x = Math.max(0.001, x1 - x0);
  bar.position.x = x0;
  (grp.children[1] as THREE.Mesh).position.x = x0;
  (grp.children[2] as THREE.Mesh).position.x = x1;
}

// ───────────── 부품 만들기 ─────────────

/** 핀 구멍 둘레 조각(위에서 본 x–z 모양을 y 로 0.08 눌러 만든다; 모양의 s = 세계 z).
 *  full = z ±0.36 에 둥근 구멍, 아니면 z ≤ 0 반쪽이라 구멍 자리가 반원 홈(구멍이 모양의 테두리에 걸리지 않게) */
function holeBlock(x0: number, x1: number, holeR: number, midY: number, full: boolean): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(x0, -0.36);
  s.lineTo(x1, -0.36);
  if (full) {
    s.lineTo(x1, 0.36);
    s.lineTo(x0, 0.36);
    s.closePath();
    s.holes.push(circlePath(-1.05, 0, holeR));
  } else {
    s.lineTo(x1, 0);
    s.lineTo(-1.05 + holeR, 0);
    s.absarc(-1.05, 0, holeR, 0, -Math.PI, true);
    s.lineTo(x0, 0);
    s.closePath();
  }
  const g = extrude(s, 0.08, 0, 32);
  g.rotateX(Math.PI / 2);
  g.translate(0, midY, 0);
  return g;
}
/** 날 판의 납작한 몸(x0~x1, 두께 0.08, 가운데 y midY). 핀 구멍 조각(x −1.15~−0.95) 양옆은 길이 방향으로
 *  0.05 마다 나눈 상자라서 휨을 꼭짓점마다 따라간다(설계표 「길이 방향 60칸」) */
function plateGeo(x0: number, x1: number, holeR: number, midY: number, full: boolean): THREE.BufferGeometry {
  const z0 = -0.36;
  const z1 = full ? 0.36 : 0;
  const a = -1.15;
  const b = -0.95;
  const left = new THREE.BoxGeometry(a - x0, 0.08, z1 - z0, Math.max(1, Math.round((a - x0) / 0.05)), 1, 1);
  left.translate((x0 + a) / 2, midY, (z0 + z1) / 2);
  const right = new THREE.BoxGeometry(x1 - b, 0.08, z1 - z0, Math.max(1, Math.round((x1 - b) / 0.05)), 1, 1);
  right.translate((b + x1) / 2, midY, (z0 + z1) / 2);
  return merge([left, holeBlock(a, b, holeR, midY, full), right]);
}
/** z = 0 잘린 면 띠(길이 방향 n 칸, 휨을 따라가게) */
function capStrip(x0: number, x1: number, y0: number, y1: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0, Math.max(1, Math.round((x1 - x0) / 0.05)), 1);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  return g;
}
/** 옆 단면 다각형을 z 로 늘린다(full = ±0.36, 아니면 z ≤ 0 반쪽) */
function wedgeGeo(pts: V2[], full: boolean): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts), full ? 0.72 : 0.36, 0, 2);
  if (!full) g.translate(0, 0, -0.18);
  return g;
}

/** 누름 지레(지레 로컬: 원점 = 받침점 PV). 몸통 y′ −0.08~−0.01 + 윗판 0.01(패드 오목 원·핀 홈 구멍) */
function buildLever(full: boolean, mat: THREE.Material, capMat: THREE.Material): { body: THREE.Mesh; cap: THREE.Mesh } {
  const z0 = -0.3;
  const z1 = full ? 0.3 : 0;
  // 몸통 B1: x′ ≥ −0.015 의 단면(혹 포함, 윗면 y′ −0.01)
  const b1 = new THREE.Shape();
  b1.moveTo(-0.015, -0.01);
  b1.lineTo(2.75, -0.01);
  b1.lineTo(2.75, -0.08);
  b1.lineTo(0.6, -0.08);
  b1.lineTo(0.52, -0.2797);
  b1.lineTo(0.51, -0.2797);
  b1.absarc(0.45, -0.2797, 0.06, 0, Math.PI, true);
  b1.lineTo(0.38, -0.2797);
  b1.lineTo(0.3, -0.08);
  b1.lineTo(-0.015, -0.08);
  b1.closePath();
  const body = extrude(b1, z1 - z0, 0, 8);
  body.translate(0, 0, (z0 + z1) / 2);
  // B2 꼬리 + B3 홈 옆 조각(홈 x′ −0.14~−0.015 는 비우고, 옆은 0.0605 로 0.0005 틈)
  const tail = boxGeo(-0.2, -0.1405, -0.08, -0.01, z0, z1);
  const strips: THREE.BufferGeometry[] = [boxGeo(-0.14, -0.015, -0.08, -0.01, z0, -0.0605)];
  if (full) strips.push(boxGeo(-0.14, -0.015, -0.08, -0.01, 0.0605, 0.3));
  // 윗판(위에서 본 x′–z 판, y′ −0.01~0): 패드 구멍 r 0.06 + 홈 구멍
  const sk = new THREE.Shape();
  sk.moveTo(-0.1995, -0.2995);
  sk.lineTo(2.7495, -0.2995);
  sk.lineTo(2.7495, full ? 0.2995 : 0);
  sk.lineTo(-0.1995, full ? 0.2995 : 0);
  sk.closePath();
  sk.holes.push(circlePath(2.65, 0, 0.06));
  const slot = new THREE.Path();
  slot.moveTo(-0.14, -0.06);
  slot.lineTo(-0.015, -0.06);
  slot.lineTo(-0.015, 0.06);
  slot.lineTo(-0.14, 0.06);
  slot.closePath();
  sk.holes.push(slot);
  const skin = extrude(sk, 0.01, 0, 8);
  skin.rotateX(Math.PI / 2);
  skin.translate(0, -0.005, 0);
  const grp = named(mesh(merge([body, tail, ...strips, skin]), mat), full ? 'lever' : 'leverCut');
  // 잘린 면: 윗면 패드 홈(2.59~2.71, 깊이 0.01)과 핀 홈을 파인 단면
  const cap = new THREE.Shape();
  cap.moveTo(-0.2, 0);
  cap.lineTo(2.59, 0);
  cap.lineTo(2.59, -0.01);
  cap.lineTo(2.71, -0.01);
  cap.lineTo(2.71, 0);
  cap.lineTo(2.75, 0);
  cap.lineTo(2.75, -0.08);
  cap.lineTo(0.6, -0.08);
  cap.lineTo(0.52, -0.2797);
  cap.lineTo(0.51, -0.2797);
  cap.absarc(0.45, -0.2797, 0.06, 0, Math.PI, true);
  cap.lineTo(0.38, -0.2797);
  cap.lineTo(0.3, -0.08);
  cap.lineTo(-0.015, -0.08);
  cap.lineTo(-0.015, 0);
  cap.lineTo(-0.14, 0);
  cap.lineTo(-0.14, -0.08);
  cap.lineTo(-0.2, -0.08);
  cap.closePath();
  return { body: grp, cap: capMesh(cap, capMat, 'leverCap') };
}

/** 윗날 판(휨): 앞 조각은 모서리마다 길이 방향으로 촘촘히 나눠 휨을 따라가게 한다 */
const UW: V2[] = [
  [-1.3, 0.94], [-1.355, 0.94], [-1.41, 0.94], [-1.465, 0.94], [-1.52, 0.94],
  [-1.56, 0.92], [-1.52, 0.76], [-1.48, 0.76], [-1.39, 0.81], [-1.3, 0.86]
];
const LW: V2[] = [[-1.3, 0.48], [-1.48, 0.62], [-1.52, 0.62], [-1.56, 0.44], [-1.52, 0.4], [-1.3, 0.4]];

export default function buildD107(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 2.4));

  // ───────────── 재질 ─────────────
  const matSupport = paint(0x7f9cae);
  const matLower = steel({ color: 0xc9d1d7 });
  const matUpper = steel({ color: 0x8e9aa5 });
  const matRivet = darkSteel({ color: 0x6f7a84 });
  const matLever = darkSteel({ color: 0x5d6b78 });
  const matFinger = paint(0xf0c4a8, { roughness: 0.55, metalness: 0 });
  const matNail = paint(0xf6dcd0, { roughness: 0.4, metalness: 0 });
  const matNailMid = paint(0xf6dcd0, { roughness: 0.4, metalness: 0 });
  const matNailIn = paint(0xf6dcd0, { roughness: 0.4, metalness: 0 });
  const matCut = paint(CUT, { roughness: 0.6 });
  // 잘린 면 판은 반쪽 입체의 z = 0 면과 같은 자리에 놓이므로 앞으로 당겨 그린다(줄무늬 겹침 막기)
  matCut.polygonOffset = true;
  matCut.polygonOffsetFactor = -1;
  matCut.polygonOffsetUnits = -4;
  for (const m of [matNailMid, matNailIn]) {
    m.transparent = true;
    m.depthWrite = true;
  }
  const nailA = new THREE.Color(0xf6dcd0);
  const nailB = new THREE.Color(0xeec9bb);

  const fullG = new THREE.Group();
  fullG.name = 'full';
  const cutG = new THREE.Group();
  cutG.name = 'cut';
  g.add(fullG, cutG);
  const bends: Bend[] = [];

  // ───────────── 온 모습(0·1 단계) ─────────────
  const support = named(mesh(boxGeo(0.2, 1.6, 0.18, 0.4, -0.3, 0.3), matSupport), 'support');
  const lowerJaw = named(mesh(merge([plateGeo(-1.3, 1.85, 0.05, 0.44, true), wedgeGeo(LW, true)]), matLower), 'lowerJaw');
  const upperJaw = named(mesh(merge([plateGeo(-1.3, 1.85, 0.055, 0.9, true), wedgeGeo(UW, true)]), matUpper), 'upperJaw');
  grabBend(upperJaw, bends);
  const spacer = named(mesh(boxGeo(1.55, 1.85, 0.48, 0.86, -0.36, 0.36), matLower), 'spacer');
  const rivet = named(
    mesh(merge([cylGeo('y', 0.06, 0.4, 0.94, 1.7, 0), cylGeo('y', 0.09, 0.36, 0.4, 1.7, 0), cylGeo('y', 0.09, 0.94, 0.98, 1.7, 0)]), matRivet),
    'rivet'
  );
  const pin = named(mesh(merge([cylGeo('y', 0.045, 0.4, 1.18, -1.05, 0), cylGeo('y', 0.1, 0.34, 0.4, -1.05, 0)]), matRivet), 'pin');
  const pinCap = named(mesh(cylGeo('y', 0.075, 1.18, 1.24, -1.05, 0), matRivet), 'pinCap');
  const finger = named(
    mesh(merge([cylGeo('x', 0.22, -2.2, -1.84, 0.4, 0), new THREE.SphereGeometry(0.22, 24, 16).translate(-1.84, 0.4, 0)]), matFinger),
    'finger'
  );
  const nailOuter = named(mesh(boxGeo(-2.05, -1.52, 0.62, 0.67, -0.16, 0.16), matNail), 'nailOuter');
  const nailMid = named(mesh(boxGeo(-1.52, -1.48, 0, 1, -0.16, 0.16), matNailMid), 'nailMid');
  const nailInner = named(mesh(boxGeo(-1.48, -1.36, 0.62, 0.67, -0.16, 0.16), matNailIn), 'nailInner');
  fullG.add(support, lowerJaw, upperJaw, spacer, rivet, pin, pinCap, finger, nailOuter, nailMid, nailInner);

  // 누름 지레 둘(온 모습용·반쪽용). 받침점 PV 둘레로 돈다.
  const mkLever = (full: boolean): { grp: THREE.Group; cap: THREE.Mesh } => {
    const lv = buildLever(full, matLever, matCut);
    const grp = new THREE.Group();
    grp.name = full ? 'leverG' : 'leverG2';
    grp.position.set(K.PV[0], K.PV[1], 0);
    grp.add(lv.body);
    if (!full) grp.add(lv.cap);
    (full ? fullG : cutG).add(grp);
    return { grp, cap: lv.cap };
  };
  const leverFull = mkLever(true);
  const leverCut = mkLever(false);

  // ───────────── 반쪽(2 단계): z ≤ 0 + 잘린 면 ─────────────
  const supportC = named(mesh(boxGeo(0.2, 1.6, 0.18, 0.4, -0.3, 0), matSupport), 'supportC');
  const lowerJawC = named(mesh(merge([plateGeo(-1.3, 1.85, 0.05, 0.44, false), wedgeGeo(LW, false)]), matLower), 'lowerJawC');
  const upperJawC = named(mesh(merge([plateGeo(-1.3, 1.85, 0.055, 0.9, false), wedgeGeo(UW, false)]), matUpper), 'upperJawC');
  grabBend(upperJawC, bends);
  const spacerC = named(mesh(boxGeo(1.55, 1.85, 0.48, 0.86, -0.36, 0), matLower), 'spacerC');
  const halfOf = (src: THREE.BufferGeometry): THREE.BufferGeometry => {
    const { far } = splitZ(src);
    if (!far) throw new Error('d107: far half missing');
    return far;
  };
  const rivetC = named(mesh(halfOf(merge([cylGeo('y', 0.06, 0.4, 0.94, 1.7, 0), cylGeo('y', 0.09, 0.36, 0.4, 1.7, 0), cylGeo('y', 0.09, 0.94, 0.98, 1.7, 0)])), matRivet), 'rivetC');
  const pinC = named(mesh(halfOf(merge([cylGeo('y', 0.045, 0.4, 1.18, -1.05, 0), cylGeo('y', 0.1, 0.34, 0.4, -1.05, 0)])), matRivet), 'pinC');
  const pinCapC = named(mesh(halfOf(cylGeo('y', 0.075, 1.18, 1.24, -1.05, 0)), matRivet), 'pinCapC');
  const fingerC = named(mesh(halfOf(merge([cylGeo('x', 0.22, -2.2, -1.84, 0.4, 0), new THREE.SphereGeometry(0.22, 24, 16).translate(-1.84, 0.4, 0)])), matFinger), 'fingerC');
  const nailOuterC = named(mesh(boxGeo(-2.05, -1.52, 0.62, 0.67, -0.16, 0), matNail), 'nailOuterC');
  const nailMidC = named(mesh(boxGeo(-1.52, -1.48, 0, 1, -0.16, 0), matNailMid), 'nailMidC');
  const nailInnerC = named(mesh(boxGeo(-1.48, -1.36, 0.62, 0.67, -0.16, 0), matNailIn), 'nailInnerC');
  // 지레의 잘린 면(leverCut.cap)은 지레 묶음의 자식으로 두어 지레와 함께 돈다
  cutG.add(supportC, lowerJawC, upperJawC, spacerC, rivetC, pinC, pinCapC, fingerC, nailOuterC, nailMidC, nailInnerC);

  // 잘린 면 판(살구색, z = 0 에서 +z 를 향한다). 핀 구멍 자리(지름 0.11·0.10)는 비워 두어 구멍과 핀 사이 틈이 보인다
  const capUpSlab = capMesh(merge([capStrip(-1.3, -1.105, 0.86, 0.94), capStrip(-0.995, 1.85, 0.86, 0.94)]), matCut, 'upperJawCap');
  grabBend(capUpSlab, bends);
  const capUpWedge = capMesh(shapeFrom(UW), matCut, 'upperJawTipCap');
  grabBend(capUpWedge, bends);
  const capLoSlab = capMesh(merge([capStrip(-1.3, -1.1, 0.4, 0.48), capStrip(-1.0, 1.85, 0.4, 0.48)]), matCut, 'lowerJawCap');
  const capLoWedge = capMesh(shapeFrom(LW), matCut, 'lowerJawTipCap');
  const fcap = new THREE.Shape();
  fcap.moveTo(-2.2, 0.18);
  fcap.lineTo(-1.84, 0.18);
  fcap.absarc(-1.84, 0.4, 0.22, -Math.PI / 2, Math.PI / 2, false);
  fcap.lineTo(-2.2, 0.62);
  fcap.closePath();
  const capNailMid = capMesh(capRect(-1.52, -1.48, 0, 1), matCut, 'nailMidCap');
  cutG.add(
    capMesh(capRect(0.2, 1.6, 0.18, 0.4), matCut, 'supportCap'),
    capLoSlab,
    capLoWedge,
    capUpSlab,
    capUpWedge,
    capMesh(capRect(1.55, 1.85, 0.48, 0.86), matCut, 'spacerCap'),
    capMesh(capRect(1.61, 1.79, 0.36, 0.4), matCut, 'rivetCap0'),
    capMesh(capRect(1.64, 1.76, 0.4, 0.94), matCut, 'rivetCap1'),
    capMesh(capRect(1.61, 1.79, 0.94, 0.98), matCut, 'rivetCap2'),
    capMesh(capRect(-1.15, -0.95, 0.34, 0.4), matCut, 'pinCapHead'),
    capMesh(capRect(-1.095, -1.005, 0.4, 1.18), matCut, 'pinCapShaft'),
    capMesh(capRect(-1.125, -0.975, 1.18, 1.24), matCut, 'pinCapTop'),
    capMesh(fcap, matCut, 'fingerCap'),
    capMesh(capRect(-2.05, -1.52, 0.62, 0.67), matCut, 'nailOuterCap'),
    capNailMid,
    capMesh(capRect(-1.48, -1.36, 0.62, 0.67), matCut, 'nailInnerCap')
  );

  // ───────────── 거리 막대(1 단계, kind flow) ─────────────
  const matBarO = paint(ORANGE);
  const matBarB = paint(BLUE);
  const barsG = new THREE.Group();
  barsG.name = 'bars';
  const barO1 = makeBar(matBarO, 2.15, 0); // 첫째 지레: 받침점 → 누르는 자리
  const barB1 = makeBar(matBarB, 2.05, 0); // 첫째 지레: 받침점 → 혹
  const barO2 = makeBar(matBarO, 0.3, 0.45); // 둘째 지레: 이음 → 혹
  const barB2 = makeBar(matBarB, 0.24, 0.45); // 둘째 지레: 날 끝 → 이음
  barsG.add(barO1, barB1, barO2, barB2);
  g.add(barsG);

  // ───────────── 힘 화살표 ─────────────
  const pushArrow = makeArrow('pushArrow', 0x7a4fd0, -1); // 손가락이 누르는 힘
  const cutArrow = makeArrow('cutArrow', 0xe03a2e, -1); // 날이 손톱을 누르는 힘
  const springBack = makeArrow('springBackUp', 0x2fae5a, 1); // 날 판이 되돌아가려는 힘(1 단계)
  g.add(pushArrow, cutArrow, springBack);

  // ───────────── 지시선 끝 표식(보이지 않는 작은 삼각형) ─────────────
  addTip('t_lever0', leverFull.grp, 1.6, 0, 0.3);
  addTip('t_lever1', leverFull.grp, 2.3, -0.04, 0.3);
  addTip('t_bump1', leverFull.grp, 0.45, -0.25, 0.3);
  addTip('t_lever2', leverCut.grp, 0.9, -0.04, 0);
  addTip('t_bump2', leverCut.grp, 0.45, -0.22, 0);
  const tJawTip0 = addTip('t_jawTip0', g, -1.54, 0.85, 0.36);
  const tJawTip1 = addTip('t_jawTip1', g, -1.5, 0.8, 0.36);
  const tJawCut2 = addTip('t_jawCut2', g, -1.35, 0.9, 0);
  addTip('t_nail0', g, -1.85, 0.67, 0.1);
  addTip('t_nail1', g, -1.8, 0.645, 0.16);
  addTip('t_pinCap0', g, -1.05, 1.24, 0);
  addTip('t_pinCapRear', g, -0.995, 1.21, 0.05);
  addTip('t_spacer1', g, 1.7, 0.67, 0.36);
  addTip('t_pin2', g, -1.05, 0.7, 0);
  addTip('t_pinCap2', g, -0.99, 1.21, 0);
  addTip('t_lowerCut2', g, -0.8, 0.44, 0);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: string | null;
    k: number;
    x: number;
    y: number;
    z: number;
    follow?: 'lever' | 'lever2';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '누름 지레', target: 't_lever0', k: 0.66, x: 0.75, y: 2.3, z: 0.4, follow: 'lever' },
    { st: 0, text: '날', target: 't_jawTip0', k: 0.66, x: -1.95, y: 1.35, z: 0.4 },
    { st: 0, text: '손톱', target: 't_nail0', k: 0.62, x: -2.1, y: 0.95, z: 0.6 },
    { st: 0, text: '받침 핀', target: 't_pinCap0', k: 0.62, x: -1.3, y: 1.7, z: 0.5 },
    { st: 1, text: '누름 지레', target: 't_lever1', k: 0.6, x: 1.85, y: 1.95, z: 0.3, follow: 'lever' },
    { st: 1, text: '핀 머리(첫째 받침점)', target: 't_pinCapRear', k: 0.58, x: -1.55, y: 1.7, z: 0.3 },
    { st: 1, text: '누름 혹', target: 't_bump1', k: 0.58, x: -0.15, y: 1.55, z: 0.3, follow: 'lever' },
    { st: 1, text: '이음(둘째 받침점)', target: 't_spacer1', k: 0.58, x: 2.0, y: 1.18, z: 0.3 },
    { st: 1, text: '윗날', target: 't_jawTip1', k: 0.58, x: -1.95, y: 1.1, z: 0.3 },
    { st: 1, text: '손톱', target: 't_nail1', k: 0.58, x: -2.05, y: 0.45, z: 0.4 },
    { st: 1, text: '주황: 받침점 → 힘을 주는 곳', target: null, k: 0.5, x: 0.25, y: 2.62, z: 0.3 },
    { st: 1, text: '파랑: 받침점 → 힘이 나가는 곳', target: null, k: 0.5, x: 0.25, y: 2.38, z: 0.3 },
    { st: 2, text: '받침 핀', target: 't_pin2', k: 0.48, x: -1.3, y: 0.55, z: 0.3 },
    { st: 2, text: '핀 머리(받침점)', target: 't_pinCap2', k: 0.48, x: -1.25, y: 1.4, z: 0.3 },
    { st: 2, text: '누름 지레', target: 't_lever2', k: 0.48, x: -0.35, y: 1.38, z: 0.3, follow: 'lever2' },
    { st: 2, text: '누름 혹', target: 't_bump2', k: 0.48, x: -0.03, y: 1.05, z: 0.3 },
    { st: 2, text: '윗날 판', target: 't_jawCut2', k: 0.48, x: -1.55, y: 1.12, z: 0.3 },
    { st: 2, text: '아랫날 판', target: 't_lowerCut2', k: 0.48, x: -0.55, y: 0.3, z: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader107');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  const a0 = K.alphaOf(0);
  // 이름표 자리(세계)를 지레 로컬로: α0 자세에서 놓인 자리를 지레와 함께 도게
  const toLever = (wx: number, wy: number): [number, number] => {
    const dx = wx - K.PV[0];
    const dy = wy - K.PV[1];
    const c = Math.cos(a0);
    const s = Math.sin(a0);
    return [dx * c + dy * s, -dx * s + dy * c];
  };
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    w.add(leaderTo(sp, d.target === null ? noLeader : d.target));
    w.scale.set(d.k, d.k, 1);
    if (d.follow !== undefined) {
      const [lx, ly] = toLever(d.x, d.y);
      w.position.set(lx, ly, d.z);
      (d.follow === 'lever' ? leverFull.grp : leverCut.grp).add(w);
    } else {
      w.position.set(d.x, d.y, d.z);
      tagRoot.add(w);
    }
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let press = 0;
  let cutMax = 0; // 조작: 한 번이라도 여기까지 잘랐다(새 손톱은 press 0)
  let pluckDone = false;
  let pendingPluck = false;
  let lastSpeed = 0;
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    midH: number;
    op: number;
    cut: number;
    t0: number;
  }
  let blend: Blend | null = null;
  const cur = { u: 0, midH: 0.05, op: 1, cut: 0, pressing: false };
  const pose = K.newPose();
  let lastDe = -1;

  /** 자동 움직임의 상태(시각 t) */
  // 놓는 동안(c 3.6~5.3)은 이미 잘린 손톱이라 가운데 조각이 다시 자라지 않고 손톱이 버티지 않는다.
  // 5.3 부터는 새 손톱(가운데 조각 높이 0.05, 자름 0)이 투명도 0 → 1 로 나타난다.
  const autoAt = (t: number): { c: number; u: number; midH: number; op: number; cut: number; nail: boolean } => {
    const c = K.mod(t, K.T);
    const u = K.uOf(c);
    const de = K.DE_MAX * u;
    if (c < 3.6) return { c, u, midH: K.hmOf(de), op: K.fadeOf(c), cut: K.cutOf(de), nail: K.nailPushes(de) };
    if (c < 5.3) return { c, u, midH: 0, op: K.fadeOf(c), cut: 1, nail: false };
    return { c, u, midH: 0.05, op: K.fadeOf(c), cut: 0, nail: false };
  };

  const apply = (): void => {
    let u: number;
    let midH: number;
    let op: number;
    let cutShown: number;
    let pressing: boolean;
    let nail: boolean;
    if (manual) {
      u = press / 100;
      if (press <= 0) {
        cutMax = 0;
        pluckDone = false;
      }
      const cNow = K.cutOf(K.DE_MAX * u);
      // 손톱이 버티는 것은 날이 지금까지 자른 자리보다 더 들어갈 때뿐(덜 누르면 날이 손톱에서 떨어진다)
      nail = K.nailPushes(K.DE_MAX * u) && cutMax < 0.999 && cNow >= cutMax - 1e-9;
      cutMax = Math.max(cutMax, cNow);
      if (cutMax >= 0.999 && !pluckDone) {
        pluckDone = true;
        // 정지 중에는 소리를 내지 않는다(다시 움직일 때 늦게 울리지 않게 미뤄 두지도 않는다)
        pendingPluck = !stopped();
      }
      midH = Math.min(0.05 * (1 - cutMax), K.hmOf(K.DE_MAX * u));
      op = 1;
      cutShown = cutMax;
      pressing = press > 0;
    } else {
      const a = autoAt(tm);
      pressing = a.c >= 1 && a.c <= 3.6;
      nail = a.nail;
      if (blend === null) {
        u = a.u;
        midH = a.midH;
        op = a.op;
        cutShown = a.cut;
      } else {
        const k = K.S((tm - blend.t0) / 0.6);
        if (k >= 1) {
          blend = null;
          u = a.u;
          midH = a.midH;
          op = a.op;
          cutShown = a.cut;
        } else {
          const w = 1 - k;
          u = a.u + (blend.u - a.u) * w;
          midH = a.midH + (blend.midH - a.midH) * w;
          op = a.op + (blend.op - a.op) * w;
          cutShown = a.cut + (blend.cut - a.cut) * w;
        }
      }
    }
    const de = K.DE_MAX * u;
    if (blend !== null) nail = false; // 자동으로 돌아가는 0.6초 동안은 손톱 힘을 보이지 않는다
    K.poseOf(de, pose, nail);
    cur.u = u;
    cur.midH = midH;
    cur.op = op;
    cur.cut = cutShown;
    cur.pressing = pressing;

    leverFull.grp.rotation.z = pose.alpha;
    leverCut.grp.rotation.z = pose.alpha;
    if (Math.abs(de - lastDe) > 1e-9) {
      bendAll(bends, de);
      lastDe = de;
    }
    tJawTip0.position.y = 0.85 - K.plateDrop(-1.54, de);
    tJawTip1.position.y = 0.8 - K.plateDrop(-1.5, de);
    tJawCut2.position.y = 0.9 - K.plateDrop(-1.35, de);

    // 손톱(가운데 조각은 높이로 줄고, 잘린 조각은 자동 되풀이에서만 사라졌다 나타난다)
    const mh = Math.max(0.001, midH);
    nailMid.scale.y = mh;
    nailMid.position.y = 0.62;
    nailMidC.scale.y = mh;
    nailMidC.position.y = 0.62;
    capNailMid.scale.y = mh;
    capNailMid.position.y = 0.62;
    const midVisible = midH > 0.004;
    nailMid.visible = midVisible;
    nailMidC.visible = midVisible;
    capNailMid.visible = midVisible;
    matNailMid.opacity = op;
    matNailIn.opacity = op;
    matNailIn.color.lerpColors(nailA, nailB, cutShown);

    // 힘 화살표
    pushArrow.visible = pressing && u > 0.02;
    if (pushArrow.visible) {
      const len = Math.max(0.06, 0.4 * pose.f);
      setArrow(pushArrow, len);
      pushArrow.position.set(pose.px, pose.py + len, 0);
    }
    cutArrow.visible = nail;
    if (cutArrow.visible) {
      const len = 0.4 * pose.n;
      setArrow(cutArrow, len);
      // 2단계는 가까이서 비스듬히 보므로 z 0.4 에 두면 날 끝에서 벗어나 보인다 → 잘린 면 바로 앞(z 0.02)
      cutArrow.position.set(-1.5, 0.76 - de, stage === 2 ? 0.02 : 0.4);
    }
    springBack.visible = stage === 1 && de > 0.01;
    if (springBack.visible) {
      const len = (0.25 * de) / K.DE_MAX;
      setArrow(springBack, len);
      springBack.position.set(-0.2, 0.86 - K.plateDrop(-0.2, de), 0.4);
    }

    // 거리 막대(1 단계)
    barsG.visible = stage === 1;
    if (stage === 1) {
      setBar(barO1, K.PV[0], pose.px);
      setBar(barB1, K.PV[0], pose.cx);
      setBar(barO2, pose.cx, K.XJ);
      setBar(barB2, -1.5, K.XJ);
    }

    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    fullG.visible = stage < 2;
    cutG.visible = stage === 2;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const de = K.DE_MAX * cur.u;
    out.push({ label: '누르기', value: `${Math.round(cur.u * 100)}%` });
    out.push({ label: '날 사이 틈(처음 = 100%)', value: `${Math.round(100 * (1 - cur.u))}%` });
    out.push({
      label: '힘이 커지는 정도',
      value: `지레 ×${(pose.L / pose.b).toFixed(1)} · 날 판 ×${(pose.dE / K.DE0).toFixed(2)} → 손가락 힘의 약 ${pose.ma.toFixed(1)}배`
    });
    // 다 잘린 뒤 날을 올리는 동안도 「잘림」(놓는 동안 「아직 닿지 않음」으로 되돌아가 보이지 않게)
    out.push({
      label: '손톱',
      value: cur.cut >= 0.999 ? '잘림' : cur.cut > 0 || de > 0.09 ? `자르는 중 ${Math.round(cur.cut * 100)}%` : '아직 닿지 않음'
    });
    const principle = [
      '누름 지레와 날 판, 두 지레가 겹쳐 있어요. 손가락 힘이 몇 배로 커져 손톱에 걸려요.',
      '받침점에서 힘을 주는 곳까지가 힘이 나가는 곳까지보다 길수록 힘이 커져요. 위 지레는 힘을 크게 키우고, 날 판은 날이 이음에서 더 멀어 힘이 조금 줄어요.',
      '핀은 두 날 판의 구멍을 지나 지레를 붙잡아요. 지레가 핀 머리의 뒤 모서리를 받침점으로 돌면 누름 혹이 윗날 판을 눌러 휘게 해요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '실제보다 약 5배 크게, 날 사이 틈과 손톱 두께도 크게 그렸어요. 날은 곧게 줄였어요.' });
    out.push({ label: '메모', value: '힘의 배수는 이 모형의 치수로 계산한 값이에요. 아래 받침은 손을 대신해요.' });
    out.push({ label: '메모', value: '손을 떼면 휘었던 윗날 판이 되돌아가며 날을 벌려요. 잘린 조각은 되풀이를 위해 사라지고 손톱이 다시 놓여요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '엄지로 지레 끝을 누르면 날이 닫혀 손톱을 잘라요. 손을 떼면 날이 스스로 벌어져요.', view: { pos: [-2.4, 2.6, 3.4], target: [-0.1, 0.95, 0] } },
      { id: 'levers', label: '두 지레', hint: '주황 막대가 파랑보다 길면 힘이 커지고, 짧으면 줄어요. 위 지레에서 크게 키우고 날 판에서 조금 줄어요.', view: { pos: [0, 1.15, 5.0], target: [0, 1.1, 0] } },
      { id: 'pin', label: '핀과 누름 혹', hint: '핀이 두 날 판의 구멍을 지나고, 지레는 핀 머리의 뒤 모서리에 걸려 돌아요. 누름 혹이 윗날 판을 눌러요.', view: { pos: [-0.8, 0.95, 2.1], target: [-0.8, 0.85, 0] } }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'press', label: '누르기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '살짝', values: { press: 30 } },
      { label: '손톱에 닿음', values: { press: 65 } },
      { label: '끝까지', values: { press: 100 } },
      { label: '놓기', values: { press: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'press') return;
      manual = true;
      blend = null;
      press = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      cutMax = 0;
      pluckDone = false;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        // 지금 자세에서 자동 움직임으로 0.6초에 걸쳐 돌아간다(튀지 않게)
        blend = { u: press / 100, midH: cur.midH, op: cur.op, cut: cur.cut, t0: tm };
        manual = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const before = cur.u;
      tm += dt * speed;
      apply();
      if (pendingPluck) {
        pendingPluck = false;
        mdPluck(1800, 0.5);
      } else if (!manual && blend === null && speed > 0 && before < 0.999 && cur.u >= 0.999) {
        mdPluck(1800, 0.5); // 손톱이 끝까지 잘리는 순간(딱)
      }
    },
    view: { pos: [-2.4, 2.6, 3.4], target: [-0.1, 0.95, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
