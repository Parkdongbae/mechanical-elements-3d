// semi-transistor 트랜지스터 — 1 켜고 끄기(누르는 동안만 작은 전류 → 큰 길이 열림), 2 신호 키우기(작은 전류의 변화 → 큰 전류의 큰 변화). 값 표 E1-051~055, E2-022.
// 회로(부품 도감의 관 능동 소자와 같은 약속): 전지 + 에서 갈라져 작은 길(누름 단추 → 저항기 → 가운데 겹)과 큰 길(스위치 → 저항기 → 전구 → 바깥 겹)이 되고, 다른 바깥 겹을 나와 함께 − 로 돌아온다.
//   작은 전류 ib 가 있을 때만 큰 길이 이어진다. 큰 길이 끊겨도 작은 길은 저 혼자 닫혀 있어 작은 알갱이는 돈다.
// 실패: 큰 길이 끊긴 채 누름 · 큰 길이 끊긴 채 신호.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, Scope, StationLab, boxG, cylG, el, frameOf, light, mergeGeos, photoStand, plinth, register, rigid, schemBoard, standBoard, tagSheet, wireG, B_COLOR, N_TYPE, P_TYPE } from '../common';
import { E_TR as E, STATIONS, SYM, UI } from '../data';
import { SLOTS } from '../zone';
import { Bulb, KNIFE_H, Knife, RES_H, RES_PATH, WY, fixed, fixedCells, hostOf, moved, resistorParts, reversed } from '../gear';
import { HOT, INK, arrowHead, dot, line, symAt, text, transistor } from '../sym';

const PERIOD = 1.6;

export function buildTransistor(c: Ctx): Part {
  const t = STATIONS['semi-transistor'];
  const s = SLOTS['semi-transistor'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const h = hostOf(f);
  /** ib = 작은 전류(0~1), ic = 큰 전류(0~1) */
  const S = { stage: 0, big: true, push: false, sig: 0, ph: 0, ib: 0, ic: 0, step: 0, seen1: false, watch: 0, won: false, done: [false, false] };
  const B = 0.02;
  const y = WY + B;
  f.S(boxG(2.9, B, 1.16, 0, B / 2, 0.08), M.pcb);
  const ZB = -0.3;
  const ZL = 0.02;
  const ZS = 0.46;
  const XR = 1.36;
  const XL = -1.0;
  const BX = 0.1;
  fixedCells(c, h.put, 2, BX, ZB, 0.11);
  // ── 반도체 세 겹(엔형 · 피형 · 엔형) ──
  const TX = -0.36;
  const TH = 0.3;
  const see = (hex: number, name: string): THREE.MeshStandardMaterial =>
    c.P.get(`semi:${name}`, () => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35, transparent: true, opacity: c.bright ? 0.62 : 0.5, depthWrite: false }));
  const ty = B + 0.03 + TH / 2;
  const slabs = rigid([
    [mergeGeos([boxG(0.2, TH, 0.26, TX - 0.16, ty, ZL), boxG(0.2, TH, 0.26, TX + 0.16, ty, ZL)]), see(N_TYPE, 'nSee')],
    [boxG(0.115, TH, 0.26, TX, ty, ZL), see(P_TYPE, 'pSee')]
  ]);
  // 묶음(Group)에 주면 그 안이 통째로 나중에 그려져 이름표를 덮는다 — 메시에만 준다
  slabs.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.renderOrder = 2;
  });
  f.g.add(slabs);
  f.S(boxG(0.62, 0.03, 0.32, TX, B + 0.015, ZL), M.pcbDark);
  f.S(mergeGeos([boxG(0.016, 0.16, 0.18, TX - 0.268, ty, ZL), boxG(0.016, 0.16, 0.18, TX + 0.268, ty, ZL), boxG(0.07, 0.12, 0.012, TX, ty, ZL + 0.137)]), M.lead);

  // ── 큰 길 ──
  const KX = 1.1;
  const RX = 0.72;
  const LX = 0.28;
  const kb = new Knife(c, h, KX, ZL, B);
  fixed(h.put, resistorParts(M), RX, B, ZL, 0.9);
  const bulb = new Bulb(c, f.g, LX, ZL);
  bulb.g.position.y = B;
  const rh = RES_H * 0.9;
  const outR: P3 = [TX + 0.28, ty, ZL];
  const outL: P3 = [TX - 0.28, ty, ZL];
  const wP: P3[] = [[BX + 0.24, 0.11, ZB], [BX + 0.34, y, ZB], [XR, y, ZB], [XR, y, ZL]];
  const wb0: P3[] = [[XR, y, ZL], [KX + KNIFE_H, 0.075, ZL]];
  const wb1: P3[] = [[KX - KNIFE_H, 0.075, ZL], [RX + rh, y, ZL]];
  const wb2: P3[] = [[RX - rh, y, ZL], [LX + 0.12, y, ZL]];
  const wb3: P3[] = [[LX - 0.12, y, ZL], [TX + 0.34, y, ZL], [TX + 0.34, ty, ZL], outR];
  const wE: P3[] = [outL, [TX - 0.34, ty, ZL], [TX - 0.34, y, ZL], [XL, y, ZL], [XL, y, ZB], [BX - 0.34, y, ZB], [BX - 0.24, 0.11, ZB]];
  f.S(mergeGeos([wP, wb0, wb1, wb2, wb3, wE].map((w) => wireG(w, 0.012))), M.wire);

  // ── 작은 길(가는 파란 전선) ──
  const PX = 0.92;
  const QX = 0.44;
  fixed(h.put, resistorParts(M), QX, B, ZS, 0.8);
  const qh = RES_H * 0.8;
  const inB: P3 = [TX, ty, ZL + 0.145];
  const ws0: P3[] = [[XR, y, ZL], [XR, y, ZS], [PX + 0.12, y, ZS]];
  const ws1: P3[] = [[PX - 0.12, y, ZS], [QX + qh, y, ZS]];
  const ws2: P3[] = [[QX - qh, y, ZS], [TX, y, ZS], [TX, y, ZL + 0.2], [TX, ty, ZL + 0.2], inB];
  f.S(mergeGeos([ws0, ws1, ws2].map((w) => wireG(w, 0.007))), M.blue);
  // 누름 단추: 누르면 구리 막대가 두 단자에 닿는다
  const btn = new THREE.Group();
  btn.add(rigid([[boxG(0.3, 0.03, 0.18, PX, B + 0.015, ZS), M.pcbDark], [mergeGeos([-0.1, 0.1].map((d) => cylG(0.018, 0.02, 0.05, PX + d, B + 0.02, ZS, 12))), M.brass]]));
  const cap = rigid([[boxG(0.24, 0.012, 0.03, 0, 0, 0), M.copper], [cylG(0.055, 0.06, 0.05, 0, 0.006, 0, 24), M.red]]);
  cap.position.set(PX, 0, ZS);
  btn.add(cap);
  // 작은 신호 상자(2단계)
  const src = new THREE.Group();
  src.add(rigid([[boxG(0.2, 0.13, 0.14, PX, B + 0.065, ZS), M.blue], [mergeGeos([-1, 1].map((d) => boxG(0.03, 0.02, 0.02, PX + d * 0.112, y, ZS))), M.brass]]));
  f.g.add(btn, src);
  btn.add(tagSheet([{ text: t.labels.push!, pos: [PX, 0.045, ZS + 0.15], color: B_COLOR }], 0.045));
  src.add(tagSheet([{ text: t.labels.signal!, pos: [PX, 0.045, ZS + 0.13], color: B_COLOR }], 0.045));

  const top: P3[] = [[BX - 0.22, 0.166, ZB], [BX + 0.22, 0.166, ZB]];
  const tail: P3[] = [[TX, ty, ZL], ...wE];
  const res = (x: number, z: number, k: number): P3[] => moved(reversed(RES_PATH), x, z, 0, B, k);
  const bigFlow = new Flow(
    c.beads,
    46,
    [...top, ...wP, ...wb0, [KX + KNIFE_H, 0.1, ZL], [KX - KNIFE_H, 0.1, ZL], ...wb1, ...res(RX, ZL, 0.9), ...wb2, ...moved(Bulb.path(), LX, ZL, Math.PI, B), ...wb3, ...tail],
    f.g.matrixWorld,
    0.0155
  );
  const smallFlow = new Flow(c.beads, 30, [...top, ...wP, ...ws0, [PX + 0.1, 0.1, ZS], [PX - 0.1, 0.1, ZS], ...ws1, ...res(QX, ZS, 0.8), ...ws2, ...tail], f.g.matrixWorld, 0.009);

  f.label(t.labels.layers!, TX, ty + TH / 2 + 0.06, ZL + 0.14);
  f.label(t.labels.small!, TX + 0.02, 0.045, ZS + 0.12);
  f.label(t.labels.big!, KX + 0.02, 0.24, ZL - 0.02);
  f.label(t.labels.lamp!, LX, 0.045, ZL + 0.2);
  f.label(t.labels.battery!, BX, 0.21, ZB);

  const board = schemBoard(
    c,
    f,
    -0.4,
    1.16,
    0.6,
    (g, _W, H) => {
      g.strokeStyle = g.fillStyle = INK;
      g.lineWidth = 7;
      g.lineJoin = g.lineCap = 'round';
      const y0 = 92;
      const yb = 318;
      const y1 = H - 46;
      const xb = 110;
      const xn = 236;
      const xt = 800;
      const cx = xt + 48 * 0.42;
      const ym = (y0 + y1) / 2;
      const o = { a: 52, fs: 32, dy: 52 };
      symAt(g, { k: 'battery', n: 2, name: SYM.battery }, xb, ym, { a: 52, rot: -Math.PI / 2, fs: 32, dx: 42, dy: 0, align: 'left' });
      line(g, xb, ym - 52, xb, y0, 348 - 52, y0);
      symAt(g, { k: S.big ? 'swClosed' : 'swOpen', name: SYM.sw }, 348, y0, o);
      line(g, 400, y0, 516 - 52, y0);
      symAt(g, { k: 'res', name: SYM.res }, 516, y0, o);
      line(g, 568, y0, 690 - 60, y0);
      symAt(g, { k: 'box', name: SYM.lamp, lit: S.ic > 0 ? 0.8 : 0 }, 690, y0, { a: 60, fs: 32 });
      line(g, 750, y0, cx, y0, cx, yb - 77);
      line(g, xn, y0, xn, yb, 380 - 52, yb);
      dot(g, xn, y0, 9);
      if (S.stage) symAt(g, { k: 'ac', name: t.labels.signal! }, 380, yb, o);
      else symAt(g, { k: S.push ? 'swClosed' : 'swOpen', name: t.labels.push! }, 380, yb, o);
      line(g, 432, yb, 566 - 52, yb);
      symAt(g, { k: 'res', name: SYM.res }, 566, yb, o);
      line(g, 618, yb, xt - 77, yb);
      transistor(g, xt, yb, 48);
      line(g, cx, yb + 77, cx, y1, xb, y1, xb, ym + 52);
      text(g, SYM.tr, xt + 60, yb, 32, INK, 'left', 150);
      if (S.ib > 0) {
        g.fillStyle = '#3a7fc4';
        arrowHead(g, 474, yb, 0, 11);
        arrowHead(g, 680, yb, 0, 11);
        text(g, E.smallTag, 668, yb - 34, 30, '#2c69a6');
        g.fillStyle = '#3a7fc4';
        if (S.ic <= 0) arrowHead(g, 480, y1, Math.PI, 11);
      }
      if (S.ic > 0) {
        g.fillStyle = HOT;
        arrowHead(g, 432, y0, 0, 20);
        arrowHead(g, 790, y0, 0, 20);
        arrowHead(g, 480, y1, Math.PI, 20);
        text(g, E.bigTag, 820, y0 - 42, 30, '#b0640c');
      }
    },
    { lz: -0.62 }
  );
  const scope = new Scope(c, 0.96, 0.56, B_COLOR, [E.scope.sig, E.scope.cur], '0');
  standBoard(c, f, scope.board, 0.86, 0.96, 0.56, { lz: -0.62, y: 0.64 });
  photoStand(c, f, { lx: -1.28, lz: -0.6, width: 0.42, y: 0.55 });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });

  const show = (): void => {
    btn.visible = S.stage === 0;
    src.visible = S.stage === 1;
  };
  let host: HTMLElement | null = null;
  let stagePick: ReturnType<StationLab['pick']> | null = null;
  let paints: (() => void)[] = [];
  const finish = (l: StationLab, i: number): void => {
    if (!l.demoing) S.done[i] = true;
    l.s.paint?.(l);
  };
  const press = (l: StationLab, on: boolean): void => {
    if (S.stage) return;
    S.push = on;
    if (on) {
      if (l.asking()) l.wipe();
      if (!S.big) return l.fail(E.badBig, E.hintBig);
      S.step = 1;
      return l.info(E.lit);
    }
    if (S.step === 1 && S.big) l.win(E.ok, E.why, E.whyBad, () => finish(l, 0));
    S.step = 0;
  };
  const judge2 = (l: StationLab): void => {
    S.watch = 0;
    S.won = false;
    if (l.asking()) l.wipe();
    if (!S.big) return S.sig ? l.fail(E.badNoBat, E.hintBig) : l.say('', '');
    if (!S.sig) return l.info(E.still);
    l.info(S.sig === 2 && S.seen1 ? E.follow.split('. ')[0]! + '.' : E.follow);
    if (S.sig === 1) S.seen1 = true;
  };
  const toggle = (l: StationLab): void => {
    S.big = !S.big;
    kb.want = S.big;
    S.step = 0;
    if (S.stage) return judge2(l);
    l.wipe();
    if (S.big) l.info(E.wait);
  };
  const go = (l: StationLab, i: number): void => {
    Object.assign(S, { stage: i, big: l.easy, push: false, sig: 0, ph: 0, step: 0, seen1: false, watch: 0, won: false });
    kb.snap(S.big);
    show();
    scope.clear();
    l.wipe();
    l.setHow(E.how[i]![l.easy ? 0 : 1]!);
    render(l);
  };
  const signal = (l: StationLab, i: number): void => {
    S.sig = i;
    S.ph = 0;
    judge2(l);
  };
  const render = (l: StationLab): void => {
    if (!host) return;
    host.innerHTML = '';
    paints = [];
    if (S.stage === 0) {
      const b = l.hold(E.small, 'push', (on) => press(l, on));
      l.row(host, b);
      paints.push(() => b.classList.toggle('se-on', S.push));
    } else {
      const p = l.pick(host, E.signal, E.signals, 'sig', (i) => signal(l, i));
      paints.push(() => p.set(S.sig));
    }
    const k = l.btn('', 'big', () => toggle(l));
    l.row(host, k);
    paints.push(() => {
      k.textContent = E.big[S.big ? 1 : 0]!;
      k.classList.toggle('se-on', S.big);
    });
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: B_COLOR,
    view: f.view(2.75, 1.5, 0.36),
    orbit: [1.2, 5],
    how: [E.how[0]![0]!, E.how[0]![1]!],
    notes: ['simple', 'bigger'],
    ui(l, box) {
      stagePick = l.pick(box, '', E.stages, 'stage', (i) => go(l, i));
      host = el('div');
      box.appendChild(host);
    },
    paint() {
      stagePick?.set(S.stage);
      stagePick?.list.forEach((b, i) => (b.textContent = S.done[i] ? `${E.stages[i]} · ${UI.done}` : E.stages[i]!));
      for (const p of paints) p();
    },
    reset(l) {
      S.done = [false, false];
      go(l, 0);
    },
    demo(l) {
      if (!l.easy) l.after(0.8, () => toggle(l));
      l.after(2.4, () => press(l, true));
      l.after(5.2, () => press(l, false));
      l.after(9, () => go(l, 1));
      if (!l.easy) l.after(9.8, () => toggle(l));
      l.after(11, () => signal(l, 1));
      l.after(15, () => signal(l, 2));
      l.after(20.5, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { stage: 1, big: true, push: false, sig: 2, won: true });
      kb.snap(true);
      show();
    },
    closed() {
      host = null;
      stagePick = null;
      paints = [];
    },
    state: () => ({ stage: S.stage, done: S.done.map(Number).join(''), big: S.big, push: S.push, sig: S.sig, ib: S.ib, ic: S.ic, lit: S.ic > 0, beads: bigFlow.running, smallBeads: smallFlow.running })
  });
  lab.s.idle();
  register(c, f, lab, 1.2);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      kb.update(dt);
      S.ph = (S.ph + dt / PERIOD) % 1;
      const wave = Math.sin(S.ph * Math.PI * 2);
      S.ib = S.stage ? 0.5 + [0, 0.18, 0.42][S.sig]! * wave : S.push ? 1 : 0;
      S.ic = kb.closed ? S.ib : 0;
      cap.position.y = B + (S.push ? 0.076 : 0.12);
      bulb.set(S.ic * 0.95);
      bigFlow.run(dt, S.ic > 0 ? 0.08 + S.ic * 0.3 : 0);
      smallFlow.run(dt, S.ib > 0 ? 0.04 + S.ib * 0.08 : 0);
      board.sync([S.stage, S.big, S.push, S.ib > 0, S.ic > 0].join());
      // 큰 전류가 작은 전류보다 훨씬 크게 움직인다(같은 눈금)
      scope.push(dt, S.ib * 0.22, S.ic);
      if (!lab.isOpen() || S.won || !S.stage || S.sig !== 2 || !S.seen1 || !kb.closed) return;
      S.watch += dt;
      if (S.watch < PERIOD * 1.4) return;
      S.won = true;
      lab.win(E.okAmp, E.whyAmp, E.whyAmpBad, () => finish(lab, 1));
    }
  };
}
