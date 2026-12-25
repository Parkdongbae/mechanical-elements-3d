// mass-bessemer 「베서머의 전로를 뜯어 봐요」(주인 갈래) — 받침 위 왼쪽에 굴대로 기둥 위 베어링에 얹힌 서양배 모양 전로(바깥 무쇠 통 + 안쪽 내화 벽돌),
// 앞 굴대 끝의 큰 톱니 ← 작은 톱니 ← 기울이는 손잡이(손잡이 바퀴를 돌리면 굴대가 돌아 통이 기운다), 뒤 굴대로 들어온 공기가 관을 따라 바닥 바람 상자 → 바닥 구멍으로.
// 오른쪽에 매단 쇳물 그릇(넣기)과 받침 위 받는 그릇(쏟기). 분해 보기: 입구 → 통 앞면(반쪽을 떼어 단면) → 바닥 송풍구.
// 체험 「전로 기울이기」: 단추 넷(① 기울이기 ② 쇳물 넣기 ③ 세워서 공기 불기 ④ 기울여 쏟기).
//   세운 채 넣기 → failFillUp · 불고 있을 때 기울이기 → failBlowTilt · 쇳물 없이 불기/쏟기 → failEmpty · 불지 않고 쏟기 → failPourEarly · 차례대로 마치면 ok.
// 쇳물 약 350 kg(M2-114)만 값 표 값이고 크기·모양은 단순화(꼬리표 size·simple). 글은 data.ts 의 BESS.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, el, resultLine, levelRow, infoInto, setHook, rigid, hangPhoto, A_COLOR, FLAME, clamp01, ease, Timeline } from '../common';
import { BESS, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { Explode } from '../../../../shared/explode';
import { frame, frontView, world, box, cyl, converterProfile } from './base';

const T = BESS.exp;
const L = BESS.labels;
/** 전로 통: 반지름 R, 높이 H, 굴대 높이(통 바닥에서) PY, 굴대 자리(모형 좌표) */
const R = 0.34;
const H = 0.95;
const PY = 0.43;
const VX = -0.3;
const VY = 0.5;
/** 기울기(도): 넣기 80 · 쏟기 105 */
const TILT_FILL = 80;
const TILT_POUR = 105;
/** 톱니 반지름(큰 · 작은) */
const GR = 0.14;
const PR = 0.05;
const PX = VX + 0.12;
const PYG = VY - 0.15;
/** 불기 시간(초) */
const BLOW = 4;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, BESS.title, BESS.part, 1.55);
  const g = f.g;
  const M = c.M;
  const brickDS = c.P.get('ms:a:brickDS', () => new THREE.MeshStandardMaterial({ color: 0xb98a5a, roughness: 0.9, side: THREE.DoubleSide }));
  const ironDS = c.P.get('ms:a:ironDS', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x3d4144 : 0x2e3134, metalness: 0.65, roughness: 0.55, side: THREE.DoubleSide }));
  const hole = M.coal;

  // ── 기울어지는 묶음(굴대 축 = z) ──
  const tiltG = new THREE.Group();
  tiltG.position.set(VX, VY, 0);
  g.add(tiltG);
  const V = new THREE.Group();
  V.position.set(0, -PY, 0);
  tiltG.add(V);

  // 뒤쪽 반(늘 붙어 있음): 바깥 무쇠 + 안 벽돌 + 잘린 면 + 바닥 구멍 + 굴대 + 공기 관
  const BH = new THREE.Group();
  V.add(BH);
  const shellP = converterProfile(R, H, 0.02);
  const liningP = converterProfile(R - 0.02, H - 0.004, 0.05);
  BH.add(new THREE.Mesh(new THREE.LatheGeometry(shellP, 32, Math.PI / 2, Math.PI), ironDS));
  BH.add(new THREE.Mesh(new THREE.LatheGeometry(liningP, 32, Math.PI / 2, Math.PI), brickDS));
  const cutShape = new THREE.Shape(converterProfile(R, H, 0.07));
  const capR = new THREE.ShapeGeometry(cutShape);
  const capL = new THREE.ShapeGeometry(cutShape);
  capL.scale(-1, 1, 1);
  BH.add(new THREE.Mesh(capR, brickDS), new THREE.Mesh(capL, brickDS));
  // 바닥 구멍: 뒤쪽 반 바닥 위 점 + 잘린 면의 구멍 줄(바닥을 뚫고 지나감)
  for (const [hx, hz] of [
    [0, -0.04],
    [-0.1, -0.05],
    [0.1, -0.05],
    [-0.06, -0.13],
    [0.06, -0.13],
    [-0.15, -0.12],
    [0.15, -0.12]
  ] as [number, number][]) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.013, 10), hole);
    d.rotation.x = -Math.PI / 2;
    d.position.set(hx, 0.073, hz);
    BH.add(d);
  }
  for (const hx of [-0.15, -0.075, 0, 0.075, 0.15]) BH.add(box(hole, [0.014, 0.072, 0.004], [hx, 0.036, 0.003]));
  // 굴대(통 옆 두 축 — 붙임 덧살 끝면은 통 겉면보다 밖, 축 끝은 베어링보다 밖)
  for (const sz of [1, -1]) {
    BH.add(cyl(M.steel, 0.065, 0.045, [0, PY, sz * 0.352], 'z', 16));
    BH.add(cyl(M.steel, 0.045, sz > 0 ? 0.32 : 0.26, [0, PY, sz * (sz > 0 ? 0.47 : 0.44)], 'z', 14));
  }
  // 공기 관: 뒤 굴대 → 통 뒤 옆을 따라 → 바닥 바람 상자
  const pipeR = 0.022;
  const p1: [number, number, number] = [0, PY, -0.388];
  const p2: [number, number, number] = [0, 0.06, -0.388];
  const p3: [number, number, number] = [0, -0.035, -0.2];
  BH.add(rodMesh(p1, p2, pipeR, M.steelDark), rodMesh(p2, p3, pipeR, M.steelDark));
  rigid([BH]);

  // 앞쪽 반(떼어 볼 수 있음)
  const FH = new THREE.Group();
  V.add(FH);
  FH.add(new THREE.Mesh(new THREE.LatheGeometry(shellP, 32, -Math.PI / 2, Math.PI), ironDS));
  FH.add(new THREE.Mesh(new THREE.LatheGeometry(liningP, 32, -Math.PI / 2, Math.PI), brickDS));
  rigid([FH]);

  // 입구 테
  const mouth = new THREE.Group();
  V.add(mouth);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.44, R * 0.46, 0.05, 24, 1, true), ironDS);
  ring.position.y = H + 0.02;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(R * 0.44, 0.012, 6, 24), M.ironDark);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = H + 0.045;
  mouth.add(ring, lip);
  rigid([mouth]);

  // 바닥 송풍구: 바람 상자(구멍 무늬 판 + 상자)
  const WB = new THREE.Group();
  V.add(WB);
  WB.add(cyl(M.iron, 0.2, 0.06, [0, -0.035, 0], 'y', 22));
  WB.add(cyl(M.ironDark, 0.21, 0.012, [0, -0.002, 0], 'y', 22));
  WB.add(cyl(M.steelDark, pipeR * 1.6, 0.06, [0, -0.035, -0.2], 'y', 10));
  rigid([WB]);

  // 쇳물(늘 수평 — 기울기만큼 거꾸로 돌린다). 뒤쪽 반 그릇 꼴 + 잘린 면
  const meltG = new THREE.Group();
  tiltG.add(meltG);
  const bowl = new THREE.SphereGeometry(1, 24, 8, Math.PI, Math.PI, Math.PI / 2, Math.PI / 2);
  bowl.scale(0.235, 0.12, 0.235);
  const topG = new THREE.CircleGeometry(0.235, 24, 0, Math.PI);
  topG.rotateX(-Math.PI / 2);
  const cutG = new THREE.CircleGeometry(1, 24, Math.PI, Math.PI);
  cutG.scale(0.235, 0.12, 1);
  cutG.translate(0, 0, 0.002);
  meltG.add(new THREE.Mesh(bowl, M.molten), new THREE.Mesh(topG, M.molten), new THREE.Mesh(cutG, M.molten));
  rigid([meltG]);

  // 공기 방울(단면에서 보임), 불티, 입구 불꽃
  const NB = 18;
  const flameMat = new THREE.MeshBasicMaterial({ color: FLAME, transparent: true, opacity: 0.85, toneMapped: false });
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 8, 6), flameMat, NB);
  bubbles.visible = false;
  V.add(bubbles);
  const NS = 40;
  const sparks = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.012, 0), new THREE.MeshBasicMaterial({ color: 0xffc46a, toneMapped: false }), NS);
  sparks.visible = false;
  V.add(sparks);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd37a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
  flame.position.y = H + 0.25;
  flame.visible = false;
  V.add(flame);
  const sp = Array.from({ length: NS }, (_, k) => ({ life: (k / NS) * 0.9, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  const bp = Array.from({ length: NB }, (_, k) => ({ x: -0.16 + ((k * 0.618) % 1) * 0.32, ph: (k * 0.37) % 1 }));

  // ── 큰 톱니(앞 굴대 끝) · 작은 톱니 + 손잡이 바퀴 ──
  const gear = gearMesh(GR, 20, 0.03, M.steel);
  gear.position.set(0, 0, 0.555);
  tiltG.add(gear);
  const pin = new THREE.Group();
  pin.position.set(PX, PYG, 0);
  g.add(pin);
  const pinion = gearMesh(PR, 8, 0.035, M.steelDark);
  pinion.position.z = 0.555;
  pin.add(pinion);
  pin.add(cyl(M.steel, 0.015, 0.2, [0, 0, 0.6], 'z', 10));
  // 손잡이 바퀴(테 + 살 + 쥘 손잡이)
  const HW = 0.095;
  const wheel = new THREE.Group();
  wheel.position.z = 0.69;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(HW, 0.01, 8, 28), M.red);
  wheel.add(rim);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const sk = box(M.red, [HW * 2, 0.012, 0.012], [0, 0, 0]);
    sk.rotation.z = a;
    wheel.add(sk);
  }
  wheel.add(cyl(M.woodDark, 0.012, 0.07, [HW, 0, 0.035], 'z', 8));
  pin.add(wheel);
  rigid([pin, wheel], [wheel]);

  // ── 정적: 기둥·베어링·작은 톱니 받침·공기 관(바깥)·쇳물 그릇 걸이 ──
  const S = new THREE.Group();
  g.add(S);
  for (const sz of [1, -1]) {
    S.add(box(M.girder, [0.12, VY - 0.06, 0.08], [VX, (VY - 0.06) / 2, sz * 0.44]));
    S.add(box(M.girder, [0.22, 0.03, 0.14], [VX, 0.015, sz * 0.44]));
    S.add(cyl(M.steelDark, 0.075, 0.08, [VX, VY, sz * 0.44], 'z', 16));
  }
  S.add(box(M.girder, [0.06, PYG, 0.05], [PX, PYG / 2, 0.6]));
  S.add(box(M.girder, [0.16, 0.03, 0.1], [PX, 0.015, 0.6]));
  // 뒤 굴대 끝의 돌이음 → 아래로 → 받침 뒤로(공기가 들어오는 길)
  S.add(cyl(M.steelDark, 0.04, 0.08, [VX, VY, -0.6], 'z', 12));
  S.add(rodMesh([VX, VY, -0.64], [VX, VY, -0.7], 0.03, M.steelDark), rodMesh([VX, VY, -0.7], [VX, 0.05, -0.7], 0.03, M.steelDark), rodMesh([VX, 0.05, -0.7], [VX - 0.5, 0.05, -0.7], 0.03, M.steelDark));
  S.add(cyl(M.steelDark, 0.05, 0.06, [VX - 0.53, 0.05, -0.7], 'x', 12));
  // 걸이(기둥 + 팔) + 줄 + 손잡이 고리
  const LX = 0.56;
  const LZ = -0.16;
  const LY = 0.95;
  S.add(box(M.girder, [0.08, 1.38, 0.08], [1.12, 0.69, LZ]));
  S.add(box(M.girder, [0.3, 0.03, 0.2], [1.12, 0.015, LZ]));
  S.add(box(M.girder, [0.66, 0.07, 0.07], [0.82, 1.38, LZ]));
  S.add(rodMesh([LX, 1.35, LZ], [LX, LY + 0.14, LZ], 0.008, M.steelDark));
  S.add(rodMesh([LX, LY + 0.14, LZ - 0.15], [LX, LY + 0.14, LZ + 0.15], 0.01, M.steelDark));
  for (const sz of [-0.15, 0.15]) S.add(rodMesh([LX, LY + 0.14, LZ + sz], [LX, LY, LZ + sz], 0.01, M.steelDark));
  // 받는 그릇(받침 위)
  const RX = 0.6;
  const RZ = 0.2;
  const ladleP = [
    [0, 0],
    [0.11, 0],
    [0.15, 0.22],
    [0.135, 0.22],
    [0.098, 0.014],
    [0, 0.014]
  ].map(([a, b]) => new THREE.Vector2(a, b));
  const recv = new THREE.Mesh(new THREE.LatheGeometry(ladleP, 24), ironDS);
  recv.position.set(RX, 0, RZ);
  S.add(recv);
  rigid([S]);
  // 받는 그릇 속 쇳물(차오른다)
  const recvMelt = new THREE.Mesh(new THREE.CircleGeometry(1, 24), M.molten);
  recvMelt.rotation.x = -Math.PI / 2;
  recvMelt.position.set(RX, 0.02, RZ);
  recvMelt.visible = false;
  g.add(recvMelt);
  // 매단 쇳물 그릇(손잡이 고리 축으로 기운다)
  const ladle = new THREE.Group();
  ladle.position.set(LX, LY, LZ);
  g.add(ladle);
  const lb = new THREE.Mesh(new THREE.LatheGeometry(ladleP.map((v) => new THREE.Vector2(v.x * 0.88, v.y * 0.85)), 24), ironDS);
  lb.position.y = -0.19;
  ladle.add(lb);
  ladle.add(cyl(M.steelDark, 0.016, 0.3, [0, 0, 0], 'z', 8));
  const ladleMelt = new THREE.Mesh(new THREE.CircleGeometry(0.115, 24), M.molten);
  ladleMelt.rotation.x = -Math.PI / 2;
  ladleMelt.position.y = -0.03;
  ladle.add(ladleMelt);
  rigid([ladle], [ladleMelt]);

  // 쇳물 줄기(넣기·쏟기) — 길이 1 짜리 막대를 늘인다
  const streamGeo = new THREE.CylinderGeometry(0.018, 0.022, 1, 10, 1, true);
  streamGeo.translate(0, 0.5, 0);
  const stream = new THREE.Mesh(streamGeo, M.molten);
  stream.visible = false;
  g.add(stream);

  // ── 이름표 ──
  const W = (p: [number, number, number]): [number, number, number] => world(f, p);
  tags.add(L.shell, W([VX - 0.62, 0.78, 0.1]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.lever, W([PX + 0.05, 0.1, 0.78]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.air, W([VX - 0.62, 0.17, -0.62]), { yaw: s.yaw, color: A_COLOR });
  // 체험 중에만 보이는 이름표(분해 보기 — 부품을 따라간다)
  g.updateMatrixWorld(true);
  const dummyMelt = new THREE.Object3D();
  dummyMelt.position.set(0, 0.2, 0.05);
  V.add(dummyMelt);
  const exOpts = { bright: c.bright, color: A_COLOR, labelH: 0.06 };
  const exs = [
    new Explode([{ obj: mouth, dir: [0, 1, 0], dist: 0.32, label: L.mouth, labelOffset: [0, 0.08, 0] }], exOpts),
    new Explode(
      [
        { obj: FH, dir: [1, 0, 0.75], dist: 0.78 },
        { obj: dummyMelt, label: L.melt, labelOffset: [0, 0.03, 0.08] }
      ],
      exOpts
    ),
    new Explode([{ obj: WB, dir: [-0.6, 0, 1], dist: 0.5, label: L.tuyere, labelOffset: [0, 0.1, 0.05] }], exOpts)
  ];
  for (const ex of exs) V.add(ex.labels);
  // 굴대 이름표(체험 중 늘)
  const trunTag = new Explode([{ obj: new THREE.Object3D(), label: L.trunnion, labelOffset: [VX - 0.2, VY + 0.12, 0.5] }], exOpts);
  g.add(trunTag.labels);

  // 사진 액자(받침 뒤 오른쪽)
  hangPhoto(c, BESS.id, W([0.25, 1.02, -0.74]), s.yaw, 0.7);

  const marker = new Marker(0.08);
  const tl = new Timeline();
  const dl = new Timeline();
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let theta = 0; // 지금 기울기(도)
  let tiltT = 0; // 목표 기울기
  let melt = 0; // 통 속 쇳물 0~1
  let recvAmt = 0; // 받는 그릇 0~1
  let ladleAmt = 1; // 매단 그릇 0~1
  let ladleTilt = 0;
  let ladleTiltT = 0;
  let blown = false;
  let blowing = 0; // 남은 불기 시간(초)
  let standing = false; // ③: 세우는 중
  let streamMode: '' | 'fill' | 'pour' = '';
  let stage = 0; // 분해 단계
  let fast = 1;
  let ui: { res: ReturnType<typeof resultLine>; steps: HTMLButtonElement[]; tip: HTMLElement } | null = null;

  const busy = (): boolean => tl.busy || Math.abs(theta - tiltT) > 0.6 || standing || blowing > 0;
  /** 다음에 누를 단추(쉬움 안내) */
  const nextStep = (): number => (melt <= 0.01 ? (tiltT >= TILT_FILL - 1 ? 1 : 0) : blown ? 3 : 2);
  const paint = (): void => {
    if (!ui) return;
    const n = nextStep();
    ui.steps.forEach((b, i) => {
      b.classList.toggle('ms-blink', easy && !demo && i === n);
      b.classList.toggle('done', (i === 0 && (tiltT > 0 || melt > 0)) || (i === 1 && melt > 0) || (i === 2 && blown) || (i === 3 && recvAmt > 0.95));
    });
    ui.tip.textContent = easy ? T.tips[n]! : '';
  };
  const joinAll = (): void => {
    if (stage === 0) return;
    stage = 0;
    for (const ex of exs) ex.set(0);
  };
  const reset = (): void => {
    tl.cancel();
    dl.cancel();
    demo = false;
    theta = tiltT = 0;
    melt = 0;
    recvAmt = 0;
    ladleAmt = 1;
    ladleTilt = ladleTiltT = 0;
    blown = false;
    blowing = 0;
    standing = false;
    streamMode = '';
    stage = 0;
    for (const ex of exs) ex.set(0, true);
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  const fail = (text: string, at: [number, number, number]): void => {
    ui?.res.set('bad', text);
    marker.at(V, at, 0);
    paint();
  };
  const stepTilt = (): void => {
    if (blowing > 0 || standing) {
      // 불고 있을 때 기울이면 구멍이 쇳물 위로 올라와 공기가 쇳물을 지나지 못한다
      blowing = 0;
      standing = false;
      tiltT = TILT_FILL;
      fail(T.failBlowTilt, [0, 0.08, 0.12]);
      return;
    }
    if (busy()) return;
    joinAll();
    marker.hide();
    tiltT = TILT_FILL;
    ui?.res.set('info', T.tips[0]!);
    paint();
  };
  const stepFill = (): void => {
    if (busy()) return;
    joinAll();
    if (tiltT < TILT_FILL - 1) {
      fail(T.failFillUp, [0, 0.08, 0.12]);
      return;
    }
    if (melt > 0.01) {
      ui?.res.set('info', T.tips[2]!);
      return;
    }
    marker.hide();
    ui?.res.set('info', T.tips[1]!);
    ladleTiltT = 70;
    tl.add(0.9, () => (streamMode = 'fill'));
    tl.add(1.8, () => {
      streamMode = '';
      ladleTiltT = 0;
      melt = 1;
      ladleAmt = 0;
      paint();
    });
    tl.add(0.6, () => paint());
  };
  const stepBlow = (): void => {
    if (busy()) return;
    joinAll();
    if (melt <= 0.01) {
      fail(T.failEmpty, [0, 0.2, 0.12]);
      return;
    }
    marker.hide();
    tiltT = 0;
    standing = true;
    ui?.res.set('info', T.tips[2]!);
    paint();
  };
  const stepPour = (): void => {
    if (busy()) return;
    joinAll();
    if (melt <= 0.01) {
      fail(T.failEmpty, [0, 0.2, 0.12]);
      return;
    }
    if (!blown) {
      fail(T.failPourEarly, [0, H + 0.04, 0]);
      return;
    }
    marker.hide();
    tiltT = TILT_POUR;
    ui?.res.set('info', T.tips[3]!);
    tl.add(1.6, () => (streamMode = 'pour'));
    tl.add(2.0, () => {
      streamMode = '';
      melt = 0;
      recvAmt = 1;
      tiltT = TILT_FILL;
      if (!demo) ui?.res.set('ok', T.ok);
      paint();
    });
  };
  const explode = (): void => {
    if (busy()) return;
    marker.hide();
    if (theta > 1) {
      // 기울어 있으면 먼저 세운 뒤 뗀다
      tiltT = 0;
      ui?.res.set('info', T.explodeTip);
      tl.add(1.8, explode);
      paint();
      return;
    }
    if (stage >= exs.length) return;
    exs[stage]!.set(1);
    stage++;
    ui?.res.set('info', T.explodeTip);
  };
  const join = (): void => {
    joinAll();
    ui?.res.set('', '');
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    paint();
    const seq: [number, () => void][] = [
      [0.6, stepTilt],
      [1.8, stepFill],
      [3.6, stepBlow],
      [2.0 + BLOW + 1.0, stepPour],
      [4.2, () => {
        demo = false;
        ui?.res.set('ok', T.demoDone);
        paint();
      }]
    ];
    for (const [d, fn] of seq) dl.add(d, fn);
  };

  const view = frontView(f, 2.35, 1.25, 0.6, -0.35);
  const exp = new Exp({
    title: BESS.title,
    line: BESS.line,
    desc: BESS.desc,
    view,
    orbit: [1.0, 4.5],
    build: (_x: ExperienceCtx, p) => {
      easy = true;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(T.how);
      const wrap = el('div', 'ms-steps');
      const fns = [stepTilt, stepFill, stepBlow, stepPour];
      const steps = T.steps.map((t, i) => {
        const b = el('button', '', t);
        b.type = 'button';
        b.addEventListener('click', () => fns[i]!());
        wrap.appendChild(b);
        return b;
      });
      p.body.appendChild(wrap);
      const tip = el('p', 'ms-tip');
      p.body.appendChild(tip);
      const res = resultLine(p.body);
      ui = { res, steps, tip };
      const r2 = el('div', 'ms-row');
      for (const [t, fn] of [
        [T.explode, explode],
        [T.join, join],
        [UI.demo, startDemo],
        [UI.reset, reset]
      ] as [string, () => void][]) {
        const b = el('button', 'mk-btn', t);
        b.type = 'button';
        b.addEventListener('click', fn);
        r2.appendChild(b);
      }
      p.body.appendChild(r2);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('size'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      reset();
      trunTag.set(1, true);
      setHook('__msA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[BESS.id], A_COLOR),
    exit: () => {
      reset();
      trunTag.set(0, true);
      ui = null;
      setHook('__msA', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ id: BESS.id, easy, demo, theta: Math.round(theta), tiltT, melt: Math.round(melt * 100) / 100, blown, blowing: Math.round(blowing * 10) / 10, recv: Math.round(recvAmt * 100) / 100, stage, next: nextStep(), kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: BESS.id, title: BESS.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.75, experience: exp, desc: BESS.desc });

  const dm = new THREE.Object3D();
  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  /** V 좌표 → g 좌표 */
  const vToG = (p: THREE.Vector3): THREE.Vector3 => {
    const a = (-theta * Math.PI) / 180;
    const x = p.x;
    const y = p.y - PY;
    return p.set(VX + x * Math.cos(a) - y * Math.sin(a), VY + x * Math.sin(a) + y * Math.cos(a), p.z);
  };
  const setStream = (a: THREE.Vector3, b: THREE.Vector3): void => {
    stream.position.copy(a);
    const d = vb.copy(b).sub(a);
    const len = d.length();
    stream.quaternion.setFromUnitVectors(up, d.normalize());
    stream.scale.set(1, Math.max(0.01, len), 1);
    stream.visible = true;
  };

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      dl.update(dt);
      marker.update(t);
      for (const ex of exs) ex.update(dt);
      trunTag.update(dt);
      // 기울기: 손잡이 바퀴 → 작은 톱니 → 큰 톱니 → 굴대
      const step = 70 * dt;
      theta = Math.abs(tiltT - theta) <= step ? tiltT : theta + Math.sign(tiltT - theta) * step;
      const a = (theta * Math.PI) / 180;
      tiltG.rotation.z = -a;
      pin.rotation.z = (a * GR) / PR;
      // ③: 다 세우면 불기 시작
      if (standing && theta < 0.5) {
        standing = false;
        blowing = BLOW;
      }
      if (blowing > 0) {
        blowing = Math.max(0, blowing - dt);
        if (blowing === 0) {
          blown = true;
          ui?.res.set('info', T.tips[3]!);
          paint();
        }
      }
      // 쇳물: 넣는 동안 차오르고, 쏟는 동안 줄어든다
      if (streamMode === 'fill') {
        melt = Math.min(1, melt + dt / 1.8);
        ladleAmt = Math.max(0, ladleAmt - dt / 1.8);
      } else if (streamMode === 'pour') {
        melt = Math.max(0, melt - dt / 2.0);
        recvAmt = Math.min(1, recvAmt + dt / 2.0);
      }
      const u = clamp01(theta / TILT_FILL);
      meltG.position.set(0.15 * u, -PY + 0.2 + 0.2 * u, 0);
      meltG.rotation.z = a;
      const ms = Math.sqrt(melt);
      meltG.scale.set(Math.max(0.01, ms), Math.max(0.01, melt), Math.max(0.01, ms));
      meltG.visible = melt > 0.01;
      // 매단 그릇
      ladleTilt = ease(ladleTilt, ladleTiltT, dt, 3);
      ladle.rotation.z = (ladleTilt * Math.PI) / 180;
      ladleMelt.visible = ladleAmt > 0.02 && ladleTilt < 30;
      ladleMelt.scale.setScalar(0.6 + 0.4 * ladleAmt);
      // 받는 그릇
      recvMelt.visible = recvAmt > 0.02;
      recvMelt.position.y = 0.03 + 0.17 * recvAmt;
      recvMelt.scale.setScalar(0.1 + 0.035 * recvAmt);
      // 쇳물 줄기
      if (streamMode === 'fill') {
        const la = (ladleTilt * Math.PI) / 180;
        va.set(LX - 0.13 * Math.cos(la), LY - 0.13 * Math.sin(la), LZ);
        setStream(va, vToG(vb.set(0, H - 0.05, 0)).clone());
      } else if (streamMode === 'pour') {
        va.set(0, H + 0.02, 0);
        vToG(va);
        setStream(va, new THREE.Vector3(RX, 0.04 + 0.17 * recvAmt, RZ));
      } else stream.visible = false;
      // 불기: 방울·불티·불꽃
      const on = blowing > 0;
      bubbles.visible = sparks.visible = flame.visible = on;
      if (on) {
        for (let k = 0; k < NB; k++) {
          const q = bp[k]!;
          const ph = (q.ph + t * 1.4) % 1;
          dm.position.set(q.x + Math.sin(t * 6 + k) * 0.01, 0.08 + ph * 0.12, 0.012);
          dm.rotation.set(0, 0, 0);
          dm.scale.setScalar(0.6 + ph * 0.8);
          dm.updateMatrix();
          bubbles.setMatrixAt(k, dm.matrix);
        }
        bubbles.instanceMatrix.needsUpdate = true;
        for (const q of sp) {
          q.life -= dt;
          if (q.life <= 0) {
            q.life = 0.6 + Math.random() * 0.4;
            q.p.set((Math.random() - 0.5) * 0.12, H + 0.05, (Math.random() - 0.5) * 0.12);
            q.v.set((Math.random() - 0.5) * 0.9, 1.4 + Math.random() * 1.0, (Math.random() - 0.5) * 0.9);
          }
          q.v.y -= 2.2 * dt;
          q.p.addScaledVector(q.v, dt);
        }
        sp.forEach((q, k) => {
          dm.position.copy(q.p);
          dm.rotation.set(t * 5 + k, k, 0);
          dm.scale.setScalar(clamp01(q.life * 2));
          dm.updateMatrix();
          sparks.setMatrixAt(k, dm.matrix);
        });
        sparks.instanceMatrix.needsUpdate = true;
        const fl = 0.85 + 0.25 * Math.sin(t * 23) * Math.sin(t * 7);
        flame.scale.set(fl, 0.8 + 0.4 * fl, fl);
      }
    },
    dispose() {
      setHook('__msA', null);
    }
  };
}

/** 두 점을 잇는 관(모형 좌표) */
function rodMesh(a: [number, number, number], b: [number, number, number], r: number, mat: THREE.Material): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 10), mat);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  return m;
}

/** 톱니바퀴(축 = z, 두께 th) — 테 + 이를 한 메시로 */
function gearMesh(r: number, teeth: number, th: number, mat: THREE.Material): THREE.Mesh {
  const sh = new THREE.Shape();
  const n = teeth * 4;
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * Math.PI * 2;
    const q = k % 4;
    const rr = q === 1 || q === 2 ? r + r * 0.12 : r - r * 0.04;
    if (k === 0) sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const holeP = new THREE.Path();
  holeP.absarc(0, 0, r * 0.25, 0, Math.PI * 2, true);
  sh.holes.push(holeP);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 8 });
  geo.translate(0, 0, -th / 2);
  return new THREE.Mesh(geo, mat);
}
