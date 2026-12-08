// 100 정육면체 맞추기 퍼즐 — 가운데 조각 6, 모서리 조각 12, 귀퉁이 조각 8과 속의 십자 축. 한 층이 돌 때 발이 둥근 홈을 따라 미끄러지고, 윗층이 어긋나면 오른쪽 층이 막힌다.
// 설계표 docs/modern100-sheets/100.md · 식과 조각 자르기는 kit/k100.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 14 초).
// 좌표: 0·1단계 `cube` 그룹은 세계 (0,1.65,0), 크기 1.35 — 조각·화살표·경계 상자의 좌표는 이 그룹의 로컬 좌표이고 이름표는 세계 좌표다.
//       2단계 `threePieces` 와 3단계 `hooks` 의 두 그림도 각자 그룹(크기 1.60·1.90)의 로컬 좌표를 쓴다.
// 조각 메시는 늘 중심 0, 회전(방향 행렬 Q)만 바뀐다. 모서리·귀퉁이·가운데 조각의 몸·목·발은 세 원형을 한 번 만들어 26개가 함께 쓴다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { extrude, merge, mesh, roundedRect, shapeFrom, tint, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k100';
import { coilSpring } from '../kit/spring';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const HAND = 0x7a4fd0;
const PULL = 0x7a4fd0;
const RED = 0xe03a2e;
const GREEN = 0x2fae5a;
const CUBE_Y = 1.65;
const CUBE_S = 1.35;
/** 로컬 → 세계(0·1단계 cube) */
const L = (x: number, y: number, z: number): [number, number, number] => [CUBE_S * x, CUBE_Y + CUBE_S * y, CUBE_S * z];

/** 새 여섯 색(위 청록, 아래 분홍, 앞 주황, 뒤 남색, 오른쪽 노랑, 왼쪽 연보라) — 널리 알려진 배치를 따르지 않는다 */
const FACE_COLOR: Record<string, number> = {
  '0+': 0xf2c230,
  '0-': 0xb9a5d6,
  '1+': 0x22b8a6,
  '1-': 0xe57ba6,
  '2+': 0xf08c1e,
  '2-': 0x2b4c8c
};

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 막대 r .014, 원뿔 r .040·길이 .080. 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const hl = 0.08;
  const sl = Math.max(0.01, len - hl);
  const sg = new THREE.CylinderGeometry(0.014, 0.014, sl, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.04, hl, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - hl / 2, 0, 0);
  for (const gg of [sg, hg]) {
    const m = mesh(gg, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 위치·방향을 잡는 껍데기(화살표는 +x) */
function holder(parent: THREE.Object3D, arrow: THREE.Group, name: string): THREE.Group {
  const h = new THREE.Group();
  h.name = name;
  h.add(arrow);
  parent.add(h);
  return h;
}

export default function buildD100(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.7, 2.7));

  // ───────────── 재질 ─────────────
  const matPiece = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
  const matSticker = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0 });
  const matPost = plastic(0x60798a, { grain: false });
  const matCore = plastic(0xb6c2ca, { grain: false });
  const matBoard = plastic(0x536b79, { grain: false });
  const matSecGreen = plastic(0x2fae5a, { grain: false });
  const matSecBlue = plastic(0x2f7fd8, { grain: false });
  const matSecOrange = plastic(0xd97828, { grain: false });
  const matScrew = paint(0xf2c230, { roughness: 0.5, metalness: 0 });
  const matDot = glow(RED, 1);
  matDot.depthTest = false;
  matDot.depthWrite = false;

  // ───────────── 보이지 않는 이름표 점(작은 삼각형) ─────────────
  const tipGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
  const tipMat = new THREE.MeshBasicMaterial({ visible: false });
  const makeTip = (name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh => {
    const m = named(new THREE.Mesh(tipGeo, tipMat), name);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // ───────────── 세 원형(몸·목·발)과 조각 26개 ─────────────
  const protoGeo: Record<K.PieceKind, THREE.BufferGeometry> = {} as Record<K.PieceKind, THREE.BufferGeometry>;
  for (const kind of ['center', 'edge', 'corner'] as const) {
    const p = K.buildProto(kind);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p.pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(p.nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(p.col, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((p.pos.length / 3) * 2), 2));
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    protoGeo[kind] = geo;
  }

  // 겉에 붙은 색 판: 한 변 .460, 모서리 반지름 .045, 두께 .004, .750~.754 의 각 바깥면
  const stickerTmpl = extrude(roundedRect(-0.23, -0.23, 0.23, 0.23, 0.045), 0.004, 0, 6);
  const stickerCenter = (K.SS + K.GAP + K.W) / 2;
  const stickerGeoOf = (home: K.P3): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (let a = 0; a < 3; a++) {
      const sign = home[a]!;
      if (sign === 0) continue;
      const geo = stickerTmpl.clone();
      if (a === 2) {
        if (sign < 0) geo.rotateY(Math.PI);
      } else if (a === 0) geo.rotateY(sign * 0.5 * Math.PI);
      else geo.rotateX(-sign * 0.5 * Math.PI);
      const c: K.P3 = [0, 0, 0];
      c[a] = sign * (K.W + 0.002);
      for (let j = 0; j < 3; j++) if (j !== a) c[j] = home[j] === 0 ? 0 : home[j]! * stickerCenter;
      geo.translate(c[0], c[1], c[2]);
      parts.push(tint(geo, FACE_COLOR[`${a}${sign > 0 ? '+' : '-'}`]!));
    }
    return merge(parts);
  };
  const stickerGeos: THREE.BufferGeometry[] = K.HOMES.map((h) => stickerGeoOf(h));

  const cube = new THREE.Group();
  cube.name = 'cube';
  cube.position.set(0, CUBE_Y, 0);
  cube.scale.setScalar(CUBE_S);
  g.add(cube);

  const pieceG: THREE.Group[] = [];
  const rotMat = new THREE.Matrix4();
  K.HOMES.forEach((h, i) => {
    const kind = K.kindOf(h);
    const grp = new THREE.Group();
    grp.name = `piece_${h.join(',')}`;
    const body = named(mesh(protoGeo[kind], matPiece), `pieceBody_${i}`);
    // 원형을 home 으로 보내는 정수 회전(첫 행렬). 음수 scale 은 쓰지 않는다
    const M = K.ROT24[K.findRot(K.PROTO_HOME[kind], h)]!;
    rotMat.set(M[0]!, M[1]!, M[2]!, 0, M[3]!, M[4]!, M[5]!, 0, M[6]!, M[7]!, M[8]!, 0, 0, 0, 0, 1);
    body.quaternion.setFromRotationMatrix(rotMat);
    const st = named(mesh(stickerGeos[i]!, matSticker), `pieceSticker_${i}`);
    st.castShadow = false;
    grp.add(body, st);
    cube.add(grp);
    pieceG.push(grp);
  });
  const pieceOf = (x: number, y: number, z: number): THREE.Group => pieceG[K.homeIndex(x, y, z)]!;
  /** 1단계에서 처음부터 끝까지 숨기는 다섯 조각(이름으로 정해 계속 숨긴다) */
  const HIDDEN1 = [K.homeIndex(1, 1, 1), K.homeIndex(0, 1, 1), K.homeIndex(1, 1, 0), K.homeIndex(1, 0, 1), K.homeIndex(-1, 1, 1)];

  // 가운데 십자 축: 공 r .130 + 여섯 방향 원기둥 r .055(.10 ~ .395). 어떤 층의 회전에도 움직이지 않는다
  {
    const parts: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.13, 32, 20)];
    for (const ax of ['x', 'y', 'z'] as const) {
      parts.push(cylGeo(ax, 0.055, 0.1, 0.395, 0, 0, 24));
      parts.push(cylGeo(ax, 0.055, -0.395, -0.1, 0, 0, 24));
    }
    cube.add(named(mesh(merge(parts), matCore), 'core'));
  }
  const coreMesh = cube.getObjectByName('core') as THREE.Mesh;

  // 받침: 세계 x·z ±.24, y .18 ~ .6321 (아래 가운데 색 판 y .6321 에 닿는다). 아래층은 돌리지 않는다
  const post = named(mesh(boxGeo(-0.24, 0.24, 0.18, 0.6321, -0.24, 0.24), matPost), 'puzzlePost');
  g.add(post);

  // ───────────── 0·1단계 이름표 점 ─────────────
  const tipFace = makeTip('tipFaceCenter', pieceOf(0, 0, 1), 0, 0, 0.755);
  const tipEdge = makeTip('tipEdge', pieceOf(-1, 0, 1), -0.5, 0, 0.755);
  const tipCorner = makeTip('tipCorner', pieceOf(-1, -1, 1), -0.5, -0.5, 0.755);
  const tipCore = makeTip('tipCore', coreMesh, 0.2, 0.057, 0.012);
  const tipStem = makeTip('tipStem', pieceOf(0, 1, 0), 0.04, 0.402, 0.129);
  const tipEdgeFoot = makeTip('tipEdgeFoot', pieceOf(1, 0, -1), 0.28, 0.129, -0.32);
  const tipCornerFoot = makeTip('tipCornerFoot', pieceOf(1, -1, 1), 0.22, -0.131, 0.34);

  // ───────────── 방향 행렬·사원수(시작과 끝의 26개 상태를 미리 저장) ─────────────
  const seq0 = K.buildSeq(K.SEQ0);
  const seq1 = K.buildSeq(K.SEQ1);
  const quats0 = seq0.states.map((s) => K.stateQuats(s));
  const quats1 = seq1.states.map((s) => K.stateQuats(s));
  const maskR0 = K.layerMask(seq0.states[0]!, 0);
  const tmpQ = new Float64Array(4);
  const setQ = (i: number, q: ArrayLike<number>, o: number): void => {
    pieceG[i]!.quaternion.set(q[o]!, q[o + 1]!, q[o + 2]!, q[o + 3]!);
  };

  // ───────────── 손으로 돌리는 힘(보라) ─────────────
  // id: 0 U+ · 1 U− · 2 R+ · 3 R− · 4 F+ · 5 F−. 층과 함께 돌리지 않고 손이 미는 자리에 둔다
  const ARROW_START: K.P3[] = [
    [-0.14, 0.5, 0.8],
    [0.14, 0.5, 0.8],
    [0.5, 0.14, 0.8],
    [0.5, -0.14, 0.8],
    [0.8, -0.14, 0.5],
    [0.8, 0.14, 0.5]
  ];
  const ARROW_ROT = [0, Math.PI, -Math.PI / 2, Math.PI / 2, Math.PI / 2, -Math.PI / 2];
  const ARROW_NAME = ['turnForceUp', 'turnForceUm', 'turnForceRp', 'turnForceRm', 'turnForceFp', 'turnForceFm'];
  const turnArrows: THREE.Group[] = ARROW_START.map((s, i) => {
    const h = holder(cube, makeArrow(0.28, HAND, ARROW_NAME[i]!), `${ARROW_NAME[i]}H`);
    h.position.set(s[0], s[1], s[2]);
    h.rotation.z = ARROW_ROT[i]!;
    h.visible = false;
    return h;
  });
  /** 힘 이름표의 자리(cube 로컬): 단계 0 / 1 의 U·R·F */
  // 설계표의 자리보다 화살표 끝 바로 옆으로 당겼다(설계표 값은 화살표에서 멀어 보였다)
  const FORCE_TAG0: K.P3[] = [[0.0, 0.64, 0.86], [0.5, -0.27, 0.86], [0.98, 0.36, 0.6]];
  const FORCE_TAG1: K.P3[] = [[0.0, 0.66, 0.86], [0.5, -0.27, 0.86], [0.98, 0.36, 0.6]];
  const FORCE_TAG_RM: K.P3 = [0.5, 0.27, 0.86];
  const arrowOfMove = (stage: number, m: number): number => (stage === 0 ? [0, 2, 4, 5, 3, 1][m]! : [0, 2, 3, 1][m]!);
  const AXIS_TAG = [1, 0, 2]; // 축 번호(0 x · 1 y · 2 z) → FORCE_TAG 의 위치: U(y) 0, R(x) 1, F(z) 2
  const axisSlot = (axis: number): number => AXIS_TAG[axis]!;

  // ───────────── 0단계 조작: 오른쪽 층의 경계(빨강/초록 선) ─────────────
  const matBoundary = glow(RED, 1);
  matBoundary.depthTest = false;
  matBoundary.depthWrite = false;
  const boundary = named(mesh(boxGeo(-0.01, 0.01, -0.004, 0.004, -0.5, 0.5), matBoundary), 'rightLayerBoundary');
  boundary.castShadow = false;
  boundary.receiveShadow = false;
  boundary.renderOrder = 7;
  boundary.layers.set(1);
  boundary.userData.noAO = true;
  setMM(boundary, { kind: 'flow' });
  cube.add(boundary);
  const tipBoundary = makeTip('tipBoundary', g, 0, 0, 0);

  // ───────────── 2단계: 조각 세 가지 ─────────────
  const three = new THREE.Group();
  three.name = 'threePieces';
  g.add(three);
  const threeOuter: THREE.Group[] = [];
  const matStand = plastic(0x60798a, { grain: false });
  const THREE_DEF: { kind: K.PieceKind; home: K.P3; x: number }[] = [
    { kind: 'center', home: [0, 1, 0], x: -1.4 },
    { kind: 'edge', home: [1, 1, 0], x: 0 },
    { kind: 'corner', home: [1, 1, 1], x: 1.4 }
  ];
  const threeInner: THREE.Group[] = [];
  for (const d of THREE_DEF) {
    const outer = new THREE.Group();
    outer.name = `threeOuter_${d.kind}`;
    outer.position.set(d.x, 0.25, 0);
    outer.scale.setScalar(1.6);
    const inner = new THREE.Group();
    inner.name = `threeInner_${d.kind}`;
    const dir = v3(d.home[0], d.home[1], d.home[2]).normalize();
    inner.quaternion.setFromUnitVectors(dir, v3(0, 1, 0));
    const idx = K.homeIndex(d.home[0], d.home[1], d.home[2]);
    const body = named(mesh(protoGeo[d.kind], matPiece), `threeBody_${d.kind}`);
    const st = named(mesh(stickerGeos[idx]!, matSticker), `threeSticker_${d.kind}`);
    st.castShadow = false;
    inner.add(body, st);
    outer.add(inner);
    three.add(outer);
    threeOuter.push(outer);
    threeInner.push(inner);
    // 작은 원기둥 받침: 월드 r .064, y .18 ~ .8868 (발의 안쪽 구면에 닿는다). 따로 멈춰 있고 조각만 흔들린다
    three.add(named(mesh(cylGeo('y', 0.064, 0.18, 0.8868, d.x, 0, 32), matStand), `standPost_${d.kind}`));
  }
  const tip2Face = makeTip('tip2Face', threeInner[0]!, 0, 0.66, 0.248);
  const tip2Edge = makeTip('tip2Edge', threeInner[1]!, 0.55, 0.55, 0.248);
  const tip2Corner = makeTip('tip2Corner', threeInner[2]!, 0.62, 0.62, 0.755);
  const tip2Stem = makeTip('tip2Stem', threeInner[0]!, 0, 0.42, 0.128);
  const tip2EdgeFoot = makeTip('tip2EdgeFoot', threeInner[1]!, 0.32, 0.32, 0.128);
  const tip2CornerFoot = makeTip('tip2CornerFoot', threeInner[2]!, 0.16, 0.16, 0.4995);

  // ───────────── 3단계: 걸리는 까닭(두 잘린 면) ─────────────
  const hooks = new THREE.Group();
  hooks.name = 'hooks';
  g.add(hooks);
  hooks.add(named(mesh(boxGeo(-2.18, 2.18, 0.18, 3.0, -0.365, -0.304), matBoard), 'sectionBoard'));
  const SEC_S = 1.9;
  const secMesh = (outlines: V2[][], mat: THREE.Material, name: string): THREE.Mesh => {
    const geos = outlines.map((o) => {
      const geo = extrude(shapeFrom(o), 0.16, 0, 4);
      geo.translate(0, 0, -0.08);
      return geo;
    });
    const m = named(mesh(geos.length === 1 ? geos[0]! : merge(geos), mat), name);
    return m;
  };
  interface Fig {
    grp: THREE.Group;
    z: number;
    delta: number;
    pulled: THREE.Mesh;
    dots: THREE.Mesh[];
    pull: THREE.Group;
    pullH: THREE.Group;
  }
  const makeFig = (name: string, x: number, z: number, pulledMat: THREE.Material): Fig => {
    const grp = new THREE.Group();
    grp.name = name;
    grp.position.set(x, 1.1, 0);
    grp.scale.setScalar(SEC_S);
    hooks.add(grp);
    const pulled = secMesh([K.pulledOutline(z)], pulledMat, `${name}Pulled`);
    grp.add(pulled);
    const delta = K.secDelta(z);
    // 닿는 점: 움직이고 난 뒤의 발 점 (.2380, √(B²−.238²)) 과 x·y 를 바꾼 점
    const { B } = K.secDims(z);
    const qy = Math.sqrt(B * B - K.SEC.b * K.SEC.b);
    const dots: THREE.Mesh[] = [];
    for (const [px, py] of [[K.SEC.b, qy], [qy, K.SEC.b]] as const) {
      const m = named(new THREE.Mesh(new THREE.SphereGeometry(0.016, 16, 12), matDot), `${name}Dot`);
      m.position.set(px, py, 0.004);
      m.renderOrder = 8;
      m.layers.set(1);
      m.userData.noAO = true;
      m.castShadow = false;
      m.visible = false;
      grp.add(m);
      dots.push(m);
    }
    const pull = makeArrow(0.24, PULL, `${name}PullForce`);
    const pullH = holder(grp, pull, `${name}PullForceH`);
    pullH.rotation.z = Math.PI / 4;
    pullH.visible = false;
    return { grp, z, delta, pulled, dots, pull, pullH };
  };
  const figL = makeFig('sectionLeft', -1.575, 0, matSecBlue);
  const figR = makeFig('sectionRight', 0.625, 0.3, matSecOrange);
  // 왼쪽: 위·오른쪽 가운데 조각(초록, y .70 에서 자르고 나사 홈), 십자 축(회색), 나사(노랑), 용수철
  {
    const half = K.holeHalfOutline(0);
    const upper = [half, K.mirrorX(half), K.coverOutline()];
    figL.grp.add(secMesh(upper, matSecGreen, 'sectionLeftTop'));
    figL.grp.add(secMesh(upper.map((o) => K.swapXY(o)), matSecGreen, 'sectionLeftRight'));
    figL.grp.add(secMesh([K.coreOutline()], matCore, 'sectionLeftCore'));
    const screwParts = (axis: 'x' | 'y'): THREE.BufferGeometry =>
      merge([cylGeo(axis, 0.03, 0.3, 0.63, 0, 0, 24), cylGeo(axis, 0.075, 0.63, 0.67, 0, 0, 32)]);
    figL.grp.add(named(mesh(screwParts('y'), matScrew), 'hookScrewY'));
    figL.grp.add(named(mesh(screwParts('x'), matScrew), 'hookScrewX'));
    const sy = coilSpring('hookSpringY', 4, 0.06, 0.008, 0x35ae77);
    sy.set(0.13);
    sy.group.position.set(0, 0.5, 0);
    sy.group.rotation.z = Math.PI / 2;
    figL.grp.add(sy.group);
    const sx = coilSpring('hookSpringX', 4, 0.06, 0.008, 0x35ae77);
    sx.set(0.13);
    sx.group.position.set(0.5, 0, 0);
    figL.grp.add(sx.group);
  }
  // 오른쪽: 잡아 주는 위·오른쪽 모서리 조각(파랑), 십자 축 다리 하나의 잘린 면(회색 원)
  {
    const hold = K.holdOutline(0.3);
    figR.grp.add(secMesh([hold], matSecBlue, 'sectionRightTop'));
    figR.grp.add(secMesh([K.swapXY(hold)], matSecBlue, 'sectionRightRight'));
    figR.grp.add(secMesh([K.circleOutline(0.055)], matCore, 'sectionRightCore'));
  }
  const springXEnd = figL.grp.getObjectByName('hookSpringXEnd')!;
  const tip3Top = makeTip('tip3Top', figL.grp, -0.18, 0.69, 0.002);
  const tip3Core = makeTip('tip3Core', figL.grp, 0, 0, 0.002);
  const tip3Screw = makeTip('tip3Screw', figL.grp.getObjectByName('hookScrewY')!, 0, 0.46, 0.031);
  const tip3Hold = makeTip('tip3Hold', figR.grp, 0, 0.7, 0.002);

  // ───────────── 이름표(세계 좌표) ─────────────
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    scale: number;
    target?: THREE.Object3D;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '면 가운데 조각', pos: [-1.55, 2.55, 1.0], scale: 0.72, target: tipFace },
    { stage: 0, text: '모서리 조각', pos: [-1.75, 1.8, 1.0], scale: 0.72, target: tipEdge },
    { stage: 0, text: '귀퉁이 조각', pos: [-1.6, 1.02, 1.0], scale: 0.72, target: tipCorner },
    { stage: 0, text: '손으로 돌리는 힘', pos: [0, 0, 0], scale: 0.6 },
    { stage: 0, text: '오른쪽 층의 경계', pos: [0.9, 3.22, -0.2], scale: 0.6, target: tipBoundary },
    { stage: 1, text: '가운데 십자 축', pos: [1.62, 2.35, 0.3], scale: 0.6, target: tipCore },
    { stage: 1, text: '가운데 조각의 기둥', pos: [-1.15, 3.05, 0.4], scale: 0.6, target: tipStem },
    { stage: 1, text: '모서리 조각의 발', pos: [1.3, 2.88, 0], scale: 0.6, target: tipEdgeFoot },
    { stage: 1, text: '귀퉁이 조각의 발', pos: [-1.35, 0.78, 1.0], scale: 0.6, target: tipCornerFoot },
    { stage: 1, text: '손으로 돌리는 힘', pos: [0, 0, 0], scale: 0.5 },
    { stage: 1, text: '오른쪽 층의 경계', pos: [0.9, 3.22, -0.2], scale: 0.55, target: tipBoundary },
    { stage: 2, text: '면 가운데 조각', pos: [-1.4, 1.75, 0], scale: 0.68, target: tip2Face },
    { stage: 2, text: '모서리 조각', pos: [0, 2.22, 0], scale: 0.68, target: tip2Edge },
    { stage: 2, text: '귀퉁이 조각', pos: [1.4, 2.62, 0], scale: 0.68, target: tip2Corner },
    { stage: 2, text: '안쪽 기둥', pos: [-1.45, 0.5, 0.5], scale: 0.62, target: tip2Stem },
    { stage: 2, text: '모서리 조각의 발', pos: [-0.15, 0.5, 0.5], scale: 0.62, target: tip2EdgeFoot },
    { stage: 2, text: '귀퉁이 조각의 발', pos: [1.4, 0.5, 0.5], scale: 0.62, target: tip2CornerFoot },
    { stage: 3, text: '면 가운데 조각', pos: [-1.6, 2.84, 0.05], scale: 0.55, target: tip3Top },
    { stage: 3, text: '십자 축', pos: [-1.0, 0.36, 0.05], scale: 0.55, target: tip3Core },
    { stage: 3, text: '나사', pos: [-1.85, 0.62, 0.1], scale: 0.55, target: tip3Screw },
    { stage: 3, text: '용수철', pos: [-0.4, 0.62, 0.1], scale: 0.55, target: springXEnd },
    { stage: 3, text: '모서리 조각', pos: [0, 0, 0.1], scale: 0.46 },
    { stage: 3, text: '귀퉁이 조각', pos: [0, 0, 0.1], scale: 0.46 },
    { stage: 3, text: '모서리 조각', pos: [0.62, 2.84, 0.05], scale: 0.55, target: tip3Hold },
    // 화살표 끝(왼쪽 세계 (−.34,2.33), 오른쪽 (1.86,2.33)) 바로 위
    { stage: 3, text: '밖으로 당기는 힘', pos: [-0.34, 2.5, 0.1], scale: 0.5 },
    { stage: 3, text: '밖으로 당기는 힘', pos: [1.7, 2.5, 0.1], scale: 0.5 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const tagWraps: THREE.Group[] = [];
  // 힘 이름표와 몸 위에 얹는 이름표는 지시선이 없다: 대상을 부품이 하나도 없는 빈 그룹으로 정해 자동 고르기가 선을 긋지 못하게 한다
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.stage}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    w.add(leaderTo(sp, d.target ?? noLeader));
    w.position.set(...d.pos);
    w.scale.set(d.scale, d.scale, 1);
    tagRoot.add(w);
    tagWraps.push(w);
  }
  const tagIdx = (stage: number, text: string, nth = 0): THREE.Group => {
    let k = 0;
    for (let i = 0; i < TAGS.length; i++) {
      if (TAGS[i]!.stage === stage && TAGS[i]!.text === text) {
        if (k === nth) return tagWraps[i]!;
        k++;
      }
    }
    throw new Error(`no tag ${text}`);
  };
  const tgForce0 = tagIdx(0, '손으로 돌리는 힘');
  const tgBoundary = tagIdx(0, '오른쪽 층의 경계');
  const tgBoundary1 = tagIdx(1, '오른쪽 층의 경계');
  const tgStem = tagIdx(1, '가운데 조각의 기둥');
  const tgEdgeFoot1 = tagIdx(1, '모서리 조각의 발');
  const tgForce1 = tagIdx(1, '손으로 돌리는 힘');
  const tgPulledL = tagIdx(3, '모서리 조각', 0);
  const tgPulledR = tagIdx(3, '귀퉁이 조각');
  const tgPullForceL = tagIdx(3, '밖으로 당기는 힘', 0);
  const tgPullForceR = tagIdx(3, '밖으로 당기는 힘', 1);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let top = K.TOP_INIT;
  let cNow = 0;
  const ma: K.MoveAt = { m: -1, base: 0, u: 0, el: -1 };
  let bz: K.V2 = [0, 0];
  let bzTop = -1;
  const SQ = Math.SQRT1_2;

  // 자동↔조작 전환: 현재 시계로 0.45초에 걸쳐 두 자세(조각마다 사원수)를 섞는다(wb 0 = 자동, 1 = 조작)
  const BLEND = 0.6;
  let wb = 0;
  let dead = false;
  let pumping = false;
  const nowS = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  let wbT = nowS();
  const smooth = (x: number): number => x * x * (3 - 2 * x);
  const stepWb = (): void => {
    const t = nowS();
    const d = Math.min(0.1, Math.max(0, t - wbT));
    wbT = t;
    const tg = manual ? 1 : 0;
    if (wb < tg) wb = Math.min(tg, wb + d / BLEND);
    else if (wb > tg) wb = Math.max(tg, wb - d / BLEND);
  };
  const qAuto = new Float64Array(K.NP * 4);
  const qMan = new Float64Array(K.NP * 4);
  const qTr = new Float64Array(K.NP * 4);
  const CAND0 = [0, 1, 5, 6];
  const CAND1 = [0, 1, 3, 4];
  /** 전환 자세: ① 자동 차례를 가장 가까운 「윗층만 돈 쉬는 상태」까지 되감거나 감고 ② 윗층을 조작 각으로 한 층째 돌리고 ③ 오른쪽 층의 β 를 올린다.
   *  모두 실제 층의 회전이라 조각이 서로 파고들지 않는다. wb 구간: ① 0~0.4 ② 0.4~0.75 ③ 0.75~1(조작 자세 쪽에서 β) */
  const transPose = (): void => {
    const Q = stage === 0 ? quats0 : quats1;
    const S = stage === 0 ? seq0 : seq1;
    const n = stage === 0 ? 6 : 4;
    const cand = stage === 0 ? CAND0 : CAND1;
    const chi = ma.base + (ma.m >= 0 ? ma.u : 0);
    let chiT = cand[0]!;
    for (const cc of cand) if (Math.abs(cc - chi) < Math.abs(chiT - chi)) chiT = cc;
    if (wb < 0.4) {
      const x = chi + (chiT - chi) * smooth(wb / 0.4);
      const i0 = Math.min(n, Math.max(0, Math.floor(x + 1e-9)));
      const u = x - i0;
      const base = Q[i0]!;
      if (i0 >= n || u < 1e-9) for (let k = 0; k < K.NP * 4; k++) qTr[k] = base[k]!;
      else {
        const mv = S.moves[i0]!;
        const mask = S.masks[i0]!;
        for (let i = 0; i < K.NP; i++) {
          if (mask[i] === 1) {
            K.rotLeft(mv.axis, mv.sign * (Math.PI / 2) * u, base, i * 4, tmpQ, 0);
            for (let k = 0; k < 4; k++) qTr[i * 4 + k] = tmpQ[k]!;
          } else for (let k = 0; k < 4; k++) qTr[i * 4 + k] = base[i * 4 + k]!;
        }
      }
    } else {
      const base = Q[chiT]!;
      const up = stage === 0 ? chiT === 1 || chiT === 5 : chiT === 1 || chiT === 3;
      const a = (top - (up ? 90 : 0)) * smooth(Math.min(1, (wb - 0.4) / 0.35));
      const maskU = seq0.masks[0]!;
      for (let i = 0; i < K.NP; i++) {
        if (maskU[i] === 1) {
          K.rotLeft(1, a * DEG, base, i * 4, tmpQ, 0);
          for (let k = 0; k < 4; k++) qTr[i * 4 + k] = tmpQ[k]!;
        } else for (let k = 0; k < 4; k++) qTr[i * 4 + k] = base[i * 4 + k]!;
      }
    }
  };
  const kick = (): void => {
    if (pumping || dead || typeof requestAnimationFrame !== 'function') return;
    pumping = true;
    requestAnimationFrame(() => {
      pumping = false;
      if (dead) return;
      apply();
      if (wb !== (manual ? 1 : 0)) kick();
    });
  };

  const setStageVis = (): void => {
    const s = stage;
    cube.visible = s <= 1;
    post.visible = s <= 1;
    three.visible = s === 2;
    hooks.visible = s === 3;
    for (let i = 0; i < K.NP; i++) pieceG[i]!.visible = true;
    if (s === 1) for (const i of HIDDEN1) pieceG[i]!.visible = false;
    for (let i = 0; i < TAGS.length; i++) tagWraps[i]!.visible = TAGS[i]!.stage === s;
  };

  const placeForceTag = (wrap: THREE.Group, slot: K.P3): void => {
    const p = L(slot[0], slot[1], slot[2]);
    wrap.position.set(p[0], p[1], p[2]);
  };

  const apply = (): void => {
    const c = K.mod(tm, K.T);
    cNow = c;
    stepWb();
    const ws = smooth(wb);
    // 0·1단계는 같은 조작 자세를 쓴다(1단계는 다섯 조각만 숨김). 2·3단계에는 윗층이 없어 값을 쓰지 않는다
    const useManual = ws >= 0.5 && stage <= 1;
    if (stage <= 1) {
      // 모든 조각의 방향: 쉬는 동안은 미리 저장한 상태, 움직이는 층은 축 회전 × 시작 상태
      let activeArrow = -1;
      let forceAxis = 0;
      let aArrow = -1;
      let aAxis = 0;
      let mArrow = -1;
      if (ws > 0) {
        const w = K.mod(tm, 5);
        const aligned = K.isAligned(top);
        const th = top * DEG;
        const q0 = quats0[0]!;
        if (aligned) {
          const base = top === 90 ? quats0[1]! : q0;
          const maskR = top === 90 ? seq0.masks[1]! : maskR0;
          // 전환의 마지막 구간에서 β 를 0 → 1 로 올린다(윗층이 맞춰진 뒤에 오른쪽 층이 돈다)
          const beta = K.betaOf(top, w) * (wb >= 1 ? 1 : smooth(Math.max(0, (wb - 0.75) / 0.25)));
          for (let i = 0; i < K.NP; i++) {
            if (maskR[i] === 1 && Math.abs(beta) > 1e-12) {
              K.rotLeft(0, beta, base, i * 4, tmpQ, 0);
              for (let k = 0; k < 4; k++) qMan[i * 4 + k] = tmpQ[k]!;
            } else for (let k = 0; k < 4; k++) qMan[i * 4 + k] = base[i * 4 + k]!;
          }
        } else {
          const maskU = seq0.masks[0]!;
          for (let i = 0; i < K.NP; i++) {
            if (maskU[i] === 1) {
              K.rotLeft(1, th, q0, i * 4, tmpQ, 0);
              for (let k = 0; k < 4; k++) qMan[i * 4 + k] = tmpQ[k]!;
            } else for (let k = 0; k < 4; k++) qMan[i * 4 + k] = q0[i * 4 + k]!;
          }
        }
        // 힘: R 의 화살표를 w .8~2.2 에, 맞춰진 조합에서는 w 3.0~4.4 에 거꾸로
        if (w >= 0.8 && w <= 2.2) {
          // 어긋난 각이 45°보다 작으면 앞쪽을 위로 밀 때(R−), 그 밖에는 아래로 밀 때(R+) 바로 걸린다
          mArrow = !aligned && top < 45 ? 3 : 2;
        } else if (aligned && w >= 3.0 && w <= 4.4) {
          mArrow = 3;
        }
      }
      if (ws < 1) {
        const Q = stage === 0 ? quats0 : quats1;
        const S = stage === 0 ? seq0 : seq1;
        K.moveAt(stage, c, ma);
        const base = Q[ma.base]!;
        const mv = ma.m >= 0 ? S.moves[ma.m]! : null;
        const mask = ma.m >= 0 ? S.masks[ma.m]! : null;
        for (let i = 0; i < K.NP; i++) {
          if (mv !== null && mask![i] === 1) {
            K.rotLeft(mv.axis, mv.sign * (Math.PI / 2) * ma.u, base, i * 4, tmpQ, 0);
            for (let k = 0; k < 4; k++) qAuto[i * 4 + k] = tmpQ[k]!;
          } else for (let k = 0; k < 4; k++) qAuto[i * 4 + k] = base[i * 4 + k]!;
        }
        if (mv !== null) {
          aArrow = arrowOfMove(stage, ma.m);
          aAxis = mv.axis;
        }
      }
      if (ws <= 0) for (let i = 0; i < K.NP; i++) setQ(i, qAuto, i * 4);
      else if (ws >= 1) for (let i = 0; i < K.NP; i++) setQ(i, qMan, i * 4);
      else if (wb >= 0.75) for (let i = 0; i < K.NP; i++) setQ(i, qMan, i * 4);
      else {
        transPose();
        for (let i = 0; i < K.NP; i++) setQ(i, qTr, i * 4);
      }
      if (useManual) {
        activeArrow = mArrow;
        forceAxis = 0;
      } else {
        activeArrow = aArrow;
        forceAxis = aAxis;
      }
      for (let i = 0; i < turnArrows.length; i++) turnArrows[i]!.visible = i === activeArrow;
      const slotTab = stage === 0 ? FORCE_TAG0 : FORCE_TAG1;
      const fw = stage === 0 ? tgForce0 : tgForce1;
      fw.visible = activeArrow >= 0 && (stage === 0 || stage === 1);
      // 위로 미는 오른쪽 층의 화살표(3)는 이름표도 화살표 끝(위쪽)에 둔다
      if (activeArrow >= 0) placeForceTag(fw, activeArrow === 3 ? FORCE_TAG_RM : slotTab[axisSlot(forceAxis)]!);
      // 경계 선과 이름표(조작 중 0단계만)
      const showB = useManual;
      boundary.visible = showB;
      tgBoundary.visible = showB && stage === 0;
      tgBoundary1.visible = showB && stage === 1;
      // 경계 선의 길이와 중심은 조작 값(5° 간격)이 바뀔 때만 다시 구한다. 이름표 점은 처음부터 선 위에 둔다
      if (bzTop !== top) {
        bz = K.boundaryZ(top);
        bzTop = top;
      }
      const zc = (bz[0] + bz[1]) / 2;
      tipBoundary.position.set(K.SS * CUBE_S, CUBE_Y + CUBE_S * 0.771, CUBE_S * zc);
      if (showB) {
        boundary.position.set(K.SS, 0.766, zc);
        boundary.scale.set(1, 1, bz[1] - bz[0]);
        matBoundary.color.setHex(K.isAligned(top) ? GREEN : RED);
        matBoundary.emissive.setHex(K.isAligned(top) ? GREEN : RED);
      }
      // 1단계: 시간에 따라 보이는 이름표
      if (stage === 1) {
        tgStem.visible = c < 5.6 || c > 8.4;
        tgEdgeFoot1.visible = c > 1.8 && c < 12.2;
      }
    } else if (stage === 2) {
      const a = 25 * DEG * Math.sin((2 * Math.PI * tm) / K.T);
      for (const o of threeOuter) o.rotation.y = a;
    } else {
      for (const f of [figL, figR]) {
        const d = K.pullAt(c, f.delta);
        f.pulled.position.set(d * SQ, d * SQ, 0);
        const done = d >= f.delta * (1 - 1e-9);
        for (const m of f.dots) m.visible = done;
        f.pullH.position.set(0.46 + d * SQ, 0.46 + d * SQ, 0.06);
        f.pullH.visible = c >= 1.2 && c <= 9.3;
      }
      const dL = K.pullAt(c, figL.delta);
      const dR = K.pullAt(c, figR.delta);
      // 몸 위에 얹는 이름표(화살표와 겹치지 않게 설계표의 (.56,.56) 보다 아래쪽, d 를 더한 자리)
      tgPulledL.position.set(figL.grp.position.x + SEC_S * (0.5 + dL * SQ), figL.grp.position.y + SEC_S * (0.4 + dL * SQ), 0.1);
      tgPulledR.position.set(figR.grp.position.x + SEC_S * (0.5 + dR * SQ), figR.grp.position.y + SEC_S * (0.4 + dR * SQ), 0.1);
      const on = c >= 1.2 && c <= 9.3;
      tgPullForceL.visible = on;
      tgPullForceR.visible = on;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    setStageVis();
    // 힘·경계 같은 시간에 따라 보이는 것은 apply 가 다시 정한다
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const c = cNow;
    const useManual = manual && stage <= 1;
    if (manual && stage >= 2) {
      out.push({ label: '조작', value: '이 단계에는 윗층이 없어서 윗층의 각은 쓰이지 않아요. “층 돌리기”·“속 보기”에서 쓰여요' });
    }
    if (useManual) {
      const aligned = K.isAligned(top);
      const w = K.mod(tm, 5);
      const moving = (w > 0.8 && w < 2.2) || (w > 3.0 && w < 4.4);
      if (stage === 1) out.push({ label: '보이지 않게 한 조각', value: '5개' });
      out.push({ label: '윗층의 각', value: `${top}°` });
      out.push({ label: '오른쪽 층의 경계', value: aligned ? '맞음' : '윗층 조각이 가로막음' });
      out.push({ label: '오른쪽 층', value: aligned ? (moving ? '돌아가는 중' : '돌 수 있음') : '막혀서 멈춤' });
    } else if (stage === 0) {
      K.moveAt(0, c, ma);
      out.push({ label: '겉에 보이는 조각', value: '26개(자리가 바뀌는 조각은 20개)' });
      out.push({ label: '지금 도는 층', value: ma.m >= 0 ? (['오른쪽 층', '윗층', '앞쪽 층'] as const)[K.SEQ0[ma.m]!.axis]! : '멈춤' });
      out.push({ label: '돌린 각', value: `${Math.round(90 * ma.u)}°` });
    } else if (stage === 1) {
      K.moveAt(1, c, ma);
      out.push({ label: '보이지 않게 한 조각', value: '5개' });
      out.push({ label: '지금 도는 층', value: ma.m >= 0 ? (['오른쪽 층', '윗층', '앞쪽 층'] as const)[K.SEQ1[ma.m]!.axis]! : '멈춤' });
      out.push({ label: '가운데 십자 축', value: '멈춤' });
    } else if (stage === 2) {
      out.push({ label: '가운데 조각의 자리', value: '축에서 벗어나지 않음' });
      out.push({ label: '모서리·귀퉁이 조각', value: '층과 함께 자리를 바꿈' });
    } else {
      out.push({
        label: '당기는 조각',
        value: c < 1.2 ? '아직 당기지 않음' : c < 2.4 ? '작은 틈만큼 움직이는 중' : c < 9.3 ? '발이 걸려 멈춤' : c < 10.7 ? '다시 들어가는 중' : '처음 자리'
      });
    }
    const principle = [
      '한 층의 여러 조각은 한 축 둘레로 함께 돌아요. 윗층이 어긋나면 한 조각이 오른쪽 층의 안팎에 걸쳐요. 그 조각은 함께 돌면서 동시에 남아 있을 수 없어서 오른쪽 층이 막혀요.',
      '안쪽의 발은 공 모양 껍질의 일부예요. 축 둘레로 돌 때 중심에서의 거리와 축 방향의 높이가 바뀌지 않아요. 그래서 발이 둥근 홈을 따라 미끄러져요.',
      '가운데 조각은 축에 달려 있고, 모서리 조각과 귀퉁이 조각은 따로 움직여요. 바깥의 몸보다 안쪽의 발이 옆 조각 밑으로 넓게 들어가 있어요.',
      '모서리의 발은 가운데 조각 밑에, 귀퉁이의 발은 모서리 조각 밑에 걸려요. 가운데 조각은 나사가 잡고, 용수철이 안쪽으로 밀어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '여섯 색의 자리와 안쪽 모양은 교재를 위해 새로 정했어요. 실제 퍼즐의 모양과 틈, 축의 고정 방법은 제품마다 달라요. 맞추는 풀이법은 보여 주지 않아요.' });
    const memo = [
      '이 모형은 모서리를 날카롭게 만들었어요. 화살표는 바로 걸리는 쪽을 보여요. 조금만 어긋났을 때 반대쪽으로 밀면 작은 틈만큼 움직인 뒤 걸려요. 실제 퍼즐은 작은 틈과 둥근 모서리 때문에 조금 어긋나도 돌 수 있어요. 막힌 층을 억지로 돌리지 않아요. 보라 화살표의 길이는 힘의 크기가 아니에요.',
      '다섯 조각을 설명하려고 숨겼어요. 실제로 여러 조각을 빼면 다른 조각도 풀릴 수 있어요. 숨긴 조각의 빈 자리도 층과 함께 돌아요. 가운데 조각 속의 나사와 용수철은 가려져 있어요.',
      '조각을 바깥쪽이 위를 향하게 세웠어요. 실제 퍼즐의 조각은 서로 다른 방향을 향해요. 초록은 가운데, 파랑은 모서리, 주황은 귀퉁이의 안쪽 부분이에요. 받침은 전시하려고 따로 만들었어요.',
      '왼쪽은 퍼즐의 가운데를, 오른쪽은 앞쪽을 잘랐어요. 두 그림은 서로 다른 자리예요. 여기에서는 조각의 종류마다 한 색을 썼어요. 작은 틈과 움직임을 4배로 크게 그렸어요. 가운데 조각은 나사로 단단히 고정됐다고 보았어요. 보라 화살표의 길이는 힘의 크기가 아니에요.'
    ];
    out.push({ label: '메모', value: memo[stage]! });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '층 돌리기', hint: '윗층을 중간까지 돌려 보세요. 조각이 오른쪽 층의 경계를 가로지르면 오른쪽 층은 돌 수 없어요.', view: { pos: [2.75, 3.35, 4.45], target: [0, 1.58, 0] } },
      { id: 'inside', label: '속 보기', hint: '숨긴 조각의 빈 자리도 함께 움직여요. 조각의 발과 멈춰 있는 십자 축을 비교해 보세요.', view: { pos: [2.4, 3.1, 4.05], target: [0, 1.59, 0] } },
      { id: 'pieces', label: '조각 세 가지', hint: '모양이 다른 세 조각의 안쪽을 비교해 보세요. 초록, 파랑, 주황 부분은 어디에 있나요?', view: { pos: [0, 1.75, 5.5], target: [0, 1.45, 0] } },
      { id: 'hooks', label: '걸리는 까닭', hint: '왼쪽은 모서리 조각, 오른쪽은 귀퉁이 조각이에요. 밖으로 당기면 발의 어디가 걸리는지 보세요.', view: { pos: [0, 1.75, 5.35], target: [0, 1.62, 0] } }
    ],
    setStage,
    controls: [{ id: 'top', label: '윗층 돌린 각(맞춰진 자세 = 0도 또는 90도)', min: 0, max: 90, step: 5, value: K.TOP_INIT, unit: '°' }],
    presets: [
      { label: '맞춤', values: { top: 0 } },
      { label: '조금 어긋남', values: { top: 5 } },
      { label: '중간', values: { top: 45 } },
      { label: '다음 자리', values: { top: 90 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'top') return;
      top = Math.max(0, Math.min(90, Math.round(v / 5) * 5));
      if (!manual) {
        wbT = nowS();
        if (tm === 0) wb = 1; // 시각 0 에서 정한 값(주소의 ctl 등 처음 상태)은 전환이 아니므로 바로 쓴다
      }
      manual = true;
      apply();
      kick();
    },
    resetControls(): void {
      if (manual) wbT = nowS();
      manual = false;
      apply();
      kick(); // top 은 되돌아가는 0.45초 동안 그대로 두어 자세가 튀지 않게 한다
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [2.75, 3.35, 4.45], target: [0, 1.58, 0] },
    dispose(): void {
      dead = true;
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
      for (const kind of ['center', 'edge', 'corner'] as const) protoGeo[kind].dispose();
      for (const sg of stickerGeos) sg.dispose();
      stickerTmpl.dispose();
      tipGeo.dispose();
    }
  };
}
