// radio-hertz ★ 헤르츠의 불꽃(주인공 체험) — 1880년대 카를스루에의 실험실(값 표 V2-067~072).
// 나무 실험 탁자 위: 보내는 쪽(전지·누름 단추 → 유도 코일 → 위아래 황동 막대와 공, 가운데 불꽃 틈)과 받는 쪽(작은 틈이 있는 금속 고리, 나무 받침 위).
// 흐름이 끝까지 보인다: 전지 연결 → 「불꽃」 → 코일이 높은 전압 → 틈에서 불꽃 → 물결 고리가 퍼져 나감(보랏빛 고리, 멀어질수록 옅어짐)
//   → 받는 고리에 닿으면 틈에서 작은 불꽃. 받는 고리는 손잡이로 옮기고(거리) 돌릴 수 있다(방향) — 멀거나 옆으로 돌면 불꽃이 약해지거나 사라짐.
// 거리 눈금은 탁자 앞 자에 m 로, 옛 실험 거리 1.5 m(V2-070) 표시를 나란히. 어디서 약해지는지는 그림 모형이라 「실제 값이 아니에요」.
// 보통의 마지막 과제 「평평한 거울 놓기」: 탁자 끝에 금속판 — 닿은 물결이 되돌아오는 고리가 보인다(1888년 반사 실험의 그림 모형, V2-072).
// 확대경: 받는 고리의 틈 가까이로 카메라가 다가간다(헤르츠도 틈의 작은 불꽃을 현미경으로 봄, V2-069). 전압·주파수 숫자는 쓰지 않는다(값 표 보류 H-11).

import * as THREE from 'three';
import {
  packGroup,
  type Ctx,
  type TagBag,
  type Part,
  type Status,
  Exp,
  Demo,
  addStation,
  statusLine,
  levelChoice,
  addNote,
  light,
  rod,
  frontView,
  fitView,
  tagSheet,
  canvasTex,
  Board,
  creamBack,
  inkCss,
  testHook,
  hangPhoto,
  panelPhotos,
  WaveRings,
  Spark,
  buzz,
  A_COLOR,
  WAVE,
  OK_COLOR
} from '../common';
import { TEXT, fill } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { FONT, css } from '../../../../../musk/kit/text';
import { Explode, explodeSlider } from '../../../../shared/explode';
import type { ExperienceCtx } from '../../../../../musk/types';

const S = TEXT.hertz;
const SLOT = SLOTS['radio-hertz']!;
const TOP = 0.8; // 탁자 윗면
const TX = -1.35; // 보내는 쪽 불꽃 틈 x(탁자 자기 좌표)
const GY = 1.3; // 불꽃 틈·고리 가운데 높이
const D_MIN = 0.5;
const D_MAX = 2.5;
const MX = TX + 2.8; // 거울 자리
const TH = 0.22; // 받는 틈에서 불꽃이 보이는 문턱(그림 모형)
const OLD = 1.5; // 옛 실험 거리(V2-070)

/** 받는 틈에 닿는 물결의 세기(그림 모형 — 실제 값이 아님): 거리에 따라 옅어지고, 고리가 옆으로 돌면 줄어든다 */
export function hertzStrength(d: number, turnDeg: number): number {
  const fall = Math.pow(Math.max(0, 1 - d / 2.6), 1.4);
  return fall * Math.abs(Math.cos((turnDeg * Math.PI) / 180));
}

export function buildHertz(c: Ctx, _tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = SLOT.yaw;
  k.root.add(G);
  const st = new THREE.Group();
  st.position.copy(G.position);
  st.rotation.y = SLOT.yaw;
  c.statics.add(st);
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = st): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    to.add(m);
    return m;
  };
  const cyl = (r0: number, r1: number, h: number, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = st, seg = 16): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);
    m.position.set(x, y, z);
    to.add(m);
    return m;
  };

  // ── 실험실: 나무 탁자(두꺼운 상판 + 다리 + 가로대), 뒤 나무 칸막이와 장면 이름판, 선반의 유리병 ──
  box(3.7, 0.07, 1.1, c.M.woodLight, 0, TOP - 0.035, 0);
  for (const [x, z] of [
    [-1.75, -0.45],
    [1.75, -0.45],
    [-1.75, 0.45],
    [1.75, 0.45]
  ] as const)
    box(0.08, TOP - 0.07, 0.08, c.M.wood, x, (TOP - 0.07) / 2, z);
  box(3.4, 0.05, 0.04, c.M.wood, 0, 0.2, -0.45);
  box(3.4, 0.05, 0.04, c.M.wood, 0, 0.2, 0.45);
  c.kit.collider.addBox(X, Z, 1.95, 0.65);
  // 뒤 칸막이(나무 판 + 선반)
  box(3.9, 2.3, 0.05, c.M.wood, 0, 1.15, -1.3);
  box(3.6, 0.04, 0.26, c.M.woodLight, 0, 1.95, -1.18);
  for (let i = 0; i < 6; i++) {
    cyl(0.05, 0.05, 0.16, c.M.glass, -1.5 + i * 0.6, 2.05, -1.18, st, 12);
    cyl(0.01, 0.01, 0.1, c.M.copper, -1.5 + i * 0.6, 2.16, -1.18, st, 6);
  }
  c.kit.collider.addBox(X, Z + 1.3, 2.0, 0.12);
  const sceneBoard = new Board(1200, 260, 2.6, 0.56, (g, w, h) => {
    creamBack(g, w, h, c.bright);
    g.fillStyle = inkCss(c.bright);
    g.font = `900 64px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(S.sceneTitle, 50, h / 2 - 30, w - 100);
    g.font = `700 34px ${FONT}`;
    g.globalAlpha = 0.8;
    g.fillText(S.line, 50, h / 2 + 50, w - 100);
    g.globalAlpha = 1;
  }, c.bright ? 0.35 : 0.6);
  sceneBoard.mesh.position.set(0, 1.55, -1.27);
  st.add(sceneBoard.mesh);

  // ── 보내는 쪽 ──
  // 전지(유리병 둘) + 누름 단추 판
  const battery = new THREE.Group();
  for (const dx of [-0.08, 0.08]) {
    cyl(0.055, 0.055, 0.16, c.M.glass, dx, 0.08, 0, battery, 14);
    cyl(0.048, 0.048, 0.1, c.P.get('rd:batLiquid', () => new THREE.MeshStandardMaterial({ color: 0x6f8fa0, roughness: 0.3 })), dx, 0.055, 0, battery, 14);
    cyl(0.009, 0.009, 0.2, c.M.copper, dx + 0.02, 0.12, 0, battery, 6);
    cyl(0.009, 0.009, 0.2, c.M.iron, dx - 0.02, 0.12, 0, battery, 6);
  }
  box(0.16, 0.03, 0.12, c.M.wood, 0.25, 0.015, 0.05, battery);
  const button = cyl(0.025, 0.025, 0.025, c.M.brass, 0.25, 0.04, 0.05, battery, 12);
  battery.position.set(TX - 0.3, TOP, 0.3);
  G.add(battery);
  // 전지 연결 집게(연결하면 선이 이어짐)
  const clip = rod([0.1, 0.2, 0], [0.42, 0.12, -0.32], 0.006, c.M.cord, 6);
  battery.add(clip);
  packGroup(battery, [button, clip]);
  // 유도 코일(나무 받침 + 끝판 + 감은 구리선 + 쇠심 끝)
  const coil = new THREE.Group();
  box(0.56, 0.05, 0.22, c.M.wood, 0, 0.025, 0, coil);
  for (const dx of [-0.21, 0.21]) box(0.03, 0.2, 0.2, c.M.wood, dx, 0.14, 0, coil);
  const winding = cyl(0.085, 0.085, 0.4, c.M.coil, 0, 0.14, 0, coil, 24);
  winding.rotation.z = Math.PI / 2;
  const core = cyl(0.02, 0.02, 0.5, c.M.iron, 0, 0.14, 0, coil, 10);
  core.rotation.z = Math.PI / 2;
  coil.position.set(TX - 0.1, TOP, -0.3);
  G.add(coil);
  packGroup(coil);
  // 보내는 금속: 위아래 황동 막대 + 끝의 큰 공 + 틈 쪽 작은 공(틈은 GY)
  const dipole = new THREE.Group();
  const bigBall = c.M.brass;
  cyl(0.009, 0.009, 0.3, c.M.brass, 0, GY + 0.165, 0, dipole, 8);
  cyl(0.009, 0.009, 0.3, c.M.brass, 0, GY - 0.165, 0, dipole, 8);
  for (const s of [-1, 1]) {
    const big = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), bigBall);
    big.position.set(0, GY + s * 0.34, 0);
    const small = new THREE.Mesh(new THREE.SphereGeometry(0.017, 14, 10), c.M.brass);
    small.position.set(0, GY + s * 0.018, 0);
    dipole.add(big, small);
  }
  // 받침(유리 기둥 — 전기가 새지 않게 떨어뜨려 단 모습)
  cyl(0.014, 0.014, GY - 0.4 - TOP, c.M.glass, 0.0, (GY - 0.4 + TOP) / 2, 0, dipole, 8);
  dipole.position.set(TX, 0, 0);
  G.add(dipole);
  packGroup(dipole);
  // 코일 → 막대 선(정적)
  st.add(rod([TX + 0.08, TOP + 0.22, -0.3], [TX + 0.02, GY + 0.1, -0.01], 0.005, c.M.cord, 6));
  st.add(rod([TX - 0.28, TOP + 0.22, -0.3], [TX - 0.02, GY - 0.1, -0.01], 0.005, c.M.cord, 6));
  const txSpark = new Spark(c, new THREE.Vector3(TX, GY - 0.006, 0.0), new THREE.Vector3(TX, GY + 0.006, 0.0), 1.3);
  G.add(txSpark.group);

  // ── 받는 쪽: 레일 + 나무 받침 위 작은 틈이 있는 금속 고리 ──
  for (const z of [-0.04, 0.04]) st.add(rod([TX + D_MIN - 0.15, TOP + 0.012, z], [TX + D_MAX + 0.15, TOP + 0.012, z], 0.008, c.M.brass, 6));
  const rx = new THREE.Group();
  box(0.18, 0.04, 0.16, c.M.wood, 0, TOP + 0.02, 0, rx);
  cyl(0.012, 0.012, GY - 0.2 - TOP, c.M.wood, 0, (GY - 0.2 + TOP) / 2, 0, rx, 8);
  const R = 0.2;
  const GAP = 0.14;
  const loop = new THREE.Mesh(new THREE.TorusGeometry(R, 0.008, 8, 64, Math.PI * 2 - GAP), c.M.copper);
  loop.rotation.z = Math.PI / 2 + GAP / 2; // 틈이 꼭대기
  loop.position.y = GY;
  rx.add(loop);
  const gapA = new THREE.Vector3(Math.sin(GAP / 2) * R, GY + Math.cos(GAP / 2) * R, 0);
  const gapB = new THREE.Vector3(-Math.sin(GAP / 2) * R, GY + Math.cos(GAP / 2) * R, 0);
  for (const p of [gapA, gapB]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), c.M.brass);
    b.position.copy(p);
    rx.add(b);
  }
  const rxSpark = new Spark(c, gapA.clone().setX(gapA.x - 0.008), gapB.clone().setX(gapB.x + 0.008), 1.0);
  rx.add(rxSpark.group);
  // 확대경(받는 고리 틈 앞, 켰을 때만)
  const lens = new THREE.Group();
  const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 6, 28), c.M.brass);
  const lensGlass = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), c.M.glass);
  lens.add(lensRing, lensGlass, rod([0, -0.06, 0], [0, -0.22, 0.02], 0.005, c.M.brass, 6));
  lens.position.set(0, gapA.y, 0.16);
  lens.visible = false;
  rx.add(lens);
  const rxTag = tagSheet([{ text: S.tags.loop, pos: [0, GY + R + 0.14, 0.02], color: A_COLOR }], 0.045);
  rx.add(rxTag);
  G.add(rx);
  packGroup(lens);
  packGroup(rx, [lens, rxSpark.group, rxTag]);
  // 거울(금속판) — 보통의 마지막 과제
  const mirror = new THREE.Group();
  box(0.025, 0.8, 0.9, c.P.get('rd:mirror', () => new THREE.MeshStandardMaterial({ color: 0xc9cdd2, roughness: 0.15, metalness: 0.95 })), 0, GY, 0, mirror);
  box(0.12, 0.04, 0.5, c.M.wood, 0, TOP + 0.02, 0, mirror);
  cyl(0.012, 0.012, GY - 0.4 - TOP, c.M.frame, 0, (GY - 0.4 + TOP) / 2, 0, mirror, 6);
  mirror.position.x = MX;
  mirror.visible = false;
  G.add(mirror);
  packGroup(mirror);

  // ── 탁자 앞 자(거리 눈금, 틈에서부터) + 옛 실험 거리 + 안내선(쉬움) ──
  const rulerLen = D_MAX + 0.2;
  const rulerTex = canvasTex(1600, 120, (g) => {
    g.fillStyle = c.bright ? '#f1e3c2' : '#2a2016';
    g.fillRect(0, 0, 1600, 120);
    const px = (m: number): number => 20 + (m / rulerLen) * 1560;
    g.strokeStyle = inkCss(c.bright);
    g.fillStyle = inkCss(c.bright);
    g.lineWidth = 3;
    g.font = `800 30px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    for (let m = 0; m <= rulerLen + 0.001; m += 0.1) {
      const big = Math.abs(m - Math.round(m * 2) / 2) < 0.01;
      g.beginPath();
      g.moveTo(px(m), 0);
      g.lineTo(px(m), big ? 46 : 22);
      g.stroke();
      if (big) g.fillText(`${(Math.round(m * 2) / 2).toFixed(1)} m`, px(m), 52);
    }
    g.fillStyle = css(OK_COLOR);
    g.fillRect(px(OLD) - 4, 0, 8, 120);
    g.font = `900 26px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(S.oldDist, px(OLD) + 12, 88);
  });
  const ruler = new THREE.Mesh(new THREE.PlaneGeometry(rulerLen, 0.12), new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.7 }));
  ruler.rotation.x = -Math.PI / 2;
  ruler.position.set(TX + rulerLen / 2 - 0.0125, TOP + 0.002, 0.42);
  st.add(ruler);
  const guide = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), c.P.get('rd:guide', () => new THREE.MeshBasicMaterial({ color: OK_COLOR, transparent: true, opacity: 0.35, depthWrite: false })));
  guide.rotation.x = -Math.PI / 2;
  guide.position.set(TX + 1.05, TOP + 0.004, 0.16);
  G.add(guide);

  // ── 전파 물결(곧은 물결 + 거울에서 되돌아오는 물결) ──
  const rings = new WaveRings(WAVE, 12, 0.02);
  rings.reach = 4.2;
  rings.speed = 1.5;
  rings.every = 0.22;
  rings.mesh.position.set(TX, GY, 0);
  G.add(rings.mesh);
  const refl = new WaveRings(WAVE, 12, 0.02);
  refl.reach = 4.2;
  refl.speed = 1.5;
  refl.every = 0.22;
  refl.mesh.position.set(2 * MX - TX, GY, 0);
  refl.clipX(-1e4, -(MX - TX));
  refl.strength = 0.85;
  G.add(refl.mesh);

  // ── 이름표(한 판) · 분해 보기 ──
  const tagMesh = tagSheet(
    [
      { text: S.tags.battery, pos: [TX - 0.15, TOP + 0.36, 0.34], color: A_COLOR },
      { text: S.tags.coil, pos: [TX - 0.1, TOP + 0.36, -0.3], color: A_COLOR },
      { text: S.tags.gap, pos: [TX - 0.36, GY, 0.05], color: A_COLOR }
    ],
    0.05
  );
  G.add(tagMesh);
  const ex = new Explode(
    [
      { obj: coil, dir: [-0.3, 0.6, -0.4], dist: 0.35, label: S.tags.coil },
      { obj: dipole, dir: [0, 0.4, 1], dist: 0.3, label: S.tags.gap, labelOffset: [0, GY + 0.45, 0] },
      { obj: battery, dir: [-1, 0, 0.4], dist: 0.3, label: S.tags.battery, labelOffset: [0, 0.3, 0] }
    ],
    { bright: c.bright, color: A_COLOR, labelH: 0.045 }
  );
  G.add(ex.labels);

  light(c, [X - 0.8, ROOM_H - 0.4, Z - 3.4], [X, 1.2, Z], { intensity: 220, angle: 0.48 });
  hangPhoto(c, S.id, [X + 2.9, 1.8, 12.85], Math.PI, 0.8);

  // ── 상태 ──
  let level: 0 | 1 = 0;
  let connected = false;
  let firing = 0; // 남은 불꽃 시간(초)
  let sparkT = 0;
  let d = 0.9;
  let turn = 0;
  let mirrorOn = false;
  let lensOn = false;
  let seen = false; // 받는 틈 불꽃을 한 번 봤는가
  let mirrorDone = false;
  let status: Status | null = null;
  let meter: { set(k: number, text?: string): void } | null = null;
  let dSlider: { set(v: number): void } | null = null;
  let tSlider: { set(v: number): void } | null = null;
  let connBtn: HTMLButtonElement | null = null;
  let lensBtn: HTMLButtonElement | null = null;
  let mirrorBtn: HTMLButtonElement | null = null;
  let cardsBox: HTMLElement | null = null;
  let panelBody: HTMLElement | null = null;
  let ctx: ExperienceCtx | null = null;
  let levelSeg: { set(i: number): void } | null = null;
  let lastMsg = '';
  const demo = new Demo();
  const say = (text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void => {
    if (text === lastMsg) return;
    lastMsg = text;
    status?.set(text, kind);
  };
  const strength = (): number => hertzStrength(d, turn);
  const place = (): void => {
    rx.position.x = TX + d;
    rx.rotation.y = (turn * Math.PI) / 180;
  };
  const setConnected = (on: boolean): void => {
    connected = on;
    clip.visible = on;
    if (connBtn) connBtn.textContent = on ? S.disconnect : S.connect;
    button.position.y = on ? 0.035 : 0.04;
  };
  const mainView = () => frontView(X, 1.2, Z, SLOT.yaw, 3.9, 0.75);
  const lensView = () => {
    const p = new THREE.Vector3(TX + d, gapA.y, 0);
    G.updateMatrixWorld(true);
    G.localToWorld(p);
    const fw = new THREE.Vector3(Math.sin(SLOT.yaw), 0, Math.cos(SLOT.yaw));
    return { pos: [p.x + fw.x * 0.55, p.y + 0.12, p.z + fw.z * 0.55] as [number, number, number], target: [p.x, p.y, p.z] as [number, number, number] };
  };
  const setLens = (on: boolean): void => {
    lensOn = on;
    lens.visible = on;
    rxTag.visible = !on;
    if (lensBtn) lensBtn.textContent = on ? S.lensOff : S.lens;
    if (ctx) ctx.focus(on ? lensView() : fitView(mainView()), 0.8);
    if (on) say(S.lensNote, 'info');
  };
  const setMirror = (on: boolean): void => {
    mirrorOn = on;
    mirror.visible = on;
    rings.clipX(-1e4, on ? MX - TX : 1e4);
    if (mirrorBtn) mirrorBtn.textContent = on ? S.mirrorOff : S.mirror;
    if (on) say(S.mirrorHint, 'info');
  };
  const showCards = (): void => {
    if (cardsBox || !panelBody) return;
    const box = document.createElement('div');
    cardsBox = box;
    Object.assign(box.style, { margin: '8px 0', padding: '8px 12px', borderRadius: '10px', background: `${css(A_COLOR)}22`, borderLeft: `5px solid ${css(A_COLOR)}` });
    const h = document.createElement('strong');
    h.textContent = S.cardHead;
    box.appendChild(h);
    for (const t of S.cards) {
      const p = document.createElement('p');
      p.className = 'mk-exp-text';
      p.style.margin = '4px 0';
      p.textContent = t;
      box.appendChild(p);
    }
    panelBody.insertBefore(box, status?.el.nextSibling ?? null);
  };
  const fire = (): void => {
    if (!connected) {
      say(S.noBattery, 'bad');
      return;
    }
    firing = 2.6;
    sparkT = 0;
    buzz(0.5, 0.05);
  };
  const judge = (): void => {
    const s = strength();
    if (s >= TH) {
      seen = true;
      if (mirrorOn && level === 1) {
        mirrorDone = true;
        say(S.mirrorOk, 'ok');
      } else say(S.ok, 'ok');
      showCards();
    } else if (hertzStrength(d, 0) < TH) say(S.far, 'bad');
    else say(S.turned, 'bad');
  };
  const applyLevel = (l: 0 | 1): void => {
    level = l;
    levelSeg?.set(l);
    if (l === 0) {
      d = 0.9;
      turn = 0;
    } else {
      d = 2.2;
      turn = 60;
    }
    dSlider?.set(Math.round(d * 100));
    tSlider?.set(turn);
    place();
    guide.visible = l === 0;
    if (mirrorBtn) mirrorBtn.style.display = l === 1 ? '' : 'none';
    if (l === 0 && mirrorOn) setMirror(false);
    say(l === 0 ? S.taskEasy : S.taskNormal);
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, `${TEXT.ui.also}: ${S.also}`],
    notes: ['simple', 'size', S.mirrorNote],
    more: S.more,
    view: mainView(),
    viewPhone: { pos: [X, 2.9, Z - 6.4], target: [X, 1.05, Z] },
    orbit: [0.4, 7],
    build(x, p) {
      ctx = x;
      panelBody = p.body;
      status = statusLine(p);
      say(S.hint);
      levelSeg = levelChoice(p, (l) => applyLevel(l), level);
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      connBtn = p.button(connected ? S.disconnect : S.connect, () => {
        demo.stop();
        setConnected(!connected);
        if (connected) say(S.hint);
      });
      const sparkBtn = p.button(S.spark, () => {
        demo.stop();
        fire();
      }, true);
      lensBtn = p.button(S.lens, () => setLens(!lensOn));
      row.append(connBtn, sparkBtn, lensBtn);
      p.body.appendChild(row);
      dSlider = p.slider({ label: S.dist, min: D_MIN * 100, max: D_MAX * 100, value: Math.round(d * 100), format: (v) => `${(v / 100).toFixed(2)} m`, ends: S.distEnds, onInput: (v) => ((d = v / 100), place(), lensOn && ctx?.focus(lensView(), 0.3)) });
      tSlider = p.slider({ label: S.turn, min: -90, max: 90, value: turn, format: (v) => `${v}°`, ends: S.turnEnds, onInput: (v) => ((turn = v), place()) });
      mirrorBtn = p.button(S.mirror, () => setMirror(!mirrorOn));
      meter = p.meter(S.meter);
      addNote(p, TEXT.ui.notReal);
      explodeSlider(p, ex, TEXT.ui.explode);
      p.button(TEXT.ui.demo, () => {
        setConnected(false);
        d = 0.9;
        turn = 0;
        dSlider?.set(90);
        tSlider?.set(0);
        place();
        if (lensOn) setLens(false);
        demo.start([
          { at: 0.6, run: () => (setConnected(true), say(S.connect.replace('① ', ''), 'info')) },
          { at: 1.6, run: () => (fire(), say(S.sparking, 'info')) },
          { at: 4.6, run: () => say(TEXT.ui.demoEnd, 'ok') }
        ]);
      });
      panelPhotos(p, S.id);
      applyLevel(level);
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      firing = 0;
      setConnected(false);
      setLens(false);
      setMirror(false);
      ex.set(0, true);
      rings.clear();
      refl.clear();
      status = null;
      meter = null;
      dSlider = null;
      tSlider = null;
      connBtn = null;
      lensBtn = null;
      mirrorBtn = null;
      cardsBox = null;
      panelBody = null;
      ctx = null;
      levelSeg = null;
      lastMsg = '';
      seen = false;
      mirrorDone = false;
      d = 0.9;
      turn = 0;
      place();
      guide.visible = true;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z - 1.4], exp, reach: 3.2, bubbleY: 2.3 });
  setConnected(false);
  place();

  let idleT = 0;
  const step = (dt: number): void => {
    if (firing > 0) {
      firing -= dt;
      sparkT -= dt;
      if (sparkT <= 0) {
        sparkT = 0.09 + Math.random() * 0.06;
        txSpark.flash(1, 1.3);
        const s = strength();
        if (s >= TH) rxSpark.flash(Math.min(1, s * 2.2), 0.7 + s * 0.9);
      }
      rings.emitting = true;
      refl.emitting = mirrorOn;
      meter?.set(Math.min(1, strength() / 0.75), fill(S.distRead, { d: `${d.toFixed(2)} m` }));
      if (firing <= 1.6 && firing + dt > 1.6) judge();
      if (firing <= 0) {
        rings.emitting = false;
        refl.emitting = false;
      }
    } else {
      rings.emitting = false;
      refl.emitting = false;
      // 체험 밖: 가끔 한 번씩 작은 물결이 나가 「여기서 무언가 퍼진다」는 것이 보이게
      if (!status) {
        idleT -= dt;
        if (idleT <= 0) {
          idleT = 3.2;
          rings.pulse();
          txSpark.flash(0.6, 1.0);
        }
      }
    }
    txSpark.update(dt);
    rxSpark.update(dt);
    rings.update(dt);
    refl.update(dt);
    ex.update(dt);
    tagMesh.visible = ex.value < 0.12;
  };
  testHook(S.id, {
    ok: () => {
      applyLevel(0);
      setConnected(true);
      fire();
    },
    noBattery: () => {
      setConnected(false);
      fire();
    },
    far: () => {
      applyLevel(1);
      turn = 0;
      tSlider?.set(0);
      place();
      setConnected(true);
      fire();
    },
    turned: () => {
      d = 0.9;
      turn = 80;
      dSlider?.set(90);
      tSlider?.set(80);
      place();
      setConnected(true);
      fire();
    },
    mirror: () => {
      applyLevel(1);
      d = 1.0;
      turn = 0;
      dSlider?.set(100);
      tSlider?.set(0);
      place();
      setMirror(true);
      setConnected(true);
      fire();
    },
    lens: () => setLens(true)
  });
  void seen;
  void mirrorDone;
  return {
    stations: 1,
    update(dt) {
      step(dt);
    }
  };
}
