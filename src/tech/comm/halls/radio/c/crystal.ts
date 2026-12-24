// radio-crystal ★ 광석 라디오 맞추기 — 1920년대 거실 탁자 위 광석 라디오(안테나·코일·동조 축전기·광석 검파기·이어폰·땅 연결, 전지 자리는 비어 있음).
// 모형 규칙(단순하게 그린 모형): 방송 가·나·다는 연습 방송이고 눈금은 1~10 번호다. 들리는 세기 = 안테나 × 눈금이 맞은 정도 × 바늘이 닿은 정도.
// 안테나가 짧거나 눈금이 어긋나거나 바늘이 소리 나는 자리에 닿지 않으면 어디가 문제인지 해당 부품이 깜박이고 까닭 글이 나온다. 전지는 처음부터 없다.

import * as THREE from 'three';
import { type Ctx, type TagBag, BRASS, C_COLOR, OK_COLOR, BAD_COLOR, clamp01, ease, light, statusLine, subHead, levelChoice, Demo, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { CX } from './text';
import { Exp3, type Part, box, clearBoard as _cb, cyl, dialStrip, loc, mergePieces, mesh, panelView, setRod, stand, tagGate } from './util';
import { Tuner } from './synth';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { note3d } from '../../../../shared/note';

void _cb;
const S = TEXT.crystal;
const T = CX.crystal;
const SLOT = SLOTS['radio-crystal']!;
const PH = 0.8;
/** 방송 가·나·다의 눈금(쉬움은 이웃이 멀고, 보통은 나·다가 가깝다) */
const DIALS: [number, number, number][] = [
  [2.2, 5.4, 8.4],
  [2.2, 5.4, 6.3]
];
/** 바늘이 소리 나는 자리(판 안 0~1 좌표)와 반지름 */
const SPOTS: { p: [number, number][]; r: number }[] = [
  { p: [[0.62, 0.4]], r: 0.34 },
  { p: [[0.72, 0.64], [0.26, 0.3]], r: 0.2 }
];
const START_WH: [number, number][] = [[0.5, 0.45], [0.12, 0.82]];
const SEL_W = [0.45, 0.5];
/** 판 위 부품(코일·축전기·검파기·이어폰)을 키운 배율 */
const PS = 1.6;

export function buildCrystal(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  woodPlinth(c, px, pz, 1.3, 0.62, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  const galena = c.P.get('rd:galena', () => new THREE.MeshStandardMaterial({ color: 0x8e949c, metalness: 0.85, roughness: 0.32 }));
  const redGhost = c.P.get('rd:ghost', () => new THREE.MeshBasicMaterial({ color: BAD_COLOR, transparent: true, opacity: 0.45, depthWrite: false }));
  const board = c.P.get('rd:board', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xa8794a : 0x6a4426, roughness: 0.7, metalness: 0.02 }));

  // ── 정적: 바닥판·단자·길잡이 전선·안테나 기둥 ──
  box(2.4, 0.04, 1.0, board, 0, 0.02, 0, st);
  for (const [x, z] of [[-0.98, -0.3], [-0.98, 0.3], [0.98, -0.3], [0.98, 0.3]] as [number, number][]) {
    cyl(0.018, 0.018, 0.05, M.brass, x, 0.065, z, st, 10);
    cyl(0.026, 0.026, 0.012, M.brass, x, 0.094, z, st, 10);
  }
  // 안테나 기둥(나무)과 사기 애자
  const POLE1: [number, number, number] = [-1.45, 0, -0.5];
  cyl(0.045, 0.06, 2.35, M.woodLight, POLE1[0], -PH + 1.175, POLE1[2], st, 10);
  cyl(0.05, 0.05, 0.06, M.glass, POLE1[0], 1.58, POLE1[2], st, 8);
  // 땅 막대(바닥에 박은 구리 막대) — 땅 연결
  cyl(0.02, 0.02, 0.5, M.copper, 1.3, -PH + 0.25, -0.55, st, 8);
  // 선: 안테나 단자 → 기둥 꼭대기, 땅 단자 → 땅 막대
  const lead = mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5), M.cord, 0, 0, 0, st);
  setRod(lead, [-0.98, 0.1, -0.3], [POLE1[0], 1.58, POLE1[2]]);
  const gnd = mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5), M.copper, 0, 0, 0, st);
  setRod(gnd, [0.98, 0.1, -0.3], [1.3, -PH + 0.5, -0.55]);

  // 판 위 회로 전선(단순하게 그린 모형): 뒤쪽 줄 = 안테나 쪽(안테나 단자 → 코일 → 축전기 → 검파기),
  // 앞쪽 줄 = 땅 쪽(코일·축전기·이어폰의 다른 끝 → 땅 단자). 검파기 → 이어폰. 축전기는 코일과 나란히 이어져 함께 방송을 고른다.
  {
    const WY = 0.046;
    const segs: [number, number, number, number][] = [
      [-0.98, -0.3, -0.98, -0.24], [-0.98, -0.24, 0.38, -0.24], // 안테나 줄
      [-0.52, -0.24, -0.52, -0.12], [-0.12, -0.24, -0.12, -0.12], [0.38, -0.24, 0.38, 0.04], // 코일·축전기·검파기로
      [0.42, 0.12, 0.55, 0.12], // 검파기 → 이어폰 단자
      [-0.52, 0.16, -0.52, 0.44], [-0.12, 0.16, -0.12, 0.44], [0.62, 0.3, 0.62, 0.44], // 다른 끝 → 땅 줄
      [-0.52, 0.44, 0.9, 0.44], [0.9, 0.44, 0.9, -0.3], [0.9, -0.3, 0.98, -0.3] // 땅 줄 → 땅 단자
    ];
    for (const [ax, az, bx, bz] of segs) {
      const w = mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 1, 5), M.copper, 0, 0, 0, st);
      setRod(w, [ax, WY, az], [bx, WY, bz]);
    }
    cyl(0.016, 0.016, 0.02, M.brass, 0.55, 0.05, 0.12, st, 10); // 이어폰 단자
  }

  // ── 움직이는 부품(떼어 보기·빼 보기용으로 하나씩 묶음) ──
  const gAnt = new THREE.Group(); // 안테나(바깥 선 + 먼 쪽 기둥 + 단자)
  const endPole = cyl(0.04, 0.05, 1, M.woodLight, 0, 0, 0, gAnt, 10);
  const endIns = cyl(0.05, 0.05, 0.06, M.glass, 0, 0, 0, gAnt, 8);
  const aerial = mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 5), M.brass, 0, 0, 0, gAnt);
  const ant1 = cyl(0.028, 0.028, 0.012, M.brass, -0.98, 0.1, -0.3, gAnt, 10);
  void ant1;
  const gCoil = new THREE.Group();
  const gCap = new THREE.Group();
  const gDet = new THREE.Group();
  const gEar = new THREE.Group();
  const gGnd = new THREE.Group();
  gGnd.add(cyl(0.028, 0.028, 0.012, M.brass, 0.98, 0.1, -0.3, undefined, 10));
  const gndClamp = mesh(new THREE.TorusGeometry(0.03, 0.007, 5, 14), M.copper, 1.3, -PH + 0.46, -0.55, gGnd);
  gndClamp.rotation.x = Math.PI / 2;
  for (const g of [gAnt, gCoil, gCap, gDet, gEar, gGnd]) dyn.add(g);

  // 코일: 마분지 통에 구리선을 촘촘히 감은 것(고리 20개를 한 덩어리로)
  const coilRings: { geo: THREE.BufferGeometry; p: [number, number, number]; r: [number, number, number] }[] = [];
  for (let i = 0; i < 22; i++) coilRings.push({ geo: new THREE.TorusGeometry(0.1, 0.0062, 5, 22), p: [0, 0.03 + i * 0.0105, 0], r: [Math.PI / 2, 0, 0] });
  const coilMesh = mesh(mergePieces(coilRings), M.coil, 0, 0, 0, gCoil);
  const coilCore = cyl(0.096, 0.096, 0.26, M.paper, 0, 0.16, 0, gCoil, 20);
  void coilMesh;
  void coilCore;
  gCoil.position.set(-0.52, 0.04, 0.02);

  // 동조 축전기: 고정판 6장 + 돌리는 판 5장 + 손잡이(ebonite)
  const fixed: { geo: THREE.BufferGeometry; p: [number, number, number] }[] = [];
  for (let i = 0; i < 6; i++) fixed.push({ geo: new THREE.CylinderGeometry(0.1, 0.1, 0.004, 24, 1, false, 0, Math.PI), p: [0, 0.03 + i * 0.022, 0] });
  mesh(mergePieces(fixed), M.brass, 0, 0, 0, gCap);
  const rot = new THREE.Group();
  const rotPlates: { geo: THREE.BufferGeometry; p: [number, number, number] }[] = [];
  for (let i = 0; i < 5; i++) rotPlates.push({ geo: new THREE.CylinderGeometry(0.095, 0.095, 0.004, 24, 1, false, Math.PI, Math.PI), p: [0, 0.041 + i * 0.022, 0] });
  mesh(mergePieces(rotPlates), M.copper, 0, 0, 0, rot);
  cyl(0.006, 0.006, 0.17, M.iron, 0, 0.1, 0, rot, 6);
  cyl(0.034, 0.034, 0.03, M.ebonite, 0, 0.2, 0, rot, 16);
  const knobPtr = box(0.05, 0.006, 0.008, M.paper, 0.022, 0.218, 0, rot);
  void knobPtr;
  gCap.add(rot);
  gCap.position.set(-0.12, 0.04, 0.02);

  // 광석 검파기: 놋쇠 잔 + 방연석 + 받침 기둥 + 고양이 수염(가는 철사)
  cyl(0.04, 0.045, 0.03, M.brass, 0, 0.015, 0, gDet, 14);
  const rock = mesh(new THREE.DodecahedronGeometry(0.028, 0), galena, 0, 0.044, 0, gDet);
  rock.scale.set(1, 0.7, 1);
  cyl(0.012, 0.012, 0.15, M.brass, 0.14, 0.08, -0.05, gDet, 8);
  const whiskerArm = mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 4), M.iron, 0, 0, 0, gDet);
  const whiskerTip = mesh(new THREE.SphereGeometry(0.006, 6, 5), M.iron, 0, 0.07, 0, gDet);
  gDet.position.set(0.38, 0.04, 0.1);

  // 이어폰: 머리띠 + 소리통 둘 + 선
  const band = mesh(new THREE.TorusGeometry(0.1, 0.007, 6, 22, Math.PI), M.iron, 0, 0.1, 0, gEar);
  band.rotation.z = 0;
  const eL = cyl(0.04, 0.04, 0.035, M.ebonite, -0.1, 0.075, 0, gEar, 16);
  const eR = cyl(0.04, 0.04, 0.035, M.ebonite, 0.1, 0.075, 0, gEar, 16);
  eL.rotation.z = Math.PI / 2;
  eR.rotation.z = Math.PI / 2;
  const earGlow = mesh(new THREE.TorusGeometry(0.052, 0.005, 6, 20), M.sound, 0, 0, 0, gEar);
  earGlow.visible = false;
  earGlow.position.set(0.1, 0.075, 0);
  earGlow.rotation.y = Math.PI / 2;
  const cord = mesh(new THREE.CylinderGeometry(0.005, 0.005, 1, 5), M.cord, 0, 0, 0, gEar);
  gEar.position.set(0.72, 0.04, 0.25);
  // 부품이 넓은 판 위에서 너무 작아 보이지 않게 부품 묶음만 키운다(판 위 자리는 그대로 — 「실제보다 크게 그렸어요」)
  for (const g of [gCoil, gCap, gDet, gEar]) g.scale.setScalar(PS);
  // 이어폰 선: 이어폰 → 판 위 이어폰 단자(0.55, 0.12)
  setRod(cord, [-0.1, 0.06, 0], [(0.55 - 0.72) / PS, 0.01 / PS, (0.12 - 0.25) / PS]);

  // 전지 자리: 비어 있는 받침(빨간 가위표)
  const bt = mesh(new THREE.BoxGeometry(0.2, 0.012, 0.12), M.ink, 0, 0.046, 0, st);
  bt.position.set(0.1, 0.046, 0.33);
  const x1 = box(0.22, 0.004, 0.012, M.glow, 0.1, 0.056, 0.33, st);
  const x2 = box(0.22, 0.004, 0.012, M.glow, 0.1, 0.056, 0.33, st);
  x1.rotation.y = 0.5;
  x2.rotation.y = -0.5;

  // 가리개(빼 보면 그 자리에 빨간 유령 상자): 부품 묶음마다 하나
  const ghosts = [gAnt, gCoil, gCap, gCap, gDet, gEar, gGnd]; // 안테나 코일 축전기 검파기 이어폰 땅(축전기는 위와 같이)
  void ghosts;
  const ghostFor: THREE.Mesh[] = [];
  const ghostSpec: [number, number, number, number, number, number][] = [
    [-0.98, 0.12, -0.3, 0.1, 0.1, 0.1], // 안테나
    [-0.52, 0.2 * 1.6, 0.02, 0.22 * 1.6, 0.3 * 1.6, 0.22 * 1.6], // 코일(부품 배율 PS 와 같이)
    [-0.12, 0.14 * 1.6, 0.02, 0.22 * 1.6, 0.26 * 1.6, 0.22 * 1.6], // 축전기
    [0.38, 0.06 * 1.6, 0.1, 0.1 * 1.6, 0.12 * 1.6, 0.1 * 1.6], // 검파기
    [0.72, 0.1 * 1.6, 0.25, 0.28 * 1.6, 0.16 * 1.6, 0.1 * 1.6], // 이어폰
    [0.98, 0.12, -0.3, 0.1, 0.1, 0.1] // 땅
  ];
  for (const [x, y, z, w, h, d] of ghostSpec) {
    const gm = mesh(new THREE.BoxGeometry(w, h, d), redGhost, x, y + 0.04, z, dyn);
    gm.visible = false;
    ghostFor.push(gm);
  }

  // 이름표(정적 한 판) + 전지 없음 표시
  const TG = S.tags;
  tags.add(TG.antenna, loc(px, PH, pz, yaw, -1.0, 0.42, -0.3), { yaw, color: C_COLOR });
  tags.add(TG.coil, loc(px, PH, pz, yaw, -0.52, 0.62, 0.02), { yaw, color: C_COLOR });
  tags.add(TG.cap, loc(px, PH, pz, yaw, -0.08, 0.56, 0.02), { yaw, color: C_COLOR });
  tags.add('광석 검파기', loc(px, PH, pz, yaw, 0.36, 0.42, 0.1), { yaw, color: C_COLOR });
  tags.add(TG.earphone, loc(px, PH, pz, yaw, 0.76, 0.46, 0.25), { yaw, color: C_COLOR });
  tags.add(TG.ground, loc(px, PH, pz, yaw, 1.32, 0.3, -0.55), { yaw, color: C_COLOR });
  tags.add(TG.noBattery, loc(px, PH, pz, yaw, 0.95, 0.12, 0.45), { yaw, color: BAD_COLOR });
  const gate = tagGate(c, 'radio:ctags');

  const sm = note3d('simple', c.bright, 0.06);
  sm.position.copy(new THREE.Vector3(...loc(px, PH, pz, yaw, 0.3, 0.02, 0.58)));
  sm.rotation.y = yaw;
  c.kit.root.add(sm);

  // 거실 분위기: 창틀과 놓인 책(안쪽)·스탠드 불빛
  light(c, [px - 0.3, 4.2, pz + Math.cos(yaw) * 1.9], [px, PH + 0.1, pz], { intensity: 170, angle: 0.5, lens: 'warm', color: 0xffd6a0 });

  // ── 떼어 보기 ──
  const ex = new Explode(
    [
      { obj: gAnt, dir: [-1, 1, 0], dist: 0.3, label: TG.antenna, labelOffset: [-0.98, 0.15, -0.3] },
      { obj: gCoil, dir: [-1, 1, 0.3], dist: 0.34, label: TG.coil, labelOffset: [0, 0.42, 0] },
      { obj: gCap, dir: [0, 1, 0.2], dist: 0.34, label: TG.cap, labelOffset: [0, 0.4, 0] },
      { obj: gDet, dir: [0.6, 1, 0.3], dist: 0.34, label: TG.detector.split('(')[0]!, labelOffset: [0, 0.2, 0] },
      { obj: gEar, dir: [0.5, 0.5, 1], dist: 0.36, label: TG.earphone, labelOffset: [0, 0.22, 0] },
      { obj: gGnd, dir: [1, 0.5, 0], dist: 0.3, label: TG.ground, labelOffset: [0, 0.2, 0] }
    ],
    { bright: c.bright, color: C_COLOR, labelH: 0.05 }
  );
  dyn.add(ex.labels);

  // ── 상태 ──
  const st2 = {
    active: false,
    lv: 0 as 0 | 1,
    len: 5,
    dial: 5,
    wx: 0.5,
    wy: 0.5,
    ear: false,
    removed: [false, false, false, false, false, false],
    goal: 0,
    done: false,
    hold: 0,
    pulse: 0,
    lastMsg: ''
  };
  let status: ReturnType<typeof statusLine> | null = null;
  let strip: ReturnType<typeof dialStrip> | null = null;
  let lenSlider: { set(v: number): void; input: HTMLInputElement } | null = null;
  let dialSlider: { set(v: number): void; input: HTMLInputElement } | null = null;
  let padCv: HTMLCanvasElement | null = null;
  let meters: { str: { set(k: number, t?: string): void }; mix: { set(k: number, t?: string): void } } | null = null;
  let earBtn: HTMLButtonElement | null = null;
  let rmBtns: HTMLButtonElement[] = [];
  let taskEl: HTMLElement | null = null;
  let exSlide: { set(k: number): void } | null = null;
  let tuner: Tuner | null = null;
  let levelCtl: { set(i: number): void } | null = null;
  let hint = 0;
  const demo = new Demo();

  const dials = (): number[] => DIALS[st2.lv]!;
  const ant = (): number => Math.pow(st2.len / 5, 1.3);
  const sel = (i: number): number => {
    const d = (st2.dial - dials()[i]!) / SEL_W[st2.lv]!;
    return 1 / (1 + d * d);
  };
  const wh = (): number => {
    const sp = SPOTS[st2.lv]!;
    let m = 0;
    for (const [sx, sy] of sp.p) {
      const d = Math.hypot(st2.wx - sx, st2.wy - sy) / sp.r;
      m = Math.max(m, Math.exp(-d * d));
    }
    return 0.1 + 0.9 * m;
  };

  interface Calc {
    levels: number[];
    mix: number;
    target: number;
    ant: number;
    sel: number;
    wh: number;
    noise: number;
    broken: number; // 빠진 부품 번호(없으면 −1)
    heard: boolean;
  }
  const calc = (): Calc => {
    const a = ant();
    const w = wh();
    const [rAnt, rCoil, rCap, rDet, rEar, rGnd] = st2.removed as [boolean, boolean, boolean, boolean, boolean, boolean];
    const tuneOff = rCoil || rCap;
    const broken = rAnt ? 0 : rDet ? 3 : rEar ? 4 : rGnd ? 5 : tuneOff ? (rCoil ? 1 : 2) : -1;
    const connected = !rAnt && !rDet && !rEar && !rGnd;
    const levels = [0, 1, 2].map((i) => (connected ? a * (tuneOff ? 0.55 : sel(i)) * w : 0));
    const target = levels[st2.goal]!;
    let mix = 0;
    for (let i = 0; i < 3; i++) if (i !== st2.goal) mix += levels[i]!;
    return { levels, mix, target, ant: a, sel: tuneOff ? 0.3 : sel(st2.goal), wh: w, noise: connected ? (1 - w) * 0.9 + (1 - a) * 0.25 : 0, broken, heard: connected && st2.ear };
  };

  const setMsg = (t: string, k: 'ok' | 'bad' | 'info'): void => {
    if (st2.lastMsg === t) return;
    st2.lastMsg = t;
    status?.set(t, k);
  };

  const refreshTask = (): void => {
    if (!taskEl) return;
    taskEl.textContent = st2.lv === 0 ? S.exp.taskEasy : st2.goal === 0 ? S.exp.taskNormal.replace('나 방송으로 바꿔 듣기', '연습 방송 가를 또렷하게 들어 보세요. 그 다음 나 방송으로 바꿔 듣기') : S.exp.taskNormal;
  };

  const reset = (): void => {
    demo.stop();
    st2.len = st2.lv === 0 ? 5 : 1;
    st2.dial = st2.lv === 0 ? 5 : 8;
    st2.wx = START_WH[st2.lv]![0];
    st2.wy = START_WH[st2.lv]![1];
    st2.ear = false;
    st2.removed.fill(false);
    st2.goal = 0;
    st2.done = false;
    st2.hold = 0;
    st2.lastMsg = '';
    lenSlider?.set(st2.len);
    dialSlider?.set(st2.dial);
    if (earBtn) {
      earBtn.textContent = T.earOn;
      earBtn.classList.remove('is-on');
    }
    rmBtns.forEach((b) => b.classList.remove('is-on'));
    refreshTask();
    status?.set(T.needEar, 'info');
    st2.lastMsg = T.needEar;
    drawPad();
  };

  const drawPad = (): void => {
    if (!padCv) return;
    const g = padCv.getContext('2d')!;
    const W = padCv.width;
    const H = padCv.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(80,70,60,0.35)';
    g.fillRect(0, 0, W, H);
    // 광석(방연석) 덩어리 그림
    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#9aa1aa');
    grad.addColorStop(0.5, '#6e747c');
    grad.addColorStop(1, '#a9b0b9');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(W * 0.12, H * 0.5);
    g.lineTo(W * 0.3, H * 0.1);
    g.lineTo(W * 0.72, H * 0.08);
    g.lineTo(W * 0.92, H * 0.44);
    g.lineTo(W * 0.78, H * 0.9);
    g.lineTo(W * 0.28, H * 0.92);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 2;
    g.stroke();
    // 닿은 정도를 보여 주는 빛(소리 나는 자리를 알려 주지는 않고, 바늘 둘레만 반짝)
    const w = wh();
    const x = st2.wx * W;
    const y = st2.wy * H;
    const rg = g.createRadialGradient(x, y, 2, x, y, 38);
    rg.addColorStop(0, `rgba(255,220,120,${0.15 + 0.7 * clamp01((w - 0.1) / 0.9)})`);
    rg.addColorStop(1, 'rgba(255,220,120,0)');
    g.fillStyle = rg;
    g.fillRect(x - 40, y - 40, 80, 80);
    g.strokeStyle = '#ffcf5a';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y, 8, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(x, y - 18);
    g.lineTo(x, y + 18);
    g.moveTo(x - 18, y);
    g.lineTo(x + 18, y);
    g.stroke();
  };

  const toggleRemove = (i: number): void => {
    st2.removed[i] = !st2.removed[i];
    rmBtns[i]?.classList.toggle('is-on', st2.removed[i]);
    st2.lastMsg = '';
    if (st2.removed[i]) {
      st2.ear = true;
      earBtn?.classList.add('is-on');
      if (earBtn) earBtn.textContent = T.earOff;
    }
  };

  const evaluate = (dt: number): void => {
    const k = calc();
    const clearTarget = k.target >= 0.35 && k.mix <= 0.35 * Math.max(0.0001, k.target);
    if (!st2.active) return;
    if (k.broken >= 0) {
      setMsg(T.why[k.broken]!, 'bad');
    } else if (!st2.ear) {
      setMsg(T.needEar, 'info');
    } else if (st2.done) {
      // 이미 성공
    } else if (k.ant < 0.5) {
      setMsg(S.exp.shortAntenna, 'bad');
    } else if (k.sel < 0.7 || k.mix > 0.35 * Math.max(0.0001, k.target)) {
      setMsg(k.sel < 0.7 ? S.exp.detuned : T.mixed + ' ' + S.exp.detuned, 'bad');
    } else if (k.wh < 0.6) {
      setMsg(S.exp.noWhisker, 'bad');
    } else {
      st2.hold += dt;
      if (st2.hold > 0.9) {
        if (st2.lv === 1 && st2.goal === 0) {
          st2.goal = 1;
          st2.hold = 0;
          st2.lastMsg = '';
          refreshTask();
          setMsg(`${S.exp.ok} ${T.nextTask}`, 'ok');
        } else {
          st2.done = true;
          setMsg(S.exp.ok, 'ok');
        }
      }
    }
    if (!(k.broken < 0 && st2.ear && clearTarget)) st2.hold = 0;
    meters?.str.set(clamp01(k.target), '');
    meters?.mix.set(clamp01(k.mix), '');
    // 어디가 문제인지 깜박(해당 부품)
    hint = st2.done || k.broken >= 0 ? -1 : !st2.ear ? -1 : k.ant < 0.5 ? 0 : k.sel < 0.7 || k.mix > 0.35 * Math.max(0.0001, k.target) ? 2 : k.wh < 0.6 ? 3 : -1;
    // 소리
    if (tuner?.on) tuner.set(k.heard ? k.levels : [0, 0, 0], k.heard ? k.noise : 0);
  };

  const place = (x: number, y: number): void => {
    st2.wx = clamp01(x);
    st2.wy = clamp01(y);
    drawPad();
  };

  const exp = new Exp3({
    id: S.id,
    title: S.title,
    line: S.line,
    desc: S.desc,
    cards: S.cards,
    also: S.also,
    more: S.more,
    notes: ['practice', 'simple', 'bigger'],
    get view() {
      return panelView(px, PH + 0.1, pz, yaw, 3.3, 1.35, 0.12);
    },
    get viewPhone() {
      return panelView(px, PH + 0.2, pz, yaw, 3.3, 1.55, 0);
    },
    orbit: [1.6, 6],
    build(x, p) {
      st2.active = true;
      tuner = new Tuner();
      levelCtl = levelChoice(p, (lv) => {
        st2.lv = lv;
        reset();
      }, st2.lv);
      taskEl = document.createElement('div');
      taskEl.className = 'mk-exp-text';
      taskEl.style.fontWeight = '800';
      p.body.appendChild(taskEl);
      status = statusLine(p);
      subHead(p, S.exp.antenna);
      lenSlider = p.slider({ label: S.exp.antenna, min: 1, max: 5, step: 1, value: st2.len, format: (v) => `${v}`, ends: ['짧고 낮게', '길고 높게'], onInput: (v) => (st2.len = v) });
      subHead(p, S.exp.cap);
      strip = dialStrip(p, { min: 1, max: 10, major: 1 });
      dialSlider = p.slider({ label: T.dialLabel, min: 1, max: 10, step: 0.1, value: st2.dial, format: (v) => v.toFixed(1), ends: ['1', '10'], onInput: (v) => (st2.dial = v) });
      p.text(S.exp.dialNote, 'mk-exp-note');
      subHead(p, T.padTitle);
      padCv = document.createElement('canvas');
      padCv.width = 360;
      padCv.height = 190;
      Object.assign(padCv.style, { width: '100%', maxWidth: '360px', height: 'auto', display: 'block', borderRadius: '10px', touchAction: 'none', cursor: 'crosshair' });
      p.body.appendChild(padCv);
      let drag = false;
      const at = (e: PointerEvent): void => {
        const r = padCv!.getBoundingClientRect();
        place((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      };
      padCv.addEventListener('pointerdown', (e) => {
        demo.stop();
        drag = true;
        padCv!.setPointerCapture(e.pointerId);
        at(e);
      });
      padCv.addEventListener('pointermove', (e) => drag && at(e));
      padCv.addEventListener('pointerup', () => (drag = false));
      padCv.addEventListener('pointercancel', () => (drag = false));
      subHead(p, S.exp.earphone);
      earBtn = p.button(T.earOn, () => {
        demo.stop();
        st2.ear = !st2.ear;
        earBtn!.classList.toggle('is-on', st2.ear);
        earBtn!.textContent = st2.ear ? T.earOff : T.earOn;
        st2.lastMsg = '';
        if (st2.ear) tuner?.start();
      }, true);
      meters = { str: p.meter(T.strength), mix: p.meter(T.mix) };
      subHead(p, T.removeTitle);
      p.text(T.removeHint, 'mk-exp-note');
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0;';
      rmBtns = T.parts.map((name, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mk-btn';
        b.textContent = name;
        b.addEventListener('click', () => {
          demo.stop();
          toggleRemove(i);
        });
        grid.appendChild(b);
        return b;
      });
      p.body.appendChild(grid);
      exSlide = explodeSlider(p, ex);
      p.button(TEXT.ui.demo, () => startDemo(), false);
      p.button(TEXT.ui.reset, () => reset());
      void x;
      reset();
    },
    update(dt, t) {
      void t;
      demo.update(dt);
      evaluate(dt);
      tuner?.update(dt);
      ex.update(dt);
      st2.pulse += dt;
      const blink = Math.sin(st2.pulse * 7) > 0;
      // 눈금 띠: 쉬움에서는 알맞은 눈금이 반짝인다
      strip?.draw(st2.dial, st2.lv === 0 ? [dials()[st2.goal]!] : [], blink, st2.lv === 1);
      // 3D 반영
      rot.rotation.y = ((st2.dial - 1) / 9) * Math.PI;
      const tx = (st2.wx - 0.5) * 0.05;
      const tz = (st2.wy - 0.5) * 0.05;
      whiskerTip.position.set(tx, 0.065, tz);
      setRod(whiskerArm, [0.14, 0.15, -0.05], [tx, 0.067, tz]);
      const len = st2.len;
      const topA: [number, number, number] = [POLE1[0], 1.6, POLE1[2]];
      const endX = POLE1[0] + 0.9 + len * 0.55;
      const endH = 1.4 + len * 0.18;
      const endTop: [number, number, number] = [endX, endH - PH, POLE1[2]];
      endPole.scale.y = endH;
      endPole.position.set(endX, -PH + endH / 2, POLE1[2]);
      endIns.position.set(endX, endH - PH - 0.02, POLE1[2]);
      setRod(aerial, topA, endTop);
      earGlow.visible = st2.ear && !st2.removed[4];
      for (let i = 0; i < 6; i++) ghostFor[i]!.visible = st2.removed[i]!;
      for (const [i, g] of [gAnt, gCoil, gCap, gDet, gEar, gGnd].entries()) g.visible = !st2.removed[i];
      // 문제 부품 깜박
      const hi = hint;
      const flash = blink ? 1 : 0;
      for (const [i, g] of [gAnt, gCoil, gCap, gDet, gEar, gGnd].entries()) {
        const on = hi === i && flash === 1;
        // (전에는 여기서 모든 메시 크기를 1로 되돌려, 고양이 수염 철사·이어폰 선이 1 m 막대로 늘어나고 방연석이 납작함을 잃었다)
        g.position.y = (g === gAnt ? 0 : 0.04) + (on ? 0.02 : 0);
      }
    },
    exit() {
      st2.active = false;
      demo.stop();
      tuner?.stop();
      tuner = null;
      ex.set(0, true);
      ghostFor.forEach((g) => (g.visible = false));
      for (const g of [gAnt, gCoil, gCap, gDet, gEar, gGnd]) g.visible = true;
      earGlow.visible = false;
      status = null;
      strip = null;
      padCv = null;
      meters = null;
      earBtn = null;
      rmBtns = [];
      taskEl = null;
      exSlide = null;
      levelCtl = null;
      gate(true);
    }
  });

  function startDemo(): void {
    reset();
    st2.lastMsg = '';
    status?.set(S.exp.demo, 'info');
    const goal = dials()[0]!;
    const sp = SPOTS[st2.lv]!.p[0]!;
    const steps: { at: number; run: () => void }[] = [];
    // 안테나 달기 → 축전기 맞추기 → 바늘 자리 찾기 → 이어폰
    for (let i = 0; i < 5; i++) steps.push({ at: 0.3 + i * 0.35, run: () => ((st2.len = Math.max(st2.len, 1 + i)), lenSlider?.set(st2.len)) });
    const d0 = st2.dial;
    for (let i = 1; i <= 8; i++)
      steps.push({
        at: 2.4 + i * 0.25,
        run: () => {
          st2.dial = d0 + ((goal - d0) * i) / 8;
          dialSlider?.set(Math.round(st2.dial * 10) / 10);
        }
      });
    const w0: [number, number] = [st2.wx, st2.wy];
    for (let i = 1; i <= 8; i++) steps.push({ at: 5.0 + i * 0.25, run: () => place(w0[0] + ((sp[0] - w0[0]) * i) / 8, w0[1] + ((sp[1] - w0[1]) * i) / 8) });
    steps.push({
      at: 7.6,
      run: () => {
        st2.ear = true;
        earBtn?.classList.add('is-on');
        if (earBtn) earBtn.textContent = T.earOff;
        tuner?.start();
      }
    });
    let endAt = 9.4;
    if (st2.lv === 1) {
      // 보통은 가 방송을 맞춘 뒤 나 방송으로 바꿔 듣는 데까지 보여 준다
      const g1 = dials()[1]!;
      for (let i = 1; i <= 8; i++)
        steps.push({
          at: 9.6 + i * 0.25,
          run: () => {
            st2.dial = goal + ((g1 - goal) * i) / 8;
            dialSlider?.set(Math.round(st2.dial * 10) / 10);
          }
        });
      endAt = 13.2;
    }
    steps.push({ at: endAt, run: () => status?.set(TEXT.ui.demoEnd, 'info') });
    demo.start(steps);
  }

  c.kit.station({
    id: S.id,
    title: S.title,
    pos: [px, pz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.4,
    bubbleY: 2.0,
    experience: exp
  });
  void OK_COLOR;
  void BRASS;
  void ease;
  void exSlide;
  void levelCtl;

  return {
    stations: 1,
    update() {},
    dispose() {
      tuner?.stop();
    }
  };
}
