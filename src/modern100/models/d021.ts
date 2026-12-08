// 021 곧게 떠는 진동 모터 — 자석이 붙은 추가 용수철에 달려 좌우로 떤다. 코일 전류의 방향이 바뀔 때마다 추가 받는 힘의 방향이 바뀌고(공진에서는 움직이는 쪽),
// 반대쪽으로 힘을 주면(제동) 남은 떨림이 빨리 줄어든다. 설계표 docs/modern100-sheets/021.md · 식은 kit/k021.ts. 모든 움직임은 시각 t 만의 닫힌 식이다.
// 좌표: 오른쪽 +x, 위 +y, 보는 사람 쪽 +z. 위에서 보아 시계 방향 전류가 i > 0 → 추는 +x. 왼쪽 자석은 아래가 N, 오른쪽 자석은 아래가 S(부호를 바꾸지 않는다).
// 0단계의 휴대폰과 스펀지는 20번과 같은 치수·색이지만 20번 파일은 불러오지 않는다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, markAnchor, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, roundedRect, tint } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k021';
import { boxGeo, named, rboxGeo } from '../kit/k001b';
import { coilSpring } from '../kit/spring';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CUT = 0xf2c79b;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const YELLOW = 0xf2b619;
const TEAL = 0x12958f;
const PURPLE = 0x7a4fd0;
const N_RED = 0xd8362f;
const S_BLUE = 0x2f7fd8;

const geoOf = (boxes: readonly K.Box[]): THREE.BufferGeometry => merge(boxes.map((b) => boxGeo(b[0], b[1], b[2], b[3], b[4], b[5])));
const part = (boxes: readonly K.Box[], mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geoOf(boxes), mat), name);
const flat = (m: THREE.Mesh): THREE.Mesh => {
  m.castShadow = false;
  m.receiveShadow = false;
  setMM(m, { kind: 'flow' });
  return m;
};

/** 화살표 한 개(로컬 +x 로 0 에서 시작): 막대는 scale.x 로, 원뿔은 위치·크기로 길이에 맞춘다. 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  coneL0: number;
}
function makeArrow(mat: THREE.Material, name: string, rod = 0.018, coneR = 0.05, coneL = 0.1): Arrow {
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(rod, rod, 1, 10);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(coneR, coneL, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(coneL / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head, coneL0: coneL };
}
/** 시작점 (x, y, z)에서 ax 축 방향(dir > 0 이면 +, 아니면 −)으로 길이 len */
function putArrow(a: Arrow, x: number, y: number, z: number, ax: 'x' | 'y', dir: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.set(0, 0, 0);
  if (ax === 'x') a.grp.rotation.y = dir > 0 ? 0 : Math.PI;
  else a.grp.rotation.z = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  const cl = Math.min(a.coneL0, 0.55 * len);
  const sl = len - cl;
  a.shaft.scale.x = Math.max(0.001, sl);
  a.head.position.x = sl;
  a.head.scale.setScalar(cl / a.coneL0);
}

/** yz 단면(shape 의 X = −z, Y = y)을 x0~x1 로 압출한다 */
function prism(shape: THREE.Shape, x0: number, x1: number): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, 0, 24);
  g.rotateY(Math.PI / 2); // x' = z(압출), z' = −X
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

export default function buildD021(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.6));

  // ───────────── 재질 ─────────────
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matCase = paint(0xc9d3da);
  const matBoard = paint(0x2f8f6b);
  const matCoil = paint(0xc87545);
  const matGroove = paint(0x5a3418);
  const matMass = paint(0x4b5563);
  const matYoke = paint(0xaeb8c1);
  const matMag = paint(0xffffff, { roughness: 0.45 });
  matMag.vertexColors = true;
  const aMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const arrOrange = aMat(ORANGE);
  const arrGreen = aMat(GREEN);
  const arrYellow = aMat(YELLOW);
  const arrTeal = aMat(TEAL);
  const arrPurple = aMat(PURPLE);

  const lookG = named(new THREE.Group(), 'look');
  const commonG = named(new THREE.Group(), 'common');
  const wholeG = named(new THREE.Group(), 'whole');
  const cutG = named(new THREE.Group(), 'cutaway');
  const graphG = named(new THREE.Group(), 'graph');
  g.add(lookG, commonG, wholeG, cutG, graphG);

  // ═════════════ 0단계: 20번과 같은 휴대폰과 스펀지 ═════════════
  const SPH = 0.3;
  const sponge = named(mesh(boxGeo(-1.7, 1.7, 0, SPH, -0.92, 0.92), (() => {
    const m = paint(0xf3d27a, { roughness: 0.95, metalness: 0 });
    m.clearcoat = 0;
    return m;
  })()), 'spongePad');
  sponge.matrixAutoUpdate = false;
  sponge.matrix.set(1, 0, 0, 0, 0, 1, 0, 0.18, 0, 0, 1, 0, 0, 0, 0, 1);
  sponge.matrixWorldNeedsUpdate = true;
  lookG.add(sponge);

  const phone = named(new THREE.Group(), 'phone');
  lookG.add(phone);
  {
    const wallShape = roundedRect(-1.55, -0.8, 1.55, 0.8, 0.16);
    wallShape.holes.push(roundedRect(-1.49, -0.74, 1.49, 0.74, 0.11));
    const wg = extrude(wallShape, 0.26, 0, 24);
    wg.rotateX(-Math.PI / 2);
    wg.translate(0, 0.63, 0);
    phone.add(named(mesh(merge([rboxGeo(-1.55, 1.55, 0.48, 0.5, -0.8, 0.8, 0.16, 0), wg]), paint(0x3d5a80)), 'phoneCase'));
    phone.add(named(mesh(rboxGeo(-1.55, 1.55, 0.76, 0.8, -0.8, 0.8, 0.16, 0), paint(0x14202e, { roughness: 0.15 })), 'phoneScreen'));
    const icons: THREE.BufferGeometry[] = [];
    const back = [0x4fb3e8, 0x66c28a, 0xf6c667, 0xe98b7a];
    const front = [0xb39be0, 0x7fd0c8, 0xf0a35e, 0x9fb4c8];
    [-0.75, -0.25, 0.25, 0.75].forEach((x, k) => {
      icons.push(tint(rboxGeo(x - 0.11, x + 0.11, 0.8, 0.804, -0.22 - 0.11, -0.22 + 0.11, 0.05, 0), back[k]!));
      icons.push(tint(rboxGeo(x - 0.11, x + 0.11, 0.8, 0.804, 0.22 - 0.11, 0.22 + 0.11, 0.05, 0), front[k]!));
    });
    const mi = paint(0xffffff, { roughness: 0.9, metalness: 0 });
    mi.vertexColors = true;
    mi.clearcoat = 0;
    const im = named(mesh(merge(icons), mi), 'screenIcons');
    im.castShadow = false;
    phone.add(im);
  }
  const pressArrow = makeArrow(arrPurple, 'pressArrow');
  g.add(pressArrow.grp);

  // ═════════════ 1~3단계 공통: 용수철 둘과 뒤쪽 안내 막대 ═════════════
  // 길이가 바뀌는 용수철(공용 부품): 주황, 4 감김, 반지름 0.18, 철사 0.028
  const springL = coilSpring('springL', 4, 0.18, 0.028, ORANGE);
  const springR = coilSpring('springR', 4, 0.18, 0.028, ORANGE);
  springL.group.position.set(-1.8, 1.0, 0);
  springR.group.position.set(1.8, 1.0, 0);
  springR.group.rotation.y = Math.PI;
  commonG.add(springL.group, springR.group);

  const rodGeo = (z: number): THREE.BufferGeometry => {
    const c = new THREE.CylinderGeometry(K.ROD.r, K.ROD.r, 2 * K.ROD.hx, 24);
    c.rotateZ(-Math.PI / 2);
    c.translate(0, K.ROD.y, z);
    return c;
  };
  const matRod = steel();
  commonG.add(named(mesh(rodGeo(-K.ROD.z), matRod), 'guideRodBack'));
  wholeG.add(named(mesh(rodGeo(K.ROD.z), matRod), 'guideRodFront'));

  // ═════════════ 케이스·코일·추 만들기(온전한 것 · 가운데를 세로로 자른 것) ═════════════
  const coilGroovesMesh = flat(part(K.coilGrooves(), matGroove, 'coilGrooves'));
  wholeG.add(
    part(K.caseBoxes(0.95), matCase, 'caseBox'),
    part(K.caseCaps(0.95, false), matCut, 'caseCaps'),
    part(K.boardBoxes(0.82), matBoard, 'coilBoard'),
    part(K.coilWhole(), matCoil, 'coil'),
    coilGroovesMesh
  );
  cutG.add(
    part(K.caseBoxes(0), matCase, 'caseBoxCut'),
    part(K.caseCaps(0, true), matCut, 'caseCapsCut'),
    part(K.boardBoxes(0), matBoard, 'coilBoardCut'),
    part(K.COIL_CUT_L, matCoil, 'coilCutL'),
    part(K.COIL_CUT_R, matCoil, 'coilCutR'),
    part(K.COIL_CUT_BACK, matCoil, 'coilCutBack')
  );

  /** 자석 추(x = 0 에서 만들고 그룹 position.x 로 움직인다). cut 이면 z ≤ 0 쪽 절반만 */
  const makeMover = (cut: boolean): THREE.Group => {
    const sfx = cut ? 'Cut' : '';
    const grp = named(new THREE.Group(), cut ? 'moverCutG' : 'mover');
    const sec = (y0: number, y1: number): THREE.Shape => {
      const x0 = cut ? 0 : -K.MASS.zHalf;
      const s = new THREE.Shape();
      s.moveTo(x0, y0);
      s.lineTo(K.MASS.zHalf, y0);
      s.lineTo(K.MASS.zHalf, y1);
      s.lineTo(x0, y1);
      s.closePath();
      for (const hx of cut ? [K.ROD.z] : [-K.ROD.z, K.ROD.z]) s.holes.push(circlePath(hx, K.ROD.y, K.HOLE_R));
      return s;
    };
    const { xIn, xOut, y0, y1, yTop0 } = K.MASS;
    const massGeo = merge([prism(sec(y0, y1), -xOut, -xIn), prism(sec(y0, y1), xIn, xOut), prism(sec(yTop0, y1), -xIn, xIn)]);
    grp.add(named(mesh(massGeo, matMass), `massBlock${sfx}`));
    const zb: [number, number] = cut ? [-0.5, 0] : [-0.5, 0.5];
    const box = (x0: number, x1: number, ya: number, yb: number): THREE.BufferGeometry => boxGeo(x0, x1, ya, yb, zb[0], zb[1]);
    grp.add(named(mesh(box(-xIn, xIn, 0.84, 0.92), matYoke), `yoke${sfx}`));
    // 왼쪽 자석: 아래 N · 위 S, 오른쪽 자석: 아래 S · 위 N
    const magnet = (x0: number, x1: number, lowerColor: number, upperColor: number, name: string): THREE.Mesh =>
      named(mesh(merge([tint(box(x0, x1, 0.58, 0.71), lowerColor), tint(box(x0, x1, 0.71, 0.84), upperColor)]), matMag), name);
    grp.add(magnet(-0.94, -0.06, N_RED, S_BLUE, `magnetL${sfx}`), magnet(0.06, 0.94, S_BLUE, N_RED, `magnetR${sfx}`));
    if (cut) {
      const T = 0.004;
      const caps: K.Box[] = [
        [-xOut, -xIn, y0, y1, 0, T],
        [xIn, xOut, y0, y1, 0, T],
        [-xIn, xIn, yTop0, y1, 0, T],
        [-xIn, xIn, 0.84, 0.92, 0, T]
      ];
      grp.add(part(caps, matCut, 'moverCaps'));
    }
    return grp;
  };
  const moverW = makeMover(false);
  const moverC = makeMover(true);
  wholeG.add(moverW);
  cutG.add(moverC);

  // ═════════════ 화살표와 표시 ═════════════
  const arrows: Arrow[] = [];
  const reg = (a: Arrow): Arrow => {
    arrows.push(a);
    g.add(a.grp);
    return a;
  };
  const curArrow = reg(makeArrow(arrYellow, 'currentArrow'));
  const forceArrow = reg(makeArrow(arrOrange, 'massForceArrow'));
  const velArrow = reg(makeArrow(arrGreen, 'massVelArrow'));
  const forceArrow2 = reg(makeArrow(arrOrange, 'massForceArrow2'));
  const coilForceL = reg(makeArrow(arrTeal, 'coilForceL'));
  const coilForceR = reg(makeArrow(arrTeal, 'coilForceR'));
  const fieldArrows: Arrow[] = [];
  for (const [x, up] of [[-0.57, false], [-0.43, false], [0.43, true], [0.57, true]] as [number, boolean][]) {
    const a = reg(makeArrow(arrGreen, `fieldArrow_${x}`, 0.009, 0.026, 0.07));
    putArrow(a, x, up ? 0.31 : 0.57, 0.02, 'y', up ? 1 : -1, 0.26);
    fieldArrows.push(a);
  }

  // 전류 표시(2단계): 노란 고리 안에 ⊙(+z) 또는 ⊗(−z)
  const marks: { grp: THREE.Group; dot: THREE.Mesh; cross: THREE.Group }[] = [];
  for (const sx of [-1, 1]) {
    const grp = named(new THREE.Group(), sx < 0 ? 'currentMarkL' : 'currentMarkR');
    grp.position.set(sx * 0.5, 0.4, 0.012);
    const ring = mesh(new THREE.TorusGeometry(0.07, 0.01, 8, 32), arrYellow);
    const dot = mesh(new THREE.CircleGeometry(0.022, 20), arrYellow);
    const cross = new THREE.Group();
    for (const ang of [Math.PI / 4, -Math.PI / 4]) {
      const bar = mesh(new THREE.BoxGeometry(0.09, 0.012, 0.004), arrYellow);
      bar.rotation.z = ang;
      cross.add(bar);
    }
    for (const m of [ring, dot, ...cross.children as THREE.Mesh[]]) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 9;
    }
    grp.add(ring, dot, cross);
    grp.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(grp, { kind: 'arrow' });
    g.add(grp);
    marks.push({ grp, dot, cross });
  }

  // ═════════════ 3단계: 떨림 그래프 ═════════════
  const GZ = -1.09; // 판의 앞면
  const gbox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): K.Box => [x0, x1, y0, y1, z0, z1];
  graphG.add(named(mesh(boxGeo(-1.5, 1.5, 0.18, 2.6, -1.15, GZ), paint(0xf4f7f9)), 'graphBoard'));
  {
    const L = K.GRAPH;
    const z0 = GZ;
    const z1 = GZ + 0.003;
    const axes: K.Box[] = [
      gbox(L.xMin, L.xMax, L.y0 - 0.006, L.y0 + 0.006, z0, z1),
      gbox(L.xMin - 0.006, L.xMin + 0.006, L.y0 + 0.006, L.yMax, z0, z1)
    ];
    for (const p of [60, 80, 100, 120, 140]) axes.push(gbox(K.graphX(p) - 0.005, K.graphX(p) + 0.005, L.y0 - 0.04, L.y0 - 0.006, z0, z1));
    graphG.add(flat(part(axes, paint(0x5b6b76, { roughness: 0.6 }), 'graphAxes')));
    const gl = part([gbox(-0.007, 0.007, L.y0 + 0.006, L.yMax, z0, z1)], paint(GREEN, { roughness: 0.6 }), 'graphGreen');
    gl.castShadow = false;
    gl.receiveShadow = false;
    graphG.add(markAnchor(gl, [0, (L.y0 + L.yMax) / 2, (z0 + z1) / 2]));
    // 곡선: 41 점을 이은 폭 0.022 의 띠(두께 0.002)
    const pts = K.graphCurve();
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[Math.max(0, k - 1)]!;
      const b = pts[Math.min(pts.length - 1, k + 1)]!;
      let tx = b[0] - a[0];
      let ty = b[1] - a[1];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      left.push([pts[k]![0] - ty * 0.011, pts[k]![1] + tx * 0.011]);
      right.push([pts[k]![0] + ty * 0.011, pts[k]![1] - tx * 0.011]);
    }
    const outline = [...left, ...right.reverse()];
    const sh = new THREE.Shape();
    outline.forEach(([x, y], k) => (k === 0 ? sh.moveTo(x, y) : sh.lineTo(x, y)));
    sh.closePath();
    const cg = extrude(sh, 0.002, 0, 2);
    cg.translate(0, 0, z1 + 0.001);
    graphG.add(flat(named(mesh(cg, paint(S_BLUE, { roughness: 0.6 })), 'graphCurve')));
  }
  const dotGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.008, 24);
  dotGeo.rotateX(Math.PI / 2);
  const graphDot = named(mesh(dotGeo, paint(0xe03a2e, { roughness: 0.5 })), 'graphDot');
  graphDot.castShadow = false;
  graphG.add(markAnchor(graphDot, [0, 0, 0]));
  const barGeo = boxGeo(-0.006, 0.006, 0, 1, GZ + 0.005, GZ + 0.007);
  const graphBar = flat(named(mesh(barGeo, paint(0xe03a2e, { roughness: 0.5 })), 'graphBar'));
  graphG.add(graphBar);

  // ═════════════ 이름표 ═════════════
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const labRoot = named(new THREE.Group(), 'tags');
  g.add(labRoot);
  interface Lab {
    lg: THREE.Group;
    st: number;
    vis?: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, vis?: () => boolean): THREE.Group => {
    const lg = named(new THREE.Group(), `label${st}_${text}`);
    lg.scale.setScalar(k);
    lg.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    labRoot.add(lg);
    labs.push({ lg, st, vis });
    return lg;
  };

  const cur = K.newState();
  const ctl = { p: 100 };
  let tm = 0;
  let stage = 0;
  let manual = false;
  const showI = (): boolean => Math.abs(cur.i) >= K.ARROW_MIN;
  const nv = (): number => Math.abs(cur.v) / (K.A0 * K.W0);
  const showV = (): boolean => nv() >= K.ARROW_MIN;
  const isPress = (): boolean => K.pressing(cur.c);

  // 0단계
  const l0Case = addLab(0, '휴대폰 몸통', 0.95, 'phoneCase');
  const l0Screen = addLab(0, '휴대폰 화면', 0.95, 'phoneScreen');
  const l0Sponge = addLab(0, '푹신한 스펀지', 0.95, 'spongePad');
  const l0Press = addLab(0, '누르는 힘', 0.95, null, isPress);
  l0Case.position.set(-0.95, 1.05, -0.75);
  l0Screen.position.set(0.95, 1.05, -0.75);
  l0Sponge.position.set(-0.75, 0.22, 1.2);
  l0Press.position.set(0.3, 1.42, 0);
  // 1단계
  const l1Mass = addLab(1, '자석 추', 1.05, 'massBlock');
  const l1SpL = addLab(1, '왼쪽 용수철', 1.05, 'springLEnd');
  const l1SpR = addLab(1, '오른쪽 용수철', 1.05, 'springREnd');
  const l1Rod = addLab(1, '안내 막대', 1.05, 'guideRodFront');
  const l1Coil = addLab(1, '코일', 1.05, 'coil');
  const l1Case = addLab(1, '케이스', 1.05, 'caseBox');
  const l1Cur = addLab(1, '전류 방향', 1.05, null, showI);
  const l1Force = addLab(1, '추가 받는 힘', 0.95, null, showI);
  const l1Vel = addLab(1, '추의 빠르기', 0.95, null, showV);
  l1SpL.position.set(-1.62, 1.95, 0);
  l1SpR.position.set(1.42, 1.72, 0);
  l1Rod.position.set(1.4, 0.55, 0.95);
  l1Coil.position.set(1.0, 0.1, 1.25);
  l1Case.position.set(-1.35, 0.1, 1.25);
  l1Cur.position.set(-0.15, 0.22, 1.05); // 노란 화살표(코일 앞쪽 변) 바로 아래
  // 2단계
  const l2NL = addLab(2, 'N극', 0.62, null);
  const l2SL = addLab(2, 'S극', 0.62, null);
  const l2SR = addLab(2, 'S극', 0.62, null);
  const l2NR = addLab(2, 'N극', 0.62, null);
  const l2Mass = addLab(2, '자석 추', 0.75, 'massBlockCut');
  const l2CoilL = addLab(2, '코일 왼쪽 변', 0.7, 'coilCutL');
  const l2CoilR = addLab(2, '코일 오른쪽 변', 0.7, 'coilCutR');
  const l2Field = addLab(2, '자석의 자기장', 0.7, null);
  const l2Force = addLab(2, '추가 받는 힘', 0.75, null, showI);
  const l2CoilF = addLab(2, '코일이 받는 힘', 0.55, null, showI);
  l2CoilL.position.set(-1.1, 0.4, 0.1);
  l2CoilR.position.set(1.14, 0.4, 0.1);
  l2Field.position.set(0, 0.14, 0.05);
  l2CoilF.position.set(0, 0.4, 0.05);
  // 3단계
  const l3Mass = addLab(3, '자석 추', 1.05, 'massBlock');
  const l3Coil = addLab(3, '코일', 1.05, 'coil');
  const l3Cur = addLab(3, '전류 방향', 1.05, null, showI);
  const l3Force = addLab(3, '추가 받는 힘', 0.95, null, showI);
  const l3Vel = addLab(3, '추의 빠르기', 0.95, null, showV);
  const l3Amp = addLab(3, '떨림의 크기', 1.0, null);
  const l3Best = addLab(3, '가장 크게 떨리는 빠르기', 1.0, 'graphGreen');
  const l3Now = addLab(3, '지금 빠르기', 1.0, 'graphDot');
  l3Coil.position.set(1.0, 0.12, 1.1);
  l3Cur.position.set(-0.15, 0.2, 1.0);
  l3Amp.position.set(-1.05, 2.45, -1.05);
  l3Best.position.set(0, 2.72, -1.05);

  // ───────────── 장면 ─────────────
  // 0~2단계에서 조작 값을 바꾸면 추의 자리가 건너뛰므로, 이전 자리에서 새 자리로 짧게(약 0.15초) 이어 준다
  let offX = 0;
  const apply = (): void => {
    if (stage <= 2) {
      K.stateP(ctl.p, tm, cur);
      cur.x += offX;
    } else K.tune(ctl.p, tm, cur);
    const x = cur.x;
    const i = cur.i;
    const ai = Math.abs(i);
    const dirI = i > 0 ? 1 : -1;
    moverW.position.x = x;
    moverC.position.x = x;
    for (const a of arrows) a.grp.visible = false;
    pressArrow.grp.visible = false;
    for (const m of marks) m.grp.visible = false;
    graphDot.visible = false;
    graphBar.visible = false;

    if (stage === 0) {
      const dx = -K.PHONE_K * x;
      phone.position.x = dx;
      sponge.matrix.set(1, dx / SPH, 0, 0, 0, 1, 0, 0.18, 0, 0, 1, 0, 0, 0, 0, 1);
      sponge.matrixWorldNeedsUpdate = true;
      const pr = isPress();
      pressArrow.grp.visible = pr;
      if (pr) putArrow(pressArrow, 0.3, 1.2, 0, 'y', -1, 0.39);
    } else {
      springL.set(K.SPRING0 + x);
      springR.set(K.SPRING0 - x);
    }

    if (stage === 1 || stage === 3) {
      if (showI()) {
        const L = K.ARROW_K * ai;
        curArrow.grp.visible = true;
        // i > 0 이면 −x, i < 0 이면 +x. 가운데가 x 0 에 오도록 시작점을 길이의 반만큼 옮긴다
        putArrow(curArrow, i > 0 ? L / 2 : -L / 2, 0.53, 0.66, 'x', -dirI, L);
        forceArrow.grp.visible = true;
        putArrow(forceArrow, x, 1.07, 0.56, 'x', dirI, K.ARROW_K * ai);
      }
      if (showV()) {
        velArrow.grp.visible = true;
        putArrow(velArrow, x, 1.28, 0.3, 'x', cur.v > 0 ? 1 : -1, K.ARROW_K * nv());
      }
    }
    if (stage === 1) {
      l1Mass.position.set(x - 0.7, 1.62, -0.5);
      l1Force.position.set(x - 0.1, 0.86, 0.62);
      l1Vel.position.set(x + 0.5, 1.62, 0.3); // 초록 화살표(윗면 z 0.30) 바로 위
    }
    if (stage === 2) {
      for (const a of fieldArrows) a.grp.visible = true;
      for (const m of marks) m.grp.visible = true;
      const leftCross = i > K.ARROW_MIN; // 왼쪽 ⊗, 오른쪽 ⊙
      const leftDot = i < -K.ARROW_MIN;
      marks[0]!.cross.visible = leftCross;
      marks[0]!.dot.visible = leftDot;
      marks[1]!.cross.visible = leftDot;
      marks[1]!.dot.visible = leftCross;
      if (showI()) {
        forceArrow2.grp.visible = true;
        putArrow(forceArrow2, x, 1.07, 0.03, 'x', dirI, K.ARROW_K * ai);
        const cd = -dirI; // 코일은 반작용: 추와 반대쪽
        coilForceL.grp.visible = true;
        coilForceR.grp.visible = true;
        putArrow(coilForceL, -0.5 + cd * 0.075, 0.4, 0.03, 'x', cd, 0.275 * ai);
        putArrow(coilForceR, 0.5 + cd * 0.075, 0.4, 0.03, 'x', cd, 0.275 * ai);
      }
      l2NL.position.set(x - 0.5, 0.645, 0.02);
      l2SL.position.set(x - 0.5, 0.775, 0.02);
      l2SR.position.set(x + 0.5, 0.645, 0.02);
      l2NR.position.set(x + 0.5, 0.775, 0.02);
      l2Mass.position.set(x - 0.75, 1.38, 0);
      l2Force.position.set(x + 0.45, 1.38, 0.03);
    }
    if (stage === 3) {
      const X = K.graphX(ctl.p);
      const Y = K.graphY(ctl.p);
      graphDot.visible = true;
      graphDot.position.set(X, Y, GZ + 0.005 + 0.004);
      graphBar.visible = true;
      graphBar.position.set(X, K.GRAPH.y0, 0);
      graphBar.scale.y = Math.max(0.001, Y - 0.05 - K.GRAPH.y0);
      l3Mass.position.set(x - 0.95, 1.5, 0.6);
      l3Force.position.set(x - 0.1, 0.8, 0.62);
      l3Vel.position.set(x + 0.5, 1.62, 0.3); // 초록 화살표 바로 위
      l3Now.position.set(X < 0.8 ? X + 0.5 : X - 0.2, Y > 2.2 ? Y - 0.2 : Y + 0.2, -1.0);
    }
    for (const l of labs) l.lg.visible = l.st === stage && (l.vis ? l.vis() : true);
  };

  /** 조작 값을 바꾼다. 0~2단계에서는 지금 보이는 추의 자리에서 새 자리로 이어지게 차이를 남긴다 */
  const changeP = (p: number): void => {
    if (p === ctl.p) {
      apply();
      return;
    }
    if (stage <= 2) {
      const shown = K.stateP(ctl.p, tm, cur).x + offX;
      ctl.p = p;
      offX = shown - K.stateP(p, tm, cur).x;
    } else ctl.p = p;
    apply();
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(n)));
    offX = 0; // 단계를 바꾸면 그 단계의 식으로 바로 간다(조작 값은 이어진다)
    lookG.visible = stage === 0;
    commonG.visible = stage >= 1;
    wholeG.visible = stage === 1 || stage === 3;
    cutG.visible = stage === 2;
    graphG.visible = stage === 3;
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const r = Math.round;
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage <= 2) {
      out.push({ label: '지금 하는 일', value: K.doing(cur.c) });
      out.push({ label: '떨림의 크기(일정해졌을 때의 크기 = 100%)', value: `${r(100 * K.ampRatio(cur.x, cur.v))}%` });
      if (stage >= 1) out.push({ label: '전류 방향(위에서 볼 때)', value: Math.abs(cur.i) < K.ARROW_MIN ? '흐르지 않음' : cur.i > 0 ? '시계 방향' : '시계 반대 방향' });
      if (manual) {
        out.push({ label: '전류 방향을 바꾸는 빠르기', value: `${ctl.p}%` });
        if (ctl.p !== 100) out.push({ label: '조작', value: '가장 크게 떨리는 빠르기(100%)에서 벗어나면 켜도 덜 커지고, 제동도 덜 잘 들어요.' });
      }
    } else {
      const p = ctl.p;
      out.push({ label: '전류 방향을 바꾸는 빠르기', value: `${p}%` });
      out.push({ label: '가장 크게 떨리는 빠르기가 1초에 175번이라면', value: `1초에 ${r(1.75 * p)}번` });
      out.push({ label: '떨림의 크기', value: `${r((100 * K.tuneA(p)) / K.A0)}%` });
      out.push({ label: '추의 위치가 힘보다 늦은 정도', value: `한 번 떨리는 시간의 ${r((K.tunePhi(p) / (2 * Math.PI)) * 100)}%` });
    }
    const principle = [
      '휴대폰 속의 추가 좌우로 떨면, 휴대폰은 추와 반대쪽으로 조금씩 움직여요. 끄기만 하면 용수철에 남은 에너지 때문에 한동안 더 떨려요.',
      '힘이 추가 움직이는 쪽을 향하면 떨림이 커져요. 움직이는 반대쪽으로 힘을 주면 남은 떨림이 빨리 줄어요. 그네를 가는 쪽으로 밀 때와 막을 때를 생각해 보세요.',
      '전류가 흐르는 코일과 자석은 서로 힘을 주고받아요. 코일 양쪽 변은 전류와 자기장이 모두 반대라서 같은 쪽으로 힘을 받아요. 추는 그 반대쪽으로 힘을 받아요.',
      '100%에서는 추가 움직이는 쪽과 힘의 방향이 늘 같아요. 힘은 추의 위치보다 한 번 떨리는 시간의 1/4만큼 앞서요. 더 느리거나 빠르면 힘이 움직임을 막는 때도 생겨서 작게 떨려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '떨림을 크게 과장하고, 1초에 175번 떠는 것을 1초에 한 번으로 175배 느리게 보여 줘요. 크기와 빠르기는 제품마다 달라요.' });
    if (stage === 0) out.push({ label: '메모', value: '휴대폰은 길이보다 두께를 약 2배로 그렸어요. 누를 때 조금 내려가는 움직임은 생략했어요.' });
    else out.push({ label: '메모', value: '모터는 「겉모습」 단계보다 약 9배로 크게 그렸어요. 실제로는 얇은 판 용수철을 많이 써요. 길이가 바뀌는 것이 보이게 감은 용수철과 안내 막대로 바꾸고, 덮개·앞벽·전선을 생략했어요. 케이스는 멈춰 있다고 보았어요.' });
    if (stage === 3) out.push({ label: '메모', value: '오래 켜서 일정해진 떨림이에요. 실제 모터는 가장 잘 떨리는 빠르기에서 조금만 벗어나도 떨림이 더 많이 줄어요.' });
    return out;
  };

  const views = [
    { pos: [1.5, 2.9, 3.7] as [number, number, number], target: [0, 0.42, 0.02] as [number, number, number] },
    { pos: [0.75, 3.55, 5.3] as [number, number, number], target: [0.02, 0.72, 0.02] as [number, number, number] },
    { pos: [0.22, 1.18, 4.1] as [number, number, number], target: [0, 0.76, 0] as [number, number, number] },
    { pos: [0.58, 3.2, 5.95] as [number, number, number], target: [0, 1.16, -0.15] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '화면을 누르면 짧게 떨려요. 첫 번째는 반대로 힘을 주어 멈추고, 두 번째는 전류만 끊어요.', view: views[0]! },
      { id: 'inside', label: '속 보기', hint: '주황과 초록 화살표를 견주어 보세요. 커질 때는 같은 쪽, 제동할 때는 서로 반대쪽이에요.', view: views[1]! },
      { id: 'force', label: '힘의 방향', hint: '전류의 방향이 바뀌면 힘도 바뀌어요. 코일과 추는 서로 반대쪽으로 같은 크기의 힘을 받아요.', view: views[2]! },
      { id: 'tune', label: '빠르기 맞추기', hint: '전류의 방향을 바꾸는 빠르기를 움직여 보세요. 초록 선에서 추가 가장 크게 떨려요.', view: views[3]! }
    ],
    setStage,
    controls: [{ id: 'drive', label: '전류 방향을 바꾸는 빠르기(가장 크게 떨리는 빠르기 = 100)', min: 60, max: 140, step: 5, value: 100, unit: '%' }],
    presets: [
      { label: '느리게', values: { drive: 60 } },
      { label: '딱 맞게', values: { drive: 100 } },
      { label: '빠르게', values: { drive: 140 } }
    ],
    // controlStage 없음: 전류 방향을 바꾸는 빠르기는 4단계 모두에서 쓰인다(0~2단계는 켜기·제동·끄기 차례에, 3단계는 일정해진 떨림에)
    setControl(id: string, value: number): void {
      if (id !== 'drive' || !Number.isFinite(value)) return;
      manual = true;
      changeP(Math.max(60, Math.min(140, value)));
    },
    resetControls(): void {
      manual = false;
      changeP(100);
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      if (offX !== 0) {
        offX *= Math.exp(-dt * 20);
        if (Math.abs(offX) < 1e-4) offX = 0;
      }
      apply();
    },
    view: views[0]!,
    dispose(): void {
      labRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
