// 121 등받이 각도 조절 — 손잡이(돌림 바퀴)가 편심 캠을 돌리면 이가 15 개인 원판이 이가 16 개인 고리 안에서 흔들리며 굴러,
// 캠 한 바퀴에 이 하나(24°)만큼만 돈다. 원판에 붙은 등받이가 천천히 눕고 선다. 등이 미는 힘은 캠을 돌리지 못한다(스스로 잠김).
// 설계표 docs/modern100-sheets/121.md · 식은 kit/k121.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 14 초).
// 좌표: 앞(+z)에서 본 x·y 평면, 장치 중심 O(−0.35, 1.32). 돌림 바퀴·축·캠 묶음(handG)은 O 에 원점, rotation.z = φ.
// 원판 묶음(discG)은 원판 중심 Cd 에 원점, rotation.z = ψd. 등받이 묶음(backG)은 원판 묶음의 자식, rotation.z = 8°.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k121';

const DEG = K.DEG;
const [OX, OY] = K.O;
const PURPLE = 0x7a4fd0;
const ORANGE = 0xf08c1e;
const BLUE = 0x2f7fd8;
const PIN_BLUE = 0x5aa0e6;
const DARK = 0x4d5a64;
const CUSHION = 0x6f8796;
const RED = 0xd94a3a;
const YEL = 0xf2b619;

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** x·y 모양을 z0~z1 두께의 판으로 */
function slab(shape: THREE.Shape, z0: number, z1: number, segs = 64): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 원 모양(가운데 cx, cy) */
function circleShape(cx: number, cy: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(cx, cy, r, 0, Math.PI * 2, false);
  return s;
}

/** 고리 판(반지름 rIn~rOut, 가운데 cx, cy, z0~z1) */
function annulusZ(cx: number, cy: number, rIn: number, rOut: number, z0: number, z1: number, segs = 96): THREE.BufferGeometry {
  const s = circleShape(cx, cy, rOut);
  s.holes.push(circlePath(cx, cy, rIn));
  return slab(s, z0, z1, segs);
}

/** +x 방향 화살표(깊이 검사를 끄고 나중에 그린다) */
function makeArrow(name: string, color: number, len: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const hl = 0.1;
  const barG = new THREE.CylinderGeometry(0.016, 0.016, len - hl, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate((len - hl) / 2, 0, 0);
  const headG = new THREE.ConeGeometry(0.045, hl, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(len - hl / 2, 0, 0);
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
  return grp;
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

export default function buildD121(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matFrame = paint(DARK, { roughness: 0.55 });
  const matCushion = paint(CUSHION, { roughness: 0.85 });
  const matBlue = paint(BLUE, { roughness: 0.45 });
  const matPin = paint(PIN_BLUE, { roughness: 0.4 });
  const matDisc = paint(ORANGE, { roughness: 0.45 });
  const matArm = paint(ORANGE, { roughness: 0.45 });
  const matWhite = paint(0xffffff, { roughness: 0.5 });
  const matTube = paint(0x8fa2af, { roughness: 0.4, metalness: 0.3 });
  const matCam = paint(PURPLE, { roughness: 0.45 });
  const matHand = paint(PURPLE, { roughness: 0.45 }); // 속 보기 단계에서는 돌림 바퀴를 숨긴다(반투명이면 원판 위가 분홍빛으로 탁했다)
  const matShaft = steel();
  const matLobe = glow(YEL, 1.0);

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geo, mat), name);

  // ───────────── 좌석(고정) ─────────────
  {
    const legs: THREE.BufferGeometry[] = [];
    for (const [x0, x1] of [[-0.65, -0.55], [1.25, 1.35]] as const) for (const [z0, z1] of [[-0.25, -0.15], [0.25, 0.35]] as const) legs.push(boxGeo(x0, x1, 0.18, 0.8, z0, z1));
    g.add(mk(merge(legs), matFrame, 'seatLegs'));
  }
  // 좌석 틀: 앞면을 .41 로(설계표 .42) — 좌석 쪽 판의 앞면 .42 와 겹쳐 깜박이지 않게
  g.add(mk(boxGeo(-0.7, 1.45, 0.8, 0.9, -0.26, 0.41), matFrame, 'seatFrame'));
  g.add(mk(rboxGeo(-0.45, 1.4, 0.9, 1.14, -0.24, 0.26, 0.04), matCushion, 'seatCushion'));

  // ───────────── 좌석 쪽 판·둥근 이 고리·둥근 이(고정, 파랑) ─────────────
  g.add(mk(annulusZ(OX, OY, 0.055, 0.66, 0.36, 0.42), matBlue, 'bracket'));
  g.add(mk(annulusZ(OX, OY, 0.52, 0.66, 0.42, 0.495), matBlue, 'ring'));
  {
    // 둥근 이 앞면은 고리 앞면(.495)보다 .004 내민다(같은 자리면 색이 깜박인다)
    const pins: THREE.BufferGeometry[] = [];
    for (let k = 0; k < K.N; k++) {
      const c = K.pinCenter(k);
      pins.push(cylGeo('z', K.RR_DRAW, 0.42, 0.499, c[0], c[1], 32));
    }
    g.add(mk(merge(pins), matPin, 'pins'));
  }

  // ───────────── 돌림 바퀴·축·캠(handG, rotation.z = φ) ─────────────
  const handG = named(new THREE.Group(), 'handG');
  handG.position.set(OX, OY, 0);
  g.add(handG);
  {
    // 축: z .36~.78, 앞 끝은 둥글게 깎은 작은 뚜껑(돌림 바퀴 앞면 .76 보다 .02 앞)
    const sg = lathe(rodProfile(0.05, 0.36, 0.78, 0, 0.012), 32);
    sg.rotateX(Math.PI / 2); // y → z
    handG.add(mk(sg, matShaft, 'shaft'));
    // 편심 캠: 중심이 축에서 E 만큼 비켜 있다
    handG.add(mk(cylGeo('z', K.CAM_R, 0.425, 0.5, K.E, 0, 64), matCam, 'cam'));
    handG.add(mk(cylGeo('z', 0.02, 0.5, 0.503, 0.11, 0, 16), matWhite, 'camDot'));
    // 돌림 바퀴: r .30, 가장자리 홈 12 개(r .29), 손잡이 혹
    const pts: K.V2[] = [];
    for (let k = 0; k < 12; k++) {
      const a0 = k * 30;
      for (let d = 4; d <= 26; d += 2) pts.push([0.3 * Math.cos((a0 + d) * DEG), 0.3 * Math.sin((a0 + d) * DEG)]);
      for (let d = 26; d <= 34; d += 2) pts.push([0.29 * Math.cos((a0 + d) * DEG), 0.29 * Math.sin((a0 + d) * DEG)]);
    }
    const wheel = slab(shapeFrom(pts), 0.7, 0.76, 4);
    const knob = cylGeo('z', 0.03, 0.75, 0.86, 0, 0.22, 20); // 바퀴 속에 .01 묻는다
    handG.add(mk(merge([wheel, knob]), matHand, 'handwheel'));
  }
  const handwheel = handG.getObjectByName('handwheel')!;

  // 손이 돌리는 방향(보라 굽은 화살표): 손잡이가 도는 동안만 보인다. 반시계로 그리고, 시계 방향은 rotation.y = π 로 뒤집는다.
  // 반지름 .40(돌림 바퀴 r .30 바깥), 속 보기 단계에서는 돌림 바퀴를 숨기므로 .22 로 줄여 캠 둘레에 둔다.
  const TURN_R = 0.4;
  const turnArrow = named(new THREE.Group(), 'turnArrow');
  turnArrow.position.set(OX, OY, 0.8);
  g.add(turnArrow);
  {
    const R = TURN_R;
    const a0 = 40 * DEG;
    const arc = 230 * DEG;
    const m = glow(PURPLE, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    const tg = new THREE.TorusGeometry(R, 0.022, 8, 48, arc);
    tg.rotateZ(a0);
    const a1 = a0 + arc;
    const hl = 0.13;
    const hg = new THREE.ConeGeometry(0.06, hl, 16);
    hg.rotateZ(a1);
    hg.translate(R * Math.cos(a1) - (hl / 2) * Math.sin(a1), R * Math.sin(a1) + (hl / 2) * Math.cos(a1), 0);
    for (const [geo, nm] of [[tg, 'arc'], [hg, 'head']] as const) {
      const o = named(mesh(geo, m), nm);
      o.castShadow = false;
      o.receiveShadow = false;
      o.renderOrder = 8;
      turnArrow.add(o);
    }
    turnArrow.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(turnArrow, { kind: 'arrow' });
  }

  // ───────────── 원판과 등받이(discG: 위치 Cd, rotation.z = ψd) ─────────────
  const discG = named(new THREE.Group(), 'discG');
  g.add(discG);
  {
    const s = shapeFrom(K.profile(3600));
    s.holes.push(circlePath(0, 0, K.HOLE_R));
    // 구멍 원의 나눔을 64 로(4 이면 구멍이 팔각형이 되어 안쪽 반지름 .133 < 캠 .14 — 캠 앞면과 원판 앞면(.50)이 겹쳐 가장자리가 깜박였다)
    discG.add(mk(slab(s, 0.425, 0.5, 64), matDisc, 'disc'));
    // 흰 표시: 로컬 +y 에서 시계 쪽으로 20°(설계표는 +y — 등받이 팔 띠가 덮어 20° 옮겼다)
    const mg = boxGeo(-0.015, 0.015, 0.405, 0.435, 0.5, 0.503);
    mg.rotateZ(-20 * DEG);
    discG.add(mk(mg, matWhite, 'discMark'));
  }
  const backG = named(new THREE.Group(), 'backG');
  backG.rotation.z = K.BETA0;
  discG.add(backG);
  {
    // 등받이 팔: 원판 중심 둘레 고리 r .30~.40 + 띠(고리 속으로 .02 들어가 한 몸)
    const armRing = annulusZ(0, 0, 0.3, 0.4, 0.5, 0.54, 72);
    const strip = boxGeo(-0.06, 0.06, 0.38, 1.1, 0.5, 0.54);
    backG.add(mk(merge([armRing, strip]), matArm, 'backArm'));
    backG.add(mk(boxGeo(-0.2, 0.06, 0.95, 1.1, 0.3, 0.5), matArm, 'backLink'));
    backG.add(mk(boxGeo(-0.2, -0.12, 0.1, 1.7, 0.26, 0.34), matTube, 'backTube'));
    backG.add(mk(rboxGeo(-0.32, 0, 0.05, 1.75, -0.24, 0.26, 0.04), matCushion, 'backCushion'));
  }
  // 등이 미는 힘(빨강): 쿠션 앞쪽 빈 곳(로컬 x .47)에서 뒤(로컬 −x)로 .45, 촉 끝이 쿠션 앞면 가운데(x .02)에 닿는다.
  // 설계표는 앞면에서 쿠션 속으로 그렸으나 쿠션과 겹쳐 등받이 팔을 가리키는 것처럼 보여 앞쪽으로 옮겼다
  const pushArrow = makeArrow('pushArrow', RED, 0.45);
  pushArrow.position.set(0.47, 1.1, 0);
  pushArrow.rotation.z = Math.PI;
  backG.add(pushArrow);

  // 원판이 가장 깊이 기댄 둥근 이를 두르는 노란 고리(속 보기 단계만). 원판 앞면(.50)보다 앞에 둔다
  const lobeHint = mk(annulusZ(0, 0, 0.058, 0.075, 0.503, 0.506, 40), matLobe, 'lobeHint');
  lobeHint.castShadow = false;
  lobeHint.receiveShadow = false;
  lobeHint.userData.noAO = true;
  setMM(lobeHint, { kind: 'flow' });
  g.add(lobeHint);

  // ───────────── 지시선 자리 ─────────────
  tipMesh('ringTip', g, 0.12, 1.7, 0.496);
  // 돌림 바퀴 앞면 오른쪽 아래(둥글고 제자리에서 돌므로 고정 자리에 둔다)
  tipMesh('wheelTip', g, OX + 0.24 * Math.cos(-40 * DEG), OY + 0.24 * Math.sin(-40 * DEG), 0.761);
  // 캠 앞면: O 에서 .09(캠은 O 둘레 r .14 − .024 = .116 안을 늘 덮는다) — 캠 가장자리에 고정하면 캠이 비켜 돌 때 선 끝이 원판으로 넘어갔다
  // 원판 앞면: O 에서 .25(캠 구멍 .144+.024 와 등받이 팔 고리 .30−.024 사이라 늘 원판 위). 물결 끝에 두면 원판이 흔들릴 때 틈으로 넘어갔다
  tipMesh('discTip', g, OX + 0.25 * Math.cos(150 * DEG), OY + 0.25 * Math.sin(150 * DEG), 0.502);
  tipMesh('camTip', g, OX + 0.09 * Math.cos(-38 * DEG), OY + 0.09 * Math.sin(-38 * DEG), 0.504);
  {
    const dx = -1.05 - OX;
    const dy = 0.85 - OY;
    const l = Math.hypot(dx, dy);
    tipMesh('shaftTip', g, OX + (0.05 * dx) / l, OY + (0.05 * dy) / l, 0.6);
  }

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    k: number;
    pos: [number, number, number];
    target: string | null;
    still?: boolean;
    onBack?: boolean;
    /** 등이 미는 힘 화살표가 보일 때만 */
    push?: boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '돌림 바퀴(손)', k: 0.62, pos: [-0.35, 0.8, 1.25], target: 'handwheel', still: true },
    { stage: 0, text: '등받이', k: 0.62, pos: [-0.5, 1.9, 0.4], target: 'backCushion', onBack: true },
    { stage: 0, text: '좌석', k: 0.62, pos: [1.1, 1.55, 0.6], target: 'seatCushion' },
    { stage: 0, text: '각도 조절 장치', k: 0.6, pos: [0.55, 2.2, 0.9], target: 'ringTip' },
    { stage: 1, text: '둥근 이 고리 16(좌석 쪽, 고정)', k: 0.5, pos: [0.35, 2.05, 0.6], target: 'ringTip' },
    { stage: 1, text: '원판 15(등받이 쪽)', k: 0.5, pos: [-1.15, 1.95, 0.6], target: 'discTip' },
    { stage: 1, text: '편심 캠', k: 0.5, pos: [0.3, 0.85, 0.75], target: 'camTip' },
    { stage: 1, text: '축', k: 0.48, pos: [-1.05, 0.85, 0.75], target: 'shaftTip' },
    { stage: 1, text: '흰 표시: 이 하나씩', k: 0.45, pos: [-0.35, 2.12, 0.6], target: 'discMark' },
    { stage: 2, text: '등이 미는 힘', k: 0.6, pos: [0.6, 1.32, 0.3], target: null, onBack: true, push: true },
    // 손잡이를 돌리는 동안에는 이 글이 틀린 말이 되므로 등이 미는 힘과 함께 멈춰 있을 때만 보인다
    { stage: 2, text: '캠과 돌림 바퀴는 돌지 않아요', k: 0.5, pos: [0.45, 1.05, 1.0], target: 'wheelTip', push: true },
    { stage: 2, text: '원판이 둥근 이에 기댐', k: 0.5, pos: [0.5, 1.95, 0.8], target: 'ringTip' }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true; // 제자리에서 도는 둥근 부품 — 선 끝을 처음 자리에 고정
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    (def.onBack === true ? backG : tagRoot).add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1; // update 를 아직 못 받았으면 조작이 바로 목표 자세로 간다
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let manual = false;
  let nT = 0; // 조작 목표
  let nM = 0; // 조작 중 지금 값(움직이는 중에는 목표로 손잡이 빠르기로 다가간다)
  const MAN_RATE = 1.2; // 바퀴/초
  let cur = { n: 0, hold: false };

  const apply = (): void => {
    const n = manual ? nM : K.nAuto(tm);
    const hold = manual ? Math.abs(nM - nT) < 1e-6 : K.holdAuto(tm);
    cur = { n, hold };
    // 손이 돌리는 방향 화살표: 눕힘(n 이 늚)은 앞에서 보아 시계 방향(φ 가 줄어듦)
    const dir = manual ? (hold ? 0 : Math.sign(nT - nM)) : K.dirAuto(tm);
    turnArrow.visible = dir !== 0;
    turnArrow.rotation.y = dir > 0 ? Math.PI : 0;
    const ts = stage === 1 ? 0.22 / TURN_R : 1;
    turnArrow.scale.set(ts, ts, ts);
    const phi = K.phiOf(n);
    handG.rotation.z = phi;
    const c = K.discCenter(phi);
    discG.position.set(c[0], c[1], 0);
    discG.rotation.z = K.discRot(phi);

    lobeHint.visible = stage === 1;
    if (lobeHint.visible) {
      const p = K.pinCenter(K.deepestPin(phi));
      lobeHint.position.set(p[0], p[1], 0);
    }
    // 속 보기 단계: 돌림 바퀴를 숨겨 캠이 보이게 한다. 등받이 팔은 불투명하게 둔다(원판이 등받이를 나른다는 것이 보이게)
    handwheel.visible = stage !== 1;

    const showPush = stage === 2 && hold;
    pushArrow.visible = showPush;
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (def.push === true) vis = vis && showPush;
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
    if (id !== 'turns') return;
    nT = K.clamp(v, 0, 2);
    if (!manual) {
      manual = true;
      nM = K.nAuto(tm); // 지금 자세에서 시작
    }
    if (stopped()) nM = nT; // 정지 중이면 바로 목표 자세
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const n = cur.n;
    const out: MovementNote[] = [];
    out.push({ label: '손잡이 돌린 바퀴', value: `${n.toFixed(2)}바퀴` });
    out.push({ label: '원판(등받이)이 돈 각', value: `${(24 * n).toFixed(1)}°` });
    out.push({ label: '등받이 각', value: `${(8 + 24 * n).toFixed(1)}°` });
    out.push({ label: '손잡이 : 등받이', value: '15 : 1' });
    const principle = [
      '돌림 바퀴를 많이 돌려야 등받이가 조금 움직여요. 그래서 작은 손힘으로 무거운 등받이를 움직이고, 각을 곱게 맞출 수 있어요.',
      '캠은 축에서 비켜 붙어 있어요. 캠이 돌면 원판은 고리의 둥근 이에 기대며 흔들려 굴러요. 원판의 이가 하나 적어서 한 바퀴 구르는 동안 이 하나만큼만 돌아요.',
      '등이 미는 힘은 원판과 둥근 이 사이로 전해져 캠의 가운데 가까이를 지나요. 캠을 돌리는 팔이 아주 짧아 마찰에 막혀서 손잡이가 저절로 돌지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '실물은 이가 훨씬 많고 작아요. 이를 보이려고 16 개와 15 개로 크게 그려서 한 바퀴에 24° 나 움직여요. 장치는 실물보다 크게, 의자는 작게 그렸어요.' });
    out.push({ label: '메모', value: '등받이가 작은 원을 그리며 조금 흔들리는 것은 원판이 캠을 따라 흔들리기 때문이에요. 실물에서는 아주 작아요.' });
    out.push({ label: '메모', value: '색: 파랑은 좌석 쪽(고정), 주황은 등받이 쪽(움직임), 보라는 손이 돌리는 부품, 빨강은 등이 미는 힘이에요.' });
    out.push({ label: '메모', value: '보라 굽은 화살표는 손이 돌림 바퀴를 돌리는 방향이에요. 손잡이가 도는 동안만 보여요.' });
    if (stage === 1) out.push({ label: '메모', value: '속의 캠이 보이게 돌림 바퀴를 숨겼어요(돌림 바퀴는 축 앞 끝에 붙어 캠과 함께 돌아요). 노란 고리는 지금 원판이 가장 깊이 기댄 둥근 이예요.' });
    if (stage === 2) out.push({ label: '메모', value: '캠은 돌림 바퀴 바로 뒤에 있어 가려 보이지 않지만, 같은 축에 붙어 있어 돌림 바퀴가 멈춰 있으면 캠도 멈춰 있어요. 빨간 화살표는 손잡이가 멈춰 있을 때 보여요. 실물은 좌석 양쪽에 장치가 하나씩 있고 가운데 막대로 이어져 함께 돌아요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'seat', label: '의자 전체', hint: '손이 보라 돌림 바퀴를 굽은 화살표 쪽으로 돌리면 등받이가 천천히 눕고 서요. 등받이 아래의 둥근 장치를 보세요.', view: { pos: [1.75, 2.45, 4.35], target: [-0.2, 1.62, 0.15] } },
      { id: 'inside', label: '이 하나 차이', hint: '주황 원판은 이가 15 개, 파랑 고리는 16 개예요. 보라 캠이 한 바퀴 돌면 원판은 흔들리며 굴러 흰 표시가 이 하나만큼만 움직여요.', view: { pos: [-0.2, 1.5, 2.95], target: [-0.35, 1.36, 0.45] } },
      { id: 'lock', label: '스스로 잠김', hint: '등이 등받이를 밀어도(빨간 화살표) 보라 캠과 돌림 바퀴는 돌지 않아요. 그래서 손을 놓아도 각이 그대로예요.', view: { pos: [1.75, 2.55, 4.2], target: [-0.3, 1.8, 0.3] } }
    ],
    setStage,
    controls: [{ id: 'turns', label: '손잡이 돌린 바퀴', min: 0, max: 2, step: 0.05, value: 0, unit: '바퀴' }],
    presets: [
      { label: '세우기', values: { turns: 0 } },
      { label: '한 바퀴', values: { turns: 1 } },
      { label: '눕히기', values: { turns: 2 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual) return;
      // 지금 n 이 되는 자동 시각으로 이어 붙여 자세가 튀지 않게 한다
      tm = tm - K.mod(tm, K.T) + K.autoTimeFor(nM);
      manual = false;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      if (manual && nM !== nT) {
        const step = MAN_RATE * Math.abs(dt * speed);
        nM = nM < nT ? Math.min(nT, nM + step) : Math.max(nT, nM - step);
      }
      apply();
    },
    view: { pos: [1.75, 2.45, 4.35], target: [-0.2, 1.62, 0.15] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
