// parts-active 능동 소자 — 1 기호 카드를 부품(다이오드·발광 다이오드·트랜지스터·집적 회로) 앞에 놓기, 2 작은 전류로 큰 전류를 켜고 끄기(값 표 E2-019·021·022·025).
// 2 의 회로: 전지 + 에서 갈라져 작은 길(스위치 → 저항기 → 트랜지스터)과 큰 길(스위치 → 저항기 → 발광 다이오드 → 트랜지스터)이 되고, 트랜지스터를 나와 함께 − 로 돌아온다.
//   작은 전류가 흐를 때만 큰 길이 이어진다. 큰 길이 끊겨도 작은 길은 저 혼자 닫혀 있어 작은 알갱이는 돈다.
// 실패: 다른 부품에 놓음 · 작은 길 꺼짐 · 큰 길 꺼짐 · 불을 큰 길 스위치로 끔.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Board, Flow, StationLab, boxG, fitView, frameOf, light, mergeGeos, photoStand, plinth, register, rodG, schemBoard, wireG, C_COLOR } from '../common';
import { E_ACT as E, STATIONS, SYM } from '../data';
import { SLOTS } from '../zone';
import { KNIFE_H, Knife, LED_H, Led, RES_H, RES_PATH, fixedCells, fixedResistor, hostOf, moved, reversed } from '../gear';
import { HOT, INK, type SymKind, arrowHead, drawSym, paintSymbol, symbolCanvas, text, transistor } from '../sym';

/** 카드 차례: 다이오드 · 발광 다이오드 · 트랜지스터 · 집적 회로 */
const CARD: SymKind[] = ['diode', 'led', 'transistor', 'box'];
/** 받침 위 왼쪽부터 놓인 부품이 어느 카드의 것인가 */
const ORDER = [2, 0, 3, 1];
const PX = [-1.06, -0.79, -0.52, -0.25];

export function buildActive(c: Ctx): Part {
  const t = STATIONS['parts-active'];
  const s = SLOTS['parts-active'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const h = hostOf(f);
  /** small1 = 작은 길에 전류가 흐름, blind = 기호 이름을 가림(보통) */
  const S = { stage: 0, done: [false, false], placed: [false, false, false, false], card: -1, small: false, big: false, lit: false, step: 0, small1: false, blind: false };
  // ── 부품 넷 ──
  const PZ = 0.12;
  f.S(mergeGeos(PX.map((x) => boxG(0.22, 0.05, 0.22, x, 0.025, PZ))), M.pcbDark);
  const [tx, dx, ix, lx] = PX as [number, number, number, number];
  // 트랜지스터: 앞이 납작한 검은 몸통 + 다리 셋
  const trBody = (x: number, y: number, z: number, k: number): THREE.BufferGeometry =>
    mergeGeos([new THREE.CylinderGeometry(0.055 * k, 0.055 * k, 0.11 * k, 20, 1, false, Math.PI / 2, Math.PI).translate(x, y, z), boxG(0.11 * k, 0.11 * k, 0.026 * k, x, y, z + 0.012 * k)]);
  f.S(trBody(tx, 0.21, PZ, 1.15), M.black);
  f.S(mergeGeos([-0.036, 0, 0.036].map((d) => rodG([tx + d, 0.05, PZ + 0.006], [tx + d, 0.15, PZ + 0.006], 0.006, 6))), M.lead);
  // 다이오드: 작은 원통 + 한쪽 띠
  const dc = (r: number, l: number, x: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, l, 20).rotateZ(Math.PI / 2).translate(x, 0.14, PZ);
  f.S(dc(0.034, 0.11, dx), M.black);
  f.S(dc(0.035, 0.018, dx + 0.034), M.lead);
  f.S(wireG([[dx - 0.09, 0.05, PZ], [dx - 0.09, 0.14, PZ], [dx + 0.09, 0.14, PZ], [dx + 0.09, 0.05, PZ]], 0.006), M.lead);
  // 집적 회로: 검은 몸체 + 다리 여럿
  f.S(boxG(0.19, 0.045, 0.09, ix, 0.115, PZ), M.black);
  f.S(new THREE.CylinderGeometry(0.012, 0.012, 0.003, 12).translate(ix - 0.075, 0.139, PZ), M.grey);
  f.S(mergeGeos([-1, 1].flatMap((d) => [0, 1, 2, 3].flatMap((i) => [boxG(0.014, 0.006, 0.025, ix - 0.069 + i * 0.046, 0.112, PZ + d * 0.054), boxG(0.014, 0.064, 0.006, ix - 0.069 + i * 0.046, 0.081, PZ + d * 0.065)]))), M.lead);
  new Led(c, f.g, lx, PZ, { k: 0.8 }).g.position.y = 0.05;
  // 부품 앞의 카드 판(그림 하나)
  const cards = new Board(1024, 260, 1.08, 0.274, (g, W, H) => {
    g.fillStyle = c.bright ? '#e4ece2' : '#bcc7bd';
    g.fillRect(0, 0, W, H);
    ORDER.forEach((k, i) => {
      const x = i * 256;
      const done = S.placed[i];
      g.fillStyle = done ? '#ffffff' : 'rgba(255,255,255,.35)';
      g.fillRect(x + 10, 10, 236, H - 20);
      g.strokeStyle = done ? '#3f9a52' : '#8fa396';
      g.lineWidth = done ? 8 : 4;
      if (!done) g.setLineDash([14, 12]);
      g.strokeRect(x + 10, 10, 236, H - 20);
      g.setLineDash([]);
      if (!done) return text(g, E.parts[i]!, x + 128, H / 2, 34, '#4a5f53', 'center', 220);
      if (CARD[k] === 'transistor') {
        g.strokeStyle = INK;
        g.fillStyle = INK;
        g.lineWidth = 6;
        transistor(g, x + 128, 98, 46);
      } else paintSymbol(g, CARD[k]!, SYM.led, x + 128, CARD[k] === 'led' ? 112 : 96, INK, 1);
      if (CARD[k] === 'box') {
        g.fillStyle = '#ffffff';
        g.fillRect(x + 82, 72, 92, 48);
      }
      text(g, E.cards[k]!, x + 128, H - 44, 32, '#1f6b3a', 'center', 222);
    });
  });
  cards.mesh.rotation.x = -0.5;
  cards.mesh.position.set((PX[0]! + PX[3]!) / 2, 0.142, 0.45);
  f.g.add(cards.mesh);
  f.S(boxG(1.1, 0.02, 0.29).rotateX(Math.PI / 2 - 0.5).translate((PX[0]! + PX[3]!) / 2, 0.133, 0.434), M.steel);

  // ── 트랜지스터 회로 ──
  const X1 = 1.16;
  const X0 = 0.1;
  const ZB = -0.3;
  const ZL = -0.06;
  const ZS = 0.34;
  f.S(boxG(1.2, 0.02, 0.9, 0.64, 0.01, 0.03), M.pcb);
  const BX = 0.44;
  fixedCells(c, f, 2, BX, 0.1, ZB);
  f.S(boxG(0.52, 0.04, 0.12, BX, 0.04, ZB), M.black);
  const KX = 0.98;
  const kb = new Knife(c, h, KX, ZL, 0.02);
  const ks = new Knife(c, h, KX, ZS, 0.02);
  const RK = 0.6;
  const R1X = 0.74;
  const R2X = 0.68;
  fixedResistor(c, f, R1X, 0.03, ZL, RK);
  fixedResistor(c, f, R2X, 0.03, ZS, RK);
  const LX = 0.52;
  const LK = 0.8;
  const led = new Led(c, f.g, LX, ZL, { k: LK });
  led.g.position.y = 0.02;
  const TX = 0.28;
  const TZ = 0.14;
  f.S(trBody(TX, 0.19, TZ, 1), M.black);
  const y = 0.06;
  const C: P3 = [TX, y, TZ - 0.06];
  const B: P3 = [TX + 0.05, y, TZ + 0.06];
  const EM: P3 = [TX - 0.05, y, TZ + 0.06];
  const inC: P3 = [TX, 0.14, TZ];
  const inB: P3 = [TX + 0.036, 0.14, TZ + 0.006];
  const inE: P3 = [TX - 0.036, 0.14, TZ + 0.006];
  f.S(mergeGeos([wireG([C, [TX, 0.1, TZ - 0.01], inC], 0.006), wireG([B, [TX + 0.036, 0.1, TZ + 0.02], inB], 0.006), wireG([EM, [TX - 0.036, 0.1, TZ + 0.02], inE], 0.006)]), M.lead);
  const wP: P3[] = [[BX + 0.24, 0.1, ZB], [BX + 0.32, y, ZB], [X1, y, ZB]];
  const wPb: P3[] = [[X1, y, ZB], [X1, y, ZL], [KX + KNIFE_H, 0.075, ZL]];
  const wPs: P3[] = [[X1, y, ZL], [X1, y, ZS], [KX + KNIFE_H, 0.075, ZS]];
  const wb1: P3[] = [[KX - KNIFE_H, 0.075, ZL], [R1X + RES_H * RK, y, ZL]];
  const wb2: P3[] = [[R1X - RES_H * RK, y, ZL], [LX + LED_H * LK, y, ZL]];
  const wb3: P3[] = [[LX - LED_H * LK, y, ZL], [TX, y, ZL], C];
  const ws1: P3[] = [[KX - KNIFE_H, 0.075, ZS], [R2X + RES_H * RK, y, ZS]];
  const ws2: P3[] = [[R2X - RES_H * RK, y, ZS], [B[0], y, ZS], B];
  const wE: P3[] = [EM, [EM[0], y, TZ + 0.12], [X0, y, TZ + 0.12], [X0, y, ZB], [BX - 0.24, 0.1, ZB]];
  f.S(mergeGeos([wP, wPb, wPs, wb1, wb2, wb3, wE].map((w) => wireG(w, 0.011))), M.wire);
  f.S(mergeGeos([ws1, ws2].map((w) => wireG(w, 0.007))), M.blue);
  const top: P3[] = [[BX - 0.23, 0.156, ZB], [BX + 0.23, 0.156, ZB]];
  const bigFlow = new Flow(
    c.beads,
    40,
    [...top, ...wP, ...wPb, [KX + KNIFE_H, 0.09, ZL], [KX - KNIFE_H, 0.09, ZL], ...wb1, ...moved(reversed(RES_PATH).map(([a, b, d]) => [a * RK, b * RK, d] as P3), R1X, ZL, 0, 0.03), ...wb2, ...moved(Led.path().map(([a, b, d]) => [a * LK, b * LK, d] as P3), LX, ZL, 0, 0.02), ...wb3, inC, inE, ...wE],
    f.g.matrixWorld,
    0.0135
  );
  const smallFlow = new Flow(
    c.beads,
    26,
    [...top, ...wP, [X1, y, ZL], ...wPs, [KX + KNIFE_H, 0.09, ZS], [KX - KNIFE_H, 0.09, ZS], ...ws1, ...moved(reversed(RES_PATH).map(([a, b, d]) => [a * RK, b * RK, d] as P3), R2X, ZS, 0, 0.03), ...ws2, inB, inE, ...wE],
    f.g.matrixWorld,
    0.0085
  );
  f.label(t.labels.big!, KX + 0.06, 0.2, ZL - 0.04);
  f.label(t.labels.small!, KX, 0.045, ZS + 0.12);
  f.label(t.labels.tr!, TX + 0.03, 0.045, ZS + 0.12);

  const board = schemBoard(c, f, 0, 1.6, 0.6, (g, _W, H) => {
    if (S.stage === 0) {
      CARD.forEach((k, i) => {
        const x = 128 + i * 256;
        if (S.card === i) {
          g.fillStyle = 'rgba(224,134,26,.22)';
          g.fillRect(x - 122, 22, 244, H - 44);
        }
        paintSymbol(g, k, S.blind ? '?' : E.cards[i]!, x + (k === 'transistor' ? 4 : 0), H / 2 - (k === 'transistor' ? 10 : 24), INK, k === 'transistor' ? 1.15 : 1.3);
        text(g, (S.blind ? E.blind : E.cards)[i]!, x, H - 48, 32, INK, 'center', 230);
      });
      return;
    }
    g.strokeStyle = g.fillStyle = INK;
    g.lineWidth = 6;
    g.lineJoin = g.lineCap = 'round';
    const y0 = 70;
    const yb = 226;
    const y1 = H - 40;
    const xb = 120;
    const xn = 250;
    const xt = 832;
    const cx = xt + 40 * 0.42;
    const ln = (...p: number[]): void => {
      g.beginPath();
      g.moveTo(p[0]!, p[1]!);
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
      g.stroke();
    };
    const sym = (k: SymKind, x: number, yy: number, a: number, name: string, rot = 0, n = 1, lit = 0): void => {
      g.save();
      g.translate(x, yy);
      g.rotate(rot);
      g.strokeStyle = INK;
      drawSym(g, { k, n, lit }, a);
      g.restore();
      g.lineWidth = 6;
      g.strokeStyle = g.fillStyle = INK;
      if (rot) text(g, name, x + 42, yy, 26, INK, 'left');
      else text(g, name, x, yy + 42, 25, INK);
      g.fillStyle = INK;
    };
    const ym = (y0 + y1) / 2;
    sym('battery', xb, ym, 46, SYM.battery, -Math.PI / 2, 2);
    ln(xb, ym - 46, xb, y0, 340 - 46, y0);
    sym(S.big ? 'swClosed' : 'swOpen', 340, y0, 46, t.labels.big!);
    ln(386, y0, 510 - 46, y0);
    sym('res', 510, y0, 46, SYM.res);
    ln(556, y0, 690 - 46, y0);
    sym('led', 690, y0, 46, SYM.led, 0, 1, S.lit ? 0.6 : 0);
    ln(736, y0, cx, y0, cx, yb - 64);
    ln(xn, y0, xn, yb, 400 - 46, yb);
    g.beginPath();
    g.arc(xn, y0, 8, 0, 7);
    g.fill();
    sym(S.small ? 'swClosed' : 'swOpen', 400, yb, 46, t.labels.small!);
    ln(446, yb, 600 - 46, yb);
    sym('res', 600, yb, 46, SYM.res);
    ln(646, yb, xt - 64, yb);
    transistor(g, xt, yb, 40);
    ln(cx, yb + 64, cx, y1, xb, y1, xb, ym + 46);
    text(g, t.labels.tr!, xt + 52, yb, 25, INK, 'left', 116);
    g.fillStyle = '#3a7fc4';
    if (S.small1) {
      arrowHead(g, 520, yb, 0, 10);
      arrowHead(g, 730, yb, 0, 10);
      arrowHead(g, 480, y1, Math.PI, S.lit ? 20 : 10);
      text(g, E.smallTag, 730, yb - 32, 25, '#2c69a6');
    }
    if (S.lit) {
      g.fillStyle = HOT;
      arrowHead(g, 425, y0, 0, 20);
      arrowHead(g, 790, y0, 0, 20);
      arrowHead(g, 480, y1, Math.PI, 20);
      text(g, E.bigTag, 800, y0 - 34, 25, '#b0640c');
    }
  });
  photoStand(c, f, { lx: 1.24, lz: -0.6, width: 0.5, y: 0.5 });
  photoStand(c, f, { lx: -1.24, lz: -0.6, width: 0.34, index: 2, y: 0.5 });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });

  let host: HTMLElement | null = null;
  let stagePick: { set(i: number): void; list: HTMLButtonElement[] } | null = null;
  let paints: (() => void)[] = [];
  const finish = (l: StationLab, i: number): void => {
    if (!l.demoing) S.done[i] = true;
    l.s.paint?.(l);
  };
  const go = (l: StationLab, i: number, focus = true): void => {
    Object.assign(S, { stage: i, placed: [false, false, false, false], card: -1, small: false, big: false, step: 0 });
    kb.snap(false);
    ks.snap(false);
    l.setHow(E.how[i]![l.easy ? 0 : 1]);
    l.say('', '');
    if (focus) l.x?.focus(fitView(views[i]!));
    render(l);
  };
  const views = [f.view(1.95, 1.35, 0.34, -0.42), f.view(1.9, 1.35, 0.34, 0.5)];
  const place = (l: StationLab, i: number): void => {
    if (S.placed[i]) return;
    if (S.card < 0) return l.info(E.pickFirst);
    if (ORDER[i] !== S.card) return l.fail(E.wrong[S.card]!);
    S.placed[i] = true;
    const k = S.card;
    S.card = -1;
    if (S.placed.every(Boolean)) l.win(E.okMatch, undefined, [], () => finish(l, 0));
    else l.info(E.right[k]!);
  };
  const toggle = (l: StationLab, big: boolean): void => {
    if (big) kb.want = S.big = !S.big;
    else ks.want = S.small = !S.small;
    if (S.small && S.big) {
      S.step = 1;
      return l.info(E.lit);
    }
    if (S.step === 1 && !S.small && S.big) {
      S.step = 2;
      return l.win(E.ok, E.why, E.whyBad, () => finish(l, 1));
    }
    if (S.step === 1 && !S.big) {
      S.step = 0;
      return l.fail(E.badBigOff);
    }
    if (S.big) l.fail(E.badSmall, E.hint);
    else if (S.small) l.fail(E.badBig, E.hint);
    else l.say('', '');
  };
  const render = (l: StationLab): void => {
    if (!host) return;
    host.innerHTML = '';
    paints = [];
    if (S.stage === 0) {
      const p = l.pick(host, E.card, l.easy ? E.cards : E.blind, 'c', (i) => {
        S.card = i;
        l.info(E.picked);
      });
      p.list.forEach((b, i) => {
        b.style.flexBasis = '40%';
        const cv = symbolCanvas(CARD[i]!, l.easy ? E.cards[i]! : '?', true);
        cv.style.cssText = 'display:block;width:100%;max-width:120px;height:52px;object-fit:contain;margin:0 auto 3px;border-radius:7px;background:#f3f7f1';
        b.prepend(cv);
      });
      const q = l.pick(host, E.part, E.parts, 'p', (i) => place(l, i));
      q.list.forEach((b) => (b.style.flexBasis = '40%'));
      paints.push(() => {
        p.set(S.card);
        p.list.forEach((b, i) => {
          const d = !!S.placed[ORDER.indexOf(i)];
          b.classList.toggle('done', d);
          b.disabled = d;
        });
        q.list.forEach((b, i) => {
          b.classList.toggle('done', !!S.placed[i]);
          b.disabled = !!S.placed[i];
        });
      });
    } else {
      const a = l.btn('', 'small', () => toggle(l, false));
      const b = l.btn('', 'big', () => toggle(l, true));
      l.row(host, a, b);
      paints.push(() => {
        a.textContent = E.small[S.small ? 1 : 0]!;
        b.textContent = E.big[S.big ? 1 : 0]!;
        a.classList.toggle('pt-on', S.small);
        b.classList.toggle('pt-on', S.big);
      });
    }
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: C_COLOR,
    view: views[0]!,
    orbit: [1.0, 5],
    how: [E.how[0]![0], E.how[0]![1]],
    notes: ['simple', 'bigger'],
    ui(l, el) {
      stagePick = l.pick(el, '', E.stages, 'stage', (i) => go(l, i));
      host = document.createElement('div');
      el.appendChild(host);
    },
    paint() {
      stagePick?.set(S.stage);
      stagePick?.list.forEach((b, i) => (b.textContent = S.done[i] ? `${E.stages[i]} · ${E.stageDone}` : E.stages[i]!));
      for (const p of paints) p();
    },
    reset(l) {
      S.done = [false, false];
      go(l, 0, false);
      l.x?.focus(fitView(views[0]!));
    },
    demo(l) {
      [0, 1, 2, 3].forEach((k) => {
        l.after(0.6 + k * 1.6, () => {
          S.card = k;
          l.info(E.picked);
        });
        l.after(1.5 + k * 1.6, () => place(l, ORDER.indexOf(k)));
      });
      l.after(8.6, () => go(l, 1));
      l.after(10.2, () => toggle(l, true));
      l.after(12.6, () => toggle(l, false));
      l.after(15.6, () => toggle(l, false));
      l.after(18.6, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { stage: 1, placed: [true, true, true, true], card: -1, small: true, big: true });
      kb.snap(true);
      ks.snap(true);
    },
    closed() {
      host = null;
      stagePick = null;
      paints = [];
    },
    state: () => ({ stage: S.stage, done: S.done.map(Number).join(''), card: S.card, placed: S.placed.map(Number).join(''), small: S.small, big: S.big, lit: S.lit, beads: bigFlow.running, smallBeads: smallFlow.running })
  });
  lab.s.idle();
  register(c, f, lab, 1.2);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      kb.update(dt);
      ks.update(dt);
      S.small1 = ks.closed;
      S.lit = ks.closed && kb.closed;
      led.set(S.lit ? 0.6 : 0);
      bigFlow.run(dt, S.lit ? 0.3 : 0);
      smallFlow.run(dt, S.small1 ? 0.1 : 0);
      S.blind = lab.isOpen() && !lab.easy;
      board.sync([S.stage, S.card, S.small, S.big, S.lit, S.small1, S.blind].join());
      cards.sync(S.placed.join());
    }
  };
}
