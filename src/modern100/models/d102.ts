// 102 블라인드의 줄 잠금 — 블라인드 살의 무게는 늘 줄을 위 틀 속으로 당기고, 줄이 위로 움직이면 줄에 닿은 톱니 핀이 마찰로 함께
// 끌려 올라가 줄을 둥근 받침에 눌러 문다. 아래로 당기면 핀이 끌려 내려가 풀리고, 가운데 쪽으로 기울이면 줄이 핀에서 떨어진다.
// 설계표 docs/modern100-sheets/102.md · 식은 kit/k102.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 16 초), 손 조작은 s·u·ψ 를 매 프레임 갱신한다.
// 좌표: 0단계는 세계 좌표, 1·2단계의 큰 잠금(lockG)은 받침 중심 G = (0.20, 1.85, 0) 원점의 로컬 좌표. 이름표는 세계 좌표다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k102';

const DEG = K.DEG;
const CUT = 0xf2c79b;
const ROPE_C = 0xe0b050;
const MARK_C = 0x9a6a1a;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const tipGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
const tipMat = new THREE.MeshBasicMaterial({ visible: false });
/** 지시선이 닿는, 보이지 않는 작은 삼각형 */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = named(new THREE.Mesh(tipGeo, tipMat), name);
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

const markLayer = (o: THREE.Object3D): void => {
  o.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
  });
};

/** 깊이 검사를 끄고 나중에 그리는 화살표. 로컬 +x 로 뻗고 set(길이)로 길이를 바꾼다 */
interface Arrow {
  grp: THREE.Group;
  set: (len: number) => void;
  place: (x: number, y: number, z: number, rot: number) => void;
}
function makeArrow(color: number, name: string, rod: number, coneR: number): Arrow {
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(rod, rod, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(coneR, 1, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(0.5, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  markLayer(grp);
  setMM(grp, { kind: 'arrow' });
  const set = (len: number): void => {
    const hl = Math.min(0.09, 0.55 * len);
    shaft.scale.x = Math.max(0.001, len - hl);
    head.position.x = len - hl;
    head.scale.x = Math.max(0.001, hl);
  };
  set(0.2);
  const place = (x: number, y: number, z: number, rot: number): void => {
    grp.position.set(x, y, z);
    grp.rotation.z = rot;
  };
  return { grp, set, place };
}

/** 톱니 핀의 겉모양: 이 18개, 이끝 r .12, 이뿌리 r .105 (z 축 기둥의 단면) */
function toothShape(): THREE.Shape {
  const pts: V2[] = [];
  const n = 18;
  const rt = K.PIN_R;
  const rr = 0.105;
  const P = (r: number, a: number): V2 => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)];
  for (let k = 0; k < n; k++) {
    const c = (k * 360) / n;
    pts.push(P(rr, c - 7), P(rt, c - 4), P(rt, c + 4), P(rr, c + 7));
  }
  return shapeFrom(pts);
}

export default function buildD102(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matRail = paint(0xe9edf0, { roughness: 0.4 });
  const matBracket = paint(0xb8c2c8);
  const matSlat = paint(0x8fc1e3, { roughness: 0.45 });
  const matBottom = paint(0x2f6fae);
  const matLadder = paint(0xf2f2ee, { roughness: 0.7, metalness: 0 });
  const matLift = paint(ROPE_C, { roughness: 0.7, metalness: 0 });
  const matTassel = paint(0xb98a5a, { roughness: 0.6, metalness: 0 });
  const matBack = paint(0xd7dde2, { roughness: 0.45 });
  const matRim = paint(0x9aa6ae);
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matBar = paint(0xb9c4cc, { roughness: 0.35 });
  const matPin = paint(0xf08c1e, { roughness: 0.5 });
  const matWhite = paint(0xffffff, { roughness: 0.5 });
  const matMark = paint(MARK_C, { roughness: 0.6, metalness: 0 });
  const matSteel = steel();

  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, st: number[]): T => {
    byStage.push({ o, st });
    return o;
  };

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let resetting = false;
  let rT = 0;
  let lastUpd = -1e9;
  const man = K.newMan();
  const auto = K.newState();
  const cur = K.newState();
  const from = K.newState();
  const cord = K.newCord();
  const nowMs = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  /** 화면이 지금 움직이고 있는가(update 가 방금 불렸는가) */
  const live = (): boolean => nowMs() - lastUpd < 120;
  let du = 0;

  // ═════════════ 0단계: 블라인드 전체 ═════════════
  const blindG = named(new THREE.Group(), 'blind');
  g.add(blindG);
  reg(blindG, [0]);

  const SL_X0 = -1.6;
  const SL_X1 = 0.75;
  const headRail = named(mesh(boxGeo(-1.7, 1.3, 2.86, 3.06, -0.12, 0.14), matRail), 'headRail');
  blindG.add(headRail);
  blindG.add(
    named(mesh(boxGeo(-1.45, -1.35, 2.88, 3.04, -0.3, -0.12), matBracket), 'railBracketL'),
    named(mesh(boxGeo(0.95, 1.05, 2.88, 3.04, -0.3, -0.12), matBracket), 'railBracketR')
  );
  const slatGeo = boxGeo(SL_X0, SL_X1, -0.006, 0.006, -0.12, 0.12);
  // 사다리 끈의 가로 끈: 살 밑에서 두 세로 끈(z ±0.115)을 잇고 살을 받친다(쌓였을 때는 아래 살 위에 얹힌다)
  const rungGeo = merge([-1.0, 0.6].map((x) => boxGeo(x - 0.008, x + 0.008, -0.014, -0.006, -0.118, 0.118)));
  const slats: THREE.Mesh[] = [];
  for (let i = 1; i <= K.N_SLAT; i++) {
    const m = named(mesh(slatGeo, matSlat), `slat${i}`);
    const r = named(mesh(rungGeo, matLadder), `slatRungs${i}`);
    r.castShadow = false;
    m.add(r);
    blindG.add(m);
    slats.push(m);
  }
  const bottomRail = named(mesh(boxGeo(-1.62, 0.77, -0.03, 0.03, -0.13, 0.13), matBottom), 'bottomRail');
  blindG.add(bottomRail);
  // 위에서 아래로 걸린 곧은 줄: 길이 1 의 원기둥을 아래로 뻗게 둔다(scale.y = 길이)
  const hangGeo = (r: number): THREE.BufferGeometry => {
    const gg = new THREE.CylinderGeometry(r, r, 1, 10);
    gg.translate(0, -0.5, 0);
    return gg;
  };
  const ladderGeo = hangGeo(0.006);
  const liftGeo = hangGeo(0.012);
  const ladders: THREE.Mesh[] = [];
  const lifts: THREE.Mesh[] = [];
  for (const x of [-1.0, 0.6]) {
    for (const z of [-0.115, 0.115]) {
      const m = named(mesh(ladderGeo, matLadder), `ladder_${x}_${z}`);
      m.position.set(x, K.RAIL_Y + 0.005, z);
      m.castShadow = false;
      blindG.add(m);
      ladders.push(m);
    }
    const l = named(mesh(liftGeo, matLift), `liftCord_${x}`);
    l.position.set(x, K.RAIL_Y + 0.005, 0);
    l.castShadow = false;
    blindG.add(l);
    lifts.push(l);
  }
  // 당김 줄: 위 틀 밑 (1.10, 2.86, 0)에서 ψ 방향으로 (0.60 + s)
  const pullG = named(new THREE.Group(), 'pullCord');
  pullG.position.set(K.PULL_X, K.RAIL_Y, 0);
  blindG.add(pullG);
  const strandGeo = hangGeo(0.012);
  const strands = [-0.02, 0.02].map((z, i) => {
    const m = named(mesh(strandGeo, matLift), `pullStrand${i}`);
    m.position.set(0, 0.01, z);
    m.castShadow = false;
    pullG.add(m);
    return m;
  });
  const tasselGeo = new THREE.CylinderGeometry(0.045, 0.06, 0.14, 20);
  tasselGeo.translate(0, -0.07, 0);
  const tassel = named(mesh(tasselGeo, matTassel), 'tassel');
  pullG.add(tassel);
  const tipRail0 = tip(headRail, 'tipRail0', -0.6, 2.96, 0.141);
  const tipSlat0 = tip(slats[5]!, 'tipSlat0', -1.5, 0, 0.1205);
  const tipBar0 = tip(bottomRail, 'tipBar0', -0.3, 0, 0.1305);
  const tipPull0 = tip(pullG, 'tipPull0', 0, -0.9, 0.0125);
  const handA0 = makeArrow(PURPLE, 'handArrow0', 0.017, 0.045);
  blindG.add(handA0.grp);

  // ═════════════ 1·2단계: 크게 그린 잠금 ═════════════
  const lockG = named(new THREE.Group(), 'lockBig');
  lockG.position.set(0.2, 1.85, 0);
  g.add(lockG);
  reg(lockG, [1, 2]);

  // 뒤판(세로 홈이 뚫림)과 홈 둘레 테
  {
    const sh = shapeFrom([
      [-0.75, -0.6],
      [0.9, -0.6],
      [0.9, 0.46],
      [-0.75, 0.46]
    ]);
    sh.holes.push(stadiumShape(K.PIN_X, K.PIN_Y0, K.PIN_X, K.PIN_Y0 + 0.15, 0.045));
    const gb = extrude(sh, 0.04, 0, 12);
    gb.translate(0, 0, -0.2);
    lockG.add(named(mesh(gb, matBack), 'lockBack'));
    const ring = stadiumShape(K.PIN_X, K.PIN_Y0, K.PIN_X, K.PIN_Y0 + 0.15, 0.065);
    ring.holes.push(stadiumShape(K.PIN_X, K.PIN_Y0, K.PIN_X, K.PIN_Y0 + 0.15, 0.045));
    const rg = extrude(ring, 0.006, 0, 12);
    rg.translate(0, 0, -0.177);
    lockG.add(named(mesh(rg, matRim), 'pinSlotRim'));
  }
  // 벽 셋(앞벽은 떼어 냄): 회색 몸 z −0.18~0.176 위에 살구색 잘린 면 z 0.176~0.18
  const wall = (name: string, x0: number, x1: number, y0: number, y1: number): void => {
    lockG.add(named(mesh(boxGeo(x0, x1, y0, y1, -0.18, 0.176), matBack), name));
    const cap = named(mesh(boxGeo(x0, x1, y0, y1, 0.176, 0.18), matCut), `${name}Cut`);
    cap.castShadow = false;
    lockG.add(cap);
  };
  wall('lockTop', -0.75, 0.9, 0.4, 0.46);
  wall('lockRight', 0.84, 0.9, -0.54, 0.4);
  wall('lockBottomL', -0.75, 0.15, -0.6, -0.54);
  wall('lockBottomR', 0.62, 0.9, -0.6, -0.54);
  // 뒤판과 큰 그림을 잇는 기둥 둘
  lockG.add(
    named(mesh(cylGeo('z', 0.05, -0.3, -0.22, -0.6, 0.3, 24), matRim), 'lockStandoffA'),
    named(mesh(cylGeo('z', 0.05, -0.3, -0.22, 0.75, -0.45, 24), matRim), 'lockStandoffB')
  );
  // 둥근 줄 받침
  lockG.add(named(mesh(cylGeo('z', K.BAR_R, -0.18, 0.16, 0, 0, 96), matBar), 'guideBar'));
  // 톱니 핀: 홈을 따라 오르내린다(돌지 않음)
  const pinG = named(new THREE.Group(), 'lockPin');
  lockG.add(pinG);
  pinG.add(named(mesh(extrude(toothShape(), 0.3, 0, 1), matPin), 'pinTeeth'));
  pinG.add(named(mesh(cylGeo('z', 0.04, -0.215, 0.14, 0, 0, 20), matSteel), 'pinAxle'));
  const pinDot = named(mesh(cylGeo('z', 0.02, 0.15, 0.154, 0.07, 0, 16), matWhite), 'pinMark');
  pinDot.castShadow = false;
  pinG.add(pinDot);

  // 당김 줄: 길을 따라 놓은 작은 원기둥 조각(두 가닥)과 짙은 띠
  const STEP = 0.03;
  const CAP = 150;
  const cordInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(K.CORD_R, K.CORD_R, STEP, 10), matLift, CAP * 2);
  cordInst.name = 'cordBig';
  cordInst.castShadow = false;
  cordInst.frustumCulled = false;
  lockG.add(cordInst);
  const NM = 32;
  const markInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.037, 0.037, 0.02, 12), matMark, NM * 2);
  markInst.name = 'cordMarksBig';
  markInst.castShadow = false;
  markInst.frustumCulled = false;
  lockG.add(markInst);
  // 줄 왼쪽 끝은 잘려 있다(살구색 띠)
  for (const z of [-K.STRAND_Z, K.STRAND_Z]) {
    const b = named(mesh(cylGeo('x', K.CORD_R + 0.0004, K.START_X, K.START_X + 0.025, K.CORD_C, z, 16), matCut), z < 0 ? 'cordCutA' : 'cordCutB');
    b.castShadow = false;
    lockG.add(b);
  }
  // 손잡이 추(줄 끝, 줄 방향으로 기운다)
  const tasselBigGeo = new THREE.CylinderGeometry(0.085, 0.1, 0.18, 24);
  tasselBigGeo.translate(0, -0.09, 0);
  const tasselBig = named(mesh(tasselBigGeo, matTassel), 'tasselBig');
  lockG.add(tasselBig);

  // 화살표
  const handA1 = makeArrow(PURPLE, 'handArrow1', 0.017, 0.045);
  const weightPull = makeArrow(0x27313a, 'weightPull', 0.014, 0.04);
  const dragArrow = makeArrow(0xe03a2e, 'dragArrow', 0.014, 0.04);
  const biteArrow = makeArrow(0x4a5560, 'biteArrow', 0.012, 0.032);
  lockG.add(handA1.grp, weightPull.grp, dragArrow.grp, biteArrow.grp);
  // 줄 ① 위에 겹쳐 그려 「이 줄이 살 쪽(왼쪽)으로 당겨진다」를 보인다
  weightPull.place(-0.1, K.CORD_C, 0.1, Math.PI);
  weightPull.set(0.3);
  dragArrow.set(0.22);
  biteArrow.set(0.1);

  // 지시선이 닿는 자리
  const tipBar1 = tip(lockG, 'tipBar1', -0.15, 0.13, 0.161);
  const tipPin1 = tip(pinG, 'tipPin1', 0.04, 0.03, 0.151);
  const tipSlot1 = tip(lockG, 'tipSlot1', K.PIN_X, -0.235, -0.172);
  const tipCordL1 = tip(lockG, 'tipCordL1', -1.1, K.CORD_C, 0.081);
  const tipHand1 = tip(lockG, 'tipHand1', 0.3, -1.0, 0.081);
  const tipPin2 = tip(pinG, 'tipPin2', 0.04, 0.03, 0.151);
  const tipCordMid2 = tip(lockG, 'tipCordMid2', 0.33, -0.1, 0.081);
  const tipDrag2 = tip(lockG, 'tipDrag2', 0.37, K.PIN_Y0, 0.1);
  // 검은 화살표(살의 무게가 당기는 쪽)의 가운데 윗면
  const tipWeight = tip(lockG, 'tipWeight', -0.22, K.CORD_C + 0.02, 0.1);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    st: number;
    show: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: THREE.Object3D | null, x: number, y: number, z: number, show: () => boolean = () => true, nm = text): THREE.Group => {
    const w = named(new THREE.Group(), `label${st}_${nm}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target));
    w.scale.setScalar(k);
    w.position.set(x, y, z);
    tagRoot.add(w);
    labs.push({ w, st, show });
    return w;
  };
  // 0단계
  addLab(0, '위 틀', 0.66, tipRail0, -0.6, 3.22, 0.3);
  addLab(0, '블라인드 살', 0.64, tipSlat0, -2.0, 2.2, 0.3);
  const labBar0 = addLab(0, '아래 막대', 0.64, tipBar0, -0.3, 0.75, 0.4);
  const labPull0 = addLab(0, '당김 줄', 0.64, tipPull0, 1.5, 1.5, 0.3);
  // 1단계
  addLab(1, '둥근 줄 받침', 0.55, tipBar1, -0.85, 1.25, 0.4);
  const labPin1 = addLab(1, '톱니 핀', 0.55, tipPin1, 1.45, 1.85, 0.4);
  addLab(1, '핀이 오르내리는 홈', 0.52, tipSlot1, 1.45, 1.35, 0.3);
  addLab(1, '살 쪽으로 가는 줄', 0.52, tipCordL1, -1.05, 2.4, 0.3);
  const labHand1 = addLab(1, '손이 당기는 줄', 0.52, tipHand1, 0.95, 0.8, 0.3);
  // 1단계에도 검은 화살표가 무엇인지 적는다(움직이는 까닭: 살의 무게)
  addLab(1, '살의 무게가 당기는 쪽', 0.5, tipWeight, 0.6, 2.45, 0.3);
  // 2단계
  addLab(2, '물린 줄', 0.42, tipCordMid2, 0.9, 1.46, 0.4, () => cur.u > 0.9, '물린 줄');
  addLab(2, '풀린 줄', 0.42, tipCordMid2, 0.9, 1.46, 0.4, () => cur.u < 0.1, '풀린 줄');
  addLab(2, '톱니 핀', 0.42, tipPin2, 0.98, 2.1, 0.4);
  const dragOn = (): boolean => Math.abs(du) > 1e-5;
  const labDrag = addLab(2, '줄이 핀을 끄는 힘', 0.4, tipDrag2, 1.25, 1.5, 0.4, dragOn);
  // 지시선으로 검은 화살표(줄 ① 위)를 가리킨다
  addLab(2, '살의 무게가 당기는 쪽', 0.4, tipWeight, 0.55, 2.36, 0.4);

  // ───────────── 그리기 ─────────────
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpV = new THREE.Vector3();
  const tmpS = new THREE.Vector3(1, 1, 1);
  const AXZ = v3(0, 0, 1);
  const pa = [0, 0, 0, 0];
  const place = (inst: THREE.InstancedMesh, idx: number, x: number, y: number, z: number, ang: number, sy: number): void => {
    tmpQ.setFromAxisAngle(AXZ, ang);
    tmpV.set(x, y, z);
    tmpS.set(1, sy, 1);
    tmpM.compose(tmpV, tmpQ, tmpS);
    inst.setMatrixAt(idx, tmpM);
  };

  const drawBlind = (): void => {
    const yb = K.barY(cur.s);
    for (let i = 1; i <= K.N_SLAT; i++) slats[i - 1]!.position.y = K.slatY(i, yb);
    bottomRail.position.y = yb;
    for (const m of ladders) m.scale.y = Math.max(0.001, K.RAIL_Y + 0.005 - yb);
    for (const m of lifts) m.scale.y = Math.max(0.001, K.RAIL_Y + 0.005 - (yb + 0.03));
    const L = 0.6 + cur.s;
    pullG.rotation.z = cur.psi;
    for (const m of strands) m.scale.y = L + 0.01;
    tassel.position.y = -L;
    tipPull0.position.y = -L / 2;
    const sn = Math.sin(cur.psi);
    const cs = Math.cos(cur.psi);
    const ex = K.PULL_X + (L + 0.14) * sn;
    const ey = K.RAIL_Y - (L + 0.14) * cs;
    handA0.grp.visible = cur.hand > 0;
    if (cur.hand > 0) {
      handA0.place(ex + 0.03 * sn, ey - 0.03 * cs, 0, Math.atan2(-cs, sn));
      handA0.set(cur.hand === 1 ? 0.45 : 0.25);
    }
    labBar0.position.set(-0.3, yb - 0.25, 0.4);
    labPull0.position.set(K.PULL_X + L * sn + 0.4, K.RAIL_Y - L * cs + 0.25, 0.3);
  };

  const drawLock = (): void => {
    const yp = K.pinY(cur.u);
    pinG.position.set(K.PIN_X, yp, 0);
    K.cordOf(cur.u, cur.psi, cord);
    // 줄 조각
    const n = Math.min(CAP, Math.ceil(cord.total / STEP));
    for (let k = 0; k < n; k++) {
      const a0 = k * STEP;
      const len = Math.min(STEP, cord.total - a0);
      K.cordAt(a0 + len / 2, cord, pa);
      const ang = Math.atan2(-pa[2]!, pa[3]!);
      const sy = k === n - 1 ? len / STEP : 1.08;
      place(cordInst, 2 * k, pa[0]!, pa[1]!, -K.STRAND_Z, ang, sy);
      place(cordInst, 2 * k + 1, pa[0]!, pa[1]!, K.STRAND_Z, ang, sy);
    }
    cordInst.count = 2 * n;
    cordInst.instanceMatrix.needsUpdate = true;
    // 줄 위의 짙은 띠: 간격 .15, 줄과 함께 움직인다(s 가 늘면 아래쪽으로)
    const base = ((cur.s % 0.15) + 0.15) % 0.15;
    let m = 0;
    for (let i = 0; i < NM; i++) {
      const a = base + 0.15 * i + 0.03;
      if (a > cord.total - 0.03) break;
      K.cordAt(a, cord, pa);
      const ang = Math.atan2(-pa[2]!, pa[3]!);
      place(markInst, 2 * m, pa[0]!, pa[1]!, -K.STRAND_Z, ang, 1);
      place(markInst, 2 * m + 1, pa[0]!, pa[1]!, K.STRAND_Z, ang, 1);
      m++;
    }
    markInst.count = 2 * m;
    markInst.instanceMatrix.needsUpdate = true;
    // 손잡이 추와 손 화살표
    tasselBig.position.set(cord.x5, cord.y5, 0);
    tasselBig.rotation.z = cur.psi;
    const sn = Math.sin(cur.psi);
    const cs = Math.cos(cur.psi);
    handA1.grp.visible = cur.hand > 0;
    if (cur.hand > 0) {
      handA1.place(cord.x5 + 0.21 * sn, cord.y5 - 0.21 * cs, 0, Math.atan2(-cs, sn));
      handA1.set(cur.hand === 1 ? 0.28 : 0.18);
    }
    // 마찰이 핀을 끄는 힘: 핀이 움직이는 동안만, 움직이는 쪽으로
    const dOn = dragOn();
    dragArrow.grp.visible = dOn;
    if (dOn) {
      const up = du > 0;
      dragArrow.place(0.37, yp + (up ? -0.11 : 0.11), 0.1, up ? Math.PI / 2 : -Math.PI / 2);
      tipDrag2.position.set(0.37, yp, 0.1);
      labDrag.position.set(1.25, 1.85 + yp + (up ? 0.12 : -0.12), 0.4);
    }
    // 핀이 줄을 받침에 누르는 힘(물렸을 때, 2단계)
    const bite = stage === 2 && cur.u > 0.95;
    biteArrow.grp.visible = bite;
    if (bite) {
      const d = Math.hypot(K.PIN_X, yp);
      biteArrow.place(K.PIN_X, yp, 0.17, Math.atan2(-yp / d, -K.PIN_X / d));
    }
    weightPull.grp.visible = true;
    // 지시선 자리
    tipSlot1.position.y = cur.u > 0.5 ? -0.235 : 0.065;
    tipCordMid2.position.set(cord.x3 + 0.1 * Math.sin(cord.phi), cord.y3 - 0.1 * Math.cos(cord.phi), 0.081);
    tipHand1.position.set((cord.x4 + cord.x5) / 2, (cord.y4 + cord.y5) / 2, 0.081);
    labPin1.position.set(1.45, 1.85 + 0.12 * cur.u, 0.4);
    labHand1.position.set(0.95, 0.8, 0.3);
  };

  const apply = (): void => {
    if (resetting) {
      const k = K.sm(rT / 0.6);
      cur.s = from.s + (0 - from.s) * k;
      cur.u = from.u + (1 - from.u) * k;
      cur.psi = from.psi + (0 - from.psi) * k;
      cur.hand = 0;
      cur.phase = K.PH_RESET;
      du = (1 - from.u) * (K.sm((rT + 0.01) / 0.6) - k);
    } else if (manual) {
      cur.s = man.s;
      cur.u = man.u;
      cur.psi = man.psi;
      cur.hand = man.hand;
      cur.phase = man.phase;
      du = man.du;
    } else {
      K.autoAt(tm, auto);
      cur.s = auto.s;
      cur.u = auto.u;
      cur.psi = auto.psi;
      cur.hand = auto.hand;
      cur.phase = auto.phase;
      const a = K.autoAt(tm + 0.01, tmpSt);
      du = a.u - auto.u;
      if (Math.abs(du) < 0.002) du = 0;
    }
    for (const b of byStage) b.o.visible = b.st.includes(stage);
    if (stage === 0) drawBlind();
    else drawLock();
    for (const l of labs) l.w.visible = l.st === stage && l.show();
    // 2단계 줄 이름표 표시 중 하나는 숨겨 둘 때도 손 화살표가 가리지 않게 한다
  };
  const tmpSt = K.newState();

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 조작 ─────────────
  const startManual = (): void => {
    if (manual && !resetting) return;
    man.s = cur.s;
    man.u = cur.u;
    man.psi = cur.psi;
    man.du = 0;
    resetting = false;
    manual = true;
  };

  // ───────────── 화면 글 ─────────────
  const phaseText = (): string => K.PHASE_TEXT[cur.phase] ?? '';
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '블라인드 높이', value: `${K.heightPct(K.barY(cur.s))}%` });
    out.push({ label: '톱니 핀', value: cur.u >= 0.999 ? '줄을 물었어요(잠김)' : cur.u <= 0.001 ? '내려가 있어요(풀림)' : '끌려 가는 중' });
    const deg = cur.psi / DEG;
    out.push({ label: '줄 기울기', value: deg < -1 ? `가운데 쪽 ${Math.round(-deg)}°` : deg > 1 ? `바깥 쪽 ${Math.round(deg)}°` : '곧게' });
    out.push({ label: '지금', value: phaseText() });
    const principle = [
      '블라인드의 무게는 늘 줄을 위 틀 속으로 당겨요. 그런데 줄이 위로 움직이면 핀이 줄을 물어 멈춰요.',
      '줄이 위로 움직이면 줄에 닿은 톱니 핀이 마찰로 끌려 올라가요. 홈의 위쪽은 받침과 가까워서 줄이 그 사이에 물려요.',
      '무게가 줄을 세게 당길수록 핀도 세게 끌려 올라가 더 세게 물어요. 줄을 아래로 당기면 핀이 끌려 내려가 풀리고, 가운데 쪽으로 기울이면 줄이 핀에서 떨어져요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '잠금 장치는 아주 크게 그렸고 앞벽을 뺐어요. 줄은 두 가닥, 살은 12장만 그렸어요.' });
    out.push({ label: '메모', value: '잠기기 전에 블라인드가 조금 미끄러져 내려와요. 그 길이는 보기용이에요. 핀이 홈에서 미끄러진다고 보았고, 굴러가는 톱니 바퀴를 쓰는 제품도 있어요.' });
    out.push({ label: '메모', value: '어느 쪽으로 기울여야 풀리는지는 제품마다 다를 수 있어요. 손은 보라 화살표로 나타냈어요.' });
    if (stage === 0) out.push({ label: '메모', value: '위 틀 속의 잠금 장치는 안 보여요. 「줄 잠금 속」에서 크게 그렸어요. 줄이 늘어지는 모습을 살과 겹치지 않게 살의 폭을 위 틀보다 좁게 그렸어요.' });
    out.push({ label: '메모', value: '손으로 조작할 때: 줄을 당겼다 놓으면 잠기고, 가운데로 기울인 채 살짝 당겼다 풀어야 블라인드가 내려가요. 물린 채 기울이기만 해서는 내려가지 않아요.' });
    return out;
  };

  const views = [
    { pos: [0.9, 2.0, 5.6] as [number, number, number], target: [-0.2, 1.75, 0] as [number, number, number] },
    { pos: [0.25, 1.75, 4.1] as [number, number, number], target: [0.25, 1.6, 0] as [number, number, number] },
    { pos: [0.62, 1.8, 2.45] as [number, number, number], target: [0.55, 1.72, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '올리고 내리기', hint: '줄을 당기면 올라가고, 놓으면 조금 내려오다 멈춰요. 가운데 쪽으로 기울이면 내려가요.', view: views[0]! },
      { id: 'inside', label: '줄 잠금 속', hint: '줄이 위로 움직이면 주황 톱니 핀이 끌려 올라가 줄을 받침에 물어요.', view: views[1]! },
      { id: 'bite', label: '무는 까닭', hint: '살의 무게가 줄을 당길수록 핀이 더 세게 물어요. 가운데 쪽으로 기울이면 줄이 핀에서 떨어져요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'pull', label: '당김', min: 0, max: 100, step: 1, value: 0, unit: '%' },
      { id: 'tilt', label: '기울기', min: K.PSI_MIN, max: K.PSI_MAX, step: 1, value: 0, unit: '°' }
    ],
    presets: [
      { label: '끝까지 당김', values: { pull: 100, tilt: 0 } },
      { label: '놓기', values: { pull: 0, tilt: 0 } },
      { label: '가운데로 기울여 놓기', values: { tilt: -10, pull: 0 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'pull' && id !== 'tilt') return;
      startManual();
      if (id === 'pull') man.tPull = (K.clamp(value, 0, 100) / 100) * K.S_MAX;
      else man.tTilt = K.clamp(value, K.PSI_MIN, K.PSI_MAX) * DEG;
      if (!live()) K.manSettle(man);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      man.tPull = 0;
      man.tTilt = 0;
      if (live() && !resetting) {
        from.s = cur.s;
        from.u = cur.u;
        from.psi = cur.psi;
        resetting = true;
        rT = 0;
      } else if (!resetting) {
        manual = false;
        tm = 0;
      }
      apply();
    },
    isManual: () => manual && !resetting,
    notes,
    update(dt: number, speed: number): void {
      lastUpd = nowMs();
      const sp = Math.max(0, speed);
      if (resetting) {
        rT += dt;
        if (rT >= 0.6) {
          resetting = false;
          manual = false;
          tm = 0;
        }
      } else if (manual) {
        K.manStep(man, dt * sp);
      } else {
        tm += dt * sp;
      }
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
