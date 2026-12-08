// 098 공 던지는 기계 — 두 바퀴가 서로 반대로 돌아 공을 쏜다. 식은 kit/k098.ts, 설계표는 docs/modern100-sheets/098.md.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { extrude, merge, mesh } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k098';

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 의 drivePostTip 방법) */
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

/** 화살표 공용 재질: 깊이 검사·쓰기 끔, 나중에 그린다 */
function arrowMat(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  return m;
}

function markArrow(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
  });
  setMM(o, { kind: 'arrow' });
}

/** +x 로 선 납작 화살표. shaft 는 scale.x 로, head 는 position.x 로 길이를 바꾼다 */
function makeFlatArrow(name: string, color: number): { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh } {
  const grp = named(new THREE.Group(), name);
  const m = arrowMat(color);
  const sg = boxGeo(0, 1, -0.016, 0.016, -0.006, 0.006);
  const shaft = mesh(sg, m);
  const hg = new THREE.BufferGeometry().setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0.055, 0, 0, -0.055, 0, 0.1, 0, 0], 3)
  );
  hg.computeVertexNormals();
  const head = mesh(hg, m);
  head.castShadow = shaft.castShadow = false;
  shaft.renderOrder = head.renderOrder = 8;
  grp.add(shaft, head);
  markArrow(grp);
  return { grp, shaft, head };
}

/** xy 평면의 납작 호 화살표(카메라를 향한 리본 + 삼각 머리). z 는 그룹 위치로 정한다 */
function makeArcArrow(name: string, color: number, r: number, a0: number, a1: number): THREE.Mesh {
  const m = arrowMat(color);
  m.side = THREE.DoubleSide; // 각이 줄어드는 호는 뒷면이 앞을 향한다
  const hl = Math.min(0.12, 0.6 * r); // 머리의 길이(밑변에서 접선 쪽)
  const ha = hl / r; // 머리의 각 길이
  const w = 0.36 * hl; // 리본 폭
  const dir = Math.sign(a1 - a0);
  const tb = a1 - ha * dir; // 머리 밑변의 각
  const segs = 26;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const th = a0 + (tb - a0) * (i / segs);
    const c = Math.cos(th);
    const s = Math.sin(th);
    pos.push((r - w / 2) * c, (r - w / 2) * s, 0, (r + w / 2) * c, (r + w / 2) * s, 0);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const hw = 0.55 * hl; // 머리 밑변의 반폭
  const cb = Math.cos(tb);
  const sb = Math.sin(tb);
  const base = pos.length / 3;
  pos.push((r - hw) * cb, (r - hw) * sb, 0, (r + hw) * cb, (r + hw) * sb, 0, r * cb - dir * hl * sb, r * sb + dir * hl * cb, 0);
  idx.push(base, base + 1, base + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const o = named(mesh(g, m), name);
  o.castShadow = false;
  o.renderOrder = 8;
  markArrow(o);
  return o;
}

/** 바퀴 하나: 고정 부모(pivot, 이름표 점) + 도는 부분(spin). 무늬는 테두리를 10° 조각으로 나눠 흰색을 섞는다 */
function buildWheel(name: string, color: number): { pivot: THREE.Group; spin: THREE.Group } {
  const pivot = named(new THREE.Group(), `${name}Pivot`);
  const spin = named(new THREE.Group(), `${name}Spin`);
  pivot.add(spin);
  const sec = Math.PI / 18; // 10°
  const sector = (a0: number, a1: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.42, a0, a1, false);
    s.absarc(0, 0, 0.33, a1, a0, true);
    s.closePath();
    return s;
  };
  const colGeos: THREE.BufferGeometry[] = [];
  const whGeos: THREE.BufferGeometry[] = [];
  // 72° 간격의 흰 조각 다섯 개(10°)와 그 사이의 색 조각 다섯 개(62°). 한 주기에 14.8바퀴 = 74칸이라 이음매가 같다
  for (let i = 0; i < 5; i++) {
    const a0 = (i * 2 * Math.PI) / 5;
    whGeos.push(extrude(sector(a0, a0 + sec), 0.13, 0, 8));
    colGeos.push(extrude(sector(a0 + sec, a0 + (2 * Math.PI) / 5), 0.13, 0, 48));
  }
  spin.add(named(mesh(merge(colGeos), paint(color)), `${name}Rim`));
  spin.add(named(mesh(merge(whGeos), paint(0xf5f7f8, { roughness: 0.5 })), `${name}RimWhite`));
  const sps: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const bg = new THREE.BoxGeometry(0.05, 0.27, 0.08);
    bg.translate(0, 0.2, 0);
    bg.rotateZ((i * 2 * Math.PI) / 5);
    sps.push(bg);
  }
  spin.add(named(mesh(merge(sps), paint(color)), `${name}Spokes`));
  const hubShape = new THREE.Shape();
  hubShape.absarc(0, 0, 0.07, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.025, 0, Math.PI * 2, true);
  hubShape.holes.push(hole);
  spin.add(named(mesh(extrude(hubShape, 0.08), paint(color)), `${name}Hub`));
  const ax = new THREE.CylinderGeometry(0.025, 0.025, 0.265, 14);
  ax.rotateX(Math.PI / 2);
  ax.translate(0, 0, -0.0475);
  spin.add(named(mesh(ax, steel()), `${name}Axle`));
  return { pivot, spin };
}

export default function buildD098(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 2.4));
  const bp = named(new THREE.Group(), 'bite'); // 물림 자리
  bp.position.set(-1.05, 1.75, 0);
  g.add(bp);

  const matPost = paint(0x6b7f8b);
  const matMotor = paint(0x374955);

  // 모터 받침 기둥(세계 좌표, 고정)
  g.add(named(mesh(merge([boxGeo(-1.2, -0.9, 0.18, 2.6, -0.74, -0.66), boxGeo(-1.35, -0.75, 0.18, 0.23, -0.85, -0.25)]), matPost), 'motorPost'));

  // 바퀴 둘: 위는 +, 아래는 − 로 돈다. 이름표 점은 돌지 않는 pivot 에 둔다
  const wu = buildWheel('upperWheel', 0x2f7fd8);
  wu.pivot.position.set(0, K.WY, 0);
  bp.add(wu.pivot);
  const wl = buildWheel('lowerWheel', 0xf08c1e);
  wl.pivot.position.set(0, -K.WY, 0);
  bp.add(wl.pivot);
  const wheelU0 = addTip('tipWheelU0', wu.pivot, 0.26, 0.26, 0.0655);
  const wheelU1 = addTip('tipWheelU1', wu.pivot, -0.337, -0.18, 0.0655);
  const wheelL0 = addTip('tipWheelL0', wl.pivot, 0.26, -0.26, 0.0655);
  const wheelL1 = addTip('tipWheelL1', wl.pivot, -0.337, 0.18, 0.0655);

  // 모터 둘(몸통 고정, z −0.66~−0.18)
  const mg = new THREE.CylinderGeometry(0.16, 0.16, 0.48, 28);
  mg.rotateX(Math.PI / 2);
  mg.translate(0, 0, -0.42);
  const motorU = named(mesh(mg.clone(), matMotor), 'motorU');
  motorU.position.set(0, K.WY, 0);
  const motorL = named(mesh(mg, matMotor), 'motorL');
  motorL.position.set(0, -K.WY, 0);
  bp.add(motorU, motorL);
  const tipMotor = addTip('tipMotor', g, -0.89, 2.255, -0.6);

  // ───────────── 공 넣는 길(레일 두 개) ─────────────
  const matRail = steel({ color: 0xc9d4dc });
  const railGeos: THREE.BufferGeometry[] = [];
  for (const sz of [K.RZ, -K.RZ]) {
    const pts = K.railPts().map((p) => new THREE.Vector3(p[0], p[1], sz));
    railGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 72, 0.012, 8, false));
  }
  const feedRails = named(mesh(merge(railGeos), matRail), 'feedRails');
  bp.add(feedRails);
  const tipRail = addTip('tipRail', bp, -0.2, -K.YR, 0.0972);

  // 레일 받침: 기둥 넷 + 가로 핀 넷
  const supGeos: THREE.BufferGeometry[] = [];
  const railTop = (x: number, y: number): void => {
    for (const sz of [1, -1]) {
      const pg = new THREE.CylinderGeometry(0.016, 0.016, y - 0.18, 10);
      pg.translate(x, (y + 0.18) / 2, 0.125 * sz);
      supGeos.push(pg);
      const pin = new THREE.CylinderGeometry(0.01, 0.01, 0.028, 10);
      pin.rotateX(Math.PI / 2);
      pin.translate(x, y, 0.111 * sz);
      supGeos.push(pin);
    }
  };
  railTop(-1.05 + K.P0X - K.YR * Math.sin(K.A), 1.75 + K.P0Y - K.YR * Math.cos(K.A)); // 세계 (−1.95208, 2.04036)
  railTop(-1.3, 1.67707); // 세계 (−1.30, 1.67707)
  g.add(named(mesh(merge(supGeos), matPost), 'railSupports'));

  // ───────────── 푹신한 받이 판 · 판 뒷판 · 낮은 받침 ─────────────
  const pad = named(new THREE.Group(), 'softPad');
  pad.position.set(2.1, 1.31, 0);
  pad.add(named(mesh(boxGeo(-0.2, 0, -0.69, 0.69, -0.3, 0.3), paint(0x8fb474)), 'softPadBody'));
  const tipPad = addTip('tipPad', pad, -0.2, 0.51, 0.29);
  g.add(pad);
  const matDark = paint(0x526c74);
  g.add(named(mesh(boxGeo(2.1, 2.16, 0.18, 2.1, -0.32, 0.32), matDark), 'padBack'));
  const trayGeos: THREE.BufferGeometry[] = [
    boxGeo(1.55, 2.1, 0.56, 0.6, -0.28, 0.28),
    boxGeo(1.53, 1.55, 0.6, 0.66, -0.28, 0.28)
  ];
  for (const lx of [1.62, 1.83]) {
    for (const lz of [0.22, -0.22]) {
      const lg = new THREE.CylinderGeometry(0.02, 0.02, 0.4, 10);
      lg.translate(lx, 0.38, lz);
      trayGeos.push(lg);
    }
  }
  g.add(named(mesh(merge(trayGeos), matDark), 'catchTray'));

  // ───────────── 공(눌림은 squash 의 scale, 회전은 그 안의 ball) ─────────────
  const squash = named(new THREE.Group(), 'squash');
  bp.add(squash);
  // 띠의 경계가 톱니처럼 보이지 않게, 극이 x축에 있는 공을 세 조각(노랑·빨강 띠·노랑)으로 나눈다
  const bandA = Math.asin(0.0175 / K.B);
  const slice = (t0: number, tl: number, seg: number): THREE.BufferGeometry => {
    const sg = new THREE.SphereGeometry(K.B, 48, seg, 0, Math.PI * 2, t0, tl);
    sg.rotateZ(-Math.PI / 2);
    return sg;
  };
  const half = Math.PI / 2;
  const ball = named(new THREE.Group(), 'thrownBall');
  ball.add(
    named(mesh(merge([slice(0, half - bandA, 16), slice(half + bandA, half - bandA, 16)]), paint(0xf4e27a)), 'ballYellow'),
    named(mesh(slice(half - bandA, 2 * bandA, 6), paint(0xd8402e)), 'ballBand')
  );
  squash.add(ball);
  const tipSquash = addTip('tipSquash', squash, 0, 0, 0.1005);

  // ───────────── 네 점선 길(짧은 막대 15개, flow) ─────────────
  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, st: number[]): T => {
    byStage.push({ o, st });
    return o;
  };
  const dashGeo = (ay: number): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 15; i++) {
      const x = K.X0 + ((2.85 - K.X0) * (i + 0.5)) / 15;
      const y = K.flightY(x, ay);
      const ang = Math.atan2((ay * (x - K.X0)) / (K.V * K.V), 1);
      const bg = boxGeo(-0.05, 0.05, -0.009, 0.009, -0.009, 0.009);
      bg.rotateZ(ang);
      bg.translate(x, y, -0.13);
      parts.push(bg);
    }
    return merge(parts);
  };
  const mkPath = (name: string, color: number, ay: number, st: number[]): THREE.Mesh => {
    const o = named(mesh(dashGeo(ay), paint(color, { grain: false })), name);
    o.castShadow = false;
    setMM(o, { kind: 'flow' });
    o.userData.noAO = true;
    bp.add(reg(o, st));
    return o;
  };
  mkPath('qPath0', 0x53616c, K.ayOf(0), [0, 2]);
  mkPath('qPathUp', 0x2f7fd8, K.ayOf(40), [0, 2]);
  mkPath('qPathDown', 0xf08c1e, K.ayOf(-40), [0, 2]);
  mkPath('noGravityPath', 0x9aa7b0, 0, [2]);
  const tipUp0 = addTip('tipUp0', bp, 1.65, K.flightY(1.65, K.ayOf(40)), -0.129);
  const tipDown0 = addTip('tipDown0', bp, 1.65, K.flightY(1.65, K.ayOf(-40)), -0.129);
  const tipNg2 = addTip('tipNg2', bp, 0.95, 0, -0.129);
  const tipDown2 = addTip('tipDown2', bp, 2.2, K.flightY(2.2, K.ayOf(-40)), -0.129);
  const tipEq2 = addTip('tipEq2', bp, 1.0, K.flightY(1.0, K.ayOf(0)), -0.129);
  const tipUp2 = addTip('tipUp2', bp, 1.67, K.flightY(1.67, K.ayOf(40)), -0.129);

  // 지금 q 의 길 위의 노란 점 12개(조작 중에만)
  const curDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 12, 10), paint(0xf2c230, { grain: false }), 12);
  curDots.name = 'currentPath';
  curDots.castShadow = false;
  curDots.frustumCulled = false;
  setMM(curDots, { kind: 'flow' });
  curDots.userData.noAO = true;
  bp.add(curDots);
  const tmpM = new THREE.Matrix4();

  // ───────────── 화살표 ─────────────
  const upperTurn = makeArcArrow('upperTurn', 0xf2c230, 0.3, (200 * Math.PI) / 180, (340 * Math.PI) / 180);
  upperTurn.position.set(0, K.WY, 0.075);
  const lowerTurn = makeArcArrow('lowerTurn', 0xf2c230, 0.3, (160 * Math.PI) / 180, (20 * Math.PI) / 180);
  lowerTurn.position.set(0, -K.WY, 0.075);
  bp.add(upperTurn, lowerTurn);
  const edgeU = makeFlatArrow('upperEdgeSpeed', 0x2fae5a);
  const edgeL = makeFlatArrow('lowerEdgeSpeed', 0x2fae5a);
  edgeU.grp.position.set(-0.17, 0.135, 0.1);
  edgeL.grp.position.set(-0.17, -0.135, 0.1);
  bp.add(edgeU.grp, edgeL.grp);
  const turnCw = makeArcArrow('ballTurnCw', 0xc2257a, 0.135, (130 * Math.PI) / 180, (50 * Math.PI) / 180);
  const turnCcw = makeArcArrow('ballTurnCcw', 0xc2257a, 0.135, (50 * Math.PI) / 180, (130 * Math.PI) / 180);
  bp.add(turnCw, turnCcw);
  const arrWeight = makeFlatArrow('weight', 0x2fae5a);
  const arrAir = makeFlatArrow('airForce', 0xe03a2e);
  const arrHand = makeFlatArrow('handHold', 0x7a4fd0);
  bp.add(arrWeight.grp, arrAir.grp, arrHand.grp);

  // ───────────── 이름표 20개(힘·회전·빠르기는 지시선 없음) ─────────────
  interface TagDef {
    stage: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    px: number;
    py: number;
    pz: number;
    dyn?: 'hand' | 'turn' | 'weight' | 'air';
  }
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const TAGS: TagDef[] = [
    { stage: 0, text: '위 바퀴', target: wheelU0, k: 0.72, px: -0.4, py: 2.72, pz: 0.1 },
    { stage: 0, text: '아래 바퀴', target: wheelL0, k: 0.72, px: -0.36, py: 0.92, pz: 0.1 },
    { stage: 0, text: '공 넣는 길', target: tipRail, k: 0.72, px: -1.55, py: 1.45, pz: 0.2 },
    { stage: 0, text: '푹신한 받이 판', target: tipPad, k: 0.72, px: 1.62, py: 2.25, pz: 0.1 },
    { stage: 0, text: '위가 빠를 때의 길', target: tipUp0, k: 0.62, px: 0.35, py: 1.18, pz: 0.1 },
    { stage: 0, text: '아래가 빠를 때의 길', target: tipDown0, k: 0.62, px: 0.55, py: 1.98, pz: 0.1 },
    { stage: 0, text: '손으로 막는 힘', target: null, k: 0.62, px: -1.95, py: 2.4, pz: 0.12, dyn: 'hand' },
    { stage: 1, text: '위 바퀴', target: wheelU1, k: 0.36, px: -1.52, py: 2.19, pz: 0.1 },
    { stage: 1, text: '아래 바퀴', target: wheelL1, k: 0.36, px: -1.52, py: 1.26, pz: 0.1 },
    { stage: 1, text: '모터', target: tipMotor, k: 0.36, px: -0.46, py: 2.48, pz: -0.35 },
    { stage: 1, text: '위쪽 테두리의 빠르기', target: null, k: 0.3, px: -0.6, py: 1.96, pz: 0.1 },
    { stage: 1, text: '아래쪽 테두리의 빠르기', target: null, k: 0.3, px: -0.6, py: 1.55, pz: 0.1 },
    { stage: 1, text: '눌리는 공', target: tipSquash, k: 0.34, px: -1.44, py: 1.56, pz: 0.2 },
    { stage: 1, text: '공이 도는 방향', target: null, k: 0.28, px: 0, py: 0, pz: 0, dyn: 'turn' },
    { stage: 2, text: '중력이 없을 때의 곧은 길', target: tipNg2, k: 0.5, px: 0.15, py: 2.14, pz: 0.1 },
    { stage: 2, text: '아래가 빠를 때의 길', target: tipDown2, k: 0.5, px: 1.4, py: 2.14, pz: 0.1 },
    { stage: 2, text: '빠르기가 같을 때의 길', target: tipEq2, k: 0.5, px: -0.35, py: 0.62, pz: 0.1 },
    { stage: 2, text: '위가 빠를 때의 길', target: tipUp2, k: 0.5, px: 0.62, py: 0.62, pz: 0.1 },
    { stage: 2, text: '무게', target: null, k: 0.42, px: 0, py: 0, pz: 0, dyn: 'weight' },
    { stage: 2, text: '공기가 미는 힘', target: null, k: 0.42, px: 0, py: 0, pz: 0, dyn: 'air' }
  ];
  const zero = new THREE.Vector3(0, 0, 0);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.text}`);
    w.add(leaderTo(tag(td.text, zero), td.target === null ? noLeader : td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.px, td.py, td.pz);
    g.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 매 프레임 계산 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let q = 0;
  const pose = { x: 0, y: 0, r: 0 };
  const setLen = (a: { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh }, len: number): void => {
    const l = Math.max(0.02, len);
    const hs = Math.min(1, l / 0.2); // 짧으면 화살촉을 길이의 절반 이하로 줄인다
    a.shaft.scale.x = l - 0.1 * hs;
    a.head.position.x = l - 0.1 * hs;
    a.head.scale.setScalar(hs);
  };

  const apply = (): void => {
    const c = ((tm % 15) + 15) % 15;
    const n = Math.floor(c / 5);
    const u = c - 5 * n;
    const qBall = manual ? q : K.AUTOQ[n]!;
    const qEff = K.wheelQ(u, n, manual, q);
    const tau = K.tauAt(stage, u);
    const vis = K.visAt(stage, u);
    K.ballAt(tau, qBall, pose);
    squash.position.set(pose.x, pose.y, 0);
    const h = Math.abs(pose.x) < K.X0 ? K.squashH(pose.x) : K.B;
    const e = K.B * Math.sqrt(K.B / h);
    squash.scale.set((e / K.B) * vis, (h / K.B) * vis, vis);
    ball.rotation.z = pose.r;
    const I = K.wheelI(c, u, n, manual, q);
    const k0 = K.OM0 * K.SLOW[stage]!;
    wu.spin.rotation.z = k0 * (c + I / 200);
    wl.spin.rotation.z = -k0 * (c - I / 200); // 위가 빨라지는 만큼 아래는 느려진다
    const mp = Math.max(0, pose.x - 2.85);
    pad.scale.x = (0.2 - mp) / 0.2;
    // 화살표
    upperTurn.visible = lowerTurn.visible = stage <= 1;
    const showEdge = stage === 1;
    edgeU.grp.visible = edgeL.grp.visible = showEdge;
    if (showEdge) {
      setLen(edgeU, (0.34 * (1 + qEff / 200)));
      setLen(edgeL, (0.34 * (1 - qEff / 200)));
    }
    const flying = tau < K.T6 && vis > 0.4;
    const showTurn = stage >= 1 && pose.x > 0.16 && qBall !== 0 && flying;
    turnCw.visible = showTurn && qBall > 0;
    turnCcw.visible = showTurn && qBall < 0;
    turnCw.position.set(pose.x, pose.y, 0.13);
    turnCcw.position.set(pose.x, pose.y, 0.13);
    const showForce = stage === 2 && pose.x > 0.2 && flying;
    arrWeight.grp.visible = showForce;
    arrAir.grp.visible = showForce && qBall !== 0;
    if (showForce) {
      arrWeight.grp.position.set(pose.x - 0.055, pose.y, 0.13);
      arrWeight.grp.rotation.z = -Math.PI / 2; // +x 로 선 화살표를 아래로
      setLen(arrWeight, 0.3);
      arrAir.grp.position.set(pose.x + 0.055, pose.y, 0.13);
      arrAir.grp.rotation.z = qBall < 0 ? Math.PI / 2 : -Math.PI / 2;
      setLen(arrAir, (0.3 * Math.abs(qBall)) / 80);
    }
    arrHand.grp.visible = stage === 0 && u >= 0.05 && u <= 0.4;
    if (arrHand.grp.visible) {
      arrHand.grp.position.set(pose.x, pose.y, 0.12);
      arrHand.grp.rotation.z = Math.PI - K.A;
      setLen(arrHand, 0.28);
    }
    // 지금 q 의 길 점(조작 중에만)
    curDots.visible = manual;
    if (manual) {
      const ay = K.ayOf(qBall);
      for (let i = 0; i < 12; i++) {
        const x = K.X0 + ((2.85 - K.X0) * (i + 0.5)) / 12;
        tmpM.makeTranslation(x, K.flightY(x, ay), -0.13);
        curDots.setMatrixAt(i, tmpM);
      }
      curDots.instanceMatrix.needsUpdate = true;
    }
    // 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      const w = wraps[i]!;
      let ok = td.stage === stage;
      if (td.dyn === 'hand') ok = ok && u >= 0.05 && u <= 0.4;
      else if (td.dyn === 'turn') ok = ok && showTurn;
      else if (td.dyn === 'weight') ok = ok && showForce;
      else if (td.dyn === 'air') ok = ok && showForce && qBall !== 0;
      w.visible = ok;
      if (td.dyn === 'turn') w.position.set(-1.05 + pose.x + 0.32, 1.75 + pose.y, 0.13);
      else if (td.dyn === 'weight') w.position.set(-1.05 + pose.x - 0.2, 1.75 + pose.y - 0.34, 0.13);
      else if (td.dyn === 'air') w.position.set(-1.05 + pose.x + 0.34, 1.75 + pose.y + (qBall < 0 ? 0.2 : -0.2), 0.13);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    for (const b of byStage) b.o.visible = b.st.includes(stage);
    apply();
  };
  setStage(0);

  const 원리 = [
    '두 바퀴는 서로 반대로 돌아요. 공에 닿는 두 면은 모두 앞으로 움직여 공을 쏴요. 빠르기가 같아도 공은 무게 때문에 휘어요.',
    '처음에는 공이 미끄러지며 빨라져요. 그다음 미끄러지지 않는다고 보면, 공의 빠르기는 두 테두리의 평균이에요. 두 테두리의 차이를 공의 지름으로 나누면 공이 도는 빠르기를 알 수 있어요.',
    '위가 빠르면 공이 앞으로 돌아요. 공은 공기를 위로 밀고, 공기는 공을 아래로 밀어요. 아래가 빠르면 두 힘의 방향이 반대예요. 무게는 늘 아래로 작용해요.'
  ];

  const notes = (): MovementNote[] => {
    const c = ((tm % 15) + 15) % 15;
    const n = Math.floor(c / 5);
    const u = c - 5 * n;
    const qBall = manual ? q : K.AUTOQ[n]!;
    const qEff = K.wheelQ(u, n, manual, q);
    const tau = K.tauAt(stage, u);
    const out: MovementNote[] = [];
    out.push({ label: '두 바퀴의 빠르기(평균 = 100)', value: `위 ${Math.round(100 + qEff / 2)}, 아래 ${Math.round(100 - qEff / 2)}` });
    out.push({ label: '공이 나가는 빠르기(모형)', value: '평균 = 100' });
    out.push({ label: '공의 회전', value: qBall > 0 ? '앞회전' : qBall < 0 ? '뒷회전' : '없음' });
    if (stage === 1) {
      out.push({ label: '지금', value: tau < K.T3 ? '바퀴로 굴러감' : tau < K.T4 ? '물려서 빨라짐' : tau < K.T5 ? '함께 움직임' : '바퀴를 떠남' });
    } else if (stage === 0) {
      out.push({ label: '공의 자리', value: tau < K.T0 ? '손으로 잡음' : tau < K.T3 ? '공 넣는 길' : tau < K.T5 ? '바퀴 사이' : tau < K.T6 ? '날아감' : '받이 판과 낮은 받침' });
    } else {
      out.push({ label: '떨어지는 정도', value: qBall > 0 ? '회전이 없을 때보다 더 떨어짐' : qBall < 0 ? '회전이 없을 때보다 덜 떨어짐' : '무게 때문에 떨어짐' });
      out.push({ label: '공기가 위아래로 미는 힘(무게와 비교한 모형)', value: qBall === 0 ? '없음' : `${(Math.abs(qBall) / 80).toFixed(2)}배` });
    }
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({
      label: '메모',
      value:
        '바퀴 근처나 공 넣는 길에 손을 넣지 마세요. 켜져 있는 기계 앞에 서지 마세요. 어른이나 직원의 안내를 따르고, 공을 칠 때는 헬멧을 쓰세요.'
    });
    out.push({
      label: '메모',
      value: '이 그림에는 덮개와 전원 장치를 뺐어요. 실제 기계를 켜거나 고치지 마세요. 거리와 크기, 빠르기, 공기의 힘은 기계와 공마다 달라요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '실제보다 천천히 보여요. 거리를 줄이고 떨어지는 것을 크게 했어요. 다음 공으로 바꿀 때 공이 작아졌다가 커져요. 푹신한 판은 공을 받아 주며, 공이 튀는 것은 뺐어요. 점선은 진한 회색이 빠르기가 같을 때, 파랑과 주황이 차이가 40%일 때의 길이에요. 노란 점들은 조작할 때 지금 값의 길이에요. 노란 화살표는 바퀴가 도는 쪽이에요.'
          : stage === 1
            ? '“던져 보기”보다 14.8배 느려요. 실제로는 공과 바퀴의 테두리가 함께 눌려요. 여기서는 공만 눌러 그렸어요. 초록 화살표의 길이는 두 테두리의 빠르기를 비교해요. 자홍 화살표는 공이 도는 방향이에요. 공을 빠르게 하는 동안에는 미끄러져요. 실제 공의 빠르기와 회전은 계산과 다를 수 있어요.'
            : '“던져 보기”보다 3.7배 느려요. 곧은 점선은 중력이 없고 회전도 없을 때의 길이에요. 진한 회색은 두 바퀴의 빠르기가 같을 때예요. 파랑과 주황은 차이가 40%일 때의 길이에요. 자홍 화살표는 공이 도는 방향이에요. 공기의 앞뒤 저항을 빼고 힘의 크기를 정한 모형이에요. 실제로 공은 흔들리거나 다른 쪽으로 휠 수 있어요.'
    });
    out.push({ label: '메모', value: '조작 값을 바꾸면 공은 같은 시각의 새 길 자리로 바로 옮겨가요. 시간은 그대로 이어져요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'throw', label: '던져 보기', hint: '두 바퀴의 빠르기를 바꿔 보세요. 같은 빠르기여도 공이 곧게 가나요?', view: { pos: [0.75, 2.15, 5.9], target: [0.03, 1.46, 0] } },
      { id: 'nip', label: '바퀴 사이', hint: '두 바퀴는 반대로 돌아요. 공에 닿는 두 면은 어느 쪽으로 움직이나요?', view: { pos: [0.72, 2.1, 1.62], target: [-0.98, 1.75, -0.14] } },
      { id: 'flight', label: '휘어지는 길', hint: '회전이 없는 길도 아래로 휘어요. 위가 빠를 때와 아래가 빠를 때를 비교하세요.', view: { pos: [0.55, 1.55, 4.3], target: [0.48, 1.34, 0] } }
    ],
    setStage,
    controls: [{ id: 'difference', label: '빠르기차이 (위가 빠르면 +)', min: -40, max: 40, step: 10, value: 0, unit: '%' }],
    presets: [
      { label: '아래가 빠름', values: { difference: -40 } },
      { label: '같음', values: { difference: 0 } },
      { label: '위가 빠름', values: { difference: 40 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'difference') return;
      manual = true;
      q = Math.max(-40, Math.min(40, value));
      apply();
    },
    resetControls(): void {
      manual = false;
      q = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.75, 2.15, 5.9], target: [0.03, 1.46, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}