// standard-what 「표준이란 무엇일까요」 — 넓은 탁자 위 「생활 속 표준 거리」 모형: 횡단보도(차도·인도·흰 줄), 차량 신호등(빨강·노랑·초록),
// 보행 신호등(빨강·초록 + 남은 초 판), 보행자 표지, 교실 책상과 의자(4호), 안내 그림 문자 표지판, 신호 세 빛 뜻 판.
// 체험(탭 셋):
//   1 초록 불 시간 정하기 — 횡단보도 길이(10·20·30 m, 체험용)를 고르고 초록 불 시간을 초로 넣어 「건너 보기」. 보행자 모형은 7초 동안 인도 끝까지 가고
//     1 m마다 1초씩 건넌다(정한 방법과 같은 꼴). 모자라면 건너는 중에 빨간 불이 켜지고 보행자가 멈춘다(붉은 고리). 맞으면 다 건넌 순간 빨간 불, 길면 「길어요」.
//   2 표준의 역할 맞히기 — 설명 카드 하나를 누르고 역할 이름을 눌러 짝짓기. 네 장 모두 → 성공. 틀리면 그 카드의 역할 풀이(호환성 → 다양성은 따로).
//   3 읽기 카드 — 신호 세 빛과 읽기 글.
// 글은 data.ts 의 WHAT 만 쓴다. 시간은 3배 빠르게 흐른다(꼬리표 faster).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import { FONT } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import {
  type Ctx,
  type Part,
  TagBag,
  frame,
  world,
  Exp,
  infoInto,
  addStation,
  standPos,
  stationHook,
  tabRow,
  levelRow,
  resultLine,
  row,
  el,
  Board,
  box,
  cyl,
  Marker,
  Timeline,
  collapseKeep,
  A_COLOR,
  clamp01,
  lerp
} from '../common';
import { WHAT, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';

const G = WHAT.green;
const R = WHAT.roles;
const L = WHAT.labels;
/** 체험 시간 배속(27초를 9초에) */
const SPEED = 3;
/** 횡단보도 모형: 보행자는 XW(기다리는 자리) → XA(인도 끝, 7초) → XB(건너편, 길이만큼) */
const XW = -1.19;
const XA = -1.0;
const XB = -0.02;
const ZW = 0.12;
/** 역할 카드 놓는 차례(이름 차례와 섞음) */
const CARD_ORDER = [2, 0, 3, 1];

type Run = { len: number; sec: number; t: number; end: '' | 'short' | 'ok' | 'long' };

/** 보행자 모형(몸·머리·다리 한 덩이) */
function walkerGeo(): THREE.BufferGeometry {
  const body = new THREE.CylinderGeometry(0.02, 0.024, 0.075, 10);
  body.translate(0, 0.085, 0);
  const head = new THREE.SphereGeometry(0.021, 12, 10);
  head.translate(0, 0.143, 0);
  const legA = new THREE.BoxGeometry(0.014, 0.05, 0.014);
  legA.rotateZ(0.3);
  legA.translate(0.008, 0.026, 0.008);
  const legB = new THREE.BoxGeometry(0.014, 0.05, 0.014);
  legB.rotateZ(-0.3);
  legB.translate(-0.008, 0.026, -0.008);
  const list = [body, head, legA, legB];
  const out = mergeGeometries(list.map((q) => q.toNonIndexed()));
  list.forEach((q) => q.dispose());
  return out;
}

/** 걷는(달리는) 사람 막대 그림(표지·그림 문자에 씀) */
function stickman(g: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, run = false): void {
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineCap = 'round';
  g.lineWidth = s * 0.16;
  const lean = run ? 0.18 : 0.06;
  g.beginPath();
  g.arc(x + s * (lean + 0.04), y - s * 0.78, s * 0.12, 0, Math.PI * 2);
  g.fill();
  const hipX = x - s * lean * 0.5;
  const hipY = y - s * 0.22;
  const neckX = x + s * lean;
  const neckY = y - s * 0.6;
  g.beginPath();
  g.moveTo(neckX, neckY);
  g.lineTo(hipX, hipY);
  g.moveTo(hipX, hipY);
  g.lineTo(hipX + s * 0.22, y + s * 0.15);
  g.moveTo(hipX, hipY);
  g.lineTo(hipX - s * 0.2, y + s * 0.12);
  g.moveTo(neckX - s * 0.02, neckY + s * 0.06);
  g.lineTo(neckX + s * 0.22, neckY + s * (run ? 0.05 : 0.26));
  g.moveTo(neckX - s * 0.02, neckY + s * 0.06);
  g.lineTo(neckX - s * 0.22, neckY + s * 0.24);
  g.stroke();
}

function drawWalkerSign(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#f4f4f4';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1f5fb8';
  g.fillRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(w * 0.5, h * 0.12);
  g.lineTo(w * 0.88, h * 0.82);
  g.lineTo(w * 0.12, h * 0.82);
  g.closePath();
  g.fill();
  g.fillStyle = '#1f5fb8';
  for (let k = 0; k < 5; k++) g.fillRect(w * (0.24 + k * 0.11), h * 0.74, w * 0.06, h * 0.05);
  stickman(g, w * 0.49, h * 0.66, h * 0.42, '#111111');
}

function drawPicto(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#e9ecef';
  g.fillRect(0, 0, w, h);
  const pad = 14;
  const tw = (w - pad * 3) / 2;
  const th = (h - pad * 3) / 2;
  const tile = (i: number, bg: string, draw: (x: number, y: number, s: number) => void): void => {
    const x = pad + (i % 2) * (tw + pad);
    const y = pad + Math.floor(i / 2) * (th + pad);
    g.fillStyle = bg;
    g.fillRect(x, y, tw, th);
    draw(x, y, Math.min(tw, th));
  };
  // 안내소
  tile(0, '#1f5fb8', (x, y, s) => {
    g.fillStyle = '#ffffff';
    g.font = `900 ${Math.round(s * 0.78)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', x + tw / 2, y + th / 2 + s * 0.04);
  });
  // 비상구(달려 나가는 사람과 문)
  tile(1, '#1e9a4e', (x, y, s) => {
    g.strokeStyle = '#ffffff';
    g.lineWidth = s * 0.07;
    g.strokeRect(x + tw * 0.62, y + th * 0.18, tw * 0.26, th * 0.66);
    stickman(g, x + tw * 0.36, y + th * 0.72, s * 0.62, '#ffffff', true);
  });
  // 버스 정류장
  tile(2, '#1f5fb8', (x, y, s) => {
    g.fillStyle = '#ffffff';
    const bx = x + tw * 0.2;
    const by = y + th * 0.2;
    const bw = tw * 0.6;
    const bh = th * 0.5;
    g.fillRect(bx, by, bw, bh);
    g.fillStyle = '#1f5fb8';
    g.fillRect(bx + bw * 0.08, by + bh * 0.12, bw * 0.84, bh * 0.38);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(bx + bw * 0.22, by + bh + s * 0.06, s * 0.07, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(bx + bw * 0.78, by + bh + s * 0.06, s * 0.07, 0, Math.PI * 2);
    g.fill();
  });
  // 심장 충격기(하트와 번개)
  tile(3, '#ffffff', (x, y, s) => {
    const cx = x + tw / 2;
    const cy = y + th / 2;
    const r = s * 0.2;
    g.fillStyle = '#d8372c';
    g.beginPath();
    g.moveTo(cx, cy + r * 1.5);
    g.bezierCurveTo(cx - r * 2.4, cy - r * 0.2, cx - r * 1.1, cy - r * 2.0, cx, cy - r * 0.7);
    g.bezierCurveTo(cx + r * 1.1, cy - r * 2.0, cx + r * 2.4, cy - r * 0.2, cx, cy + r * 1.5);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(cx + r * 0.2, cy - r * 1.1);
    g.lineTo(cx - r * 0.5, cy + r * 0.1);
    g.lineTo(cx, cy + r * 0.1);
    g.lineTo(cx - r * 0.25, cy + r * 1.1);
    g.lineTo(cx + r * 0.55, cy - r * 0.25);
    g.lineTo(cx + r * 0.05, cy - r * 0.25);
    g.closePath();
    g.fill();
  });
}

function drawLegend(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#20242c';
  g.fillRect(0, 0, w, h);
  const cols = ['#3fe07a', '#ffc93a', '#ff4a3a'];
  const rh = h / 3;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.font = `800 ${Math.round(rh * 0.5)}px ${FONT}`;
  WHAT.lights.forEach((t, i) => {
    const y = rh * i + rh / 2;
    g.fillStyle = cols[i]!;
    g.beginPath();
    g.arc(rh * 0.55, y, rh * 0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f4f2ea';
    g.fillText(t, rh * 1.05, y + 2);
  });
}

/** 한 줄 글 판(글이 넘치면 글자를 줄인다) */
export function textBoard(g: CanvasRenderingContext2D, w: number, h: number, text: string, bg = '#20242c', fg = '#f4f2ea'): void {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let px = Math.round(h * 0.56);
  g.font = `800 ${px}px ${FONT}`;
  while (px > 10 && g.measureText(text).width > w * 0.94) {
    px -= 2;
    g.font = `800 ${px}px ${FONT}`;
  }
  g.fillText(text, w / 2, h / 2 + 2);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, WHAT.title, WHAT.part, 1.3);
  const g = f.g;
  const M = c.M;
  const parts = new TagBag(0.065);
  const keep: THREE.Object3D[] = [];
  const add = <T extends THREE.Object3D>(o: T): T => {
    g.add(o);
    return o;
  };
  const kept = <T extends THREE.Object3D>(o: T): T => {
    keep.push(add(o));
    return o;
  };
  const tagAt = (text: string, p: [number, number, number], pitch = 0): void => parts.add(text, world(f, p), { yaw: s.yaw, pitch, color: A_COLOR });

  // ── 거리 바닥: 차도(앞뒤로 흐름) + 양쪽 인도 + 횡단보도 흰 줄 + 노란 가운데 줄 + 정지선 ──
  add(box(M.black, [XB - XA + 0.04, 0.014, 1.12], [(XA + XB) / 2, 0.007, 0]));
  add(box(M.gray, [0.27, 0.034, 1.12], [XA - 0.135, 0.017, 0]));
  add(box(M.gray, [0.27, 0.034, 1.12], [XB + 0.135, 0.017, 0]));
  for (let k = 0; k < 7; k++) add(box(M.white, [0.07, 0.004, 0.3], [XA + 0.07 + k * 0.14, 0.016, ZW]));
  add(box(M.yellow, [0.018, 0.004, 0.36], [(XA + XB) / 2, 0.016, -0.36]));
  add(box(M.yellow, [0.018, 0.004, 0.2], [(XA + XB) / 2, 0.016, 0.46]));
  add(box(M.white, [0.42, 0.004, 0.02], [(XA + XB) / 2 - 0.25, 0.016, ZW + 0.24]));
  tagAt(L.cross, [(XA + XB) / 2, 0.06, 0.53], 0.9);

  // ── 차량 신호등(왼쪽 뒤, 가로 세 빛: 빨강·노랑·초록) ──
  const VX = -1.12;
  const VZ = -0.42;
  add(cyl(M.steelDark, 0.012, 0.62, [VX, 0.34, VZ]));
  add(box(M.steelDark, [0.24, 0.012, 0.012], [VX + 0.11, 0.64, VZ]));
  add(box(M.black, [0.2, 0.075, 0.05], [VX + 0.17, 0.64, VZ]));
  const vLamps = [0, 1, 2].map((i) => kept(cyl(M.sigOff, 0.022, 0.01, [VX + 0.11 + i * 0.06, 0.64, VZ + 0.027], 'z', 16)));
  tagAt(L.signal, [VX + 0.14, 0.78, VZ]);

  // ── 보행 신호등(오른쪽 인도, 위 빨강·아래 초록) + 남은 초 판 ──
  const PX = XB + 0.12;
  const PZ = -0.16;
  add(cyl(M.steelDark, 0.011, 0.5, [PX, 0.27, PZ]));
  add(box(M.black, [0.075, 0.15, 0.05], [PX, 0.56, PZ]));
  const pRed = kept(cyl(M.sigOff, 0.025, 0.01, [PX, 0.595, PZ + 0.027], 'z', 16));
  const pGreen = kept(cyl(M.sigOff, 0.025, 0.01, [PX, 0.525, PZ + 0.027], 'z', 16));
  let shownSec = -2;
  const count = new Board(128, 96, 0.075, 0.056, (cg, w, h) => {
    cg.fillStyle = '#111317';
    cg.fillRect(0, 0, w, h);
    if (shownSec < 0) return;
    cg.fillStyle = shownSec > 0 ? '#3fe07a' : '#ff4a3a';
    cg.font = `900 ${Math.round(h * 0.82)}px ${FONT}`;
    cg.textAlign = 'center';
    cg.textBaseline = 'middle';
    cg.fillText(String(shownSec), w / 2, h / 2 + 4);
  });
  count.mesh.position.set(PX, 0.45, PZ + 0.026);
  add(box(M.black, [0.085, 0.066, 0.04], [PX, 0.45, PZ]));
  kept(count.mesh);

  // ── 보행자 표지(왼쪽 앞) ──
  const SX = -1.17;
  const SZ = 0.44;
  add(cyl(M.steel, 0.009, 0.4, [SX, 0.2, SZ - 0.008]));
  const sign = new Board(256, 256, 0.15, 0.15, drawWalkerSign);
  sign.mesh.position.set(SX, 0.44, SZ);
  add(sign.mesh);
  tagAt(L.walker, [SX + 0.1, 0.6, SZ]);

  // ── 보행자(움직임) ──
  const walker = kept(new THREE.Mesh(walkerGeo(), M.blue));
  walker.position.set(XW, 0.034, ZW);
  const marker = new Marker(0.09);

  // ── 신호 세 빛의 뜻 판 + 횡단보도 길이 판(가운데 뒤) ──
  const legend = new Board(768, 288, 0.62, 0.232, drawLegend);
  legend.mesh.position.set(-0.52, 0.38, -0.5);
  add(box(M.steelDark, [0.66, 0.36, 0.02], [-0.52, 0.33, -0.515]));
  add(box(M.steelDark, [0.03, 0.16, 0.03], [-0.52, 0.08, -0.53]));
  add(legend.mesh);
  let len = 20;
  const lenBoard = new Board(512, 96, 0.36, 0.068, (bg, w, h) => textBoard(bg, w, h, `${G.lengthLabel} ${len} m`, '#1f5fb8'));
  lenBoard.mesh.position.set(-0.52, 0.215, -0.5);
  kept(lenBoard.mesh);

  // ── 교실 책상과 의자(4호, 1:2.5) ──
  const k = 1 / 2.5;
  const DX = 0.52;
  const DZ = -0.08;
  const dh = 0.64 * k;
  const ch = 0.38 * k;
  add(box(M.woodLight, [0.26, 0.016, 0.18], [DX, dh - 0.008, DZ]));
  for (const [ox, oz] of [
    [-0.115, -0.075],
    [0.115, -0.075],
    [-0.115, 0.075],
    [0.115, 0.075]
  ] as const)
    add(box(M.steel, [0.012, dh - 0.016, 0.012], [DX + ox, (dh - 0.016) / 2, DZ + oz]));
  const CZ = DZ + 0.2;
  add(box(M.woodLight, [0.15, 0.014, 0.13], [DX, ch - 0.007, CZ]));
  add(box(M.woodLight, [0.15, 0.09, 0.012], [DX, ch + 0.07, CZ + 0.065]));
  for (const [ox, oz] of [
    [-0.065, -0.055],
    [0.065, -0.055],
    [-0.065, 0.055],
    [0.065, 0.055]
  ] as const)
    add(box(M.steel, [0.01, ch - 0.014, 0.01], [DX + ox, (ch - 0.014) / 2, CZ + oz]));
  add(cyl(M.steel, 0.006, 0.12, [DX - 0.065, ch + 0.05, CZ + 0.066]));
  add(cyl(M.steel, 0.006, 0.12, [DX + 0.065, ch + 0.05, CZ + 0.066]));
  const deskB = new Board(640, 96, 0.5, 0.075, (bg, w, h) => textBoard(bg, w, h, L.deskSize));
  deskB.mesh.position.set(DX, 0.07, 0.5);
  deskB.mesh.rotation.x = -0.55;
  add(box(M.steelDark, [0.52, 0.03, 0.1], [DX, 0.015, 0.5]));
  add(deskB.mesh);
  tagAt(L.desk, [DX, 0.44, DZ]);

  // ── 안내 그림 문자 표지판(오른쪽 뒤) ──
  const BX = 1.0;
  const BZ = -0.3;
  add(box(M.steelDark, [0.02, 0.5, 0.02], [BX - 0.22, 0.25, BZ - 0.025]));
  add(box(M.steelDark, [0.02, 0.5, 0.02], [BX + 0.22, 0.25, BZ - 0.025]));
  add(box(M.white, [0.5, 0.42, 0.02], [BX, 0.5, BZ - 0.012]));
  const picto = new Board(512, 420, 0.46, 0.38, drawPicto);
  picto.mesh.position.set(BX, 0.5, BZ);
  add(picto.mesh);
  tagAt(L.picto, [BX, 0.8, BZ]);

  collapseKeep(g, keep);
  parts.flush(c.kit.root, 'sc:what:tags');

  // ── 신호 빛 ──
  const setLights = (ped: 'red' | 'green', veh: 'r' | 'y' | 'g'): void => {
    pRed.material = ped === 'red' ? M.sigR : M.sigOff;
    pGreen.material = ped === 'green' ? M.sigG : M.sigOff;
    vLamps[0]!.material = veh === 'r' ? M.sigR : M.sigOff;
    vLamps[1]!.material = veh === 'y' ? M.sigY : M.sigOff;
    vLamps[2]!.material = veh === 'g' ? M.sigG : M.sigOff;
  };
  const setCount = (v: number): void => {
    if (v === shownSec) return;
    shownSec = v;
    count.redraw();
  };
  setLights('red', 'g');
  setCount(-1);

  // ── 상태 ──
  const tl = new Timeline();
  let fast = 1;
  let tab = 0;
  let easyG = true;
  let easyR = true;
  let secIn = '';
  let run: Run | null = null;
  let yellowT = 0;
  let greenOk = false;
  let demo = false;
  let sel = -1;
  const matched = [false, false, false, false];
  let rolesOk = false;
  let ui: {
    res: ReturnType<typeof resultLine>;
    tabs: ReturnType<typeof tabRow>;
    panes: HTMLElement[];
    lenBtns: HTMLButtonElement[];
    input: HTMLInputElement;
    formula: HTMLElement;
    go: HTMLButtonElement;
    cardBtns: HTMLButtonElement[];
    nameBtns: HTMLButtonElement[];
  } | null = null;

  const busy = (): boolean => !!run && !run.end;
  const paintGreen = (): void => {
    lenBoard.redraw();
    if (!ui) return;
    ui.lenBtns.forEach((b, i) => {
      b.classList.toggle('sc-on', G.lengths[i] === len);
      b.disabled = busy();
    });
    ui.formula.style.display = easyG ? '' : 'none';
    ui.formula.textContent = fill(G.formula, { 길이: len, 답: '?' });
    ui.go.disabled = busy();
  };
  const paintRoles = (): void => {
    if (!ui) return;
    ui.cardBtns.forEach((b, k2) => {
      const i = CARD_ORDER[k2]!;
      b.textContent = R.cards[i]!;
      if (easyR) b.append(el('i', '', R.hints[i]!));
      b.classList.toggle('sel', sel === i);
      b.classList.toggle('done', matched[i]!);
      b.classList.remove('bad');
    });
    ui.nameBtns.forEach((b, j) => {
      b.textContent = R.names[j]! + (matched[j] ? ' ✓' : '');
      b.classList.toggle('done', matched[j]!);
    });
  };
  const resetWalker = (): void => {
    walker.position.set(XW, 0.034, ZW);
    marker.hide();
    setCount(-1);
    setLights('red', 'g');
  };
  const resetGreen = (): void => {
    run = null;
    yellowT = 0;
    resetWalker();
    paintGreen();
  };
  const resetRoles = (): void => {
    sel = -1;
    matched.fill(false);
    rolesOk = false;
    ui?.tabs.done(1, false);
    paintRoles();
  };
  const stopDemo = (): void => {
    tl.cancel();
    demo = false;
  };

  const pickLen = (n: number): void => {
    if (busy()) return;
    len = n;
    if (run) resetGreen();
    paintGreen();
  };
  const goCross = (): void => {
    if (!ui || busy()) return;
    const v = Number(secIn);
    if (!secIn.trim() || !Number.isFinite(v) || v <= 0) {
      ui.res.set('info', G.how);
      return;
    }
    resetWalker();
    run = { len, sec: Math.min(120, v), t: 0, end: '' };
    setLights('green', 'r');
    ui.res.set('info', fill(G.walking, { 남은: Math.ceil(run.sec) }));
    paintGreen();
  };
  const finishRun = (r: Run, end: Run['end']): void => {
    r.end = end;
    setLights('red', 'y');
    yellowT = 1.2;
    if (end === 'short') {
      setCount(0);
      marker.at(g, [walker.position.x, 0.24, ZW], 0);
      ui?.res.set('bad', G.short);
    } else {
      setCount(-1);
      if (end === 'ok') {
        greenOk = true;
        ui?.tabs.done(0);
        ui?.res.set('ok', fill(G.ok, { 길이: r.len, 답: 7 + r.len }));
      } else ui?.res.set('bad', G.long);
    }
    if (demo && tab === 0) demo = false;
    paintGreen();
  };

  const tapCard = (i: number): void => {
    if (!ui || matched[i]) return;
    sel = i;
    paintRoles();
  };
  const tapName = (j: number): void => {
    if (!ui || matched[j]) return;
    if (sel < 0) {
      ui.res.set('info', R.pickFirst);
      return;
    }
    const i = sel;
    if (i === j) {
      matched[i] = true;
      sel = -1;
      paintRoles();
      if (matched.every(Boolean)) {
        rolesOk = true;
        ui.tabs.done(1);
        ui.res.set('ok', R.ok);
        if (demo && tab === 1) demo = false;
      } else ui.res.set('info', R.full[i]!);
      return;
    }
    ui.res.set('bad', i === 2 && j === 1 ? R.wrongCompat : fill(R.wrong, { 맞는: R.names[i]!, 풀이: R.full[i]! }));
    paintRoles();
    ui.cardBtns[CARD_ORDER.indexOf(i)]?.classList.add('bad');
  };

  const showTab = (i: number): void => {
    tab = i;
    ui?.panes.forEach((p, k2) => (p.style.display = k2 === i ? '' : 'none'));
  };

  const startDemo = (): void => {
    if (!ui) return;
    stopDemo();
    demo = true;
    if (tab === 1) {
      resetRoles();
      ui.res.set('info', R.demo);
      tl.add(0.8, () => tapCard(2));
      tl.add(0.9, () => tapName(1));
      tl.add(2.6, () => tapCard(2));
      tl.add(0.8, () => tapName(2));
      for (const i of [0, 1, 3]) {
        tl.add(1.8, () => tapCard(i));
        tl.add(0.8, () => tapName(i));
      }
      return;
    }
    if (tab !== 0) ui.tabs.set(0);
    resetGreen();
    secIn = '';
    ui.input.value = '';
    ui.res.set('info', G.demo);
    tl.add(0.9, () => pickLen(20));
    tl.add(0.8, () => {
      secIn = '2';
      if (ui) ui.input.value = secIn;
    });
    tl.add(0.4, () => {
      secIn = '27';
      if (ui) ui.input.value = secIn;
    });
    tl.add(1.0, () => goCross());
  };
  const resetAll = (): void => {
    stopDemo();
    resetGreen();
    resetRoles();
    ui?.res.set('', '');
  };

  // 창이 오른쪽을 가리므로 모형이 화면 왼쪽에 오게 과녁을 오른쪽(+x)으로 옮긴다
  const view = { pos: world(f, [0.25, 1.85, 3.5]), target: world(f, [0.25, 0.2, 0]) };
  const exp = new Exp({
    title: WHAT.title,
    line: WHAT.line,
    desc: WHAT.desc,
    view,
    orbit: [1.2, 4.6],
    build: (_x: ExperienceCtx, p) => {
      const user = (fn: () => void) => (): void => {
        stopDemo();
        fn();
      };
      const tabs = tabRow(p.body, WHAT.tabs, (i) => showTab(i));
      const panes = [0, 1, 2].map(() => {
        const d = el('div');
        p.body.appendChild(d);
        return d;
      });
      // 1 초록 불 시간
      const pg = panes[0]!;
      levelRow(
        p,
        G.easy,
        G.normal,
        (e) => {
          easyG = e;
          paintGreen();
        },
        pg
      );
      pg.appendChild(el('p', '', G.how));
      pg.appendChild(el('div', 'sc-sec', G.lengthLabel));
      const lg = el('div', 'sc-grid3');
      pg.appendChild(lg);
      const lenBtns = G.lengths.map((n) => {
        const b = el('button', 'mk-btn', `${n} m`);
        b.type = 'button';
        b.addEventListener('click', user(() => pickLen(n)));
        lg.appendChild(b);
        return b;
      });
      pg.appendChild(el('div', 'sc-sec', G.secLabel));
      const input = el('input', 'sc-input');
      input.type = 'number';
      input.min = '1';
      input.max = '120';
      input.inputMode = 'numeric';
      input.setAttribute('aria-label', G.secLabel);
      input.addEventListener('input', () => {
        stopDemo();
        secIn = input.value;
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') user(goCross)();
      });
      pg.appendChild(input);
      const formula = el('div', 'sc-tip');
      pg.appendChild(formula);
      const [go] = row(pg, [[G.go, user(goCross), true]]);
      pg.appendChild(el('p', 'mk-exp-note', G.note));
      // 2 역할 맞히기
      const pr = panes[1]!;
      levelRow(
        p,
        R.easy,
        R.normal,
        (e) => {
          easyR = e;
          paintRoles();
        },
        pr
      );
      pr.appendChild(el('p', '', R.how));
      const cards = el('div', 'sc-cards');
      const colL = el('div', 'col');
      const colR = el('div', 'col');
      cards.append(colL, colR);
      pr.appendChild(cards);
      const cardBtns = CARD_ORDER.map((i) => {
        const b = el('button', 'sc-card');
        b.type = 'button';
        b.addEventListener('click', user(() => tapCard(i)));
        colL.appendChild(b);
        return b;
      });
      const nameBtns = R.names.map((_, j) => {
        const b = el('button', 'sc-card');
        b.type = 'button';
        b.addEventListener('click', user(() => tapName(j)));
        colR.appendChild(b);
        return b;
      });
      // 3 읽기 카드
      const pd = panes[2]!;
      const lights = el('div', 'sc-tip');
      WHAT.lights.forEach((t) => lights.appendChild(el('div', '', t)));
      pd.appendChild(lights);
      WHAT.reading.forEach((t) => pd.appendChild(el('p', '', t)));
      // 함께 쓰는 줄
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('faster'));
      p.body.appendChild(n);
      ui = { res, tabs, panes, lenBtns, input, formula, go: go!, cardBtns, nameBtns };
      showTab(0);
      resetAll();
      if (greenOk) tabs.done(0);
      stationHook(s.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[s.id], A_COLOR),
    exit: () => {
      resetAll();
      ui = null;
      stationHook(s.id, null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({
      id: s.id,
      tab,
      easyG,
      easyR,
      len,
      sec: secIn,
      running: busy(),
      end: run?.end ?? '',
      walkerX: +walker.position.x.toFixed(3),
      greenOk,
      matched: matched.filter(Boolean).length,
      rolesOk,
      demo,
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? ''
    })
  };
  addStation(c, { id: s.id, title: WHAT.title, pos: standPos(s, 1.1), exp, reach: 2.8, bubbleY: f.top + 1.2, verb: UI.try });

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      if (yellowT > 0) {
        yellowT -= dt;
        if (yellowT <= 0) setLights('red', 'g');
      }
      const r = run;
      if (!r || r.end) return;
      r.t += dt * SPEED;
      const need = 7 + r.len;
      // 보행자 자리: 7초 동안 인도 끝까지, 그다음 1 m마다 1초
      const tt = Math.min(r.t, r.sec, need);
      walker.position.x = tt < 7 ? lerp(XW, XA, tt / 7) : lerp(XA, XB, clamp01((tt - 7) / r.len));
      walker.position.y = 0.034 + Math.abs(Math.sin(r.t * 5)) * 0.008;
      setCount(Math.max(0, Math.ceil(r.sec - r.t)));
      if (r.sec < need && r.t >= r.sec) {
        walker.position.y = 0.034;
        finishRun(r, 'short');
      } else if (r.t >= need) {
        walker.position.set(XB, 0.034, ZW);
        finishRun(r, r.sec === need ? 'ok' : 'long');
      } else ui?.res.set('info', fill(G.walking, { 남은: Math.max(0, Math.ceil(r.sec - r.t)) }));
    },
    dispose() {
      exp.exit();
      stationHook(s.id, null);
    }
  };
}
