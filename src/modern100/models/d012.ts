// 012 지퍼 — 손잡이를 올리면 몸통의 옆벽이 두 줄을 모아 볼록한 머리가 맞은편 오목한 곳에 차례로 들어가고, 내리면 가운데 쐐기가 두 줄을 벌린다.
// 설계표 docs/modern100-sheets/012.md · 식과 외곽은 kit/k012.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 12 초).
// 이는 몸통 그룹에 넣지 않는다: 이는 재료의 호길이 s 에 붙어 있고, 몸통 자리 σ 에 따라 ℓ = s − σ 로 모이고 벌어진다.
// 음수 scale 은 쓰지 않는다. 오른쪽 이는 rotation.z = π − f 로 세운다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, markAnchor, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { circlePath, extrude, merge, mesh, roundedRect, shapeFrom, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k012';
import { boxGeo, cylGeo, named, permuteXYZtoZXY } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const Y0 = 0.2;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const PURPLE = 0x7a4fd0;
const CUT = 0xf2c79b;

/** 평면 외곽을 Z0 ~ Z1 로 압출 */
function extZ(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts), z1 - z0, 0, 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** +X 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다. 막대와 원뿔을 한 메시로 */
function makeArrow(len: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sl = Math.max(0.01, len - 0.09);
  const sg = new THREE.CylinderGeometry(0.018, 0.018, sl, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.045, 0.09, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - 0.045, 0, 0);
  const m = mesh(merge([sg, hg]), mat);
  m.castShadow = false;
  m.receiveShadow = false;
  m.renderOrder = 8;
  grp.add(m);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/**
 * 휘는 띠: 호길이 s −1.6 ~ 1.6 을 160 칸으로 나눈 직사각형 단면의 닫힌 띠. 네 긴 면과 양 끝에 정점을 따로 두어 모서리가 또렷하다.
 * update(σ) 가 정점과 법선을 고쳐 쓴다(미리 만든 버퍼).
 */
function makeRibbon(side: number, n0: number, n1: number, z0: number, z1: number, mat: THREE.Material, name: string): { mesh: THREE.Mesh; update: (sg: number) => void } {
  const NS = K.NSEG;
  const NV = NS + 1;
  const faceV = NV * 2;
  const total = 4 * faceV + 8;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const pt = K.newPathPt();
  const ds = (K.S_MAX - K.S_MIN) / NS;
  const setV = (i: number, x: number, y: number, z: number, nx: number, ny: number, nz: number): void => {
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    nor[i * 3] = nx;
    nor[i * 3 + 1] = ny;
    nor[i * 3 + 2] = nz;
  };
  const capBase = 4 * faceV;
  const fill = (sg: number): void => {
    for (let j = 0; j < NV; j++) {
      const s = K.S_MIN + j * ds;
      K.pathRel(side, s - sg, pt);
      const xa = pt.x + n0 * pt.nx;
      const ya = sg + pt.y + n0 * pt.ny;
      const xb = pt.x + n1 * pt.nx;
      const yb = sg + pt.y + n1 * pt.ny;
      const a = j * 2;
      // 면 0: 아래(Z0), 면 1: 안쪽(n1), 면 2: 위(Z1), 면 3: 바깥(n0)
      setV(0 * faceV + a, xa, ya, z0, 0, 0, -1);
      setV(0 * faceV + a + 1, xb, yb, z0, 0, 0, -1);
      setV(1 * faceV + a, xb, yb, z0, pt.nx, pt.ny, 0);
      setV(1 * faceV + a + 1, xb, yb, z1, pt.nx, pt.ny, 0);
      setV(2 * faceV + a, xb, yb, z1, 0, 0, 1);
      setV(2 * faceV + a + 1, xa, ya, z1, 0, 0, 1);
      setV(3 * faceV + a, xa, ya, z1, -pt.nx, -pt.ny, 0);
      setV(3 * faceV + a + 1, xa, ya, z0, -pt.nx, -pt.ny, 0);
      if (j === 0 || j === NS) {
        const b = capBase + (j === 0 ? 0 : 4);
        const sgn = j === 0 ? -1 : 1;
        setV(b, xa, ya, z0, sgn * pt.tx, sgn * pt.ty, 0);
        setV(b + 1, xb, yb, z0, sgn * pt.tx, sgn * pt.ty, 0);
        setV(b + 2, xb, yb, z1, sgn * pt.tx, sgn * pt.ty, 0);
        setV(b + 3, xa, ya, z1, sgn * pt.tx, sgn * pt.ty, 0);
      }
    }
  };
  fill(K.SIGMA_LO);
  // 인덱스: 면마다 첫 삼각형의 방향을 법선과 맞춰 본다(오른쪽 띠는 단면의 손잡이가 반대라 뒤집힌다)
  const idx: number[] = [];
  const faceTris = (list: number[][]): void => {
    const [a, b, c] = list[0]!;
    const ax = pos[b! * 3]! - pos[a! * 3]!;
    const ay = pos[b! * 3 + 1]! - pos[a! * 3 + 1]!;
    const az = pos[b! * 3 + 2]! - pos[a! * 3 + 2]!;
    const bx = pos[c! * 3]! - pos[a! * 3]!;
    const by = pos[c! * 3 + 1]! - pos[a! * 3 + 1]!;
    const bz = pos[c! * 3 + 2]! - pos[a! * 3 + 2]!;
    const cx = ay * bz - az * by;
    const cy = az * bx - ax * bz;
    const cz = ax * by - ay * bx;
    const dot = cx * nor[a! * 3]! + cy * nor[a! * 3 + 1]! + cz * nor[a! * 3 + 2]!;
    for (const t of list) {
      if (dot >= 0) idx.push(t[0]!, t[1]!, t[2]!);
      else idx.push(t[0]!, t[2]!, t[1]!);
    }
  };
  for (let f = 0; f < 4; f++) {
    const list: number[][] = [];
    for (let j = 0; j < NS; j++) {
      const a = f * faceV + j * 2;
      list.push([a, a + 1, a + 3], [a, a + 3, a + 2]);
    }
    faceTris(list);
  }
  for (const b of [capBase, capBase + 4]) faceTris([[b, b + 1, b + 2], [b, b + 2, b + 3]]);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3);
  const na = new THREE.BufferAttribute(nor, 3);
  geo.setAttribute('position', pa);
  geo.setAttribute('normal', na);
  geo.setIndex(idx);
  const m = named(mesh(geo, mat), name);
  m.frustumCulled = false;
  const update = (sg: number): void => {
    fill(sg);
    pa.needsUpdate = true;
    na.needsUpdate = true;
  };
  return { mesh: m, update };
}

export default function buildD012(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 3.7));

  // ───────────── 재질 ─────────────
  const matPlate = paint(0x7f9cae);
  const matBlue = paint(BLUE);
  const matOrange = paint(ORANGE);
  const matTape = paint(0xe9edf0);
  const matCloth = paint(0x27446b);
  const matClamp = paint(0x4f6678);
  const matBottom = paint(0x8f9ba6);
  const matTopPlate = paint(0xb8c2cb);
  const matWall = paint(0x4f6678);
  const matWedge = paint(0xf2b619);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matPull = paint(0x58626d);

  // ───────────── 판 ─────────────
  g.add(named(mesh(boxGeo(-1.9, 1.9, 0.18, 0.2, -1.74, 1.74), matPlate), 'zipMat'));

  const flat = new THREE.Group();
  flat.name = 'flat';
  flat.position.set(0, Y0, 0);
  flat.rotation.x = -Math.PI / 2;
  g.add(flat);

  // ───────────── 휘는 띠: 옷감 둘, 테이프 둘 ─────────────
  const clothL = makeRibbon(-1, -0.62, -0.32, 0, 0.15, matCloth, 'clothL');
  const clothR = makeRibbon(1, -0.62, -0.32, 0, 0.15, matCloth, 'clothR');
  const tapeL = makeRibbon(-1, -0.45, -0.06, 0.15, 0.17, matTape, 'tapeL');
  const tapeR = makeRibbon(1, -0.45, -0.06, 0.15, 0.17, matTape, 'tapeR');
  const ribbons = [clothL, clothR, tapeL, tapeR];
  for (const r of ribbons) flat.add(r.mesh);
  // 테이프 아래 끝은 늘 제자리라, 이름표 지시선이 닿는 작은 실제 천 조각을 얹는다
  flat.add(named(mesh(boxGeo(-0.6, -0.4, -1.44, -1.4, 0.171, 0.173), paint(0xe9edf0)), 'tapeEndL'));

  // 누름틀: 테이프만 위아래로 물고, 옷감은 양옆을 지난다. 단면(Y, Z)을 X ±0.45 로 압출해 한 메시로.
  // 위 끝은 설계표의 −1.47 이 아니라 −1.49: 첫 이의 머리(반지름 0.08)가 아래로 −1.48 까지 내려와 −1.47 이면 0.01 박힌다.
  {
    const prof: V2[] = [
      [-1.64, 0],
      [-1.49, 0],
      [-1.49, 0.15],
      [-1.61, 0.15],
      [-1.61, 0.17],
      [-1.49, 0.17],
      [-1.49, 0.3],
      [-1.64, 0.3]
    ];
    const cg = extrude(shapeFrom(prof), 0.9, 0, 2);
    permuteXYZtoZXY(cg);
    flat.add(named(mesh(cg, matClamp), 'endClamp'));
  }

  // ───────────── 이 스무 개(같은 지오메트리) ─────────────
  const toothGeo = (() => {
    const outline = K.toothOutline();
    const geo = extrude(shapeFrom(outline), K.TOOTH_Z, 0.006, 2);
    return geo;
  })();
  const teeth: { m: THREE.Mesh; side: number; s: number }[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < K.TEETH; i++) {
      const t = named(mesh(toothGeo, side < 0 ? matBlue : matOrange), `${side < 0 ? 'left' : 'right'}Tooth${i}`);
      t.position.z = K.TOOTH_Z;
      // 머리와 목의 앵커: 실제 메시의 자식 그룹
      const ha = markAnchor(named(new THREE.Group(), 'headAnchor'), [0, 0, 0]);
      ha.position.set(0.25, 0, 0.08);
      const na = markAnchor(named(new THREE.Group(), 'neckAnchor'), [0, 0, 0]);
      na.position.set(0.15, 0.047, 0.08);
      t.add(ha, na);
      flat.add(t);
      teeth.push({ m: t, side, s: K.toothS(side, i) });
    }
  }

  // ───────────── 몸통 ─────────────
  const slider = new THREE.Group();
  slider.name = 'slider';
  flat.add(slider);
  const outline = K.sliderOutline();
  const sliderBottom = named(mesh(extZ(outline, 0, 0.06), matBottom), 'sliderBottom');
  const sliderTop = named(mesh(extZ(outline, 0.26, 0.32), matTopPlate), 'sliderTop');
  const wallGeo = (side: number): THREE.BufferGeometry => merge([extZ(K.wallStrip(side), 0.055, 0.14), extZ(K.wallStrip(side), 0.18, 0.265)]);
  const leftWall = named(mesh(wallGeo(-1), matWall), 'leftWall');
  const rightWall = named(mesh(wallGeo(1), matWall), 'rightWall');
  const wedge = named(mesh(extZ(K.WEDGE, 0.055, 0.265), matWedge), 'wedge');
  const wallCut = named(mesh(merge([extZ(K.wallStrip(-1), 0.265, 0.269), extZ(K.wallStrip(1), 0.265, 0.269), extZ(K.WEDGE, 0.265, 0.269)]), matCut), 'wallCut');
  wallCut.castShadow = false;
  const pullBridge = named(
    mesh(merge([boxGeo(0.1, 0.14, 0.31, 0.39, 0.31, 0.47), boxGeo(-0.14, -0.1, 0.31, 0.39, 0.31, 0.47), cylGeo('x', 0.03, -0.105, 0.105, 0.35, 0.44, 24)]), matBottom),
    'pullBridge'
  );
  const pullTab = new THREE.Group();
  pullTab.name = 'pullTab';
  pullTab.position.set(0, 0.35, 0.44);
  {
    const ring = new THREE.Shape();
    ring.absarc(0, 0, 0.055, 0, Math.PI * 2, false);
    ring.holes.push(circlePath(0, 0, 0.032));
    const tube = extrude(ring, 0.17, 0, 24);
    tube.rotateY(Math.PI / 2);
    const plate = roundedRect(-0.09, 0.05, 0.09, 0.8, 0.03);
    plate.holes.push(circlePath(0, 0.66, 0.04));
    const pg = extrude(plate, 0.03, 0, 16);
    pullTab.add(named(mesh(merge([tube, pg]), matPull), 'pullPlate'));
  }
  slider.add(sliderBottom, sliderTop, leftWall, rightWall, wedge, wallCut, pullBridge, pullTab);

  // ───────────── 화살표 ─────────────
  const handPull = makeArrow(0.4, PURPLE, 'handPull');
  const wallPushL = makeArrow(0.16, GREEN, 'wallPushL');
  const wallPushR = makeArrow(0.16, GREEN, 'wallPushR');
  const wedgePushL = makeArrow(0.16, GREEN, 'wedgePushL');
  const wedgePushR = makeArrow(0.16, GREEN, 'wedgePushR');
  slider.add(handPull, wallPushL, wallPushR, wedgePushL, wedgePushR);
  {
    const p = K.pathRel(-1, 0.25);
    const q = K.offsetRel(-1, 0.25, -0.09);
    wallPushL.position.set(q[0], q[1], 0.28);
    wallPushL.rotation.z = K.toothRot(-1, p.f);
    const p2 = K.pathRel(1, 0.25);
    const q2 = K.offsetRel(1, 0.25, -0.09);
    wallPushR.position.set(q2[0], q2[1], 0.28);
    wallPushR.rotation.z = K.toothRot(1, p2.f);
    const w1 = K.offsetRel(-1, 0.64, 0.34);
    wedgePushL.position.set(w1[0], w1[1], 0.28);
    wedgePushL.rotation.z = K.toothRot(-1, K.PHI) + Math.PI; // −N 방향
    const w2 = K.offsetRel(1, 0.64, 0.34);
    wedgePushR.position.set(w2[0], w2[1], 0.28);
    wedgePushR.rotation.z = K.toothRot(1, K.PHI) + Math.PI;
  }

  // ───────────── 이름표(세계 좌표) ─────────────
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  interface Lab {
    lg: THREE.Group;
    stages: number[];
  }
  const labs: Lab[] = [];
  const addLabel = (text: string, scale: number, target: string, stages: number[]): THREE.Group => {
    const lg = new THREE.Group();
    lg.name = `label_${text}`;
    lg.scale.setScalar(scale);
    lg.add(leaderTo(tag(text, v3(0, 0, 0)), target));
    tagRoot.add(lg);
    labs.push({ lg, stages });
    return lg;
  };
  const lbHandle = addLabel('손잡이', 0.6, 'pullPlate', [0]);
  const lbBody = addLabel('손잡이 몸통', 0.6, 'sliderTop', [0]);
  const lbLeft = addLabel('왼쪽 이', 0.6, 'leftTooth0', [0, 1]);
  const lbRight = addLabel('오른쪽 이', 0.6, 'rightTooth0', [0, 1]);
  const lbTape = addLabel('천 테이프', 0.6, 'tapeEndL', [0, 1]);
  // 쐐기·옆벽 이름표는 1·2단계가 같은 것을 쓴다(단계마다 자리와 크기만 다르다. 지시선은 단계가 바뀔 때 새로 만들어진다)
  const lbWedge = addLabel('가운데 쐐기', 0.6, 'wedge', [1, 2]);
  const lbWall = addLabel('옆벽', 0.6, 'rightWall', [1, 2]);
  // 2단계의 머리·목 이름표: 지시선이 대상 이 하나에 묶이므로 몸통 자리 구간(셋)마다 한 쌍을 만들고 지금 구간의 쌍만 보인다
  const lbHead: THREE.Group[] = [];
  const lbNeck: THREE.Group[] = [];
  for (let gi = 0; gi < 3; gi++) {
    lbHead.push(addLabel('볼록한 머리', 0.4, `leftTooth${K.LABEL_K[gi]}`, [2]));
    lbNeck.push(addLabel('오목한 곳', 0.4, `rightTooth${K.LABEL_K[gi]}`, [2]));
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const D = K.newDrive();
  let lastSigma = Number.NaN;
  const followPt: [number, number, number] = [0, 0, 0];
  const pt = K.newPathPt();

  const placeTeeth = (sg: number): void => {
    for (const t of teeth) {
      K.pathRel(t.side, t.s - sg, pt);
      t.m.position.x = pt.x;
      t.m.position.y = sg + pt.y;
      t.m.rotation.z = K.toothRot(t.side, pt.f);
    }
  };

  // 조작: 손잡이 자리(0 = 다 엶, 100 = 다 닫음). 몸통 자리 σ = −0.95 + 1.40·pos/100 로 같은 식·같은 부품을 움직인다.
  const POS0 = 0;
  let manual = false;
  let ctlPos = POS0;
  const PSI0 = K.newDrive().psi;
  let mPsi = PSI0;
  let mDir = 0;
  let mDirTimer = 0;
  let offS = 0;
  let offP = 0;
  const sigmaOfPos = (v: number): number => K.SIGMA_LO + (K.SIGMA_HI - K.SIGMA_LO) * (Math.max(0, Math.min(100, v)) / 100);
  const DTMP = K.newDrive();
  const apply = (): void => {
    K.drive(tm, D);
    if (manual) {
      D.sigma = sigmaOfPos(ctlPos);
      D.psi = mPsi;
      D.dir = mDir;
    } else if (offS !== 0 || offP !== 0) {
      D.sigma += offS;
      D.psi += offP;
    }
    const sg = D.sigma;
    if (sg !== lastSigma) {
      lastSigma = sg;
      for (const r of ribbons) r.update(sg);
      placeTeeth(sg);
    }
    slider.position.y = sg;
    pullTab.rotation.x = D.psi;
    // 화살표
    const dir = D.dir;
    const inner = stage >= 1;
    handPull.visible = dir !== 0;
    if (dir !== 0) {
      if (inner) handPull.position.set(0, 0.76, 0.3);
      else handPull.position.set(0, 0.35 + 0.5 * Math.cos(D.psi), 0.49 + 0.5 * Math.sin(D.psi));
      handPull.rotation.z = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    wallPushL.visible = wallPushR.visible = inner && dir > 0;
    wedgePushL.visible = wedgePushR.visible = inner && dir < 0;

    // 이름표
    const cp = Math.cos(D.psi);
    lbHandle.position.set(0.62, 0.95, -(sg + 0.35 + 0.5 * cp));
    lbBody.position.set(-1.15, 0.6, Math.min(-sg - 0.2, 0.55));
    lbLeft.position.set(-0.75, 0.5, 1.5);
    lbRight.position.set(0.75, 0.5, 1.5);
    lbTape.position.set(-1.35, 0.5, 1.05);
    if (stage === 2) {
      lbWedge.scale.setScalar(0.4);
      lbWedge.position.set(0, 0.75, -sg - 0.92);
      lbWall.scale.setScalar(0.4);
      lbWall.position.set(0.62, 0.62, -sg - 0.2);
    } else {
      lbWedge.scale.setScalar(0.6);
      lbWedge.position.set(0, 0.6, -sg - 1.16);
      lbWall.scale.setScalar(0.6);
      lbWall.position.set(1.0, 0.5, -sg - 0.1);
    }
    const gNow = K.labelGroup(sg);
    for (let gi = 0; gi < 3; gi++) {
      const [lo, hi] = K.labelRange(gi);
      const sc = Math.max(lo, Math.min(hi, sg));
      lbHead[gi]!.position.set(0.62, 0.62, -sc + 0.04);
      // 오목한 곳: 대상 이의 파인 목 바로 위(파인 곳은 바깥에서 보이지 않아, 이름표를 그 위에 두어야 지시선이 목에 닿는다)
      const sL = -1.4 + K.PITCH * K.LABEL_K[gi]!;
      lbNeck[gi]!.position.set(0.05, 0.5, -(sL + 0.03));
      const on = stage === 2 && gi === gNow;
      lbHead[gi]!.visible = on;
      lbNeck[gi]!.visible = on;
    }
    followPt[2] = -sg;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    sliderTop.visible = pullBridge.visible = pullTab.visible = stage === 0;
    wallCut.visible = stage >= 1;
    for (const l of labs) l.lg.visible = l.stages.includes(stage);
    apply();
  };
  setStage(0);

  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const sg = D.sigma;
    if (manual) out.push({ label: '손잡이 자리', value: `${Math.round(ctlPos)}% (아래 끝 0%, 위 끝 100%)` });
    const now = D.dir > 0 ? '잠그는 중' : D.dir < 0 ? '여는 중' : manual ? '손잡이를 멈춰 둠' : sg > 0 ? '잠긴 뒤 잠깐 멈춤' : '열린 뒤 잠깐 멈춤';
    out.push({ label: '지금', value: now });
    out.push({ label: '손잡이가 간 칸', value: `${((sg + 0.95) / K.PITCH).toFixed(1)}칸` });
    out.push({ label: '두 줄이 어긋난 거리', value: '이 반 칸' });
    const principle = D.dir > 0
      ? '두 옆벽이 이의 뒤쪽을 안으로 모아요. 볼록한 머리가 맞은편의 오목한 곳에 차례로 들어가요.'
      : D.dir < 0
        ? '가운데 쐐기가 양쪽 머리를 바깥으로 밀어요. 그래서 위에 있는 이부터 차례로 빠져요.'
        : '왼쪽 이와 오른쪽 이가 반 칸씩 어긋나 있어 맞은편 이 사이에 들어갈 수 있어요.';
    out.push({ label: '원리', value: principle });
    out.push({ label: '메모', value: '이 한 칸을 2.8mm로 정하고, 1 단위를 약 1cm로 키웠어요. 이의 수도 줄였어요. 여기서는 볼록한 머리와 오목한 목이 잘 보이는 플라스틱 이를 골랐어요.' });
    out.push({ label: '메모', value: '금속 이와 코일로 된 이는 모양이 달라요. 움직임을 막는 잠금 핀은 뺐어요.' });
    out.push({ label: '메모', value: '휜 곳에 생기는 주름은 매끈하게 줄여 그렸어요. 「몸통 속」·「이가 맞물리는 곳」 단계에서는 몸통의 윗판과 손잡이를 떼어 냈어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 올리면 잠기고 내리면 열려요. 파란 이와 주황 이는 반 칸씩 어긋나 있어요.', view: { pos: [0, 4.25, 2.3], target: [0, 0.2, -0.1] } },
      { id: 'inside', label: '몸통 속', hint: '올릴 때는 옆벽이 두 줄을 모으고, 내릴 때는 노란 쐐기가 벌려요. 이는 위로 따라가지 않아요.', view: { pos: [0, 4.25, 2.3], target: [0, 0.2, -0.1] } },
      { id: 'mesh', label: '이가 맞물리는 곳', hint: '볼록한 머리가 맞은편의 오목한 곳으로 하나씩 들어가고, 하나씩 빠지는 것을 보세요.', view: { pos: [0, 2.62, 0.42], target: [0, 0.45, -0.3] } }
    ],
    setStage,
    controls: [{ id: 'pos', label: '손잡이 자리', min: 0, max: 100, step: 1, value: POS0, unit: '%' }],
    presets: [
      { label: '다 엶', values: { pos: 0 } },
      { label: '반쯤', values: { pos: 50 } },
      { label: '다 닫음', values: { pos: 100 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'pos') return;
      const v = Math.max(0, Math.min(100, value));
      if (!manual) {
        K.drive(tm, DTMP);
        // 처음 잡는 순간의 방향은 지금 자리에서 새 자리로 가는 쪽
        mDir = Math.sign(sigmaOfPos(v) - (DTMP.sigma + offS));
        mPsi = DTMP.psi + offP;
        manual = true;
        offS = 0;
        offP = 0;
        ctlPos = v;
      } else {
        mDir = Math.sign(v - ctlPos) || mDir;
        ctlPos = v;
      }
      mDirTimer = 0.5;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      K.drive(tm, DTMP);
      offS = sigmaOfPos(ctlPos) - DTMP.sigma;
      offP = mPsi - DTMP.psi;
      manual = false;
      ctlPos = POS0;
      mDir = 0;
      apply();
    },
    isManual: () => manual,
    followPoint(): readonly [number, number, number] | null {
      return stage === 2 ? followPt : null;
    },
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      if (manual) {
        mPsi += (PSI0 - mPsi) * (1 - Math.exp(-dt * 8));
        mDirTimer -= dt;
        if (mDirTimer <= 0) mDir = 0;
      } else if (offS !== 0 || offP !== 0) {
        const k = Math.exp(-dt * 6);
        offS *= k;
        offP *= k;
        if (Math.abs(offS) < 1e-4) offS = 0;
        if (Math.abs(offP) < 1e-4) offP = 0;
      }
      apply();
    },
    view: { pos: [0, 4.25, 2.3], target: [0, 0.2, -0.1] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
