// steam-railway 「쇠길이 열렸어요」 — 네모 받침 위 선로 옆면 단면(늪 · 나무 둥치 · 자갈 · 침목과 레일 층, 작은 기관차가 건너감) + 구역 바닥의 실제 레일을
// 기관차가 객차를 끌고 오가는 열차(단순하게 그린 모형). 값 표 T1-109 ~ T1-113, T1-129 ~ T1-137.
// 체험 둘(창 위 고르기):
//   「그때 → 지금 시간 막대」: 운하 배·마차·기차의 「출발」 → 막대가 같은 눈금으로 늘어남. 셋을 다 돌린 뒤 빠른 순서 고르기(틀리면 failOrder).
//   「늪에 선로 놓기」: 나무 둥치 → 자갈 → 선로 순서로 층을 쌓고 「기관차 보내기」. 층이 모자라면 선로가 가라앉음(failSink), 순서가 틀리면 failOrder.
// 판정 J-03: 리버풀–맨체스터 운하 약 12시간·마차 약 3시간·기차 1시간 46분(한 근거).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, type Part, type TagBag, Exp, ensureCss, el, resultLine, infoInto, light, plinthFor, ease, rng, B_COLOR, GAS } from '../common';
import { RAILWAY, STATIONS, UI } from '../data';
import { RAIL_X, RAIL_Z, RAIL_HALF, type Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { BOX, CYL, BALL, pc, bakeMesh, instanced, wheelPieces, stage, put, bar, legend, tabs, levelsIn, btn, ensureBCss, type Piece } from './kit';

const W = RAILWAY;
type Layer = 'logs' | 'gravel' | 'track';
const LH: Record<Layer, number> = { logs: 0.11, gravel: 0.14, track: 0.1 };
const BOG_TOP = 0.2;
const RAIL_TOP = 0.3125;

// ── 바닥 열차 치수(앞 = +x, 뒤끝이 원점) ──
const TRAIN_LEN = 7.4;
/** 바퀴 굴대 x(앞에서 뒤로: 기관차 둘, 탄수차 둘, 객차 넷) */
const AXLES = [6.95, 5.9, 4.95, 4.35, 3.65, 2.35, 1.65, 0.45];
const WR = 0.27;

function trainPieces(): Piece[] {
  const ps: Piece[] = [];
  const G = 0x24603d;
  // 기관차(x 5.4 ~ 7.4)
  const a = 5.4;
  ps.push(pc(CYL(0.36, 1.3, 24), G, a + 0.85, 1.2, 0, 0, 0, Math.PI / 2));
  ps.push(pc(CYL(0.375, 0.34, 24), 0x26282a, a + 1.82, 1.2, 0, 0, 0, Math.PI / 2));
  ps.push(pc(CYL(0.1, 0.5, 14), 0x1d1f20, a + 1.8, 1.8, 0));
  ps.push(pc(CYL(0.16, 0.07, 14, 0.1), 0x1d1f20, a + 1.8, 2.07, 0));
  ps.push(pc(BALL(0.17, 14), 0xc9a24a, a + 0.9, 1.56, 0));
  ps.push(pc(CYL(0.05, 0.18, 10), 0xc9a24a, a + 1.25, 1.6, 0));
  ps.push(pc(BOX(0.6, 1.0, 1.3), 0x2f6d46, a + 0.3, 1.5, 0));
  ps.push(pc(BOX(0.72, 0.07, 1.4), 0x1d1f20, a + 0.3, 2.05, 0));
  ps.push(pc(BOX(0.04, 0.28, 0.4), 0xffe9a8, a + 0.62, 1.7, 0.0));
  ps.push(pc(BOX(2.0, 0.09, 1.3), 0x2c2f2d, a + 1.0, 0.76, 0));
  ps.push(pc(BOX(0.11, 0.22, 1.5), 0xa33a2a, a + 1.97, 0.82, 0));
  for (const sz of [-0.5, 0.5]) {
    ps.push(pc(CYL(0.07, 0.16, 10), 0xb8bcc0, a + 2.08, 0.82, sz, 0, 0, Math.PI / 2));
    ps.push(pc(BOX(0.55, 0.22, 0.22), 0x2c2f2d, a + 1.5, 0.95, sz * 1.0));
  }
  // 탄수차(x 4.1 ~ 5.3)
  ps.push(pc(BOX(1.2, 0.1, 1.2), 0x2c2f2d, 4.7, 0.78, 0));
  ps.push(pc(BOX(1.15, 0.6, 1.2), 0x1f4e33, 4.7, 1.13, 0));
  ps.push(pc(BOX(0.98, 0.12, 1.0), 0x161616, 4.7, 1.47, 0));
  // 객차 둘(x 2.1 ~ 4.0, 0.1 ~ 2.0)
  for (const cx of [3.05, 1.05]) {
    ps.push(pc(BOX(1.9, 0.09, 1.34), 0x2c2f2d, cx, 0.8, 0));
    ps.push(pc(BOX(1.86, 0.82, 1.4), 0x8c4b2a, cx, 1.28, 0));
    ps.push(pc(BOX(1.94, 0.07, 1.48), 0x4a2e18, cx, 1.72, 0));
    for (const sz of [-0.705, 0.705]) {
      for (let k = 0; k < 4; k++) ps.push(pc(BOX(0.28, 0.32, 0.02), 0xcfe6ee, cx - 0.65 + k * 0.43, 1.38, sz));
      ps.push(pc(BOX(1.78, 0.04, 0.02), 0xc9a24a, cx, 1.02, sz));
    }
  }
  // 이음쇠
  for (const cx of [5.35, 4.05, 2.05]) ps.push(pc(BOX(0.22, 0.06, 0.1), 0x1d1f20, cx, 0.8, 0));
  return ps;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowB);
  const M = c.M;
  const { st, mv } = stage(c, s, top);

  // ── 받침 위 선로 단면: 늪(바닥)과 받침 테두리 ──
  // 늪 몸은 구역 공용 재질(침목·초록 칠)을 나눠 써서 한 번에 합쳐지게 한다
  const bogMat = M.sleeper;
  const bogTopMat = M.green;
  const puddle = c.P.get('b:puddle', () => new THREE.MeshStandardMaterial({ color: 0x7fb2c8, metalness: 0.1, roughness: 0.3 }));
  put(st, BOX(2.4, BOG_TOP, 0.84), bogMat, 0, BOG_TOP / 2, 0);
  put(st, BOX(2.4, 0.012, 0.84), bogTopMat, 0, BOG_TOP + 0.006, 0);
  // 늪 속 물 웅덩이 무늬(얇은 물 판)
  for (const [wx, ww] of [[-0.75, 0.38], [0.1, 0.5], [0.88, 0.3]] as const) put(st, BOX(ww, 0.008, 0.3), puddle, wx, BOG_TOP + 0.014, 0.18);
  // ── 층(움직임) ──
  const logPcs: Piece[] = [];
  const rg = rng(7);
  for (let i = 0; i < 15; i++) {
    const lx = -1.05 + i * 0.15;
    logPcs.push(pc(CYL(0.055, 0.8, 12), i % 2 ? 0x7a4f2c : 0x8a5c33, lx, 0.055, 0, Math.PI / 2, 0, 0));
    logPcs.push(pc(CYL(0.046, 0.006, 12), 0xc79a63, lx, 0.055, 0.402, Math.PI / 2, 0, 0));
  }
  const gravPcs: Piece[] = [pc(BOX(2.3, 0.1, 0.8), 0x7d7971, 0, 0.05, 0)];
  const stones = [0x8a867e, 0x6e6a63, 0xa29d94, 0x5f5b55];
  for (let i = 0; i < 70; i++) {
    const gx = (rg() - 0.5) * 2.2;
    const onFront = rg() < 0.35;
    const gz = onFront ? 0.4 : (rg() - 0.5) * 0.76;
    const gy = onFront ? 0.02 + rg() * 0.09 : 0.1;
    gravPcs.push(pc(BALL(0.03 + rg() * 0.018, 5), stones[i % 4]!, gx, gy, gz, rg() * 3, rg() * 3, 0, 1, 0.65, 1));
  }
  const trackPcs: Piece[] = [];
  for (let i = 0; i < 12; i++) trackPcs.push(pc(BOX(0.1, 0.05, 0.5), 0x3a2a1c, -1.05 + i * 0.19, 0.025, 0));
  for (const rz of [-0.17, 0.17]) {
    trackPcs.push(pc(BOX(2.3, 0.03, 0.06), 0x8a8f94, 0, 0.065, rz));
    trackPcs.push(pc(BOX(2.3, 0.03, 0.03), 0xc4c9ce, 0, 0.09, rz));
  }
  const meshes: Record<Layer, THREE.Mesh> = {
    logs: bakeMesh(c, logPcs, 0.0, 0.8),
    gravel: bakeMesh(c, gravPcs, 0.0, 0.9),
    track: bakeMesh(c, trackPcs, 0.7, 0.4)
  };
  for (const k of Object.keys(meshes) as Layer[]) mv.add(meshes[k]);
  // 단면 속 작은 기관차(받침 위, 선로 위를 건넘) — 옆에서 보아 보일러·굴뚝·증기 돔·기관사 칸·큰 바퀴가 알아보이게(앞 = +x, 밑 = 레일 윗면)
  const miniPcs: Piece[] = [
    pc(BOX(0.5, 0.035, 0.26), 0x2c2f2d, 0.0, 0.085, 0),
    pc(BOX(0.03, 0.045, 0.3), 0xa33a2a, 0.265, 0.085, 0),
    pc(CYL(0.078, 0.34, 18), 0x24603d, 0.06, 0.18, 0, 0, 0, Math.PI / 2),
    pc(CYL(0.082, 0.07, 18), 0x1d1f20, 0.235, 0.18, 0, 0, 0, Math.PI / 2),
    pc(CYL(0.028, 0.13, 12), 0x1d1f20, 0.215, 0.315, 0),
    pc(CYL(0.046, 0.03, 12, 0.03), 0x1d1f20, 0.215, 0.39, 0),
    pc(BALL(0.042, 10), 0xc9a24a, 0.07, 0.265, 0),
    pc(CYL(0.012, 0.05, 8), 0xc9a24a, 0.13, 0.27, 0),
    pc(BOX(0.15, 0.19, 0.25), 0x2f6d46, -0.18, 0.225, 0),
    pc(BOX(0.19, 0.022, 0.29), 0x1d1f20, -0.18, 0.33, 0),
    pc(BOX(0.07, 0.065, 0.255), 0xffe9a8, -0.18, 0.265, 0),
    pc(BOX(0.12, 0.1, 0.24), 0x1f4e33, -0.33, 0.14, 0)
  ];
  for (const wz of [-0.17, 0.17]) {
    // 큰 구동 바퀴 둘 + 앞 작은 바퀴, 연결 막대
    for (const wx of [-0.1, 0.06]) for (const q of wheelPieces(0.06, 0.022, 0xa33a2a, 0x2c2f2d)) { q.at.premultiply(new THREE.Matrix4().makeTranslation(wx, 0.06, wz)); miniPcs.push(q); }
    for (const q of wheelPieces(0.036, 0.02, 0xa33a2a, 0x2c2f2d)) { q.at.premultiply(new THREE.Matrix4().makeTranslation(0.2, 0.036, wz)); miniPcs.push(q); }
    miniPcs.push(pc(BOX(0.2, 0.012, 0.008), 0xb8bcc0, -0.02, 0.045, wz + Math.sign(wz) * 0.016));
  }
  const mini = bakeMesh(c, miniPcs, 0.35, 0.5);
  mini.visible = false;
  mv.add(mini);

  // ── 바닥 열차(실제 레일 위) ──
  const trainG = new THREE.Group();
  trainG.position.set(RAIL_X[0] + 0.9, 0, RAIL_Z);
  c.kit.root.add(trainG);
  const trainBody = bakeMesh(c, trainPieces(), 0.35, 0.55);
  trainG.add(trainBody);
  const wheels = instanced(c, wheelPieces(WR, 0.12, 0x2c2f2d, 0xb8bcc0), AXLES.length * 2, 0.7, 0.4);
  trainG.add(wheels);
  const tmp = new THREE.Matrix4();
  const qz = new THREE.Quaternion();
  const sc1 = new THREE.Vector3(1, 1, 1);
  const pv = new THREE.Vector3();
  const setTrainWheels = (ang: number): void => {
    AXLES.forEach((ax, i) => {
      for (const side of [-1, 1]) {
        qz.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -ang);
        tmp.compose(pv.set(ax, RAIL_TOP + WR, side * RAIL_HALF), qz, sc1);
        wheels.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), tmp);
      }
    });
    wheels.instanceMatrix.needsUpdate = true;
  };
  setTrainWheels(0);

  tags.add(W.title, [x, top + 0.98, z - 0.05], { yaw: s.yaw, color: B_COLOR });
  light(c, [x, 5.6, z - 2.2], [x, top + 0.3, z], { intensity: 160, angle: 0.36, lens: 'warm', color: GAS });

  // ── 상태 ──
  let inExp = false;
  let tab = 0;
  let easy = true;
  let demoT = -1;
  let stack: Layer[] = [];
  let sink = 0;
  let sendT = -1;
  let willSink = false;
  let miniX = -0.85;
  let tilt = 0;
  let wheelAng = 0;
  let idleDir = 1;
  let res: ReturnType<typeof resultLine> | null = null;
  const ly: Record<Layer, number> = { logs: 0.6, gravel: 0.6, track: 0.6 };
  // 열차 오가기
  let trainPhase = 0;
  let trainX = RAIL_X[0] + 0.9;
  const T_MIN = RAIL_X[0] + 0.9;
  const T_MAX = RAIL_X[1] - 0.2 - TRAIN_LEN;

  // 시간 막대
  const mins = W.expTime.minutes;
  let ran = [false, false, false];
  let barFill: number[] = [0, 0, 0];
  let barRun = [false, false, false];
  let barT = [0, 0, 0];
  let bars: ReturnType<typeof bar>[] = [];
  let orderBox: HTMLElement | null = null;
  let orderPicked: number[] = [];
  let wayBtns: HTMLButtonElement[] = [];
  let cardEl: HTMLElement | null = null;
  // 늪
  let layerBtns: HTMLButtonElement[] = [];

  const paintBars = (): void => {
    bars.forEach((b, i) => b.set(barFill[i]!, easy && ran[i] ? W.expTime.times[i]! : '', undefined));
  };
  const showOrder = (): void => {
    if (!orderBox) return;
    orderBox.innerHTML = '';
    orderPicked = [];
    orderBox.appendChild(el('div', 'st-sec', W.expTime.order));
    const row = el('div', 'st-grid2');
    const sel = el('div', 'mk-exp-note', '');
    W.expTime.ways.forEach((nm, i) => {
      const b = btn(row, nm, () => {
        if (b.classList.contains('sb-btn-on')) return;
        orderPicked.push(i);
        b.classList.add('sb-btn-on');
        sel.textContent = orderPicked.map((k) => W.expTime.ways[k]).join(' → ');
        if (orderPicked.length === 3) {
          const good = orderPicked[0] === 2 && orderPicked[1] === 1 && orderPicked[2] === 0;
          if (good) {
            res?.set('ok', W.expTime.success);
            if (cardEl) cardEl.textContent = W.expTime.card;
          } else {
            res?.set('bad', W.expTime.failOrder);
            if (cardEl) cardEl.textContent = '';
          }
          row.querySelectorAll('button').forEach((q) => q.classList.remove('sb-btn-on'));
          orderPicked = [];
        }
      });
    });
    orderBox.append(row, sel);
  };
  const resetTime = (): void => {
    ran = [false, false, false];
    barFill = [0, 0, 0];
    barRun = [false, false, false];
    barT = [0, 0, 0];
    res?.set('', '');
    if (orderBox) orderBox.innerHTML = '';
    if (cardEl) cardEl.textContent = '';
    wayBtns.forEach((b) => b.classList.remove('sb-btn-on'));
    paintBars();
  };
  const goWay = (i: number): void => {
    if (barRun[i]) return;
    barRun[i] = true;
    ran[i] = false;
    barT[i] = 0;
    barFill[i] = 0;
    wayBtns[i]?.classList.add('sb-btn-on');
    res?.set('', '');
  };

  const nextLayer = (): Layer | null => {
    const order: Layer[] = ['logs', 'gravel', 'track'];
    return order.find((l) => !stack.includes(l)) ?? null;
  };
  const paintLayers = (): void => {
    const nx = nextLayer();
    const order: Layer[] = ['logs', 'gravel', 'track'];
    layerBtns.forEach((b, i) => {
      const k = order[i]!;
      const has = stack.includes(k);
      b.classList.toggle('done', has);
      b.classList.toggle('hint', easy && !has && nx === k && sendT < 0 && !stack.includes('track'));
      b.disabled = has || stack.includes('track') || sendT >= 0;
    });
  };
  const resetMoss = (): void => {
    stack = [];
    sink = 0;
    sendT = -1;
    willSink = false;
    miniX = -0.85;
    tilt = 0;
    res?.set('', '');
    for (const k of Object.keys(ly) as Layer[]) ly[k] = 0.7;
    paintLayers();
  };
  const addLayer = (k: Layer): void => {
    if (stack.includes(k) || stack.includes('track') || sendT >= 0) return;
    stack.push(k);
    ly[k] = baseOf(k) + 0.7;
    res?.set('', '');
    paintLayers();
  };
  const baseOf = (k: Layer): number => {
    let y = BOG_TOP;
    for (const l of stack) {
      if (l === k) break;
      y += LH[l];
    }
    return y;
  };
  const send = (): void => {
    if (sendT >= 0) return;
    if (!stack.includes('track')) {
      res?.set('info', W.expMoss.needTrack);
      return;
    }
    res?.set('', '');
    const good = stack.length === 3 && stack[0] === 'logs' && stack[1] === 'gravel';
    willSink = !good;
    sendT = 0;
    miniX = -0.85;
    paintLayers();
  };

  const renderTime = (host: HTMLElement, p: ExpPanel): void => {
    const X = W.expTime;
    levelsIn(p, host, UI.levels, [X.easy, X.normal], easy, (e) => {
      easy = e;
      paintBars();
    });
    host.appendChild(el('p', '', X.how));
    const row = el('div', 'st-grid2');
    wayBtns = X.ways.map((nm, i) => btn(row, `${nm} · ${X.go}`, () => { demoT = -1; goWay(i); }));
    host.appendChild(row);
    bars = X.ways.map((nm) => bar(host, nm));
    host.appendChild(noteEl('exp'));
    orderBox = el('div');
    host.appendChild(orderBox);
    res = resultLine(host);
    cardEl = el('div', 'st-tip');
    host.appendChild(cardEl);
    const row2 = el('div', 'st-row');
    btn(row2, UI.demo, () => { resetTime(); demoT = 0; });
    btn(row2, UI.reset, () => { demoT = -1; resetTime(); });
    host.appendChild(row2);
    resetTime();
  };

  const renderMoss = (host: HTMLElement, p: ExpPanel): void => {
    const X = W.expMoss;
    levelsIn(p, host, UI.levels, [X.easy, X.normal], easy, (e) => {
      easy = e;
      paintLayers();
    });
    host.appendChild(el('p', '', X.how));
    const grid = el('div', 'st-cards');
    const col = el('div', 'col');
    grid.appendChild(col);
    const order: Layer[] = ['logs', 'gravel', 'track'];
    layerBtns = X.layers.map((nm, i) => {
      const b = el('button', '', nm);
      b.type = 'button';
      b.addEventListener('click', () => { demoT = -1; addLayer(order[i]!); });
      col.appendChild(b);
      return b;
    });
    grid.style.gridTemplateColumns = '1fr';
    host.appendChild(grid);
    const row = el('div', 'st-row');
    btn(row, X.send, () => { demoT = -1; send(); }, true);
    host.appendChild(row);
    res = resultLine(host);
    const row2 = el('div', 'st-row');
    btn(row2, UI.demo, () => { resetMoss(); demoT = 0; });
    btn(row2, UI.reset, () => { demoT = -1; resetMoss(); });
    host.appendChild(row2);
    resetMoss();
  };

  const exp = new Exp({
    title: W.title,
    line: W.line,
    desc: W.desc,
    view: { pos: [x + 0.3, top + 1.5, z + 3.4 * Math.cos(s.yaw)], target: [x + 0.3, top + 0.28, z] },
    orbit: [1.3, 5.2],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      ensureBCss();
      inExp = true;
      tab = 0;
      tabs(p, [W.expTime.title, W.expMoss.title], (i, host) => {
        tab = i;
        demoT = -1;
        res = null;
        cardEl = null;
        orderBox = null;
        if (i === 0) {
          layerBtns = [];
          renderTime(host, p);
        } else {
          bars = [];
          wayBtns = [];
          renderMoss(host, p);
        }
      });
      p.body.appendChild(noteEl('simple'));
    },
    after: (_x, p) => {
      legend(p.body, [W.labels.track, W.labels.gravel, W.labels.logs, W.labels.moss]);
      infoInto(p, STATIONS[W.id], B_COLOR);
    },
    update: (dt) => {
      if (barRun.some(Boolean)) {
        for (let i = 0; i < 3; i++) {
          if (!barRun[i]) continue;
          barT[i]! += dt;
          // 같은 눈금: 12시간 = 3.2초, 나머지는 길이에 비례(보이게 최소 0.55초)
          const dur = Math.max(0.55, (mins[i]! / 720) * 3.2);
          const u = Math.min(1, barT[i]! / dur);
          barFill[i] = u * (mins[i]! / 720);
          if (u >= 1) {
            barRun[i] = false;
            ran[i] = true;
            wayBtns[i]?.classList.remove('sb-btn-on');
            if (ran.every(Boolean) && orderBox && !orderBox.firstChild) showOrder();
          }
        }
        paintBars();
      }
      if (demoT >= 0) {
        const before = demoT;
        demoT += dt;
        const at = (t: number): boolean => before < t && demoT >= t;
        if (tab === 0) {
          if (at(0.4)) {
            goWay(0);
            goWay(1);
            goWay(2);
          }
          // 막대가 다 자라면 빠른 순서(기차 → 마차 → 운하 배)를 골라 성공으로 끝낸다
          if (at(4.6) && orderBox) {
            const bs = [...orderBox.querySelectorAll('button')];
            for (const k of [2, 1, 0]) bs[k]?.click();
          }
          if (demoT > 6) demoT = -1;
        } else {
          if (at(0.5)) addLayer('logs');
          if (at(1.5)) addLayer('gravel');
          if (at(2.5)) addLayer('track');
          if (at(3.6)) send();
          if (demoT > 10) demoT = -1;
        }
      }
    },
    exit: () => {
      inExp = false;
      demoT = -1;
      res = null;
      bars = [];
      wayBtns = [];
      layerBtns = [];
      orderBox = null;
      cardEl = null;
      barRun = [false, false, false];
      stack = [];
      sink = 0;
      sendT = -1;
      tilt = 0;
    }
  });
  c.kit.station({ id: W.id, title: W.title, pos: [x + Math.sin(s.yaw) * 1.4, z + Math.cos(s.yaw) * 1.4], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.3, experience: exp, desc: STATIONS[W.id].desc });

  return {
    update(dt) {
      // ── 단면: 층이 내려앉는 움직임 ──
      const showAll = !inExp || tab === 0;
      const layersNow: Layer[] = showAll ? ['logs', 'gravel', 'track'] : stack;
      let yb = BOG_TOP;
      let trackY = 0;
      for (const k of ['logs', 'gravel', 'track'] as Layer[]) {
        const m = meshes[k];
        const idx = layersNow.indexOf(k);
        m.visible = idx >= 0;
        if (idx < 0) continue;
        const base = showAll ? yb : baseOf(k);
        yb += LH[k];
        ly[k] = ease(ly[k], base - sink, dt, 7);
        m.position.set(0, ly[k], 0);
        if (k === 'track') trackY = base;
      }
      // 작은 기관차
      mini.visible = layersNow.includes('track');
      if (!inExp || tab === 0) {
        miniX += idleDir * dt * 0.28;
        if (miniX > 0.82) idleDir = -1;
        if (miniX < -0.82) idleDir = 1;
        sink = ease(sink, 0, dt, 4);
        tilt = ease(tilt, 0, dt, 4);
      } else if (sendT >= 0) {
        sendT += dt;
        const u = Math.min(1, sendT / 3.6);
        miniX = -0.85 + 1.7 * Math.min(u, willSink ? 0.5 : 1);
        if (willSink && miniX > -0.2) {
          sink = ease(sink, 0.13, dt, 2.5);
          tilt = ease(tilt, 0.28, dt, 2.5);
          if (sendT > 2.3 && res && res.kind() !== 'bad') res.set('bad', stack.length === 3 ? W.expMoss.failOrder : W.expMoss.failSink);
        }
        if (!willSink && u >= 1) {
          sendT = -1;
          res?.set('ok', W.expMoss.success);
          paintLayers();
        }
        if (willSink && sendT > 3.8) {
          sendT = -1;
          paintLayers();
        }
      }
      mini.position.set(miniX, trackY - sink + 0.105, 0);
      mini.rotation.z = -tilt * (inExp && tab === 1 ? 1 : 0);

      // ── 바닥 열차: 서쪽 끝에서 동쪽 끝까지 끌고 가고, 멈췄다 밀며 돌아와요 ──
      trainPhase = (trainPhase + dt / 17) % 1;
      const ph = trainPhase;
      const seg = (a: number, b: number): number => Math.min(1, Math.max(0, (ph - a) / (b - a)));
      const sm = (k: number): number => k * k * (3 - 2 * k);
      const goE = sm(seg(0.1, 0.5));
      const goW = sm(seg(0.6, 1.0));
      const px = T_MIN + (T_MAX - T_MIN) * (goE - goW);
      const dx = px - trainX;
      trainX = px;
      wheelAng += dx / WR;
      trainG.position.x = px;
      setTrainWheels(wheelAng);
    },
    dispose() {
      exp.exit();
    }
  };
}
