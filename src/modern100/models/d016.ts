// 016 끼움 버클 — 밀어 넣으면 두 팔이 벽에 밀려 휘었다가 옆 창에서 펴져 걸리고, 당겨도 곧은 걸림면이 벽에 걸려 버티며, 양옆을 누르면 빠진다.
// 설계표 docs/modern100-sheets/016.md · 식과 상자 목록은 kit/k016.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 13 초, 조작 없음).
// 팔은 미리 만든 버퍼를 매 프레임 휨 δ 만큼 고쳐 쓰고 법선을 다시 계산한다(새 지오메트리를 만들지 않는다).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, markAnchor, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k016';
import { boxGeo, named } from '../kit/k001b';

const PURPLE = 0x7a4fd0;
const GREEN = 0x2fae5a;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** (x, z) 다각형을 y0~y1 로 압출한 판(입구 벽·자른 면 공용) */
function wallGeo(pts: readonly (readonly [number, number])[], y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts.map((p) => [p[0]!, p[1]!])), y1 - y0, 0, 2);
  g.rotateX(Math.PI / 2); // (x, y, z) → (x, −z, y): 압출 방향이 −y 로 감, 다각형은 xz 그대로
  g.translate(0, y1, 0);
  return g;
}

const part = (boxes: readonly K.Box[], mat: THREE.Material, name: string): THREE.Mesh =>
  named(mesh(merge(boxes.map((b) => boxGeo(b[0], b[1], b[2], b[3], b[4], b[5]))), mat), name);

/** +x 방향 화살표(막대 r 0.022, 원뿔 0.055·0.10). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sl = Math.max(0.01, len - 0.1);
  const sg = new THREE.CylinderGeometry(0.022, 0.022, sl, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.055, 0.1, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - 0.05, 0, 0);
  for (const g of [sg, hg]) {
    const m = mesh(g, mat);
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

type Dir = 'x+' | 'x-' | 'z+' | 'z-';
const aim = (a: THREE.Group, dir: Dir): void => {
  if (dir === 'x+') a.rotation.set(0, 0, 0);
  else if (dir === 'x-') a.rotation.set(0, 0, Math.PI);
  else if (dir === 'z+') a.rotation.set(0, -Math.PI / 2, 0);
  else a.rotation.set(0, Math.PI / 2, 0);
};

/** 탄성 팔 한 개. 정점마다 휨이 없을 때의 η 와 h(ξ) 를 기억해 버퍼를 고쳐 쓴다 */
interface Arm {
  mesh: THREE.Mesh;
  sign: 1 | -1;
  n: number;
  eta: Float32Array;
  hb: Float32Array;
}

function buildArm(sign: 1 | -1, mat: THREE.Material): Arm {
  const { slim, head } = K.armColumns();
  const verts: [number, number, number][] = [];
  // 네 모서리 A 윗바깥 · B 윗안 · C 아랫안 · D 아랫바깥, 바깥법선이 되는 차례(−z 는 z 를 뒤집으므로 감는 차례도 뒤집는다)
  const addQuad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]): void => {
    if (sign > 0) verts.push(a, b, c, a, c, d);
    else verts.push(a, c, b, a, d, c);
  };
  const faces = (xa: number, xb: number, oa: number, ia: number, ob: number, ib: number): void => {
    const A1: [number, number, number] = [xa, K.ARM_Y1, oa];
    const B1: [number, number, number] = [xa, K.ARM_Y1, ia];
    const C1: [number, number, number] = [xa, K.ARM_Y0, ia];
    const D1: [number, number, number] = [xa, K.ARM_Y0, oa];
    const A2: [number, number, number] = [xb, K.ARM_Y1, ob];
    const B2: [number, number, number] = [xb, K.ARM_Y1, ib];
    const C2: [number, number, number] = [xb, K.ARM_Y0, ib];
    const D2: [number, number, number] = [xb, K.ARM_Y0, ob];
    addQuad(A1, A2, B2, B1); // 윗면
    addQuad(D1, D2, A2, A1); // 바깥면
    addQuad(C1, C2, D2, D1); // 아랫면
    addQuad(B1, B2, C2, C1); // 안쪽면
  };
  for (let i = 0; i + 1 < slim.length; i++) {
    const a = slim[i]!;
    const b = slim[i + 1]!;
    faces(a, b, K.SLIM_OUT, K.SLIM_IN, K.SLIM_OUT, K.SLIM_IN);
  }
  for (let i = 0; i + 1 < head.length; i++) {
    const a = head[i]!;
    const b = head[i + 1]!;
    faces(a, b, K.outZ(a), K.innerZ(a), K.outZ(b), K.innerZ(b));
  }
  // 걸림면(ξ 0.97, η 0.50~0.80, 법선 −x): 네 정점이 같은 ξ 라 휜 뒤에도 x 에 수직인 곧은 면
  addQuad([0.97, K.ARM_Y0, K.SLIM_OUT], [0.97, K.ARM_Y0, K.outZ(0.97)], [0.97, K.ARM_Y1, K.outZ(0.97)], [0.97, K.ARM_Y1, K.SLIM_OUT]);
  // 앞 끝 뚜껑(법선 +x). 뒤 끝은 base 속에 들어가므로 만들지 않는다
  const xe = head[head.length - 1]!;
  addQuad([xe, K.ARM_Y1, K.outZ(xe)], [xe, K.ARM_Y0, K.outZ(xe)], [xe, K.ARM_Y0, K.innerZ(xe)], [xe, K.ARM_Y1, K.innerZ(xe)]);

  const n = verts.length;
  const pos = new Float32Array(n * 3);
  const eta = new Float32Array(n);
  const hb = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = verts[i]!;
    pos[i * 3] = v[0];
    pos[i * 3 + 1] = v[1];
    pos[i * 3 + 2] = sign * v[2];
    eta[i] = v[2];
    hb[i] = K.bendH(v[0]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const m = named(mesh(geo, mat), sign > 0 ? 'armP' : 'armN');
  return { mesh: m, sign, n, eta, hb };
}

export default function buildD016(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 2.8));

  // ───────────── 재질 ─────────────
  const matPlate = paint(0x7f9cae);
  const matFemale = paint(0x2f7fd8);
  const matMale = paint(0xf08c1e);
  const matStrap = paint(0x34404c);
  const matCut = paint(0xf2c79b, { roughness: 0.6 });

  g.add(part(K.PLATE_BOX, matPlate, 'buckleMat'));

  // ───────────── 받는 쪽(고정) ─────────────
  const femaleG = new THREE.Group();
  femaleG.name = 'female';
  g.add(femaleG);
  femaleG.add(part(K.FEMALE_PLATE, matFemale, 'femalePlate'));
  femaleG.add(part(K.REAR_WALLS, matFemale, 'rearWalls'));
  femaleG.add(part(K.FEMALE_END, matFemale, 'femaleEnd'));
  femaleG.add(part(K.GUIDE_RIBS, matFemale, 'femaleGuideRibs'));
  femaleG.add(part(K.FEMALE_HOLDER, matFemale, 'femaleStrapHolder'));
  femaleG.add(part(K.FEMALE_STRAP, matStrap, 'femaleStrap'));
  const frontWallP = named(mesh(wallGeo(K.WALL_PTS, 0.28, 0.66), matFemale), 'frontWallP');
  // 옆 창은 빈 곳이므로 입구 쪽 가장자리를 가리킨다
  const windowAnchor = markAnchor(named(new THREE.Group(), 'windowAnchor'));
  windowAnchor.position.set(0.949, 0.58, 0.7);
  frontWallP.add(windowAnchor);
  const wallTipGeo = (): THREE.BufferGeometry => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
  // 입구 벽: 바깥쪽 면(z 0.74)의 한가운데. 옆 창: 창 바닥(벽이 없는 틈의 판 윗면)
  const wallTip = named(new THREE.Mesh(wallTipGeo(), new THREE.MeshBasicMaterial({ visible: false })), 'wallTip');
  wallTip.position.set(0.52, 0.47, 0.74);
  const windowTip = named(new THREE.Mesh(wallTipGeo(), new THREE.MeshBasicMaterial({ visible: false })), 'windowTip');
  windowTip.position.set(1.32, 0.28, 0.7);
  frontWallP.add(wallTip, windowTip);
  femaleG.add(frontWallP);
  const wallPtsN = [...K.WALL_PTS].map((p) => [p[0]!, -p[1]!] as [number, number]).reverse();
  femaleG.add(named(mesh(wallGeo(wallPtsN, 0.28, 0.66), matFemale), 'frontWallN'));
  const femaleCover = part(K.FEMALE_COVER, matFemale, 'femaleCover');
  femaleG.add(femaleCover);
  const femaleCuts = named(
    mesh(
      merge([
        ...K.REAR_END_CUTS.map((b) => boxGeo(b[0], b[1], b[2], b[3], b[4], b[5])),
        wallGeo(K.WALL_PTS, 0.66, 0.664),
        wallGeo(wallPtsN, 0.66, 0.664)
      ]),
      matCut
    ),
    'femaleCuts'
  );
  femaleG.add(femaleCuts);

  // ───────────── 끼우는 쪽(그룹 x = s) ─────────────
  const maleG = new THREE.Group();
  maleG.name = 'male';
  g.add(maleG);
  maleG.add(part(K.MALE_BASE, matMale, 'maleBase'));
  maleG.add(part(K.MALE_HOLDER, matMale, 'maleStrapHolder'));
  maleG.add(part(K.MALE_STRAP, matStrap, 'maleStrap'));
  maleG.add(part(K.CENTER_GUIDE, matMale, 'centerGuide'));
  const armP = buildArm(1, matMale);
  const armN = buildArm(-1, matMale);
  maleG.add(armP.mesh, armN.mesh);

  // 휨을 따라가는 자리 표(이름표·화살표용). 실제 팔의 자식이다
  const latchAnchor = markAnchor(named(new THREE.Group(), 'latchAnchor'));
  latchAnchor.position.set(0.97, 0.49, 0.7);
  const pressAnchor = markAnchor(named(new THREE.Group(), 'pressAnchor'));
  pressAnchor.position.set(1.045, 0.49, 0.8);
  const faceAnchor = markAnchor(named(new THREE.Group(), 'faceAnchor'));
  faceAnchor.position.set(1.285, 0.49, 0.65);
  armP.mesh.add(latchAnchor, pressAnchor, faceAnchor);
  // 지시선이 닿는 점: 보이는 면 위의 보이지 않는 아주 작은 삼각형(대상 메시)
  const makeTip = (name: string, x: number, y: number, z: number): THREE.Mesh => {
    const t = named(
      new THREE.Mesh(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
        new THREE.MeshBasicMaterial({ visible: false })
      ),
      name
    );
    t.position.set(x, y, z);
    return t;
  };
  // 비스듬한 앞면의 바깥쪽 한가운데(ξ 1.285, 높이 0.49) — 팔이 휘면 따라간다
  const faceTip = makeTip('faceTip', 1.285, 0.49, K.outZ(1.285));
  // 곧은 걸림면(ξ 0.97)의 가운데(η 0.70, 높이 0.49) — 팔이 휘면 따라간다
  const latchTip = makeTip('latchTip', 0.97, 0.49, 0.7);
  armP.mesh.add(faceTip, latchTip);
  const pressAnchorN = markAnchor(named(new THREE.Group(), 'pressAnchorN'));
  pressAnchorN.position.set(1.045, 0.49, -0.8);
  armN.mesh.add(pressAnchorN);

  // ───────────── 힘 화살표 ─────────────
  const pushIn = makeArrow(0.36, PURPLE, 'pushIn');
  aim(pushIn, 'x+');
  pushIn.position.set(-0.42, 0.78, 0);
  const pullTestM = makeArrow(0.36, PURPLE, 'pullTestM');
  aim(pullTestM, 'x-');
  pullTestM.position.set(-0.7, 0.54, 0);
  const pullOut = makeArrow(0.36, PURPLE, 'pullOut');
  aim(pullOut, 'x-');
  pullOut.position.set(-0.3, 0.78, 0);
  maleG.add(pushIn, pullTestM, pullOut);
  const pullTestF = makeArrow(0.36, PURPLE, 'pullTestF');
  aim(pullTestF, 'x+');
  pullTestF.position.set(1.72, 0.78, 0);
  const holdP = makeArrow(0.24, GREEN, 'holdP');
  holdP.position.set(0.95, 0.49, 0.7);
  const holdN = makeArrow(0.24, GREEN, 'holdN');
  holdN.position.set(0.95, 0.49, -0.7);
  g.add(pullTestF, holdP, holdN);
  // 누름 화살표는 누르는 자리 표의 자식이라 휨을 따라간다
  const pressP = makeArrow(0.3, PURPLE, 'pressP');
  aim(pressP, 'z-');
  const pressN = makeArrow(0.3, PURPLE, 'pressN');
  aim(pressN, 'z+');
  pressAnchor.add(pressP);
  pressAnchorN.add(pressN);

  // ───────────── 이름표 ─────────────
  const labelGroup = new THREE.Group();
  labelGroup.name = 'labelGroup';
  g.add(labelGroup);
  const labOf = [0, 1, 2].map((i) => {
    const lg = new THREE.Group();
    lg.name = `labels${i}`;
    labelGroup.add(lg);
    return lg;
  });
  const addLabel = (stage: number, text: string, k: number, target: THREE.Object3D | string): THREE.Group => {
    const lg = new THREE.Group();
    lg.name = `label_${text}`;
    lg.scale.setScalar(k);
    lg.add(leaderTo(tag(text, v3(0, 0, 0)), target));
    labOf[stage]!.add(lg);
    return lg;
  };
  const lbMale0 = addLabel(0, '끼우는 쪽', 0.65, 'maleBase');
  lbMale0.position.set(-1.78, 1.15, -0.6);
  addLabel(0, '받는 쪽', 0.65, 'femaleCover').position.set(1.05, 1.2, -0.7);
  addLabel(0, '옆 창', 0.65, 'frontWallP').position.set(1.25, 0.3, 1.25);
  const lbMale1 = addLabel(1, '끼우는 쪽', 0.7, 'maleBase');
  lbMale1.position.set(-1.78, 0.8, -1.02);
  const lbArms = addLabel(1, '두 탄성 팔', 0.7, 'armP');
  lbArms.position.set(-1.03, 0.8, 1.08);
  addLabel(1, '받는 쪽', 0.7, 'femalePlate').position.set(1.62, 0.8, -1.02);
  addLabel(1, '옆 창', 0.7, 'frontWallP').position.set(1.62, 0.6, 1.08);
  const lbGuide = addLabel(1, '가운데 안내 막대', 0.7, 'centerGuide');
  lbGuide.position.set(-0.86, 0.8, -1.52);
  addLabel(2, '입구 벽', 0.42, 'wallTip').position.set(0.5, 0.75, 1.0);
  addLabel(2, '옆 창', 0.42, 'windowTip').position.set(1.55, 0.75, 1.0);
  const lbFace = addLabel(2, '비스듬한 앞면', 0.42, 'faceTip');
  lbFace.position.set(-0.28, 0.7, 0.18);
  const lbArm2 = addLabel(2, '탄성 팔', 0.42, 'armP');
  lbArm2.position.set(-1.13, 0.7, 0.18);
  const lbLatch = addLabel(2, '곧은 걸림면', 0.42, 'latchTip');
  lbLatch.position.set(0.7, 0.75, 0.4);

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let curDelta = -1;
  const cur: K.Buckle = { p: 0, s: -1.48, delta: 0 };
  const HL = K.bendH(0.97);
  const HP = K.bendH(1.045);
  const HF = K.bendH(1.285);

  const setBend = (arm: Arm, delta: number): void => {
    const attr = arm.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < arm.n; i++) arr[i * 3 + 2] = arm.sign * (arm.eta[i]! - delta * arm.hb[i]!);
    attr.needsUpdate = true;
    arm.mesh.geometry.computeVertexNormals();
  };

  // ───────────── 조작 상태 ─────────────
  // 「밀기」= 손이 끼우는 쪽을 민 깊이(s = −1.48 ~ 0), 「집기」= 양옆을 누른 정도(δ = 0 ~ DELTA_PRESS).
  // 팔의 휨은 자동과 같은 식 max(누름, contactDelta(s))이고, 벽이 요구하는 휨(contactDelta)은 늘 지킨다.
  // 걸림면이 입구 벽 끝(s ≥ −0.02)을 지나 걸린 뒤에는, 누름이 DELTA_MAX 이상(걸림면 바깥이 벽 0.66 안쪽)이어야만 −0.02 보다 뒤로 빠진다.
  const SNAP_S = -0.02;
  const S_OUT = -1.48;
  const ctl = { push: 0, pinch: 0 };
  let manual = false;
  let latched = false; // 걸림면이 창으로 나와 걸린 상태
  let blocked = false; // 손은 빼려는데 걸림면이 벽에 걸려 멈춘 상태
  let lastDir = 1; // 밀기를 마지막으로 바꾼 방향(1 = 넣는 쪽)
  let firstStep = false;
  let qOff = 0; // 누름이 목표로 가는 중의 남은 차이(%)
  let qT0 = 0;
  let qDur = 0.3;
  let qNow = 0;
  let sOff = 0; // 끼우는 쪽 자리의 남은 차이
  let sT0 = 0;
  let sDur = 1;
  let lastST = S_OUT;
  let dOff = 0; // 팔 휨의 남은 차이(걸림면이 창에서 펴질 때, 자동과 조작을 이을 때)
  let dT0 = 0;
  let dDur = 0.12;
  let lastDT = 0;
  let snapped = false; // 창에서 팔이 펴지는 중
  const tmpB: K.Buckle = { p: 0, s: S_OUT, delta: 0 };
  const rem = (t: number, t0: number, d: number): number => (d <= 1e-9 ? (t >= t0 ? 0 : 1) : 1 - K.S((t - t0) / d));
  const clampN = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
  /** 벽이 요구하는 휨. 걸림면이 x 0.95 에 닿은 s = −0.02 부터는 창이라 0 */
  const contactAt = (s: number): number => (s < SNAP_S - 1e-9 ? K.contactDelta(s) : 0);

  const manualStep = (): void => {
    const qd = clampN(ctl.pinch + qOff * rem(tm, qT0, qDur), 0, 100);
    qNow = qd;
    const pd = (K.DELTA_PRESS * qd) / 100;
    const sH = S_OUT + (-S_OUT * ctl.push) / 100;
    const sPrev = lastST + sOff * rem(tm, sT0, sDur);
    if (sPrev >= SNAP_S - 1e-9) latched = true;
    let sT = sH;
    blocked = false;
    if (latched && sH < SNAP_S - 1e-9) {
      if (pd < K.DELTA_MAX * (1 - 1e-9)) {
        sT = SNAP_S;
        blocked = true;
      } else latched = false;
    }
    if (firstStep || Math.abs(sT - lastST) > 0.12) {
      sOff = sPrev - sT;
      sT0 = tm;
      sDur = firstStep ? 0.5 : clampN((2.0 * Math.abs(sOff)) / -S_OUT, 0.3, 2.0);
    }
    lastST = sT;
    const s = sT + sOff * rem(tm, sT0, sDur);
    const dT = Math.max(pd, contactAt(s));
    if (firstStep || Math.abs(dT - lastDT) > 0.03) {
      const dPrev = lastDT + dOff * rem(tm, dT0, dDur);
      dOff = dPrev - dT;
      dT0 = tm;
      dDur = firstStep ? 0.4 : 0.12;
    }
    lastDT = dT;
    firstStep = false;
    const rd = rem(tm, dT0, dDur);
    snapped = s >= SNAP_S - 1e-9 && dOff * rd > 0.02;
    cur.p = 0;
    cur.s = s;
    cur.delta = Math.min(K.DELTA_PRESS, Math.max(dT + dOff * rd, contactAt(s), 0));
  };

  const startManual = (): void => {
    manual = true;
    latched = cur.s >= SNAP_S - 1e-9;
    blocked = false;
    lastDir = 1;
    ctl.push = 0;
    ctl.pinch = 0;
    qOff = cur.p >= 7.2 ? (100 * K.pressOf(cur.p)) / K.DELTA_PRESS : 0;
    qT0 = tm;
    qDur = 0.4;
    sOff = 0;
    dOff = 0;
    lastST = cur.s;
    lastDT = cur.delta;
    firstStep = true;
  };

  const backToAuto = (): void => {
    if (!manual) return;
    const sd = cur.s;
    const dd = cur.delta;
    manual = false;
    blocked = false;
    snapped = false;
    K.stateAt(tm, tmpB);
    sOff = sd - tmpB.s;
    sT0 = tm;
    sDur = clampN((2.0 * Math.abs(sOff)) / -S_OUT, 0.3, 2.0);
    dOff = dd - tmpB.delta;
    dT0 = tm;
    dDur = 0.5;
  };

  const apply = (): void => {
    if (manual) manualStep();
    else {
      K.stateAt(tm, cur);
      const rs = sOff !== 0 ? rem(tm, sT0, sDur) : 0;
      const rd = dOff !== 0 ? rem(tm, dT0, dDur) : 0;
      if (rs > 0 || rd > 0) {
        cur.s += sOff * rs;
        // 자동 값이 바뀌는 동안 남은 차이가 겹쳐도 손이 누르는 가장 큰 휨을 넘지 않게 한다
        cur.delta = Math.min(K.DELTA_PRESS, Math.max(0, cur.delta + dOff * rd, contactAt(cur.s)));
      } else {
        sOff = 0;
        dOff = 0;
      }
    }
    maleG.position.x = cur.s;
    if (Math.abs(cur.delta - curDelta) > 1e-6) {
      curDelta = cur.delta;
      setBend(armP, cur.delta);
      setBend(armN, cur.delta);
      latchAnchor.position.z = 0.7 - cur.delta * HL;
      pressAnchor.position.z = 0.8 - cur.delta * HP;
      pressAnchorN.position.z = -(0.8 - cur.delta * HP);
      faceAnchor.position.z = 0.65 - cur.delta * HF;
      faceTip.position.z = K.outZ(1.285) - cur.delta * HF;
      latchTip.position.z = 0.7 - cur.delta * HL;
    }
    const p = cur.p;
    if (manual) {
      // 조작 중: 손이 미는 방향과 걸림 여부로 화살표를 정한다
      pushIn.visible = lastDir > 0 && ctl.push > 0 && cur.s < -0.005 && !blocked;
      pullOut.visible = lastDir < 0 && !blocked && cur.s > S_OUT + 0.005;
      pullTestM.visible = blocked;
      pullTestF.visible = blocked;
      const pressOnM = qNow > 2;
      pressP.visible = pressOnM;
      pressN.visible = pressOnM;
      holdP.visible = stage === 2 && blocked;
      holdN.visible = stage === 2 && blocked;
    } else {
      pushIn.visible = p >= 0.4 && p <= 3.2;
      pullTestM.visible = p >= 4.4 && p <= 6.5;
      pullTestF.visible = pullTestM.visible; // 당겨 볼 때만: 받는 쪽을 붙잡는 손
      pullOut.visible = p >= 8.5 && p <= 11.6;
      const pressOn = p >= 7.1 && p <= K.tR;
      pressP.visible = pressOn;
      pressN.visible = pressOn;
      const holdOn = stage === 2 && p >= 4.7 && p <= 6.5;
      holdP.visible = holdOn;
      holdN.visible = holdOn;
    }
    // 움직이는 이름표는 부품을 따라간다
    lbMale0.position.x = cur.s - 0.3;
    lbMale1.position.x = cur.s - 0.3;
    lbArms.position.x = cur.s + 0.45;
    lbGuide.position.x = cur.s + 0.62;
    lbFace.position.x = cur.s + 1.2;
    lbArm2.position.x = cur.s + 0.35;
    // 비스듬한 앞면의 한가운데가 입구 벽 끝(x 0.95)을 지나 보이는 동안만(벽 뒤에 가려진 면은 가리키지 않는다)
    lbFace.visible = cur.s >= -0.3;
    lbArm2.visible = lbArm2.position.x >= 0.35 && lbArm2.position.x <= 1.6;
    // 곧은 걸림면은 창에 걸려 벽 끝에 마주한 동안(당겨 보는 장면 포함)만 가리킨다
    lbLatch.position.x = cur.s + 0.7;
    lbLatch.visible = manual ? cur.s >= SNAP_S - 0.01 && !snapped : p >= K.tS + 0.12 && p < 8.6;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    femaleCover.visible = stage === 0;
    femaleCuts.visible = stage >= 1;
    labOf.forEach((lg, k) => (lg.visible = k === stage));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const p = cur.p;
    const depth = Math.round((100 * (cur.s - S_OUT)) / -S_OUT);
    const nowManual = blocked
      ? '걸려서 더 빠지지 않음'
      : qNow > 5 && cur.s > S_OUT + 0.005
        ? '양옆을 누르는 중'
        : cur.s <= S_OUT + 0.005
          ? qNow > 5
            ? '떨어져서 양옆만 누름'
            : '떨어져 있음'
          : snapped
            ? '창에서 팔이 펴지는 중'
            : latched && cur.s >= SNAP_S - 1e-9
              ? '걸렸음'
              : cur.delta > 1e-9
                ? lastDir > 0
                  ? '벽에 밀려 팔이 안으로 휘는 중'
                  : '벽에 눌린 채 빼는 중'
                : lastDir > 0
                  ? '밀어 넣는 중'
                  : '빼는 중';
    const now =
      manual ? nowManual :
      p < 0.6
        ? '떨어져 있음'
        : p < K.tS
          ? cur.delta > 1e-9
            ? '벽에 밀려 팔이 안으로 휘는 중'
            : '밀어 넣는 중'
          : p < K.tS + 0.12
            ? '창에서 팔이 펴지는 중'
            : p < 4.4
              ? '걸렸음'
              : p < 6.5
                ? '당겨도 빠지지 않음'
                : p < 7.2
                  ? '걸린 채 기다림'
                  : p < 8.6
                    ? '양옆을 누르는 중'
                    : p < 11.6
                      ? '누르거나 벽에 눌린 채 빼는 중'
                      : '빠졌음';
    const latch =
      (manual ? latched && cur.s >= SNAP_S - 1e-9 && !snapped && qNow < 5 : p >= K.tS + 0.12 && p < 7.2)
        ? '옆 창에 걸려 있음'
        : cur.delta > 1e-9
          ? '벽 안쪽을 지나거나 누르는 중'
          : '펴져 있음';
    const principle = [
      '들어갈 때는 벽이, 뺄 때는 손이 두 팔을 안으로 휘게 해요. 팔의 탄성은 창에서 팔을 다시 펴요.',
      '비스듬한 앞면은 안쪽으로 미끄러질 수 있어요. 가운데 막대는 끼우는 쪽이 옆으로 비뚤어지지 않게 안내해요.',
      '곧은 걸림면과 벽 끝이 마주 걸리면 당기는 힘을 버텨요. 누르면 걸림면이 벽 안쪽으로 들어가 서로 비켜요.'
    ];
    const handNotes: MovementNote[] = manual
      ? [
          { label: '밀어 넣은 깊이', value: `${depth}%` },
          { label: '양옆을 누른 정도', value: `${Math.round(qNow)}%` },
          { label: '조작', value: '걸린 뒤에는 양옆을 95% 이상 눌러야 걸림면이 벽 안쪽으로 들어가 빠져요. 덜 누르면 당겨도 걸림면이 벽 끝에서 멈춰요.' }
        ]
      : [];
    return [
      { label: '지금', value: now },
      ...handNotes,
      { label: '팔의 휨', value: `${Math.round((100 * cur.delta) / K.DELTA_PRESS)}% (가장 많이 누를 때를 100%로 함)` },
      { label: '걸림면', value: latch },
      { label: '원리', value: principle[stage]! },
      { label: '메모', value: '끈의 길이를 줄이고 딱 걸리는 순간을 느리게 했어요. 팔의 휨은 뿌리가 움직이지 않는 곡선으로 단순하게 그렸어요.' },
      { label: '메모', value: '「휘는 두 팔」·「걸림면」 단계에서는 받는 쪽의 윗판을 떼어 냈어요. 손가락은 힘 화살표로 바꿨어요.' },
      { label: '메모', value: '창과 팔, 가운데 막대의 모양은 제품마다 달라요.' }
    ];
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '밀어 넣으면 걸리고, 당겨도 빠지지 않아요. 양옆을 누른 다음 당기면 빠져요.', view: { pos: [0.2, 3.5, 5.1], target: [0.02, 0.35, 0] } },
      { id: 'arms', label: '휘는 두 팔', hint: '비스듬한 앞면이 벽에 닿으면 두 팔이 안으로 휘고, 옆 창에서 다시 펴져요.', view: { pos: [0, 5.3, 3.03], target: [0, 0.35, 0.05] } },
      { id: 'latch', label: '걸림면', hint: '곧은 걸림면이 입구 벽에 걸려요. 양옆을 누르면 이 면이 벽 안쪽으로 들어가요.', view: { pos: [1.0, 1.85, 1.5], target: [1.0, 0.45, 0.4] } }
    ],
    setStage,
    controls: [
      { id: 'push', label: '밀기 (끼우는 쪽을 민 깊이)', min: 0, max: 100, step: 1, value: 0, unit: '%' },
      { id: 'pinch', label: '집기 (양옆을 누른 정도)', min: 0, max: 100, step: 5, value: 0, unit: '%' }
    ],
    presets: [
      { label: '반쯤 넣기', values: { push: 50, pinch: 0 } },
      { label: '끝까지 넣기', values: { push: 100, pinch: 0 } },
      { label: '집어서 빼기', values: { push: 0, pinch: 100 } },
      { label: '손 놓기', values: { pinch: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'push' && id !== 'pinch') return;
      if (!manual) startManual();
      if (id === 'push') {
        if (v !== ctl.push) lastDir = v > ctl.push ? 1 : -1;
        ctl.push = v;
      } else {
        const shown = ctl.pinch + qOff * rem(tm, qT0, qDur);
        ctl.pinch = v;
        if (Math.abs(v - shown) > 8) {
          qOff = shown - v;
          qT0 = tm;
          qDur = clampN((0.6 * Math.abs(qOff)) / 100, 0.2, 0.6);
        }
      }
      apply();
    },
    resetControls(): void {
      backToAuto();
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.2, 3.5, 5.1], target: [0.02, 0.35, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
