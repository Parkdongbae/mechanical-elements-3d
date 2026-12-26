// bench-polarity 극성 있는 부품 — 발광 다이오드 · 전해 콘덴서 · 전지 · 센서 모듈을 방향에 맞춰 자리에 꽂는다.
// 자리마다 + − (센서 모듈은 전원·접지·신호) 이름이 적혀 있다. 부품은 자리 위에 떠 있고, 「뒤집기」로 돌리고 「꽂기」로 내린다.
// 방향이 다르면 「+ 와 − 방향을 확인해요」 하고 제자리로 떠오른다(망가지는 장면 없음). 쉬움에서는 부품에도 이름표가 붙는다.

import * as THREE from 'three';
import { type Ctx, type Part, StationLab, batteryParts, boxG, cylG, cylX, ease, el, frameOf, light, mergeGeos, plinth, register, rigid, schemBoard, tagsIn, wireG, C_COLOR } from '../common';
import { E_POL as E, STATIONS, fill } from '../data';
import { SLOTS } from '../zone';
import { INK, drawSym, text } from '../sym';
import { Led } from '../gear';

const XS = [-1.02, -0.34, 0.34, 1.02];
const Z = 0.26;
/** 자리의 + 가 왼쪽인가(센서 모듈은 왼쪽부터 전원·접지·신호) */
const SEAT_LEFT = [true, true, false, true];
/** 처음에 부품이 자리와 반대로 놓여 있는가 */
const START = [true, false, true, true];
const UP = 0.3;

export function buildPolarity(c: Ctx): Part {
  const t = STATIONS['bench-polarity'];
  const s = SLOTS['bench-polarity'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  f.S(boxG(2.76, 0.02, 0.92, 0, 0.01, 0.2), M.pcb);
  const K = 1.5;
  // 부품 셋은 + 가 로컬 +x 인 꼴로, 센서 모듈은 바르게 꽂힌 꼴로 짓는다
  const body: THREE.Group[] = [];
  {
    const g = new THREE.Group();
    new Led(c, g, 0, 0, { k: K, free: true }).g.position.y = -0.06;
    body.push(g);
  }
  {
    // 전해 콘덴서: 둥근 통, 흰 줄무늬에 − 표시가 있는 쪽(로컬 −x)이 −. 긴 다리가 +
    const g = new THREE.Group();
    // 줄무늬는 앞에서도 보이게 넓게 두르고, − 표시는 앞뒤 두 줄로
    const stripe = new THREE.CylinderGeometry(0.1015, 0.1015, 0.25, 24, 1, true, -Math.PI / 2 - 0.98, 1.96).translate(0, 0.335, 0);
    const dash: THREE.BufferGeometry[] = [-0.62, 0.62].flatMap((a) => [0.42, 0.335, 0.25].map((y) => boxG(0.006, 0.014, 0.04, -0.1015, y, 0).rotateY(a)));
    g.add(
      rigid([
        [cylG(0.1, 0.1, 0.26, 0, 0.205, 0, 30), M.blue],
        [cylG(0.086, 0.086, 0.004, 0, 0.465, 0, 30), M.lead],
        [stripe, M.white],
        [mergeGeos(dash), M.black],
        [mergeGeos([wireG([[0.17, -0.05, 0], [0.17, 0.035, 0], [0.04, 0.09, 0], [0.04, 0.21, 0]], 0.01), wireG([[-0.17, 0.02, 0], [-0.04, 0.09, 0], [-0.04, 0.21, 0]], 0.01)]), M.lead]
      ])
    );
    body.push(g);
  }
  {
    const g = new THREE.Group();
    g.add(rigid(batteryParts(M, 1, 0, 0.12, 0, 0.4, 0.085)));
    body.push(g);
  }
  {
    // 센서 모듈: 초록 판, 앞에 두 눈, 아래로 핀 셋(앞에서 보아 왼쪽부터 전원·접지·신호). 핀 이름은 앞뒤 모두 판에 적혀 있다
    const g = new THREE.Group();
    g.add(
      rigid([
        [boxG(0.36, 0.26, 0.022, 0, 0.25, 0), M.green],
        [mergeGeos([-0.07, 0.07].map((x) => new THREE.CylinderGeometry(0.038, 0.038, 0.08, 18).rotateX(Math.PI / 2).translate(x, 0.3, 0.045))), M.black],
        [boxG(0.3, 0.036, 0.05, 0, 0.13, 0), M.dark],
        [mergeGeos([-0.11, 0, 0.11].map((x) => boxG(0.014, 0.13, 0.014, x, 0.06, 0))), M.gold],
        [boxG(0.07, 0.05, 0.04, 0.12, 0.35, 0.03), M.blue]
      ])
    );
    const pins = [E.board.vcc, E.board.gnd, E.board.sig];
    tagsIn(g, [0, Math.PI].flatMap((yaw) => pins.map((q, j) => ({ text: q, pos: [(j - 1) * 0.118, 0.195, yaw ? -0.013 : 0.013] as [number, number, number], yaw, color: C_COLOR }))), 0.031);
    body.push(g);
  }
  // 부품에 붙는 + − 이름표(방향마다 한 장): [바르게, 뒤집힌 꼴]
  const badge = [0, 1, 2].map((i) =>
    [false, true].map((rev) => {
      const left = SEAT_LEFT[i]! !== rev;
      const list = left ? [E.board.plus, E.board.minus] : [E.board.minus, E.board.plus];
      const m = tagsIn(f.g, list.map((q, j) => ({ text: q, pos: [j ? 0.19 : -0.19, i === 2 ? 0.28 : 0.16, 0.13] as [number, number, number], color: C_COLOR })), 0.06);
      m.visible = false;
      return m;
    })
  );
  body.forEach((g) => f.g.add(g));
  // 자리
  XS.forEach((x, i) => {
    f.S(boxG(0.58, 0.03, 0.4, x, 0.035, Z), M.pcbDark);
    if (i === 2) {
      f.S(mergeGeos([boxG(0.46, 0.03, 0.2, x, 0.065, Z), boxG(0.02, 0.12, 0.18, x - 0.225, 0.11, Z), boxG(0.02, 0.12, 0.18, x + 0.225, 0.11, Z)]), M.black);
      f.S(mergeGeos([cylX(0.03, 0.012, x - 0.212, 0.17, Z, 14), cylX(0.03, 0.012, x + 0.212, 0.17, Z, 14)]), M.brass);
    } else {
      const pins = i === 3 ? [-0.11, 0, 0.11] : i === 0 ? [-0.18, 0.18] : [-0.17, 0.17];
      f.S(mergeGeos(pins.map((q) => cylG(0.026, 0.03, 0.04, x + q, 0.045, Z, 14))), M.brass);
    }
    const names = i === 3 ? [E.board.vcc, E.board.gnd, E.board.sig] : SEAT_LEFT[i] ? [E.board.plus, E.board.minus] : [E.board.minus, E.board.plus];
    names.forEach((q, j) => f.label(q, x + (i === 3 ? (j - 1) * 0.19 : j ? 0.2 : -0.2), 0.055, Z + 0.24));
    f.label([t.labels.led!, t.labels.cap!, t.labels.cell!, t.labels.module!][i]!, x, 0.055, Z + 0.36);
  });
  const ringM = rigid([[mergeGeos([boxG(0.64, 0.014, 0.016, 0, 0, 0.22), boxG(0.64, 0.014, 0.016, 0, 0, -0.22), boxG(0.016, 0.014, 0.44, -0.32, 0, 0), boxG(0.016, 0.014, 0.44, 0.32, 0, 0)]), M.glowC]]);
  f.g.add(ringM);

  const S = { sel: 0, rev: START.slice(), put: [false, false, false, false], ok: [false, false, false, false], k: [0, 0, 0, 0], turn: START.map(Number), open: false };
  const board = schemBoard(c, f, 0, 2.5, 0.62, (g, W, H) => {
    const cw = (W - 32) / 4;
    for (let i = 0; i < 4; i++) {
      const x = 16 + (i + 0.5) * cw;
      if (S.ok[i]) {
        g.fillStyle = 'rgba(60,160,90,.2)';
        g.fillRect(x - cw / 2 + 6, 16, cw - 12, H - 32);
      }
      g.strokeStyle = i === S.sel && S.open ? '#e0861a' : 'rgba(90,60,130,.4)';
      g.lineWidth = i === S.sel && S.open ? 6 : 3;
      g.strokeRect(x - cw / 2 + 6, 16, cw - 12, H - 32);
      text(g, E.names[i]!, x, 48, 28, INK, 'center', cw - 30);
      g.save();
      g.translate(x, H * 0.52);
      g.strokeStyle = g.fillStyle = INK;
      g.lineWidth = 6;
      const left = SEAT_LEFT[i]!;
      if (i === 0) drawSym(g, { k: 'led', rev: !left }, 56);
      else if (i === 2) drawSym(g, { k: 'battery', rev: left }, 76);
      else drawSym(g, { k: 'box' }, 72);
      g.restore();
      if (i === 1) text(g, E.names[1]!.split(' ')[1]!, x, H * 0.52 + 2, 23, INK, 'center', 96);
      if (i === 3) text(g, E.names[3]!.split(' ')[0]!, x, H * 0.52 + 2, 26, INK, 'center', 96);
      if (i < 3) {
        text(g, left ? '+' : '−', x - 76, H * 0.52 - 26, 34, '#c23a30');
        text(g, left ? '−' : '+', x + 76, H * 0.52 - 26, 34, '#c23a30');
      }
      text(g, S.ok[i] ? E.board.ok : E.board.q, x, H - 42, 32, S.ok[i] ? '#1f7a44' : '#7a6a90', 'center', 0, 900);
    }
  }, { y: 0.92, lz: -0.6 });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });

  let which: ReturnType<StationLab['pick']> | null = null;
  let bFlip: HTMLButtonElement | null = null;
  let bPut: HTMLButtonElement | null = null;
  let tell: HTMLElement | null = null;
  const choose = (l: StationLab, i: number): void => {
    S.sel = i;
    if (S.ok.every(Boolean)) return; // 다 끝낸 뒤에는 마친 글을 그대로 둔다
    if (S.ok[i]) l.info(E.already);
    else l.wipe();
  };
  const flip = (l: StationLab): void => {
    if (S.ok[S.sel] || S.put[S.sel]) return;
    l.wipe();
    S.rev[S.sel] = !S.rev[S.sel];
  };
  const plug = (l: StationLab): void => {
    if (S.ok[S.sel] || S.put[S.sel]) return;
    l.wipe();
    S.put[S.sel] = true;
  };
  /** 부품이 자리에 닿은 때 */
  const land = (l: StationLab, i: number): void => {
    if (S.rev[i]) {
      S.put[i] = false;
      return l.fail(i === 3 ? E.badMod : E.bad, E.clue[i]!);
    }
    S.ok[i] = true;
    if (S.ok.every(Boolean)) return l.win(E.ok, E.why, E.whyBad, undefined, E.whyAsk);
    l.say('ok', fill(E.right, { 단서: E.clue[i]! }));
    const n = [1, 2, 3].map((k) => (i + k) % 4).find((k) => !S.ok[k]);
    // 내려앉는 사이에 다른 부품을 골랐으면 그대로 둔다
    if (n !== undefined && S.sel === i) S.sel = n;
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: C_COLOR,
    view: f.view(2.9, 1.65, 0.42),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['simple', 'bigger'],
    ui(l, host) {
      which = l.pick(host, E.which, E.names, 'part', (i) => choose(l, i), '45%');
      tell = el('div', 'bn-tip');
      host.appendChild(tell);
      bFlip = l.btn(E.flip, 'flip', () => flip(l));
      bPut = l.btn(E.put, 'put', () => plug(l));
      l.row(host, bFlip, bPut);
    },
    paint(l) {
      which?.set(S.sel);
      which?.list.forEach((b, i) => (b.textContent = S.ok[i] ? `${E.names[i]} · ${E.board.ok}` : E.names[i]!));
      if (tell) tell.textContent = l.easy ? E.clue[S.sel]! : '';
      const lock = S.ok[S.sel]! || S.put[S.sel]!;
      if (bFlip) bFlip.disabled = lock;
      if (bPut) bPut.disabled = lock;
    },
    reset() {
      Object.assign(S, { sel: 0, rev: START.slice(), put: [false, false, false, false], ok: [false, false, false, false], k: [0, 0, 0, 0], turn: START.map(Number) });
    },
    demo(l) {
      for (let i = 0; i < 4; i++) {
        const at = 1 + i * 3.4;
        l.after(at, () => choose(l, i));
        if (START[i]) l.after(at + 0.8, () => flip(l));
        l.after(at + 1.8, () => plug(l));
      }
      l.after(15.4, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { sel: 0, rev: [false, false, false, false], put: [true, true, true, true], ok: [true, true, true, true], k: [1, 1, 1, 1], turn: [0, 0, 0, 0] });
    },
    closed() {
      which = null;
      bFlip = bPut = tell = null;
    },
    state: () => ({ sel: S.sel, rev: S.rev.map(Number).join(''), done: S.ok.map(Number).join('') })
  });
  lab.s.idle();
  register(c, f, lab, 1.5);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      const open = (S.open = lab.isOpen());
      for (let i = 0; i < 4; i++) {
        const was = S.k[i]!;
        S.k[i] = S.put[i] ? Math.min(1, was + dt * 2.2) : ease(was, 0, dt, 7);
        S.turn[i] = ease(S.turn[i]!, S.rev[i] ? 1 : 0, dt, 9);
        const g = body[i]!;
        const base = i === 2 ? 0.05 : i === 3 ? 0.03 : 0.06;
        const y = base + (1 - S.k[i]!) * UP;
        g.position.set(XS[i]!, y, Z);
        g.rotation.y = ((i < 3 && SEAT_LEFT[i] ? 1 : 0) + S.turn[i]!) * Math.PI;
        const show = open && lab.easy && !S.ok[i];
        const rev = S.turn[i]! > 0.5;
        badge[i]?.forEach((m, k) => {
          m.visible = show && Math.abs(S.turn[i]! - (rev ? 1 : 0)) < 0.12 && (k === 1) === rev;
          m.position.set(XS[i]!, y, Z);
        });
        if (open && S.put[i] && !S.ok[i] && S.k[i] === 1) {
          land(lab, i);
          lab.s.paint?.(lab);
        }
      }
      ringM.visible = open;
      ringM.position.set(XS[S.sel]!, 0.055, Z);
      board.sync([S.sel, S.ok, open].join());
    }
  };
}
