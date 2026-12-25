// parts-power 전원 — 건전지 두 개를 직렬(3 V)·병렬(1.5 V)로 이어 발광 다이오드(켜지는 전압 2 V)를 켠다(값 표 E2-007·045·060).
// 판 오른쪽에는 직류·교류의 기호와 시간에 따른 전류 그림(E2-005·006). 실패: 병렬 · 한 건전지가 거꾸로 · 나란히인데 방향이 어긋남(이어 주지 않음).

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, StationLab, boxG, cylG, ease, frameOf, light, mergeGeos, plinth, register, rigid, schemBoard, wireG, A_COLOR } from '../common';
import { E_POWER as E, STATIONS, SYM } from '../data';
import { SLOTS } from '../zone';
import { CELL_L, LED_H, Led, RES_H, RES_PATH, WY, cell, digitalMeter, fixedResistor, hostOf, moved, reversed } from '../gear';
import { INK, drawSym, schem, text } from '../sym';

export function buildPower(c: Ctx): Part {
  const t = STATIONS['parts-power'];
  const s = SLOTS['parts-power'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const h = hostOf(f);
  const HX = -0.32;
  const BZ = -0.14;
  const FZ = 0.36;
  const CY = 0.105;
  const TP = HX + 0.31;
  const TN = HX - 0.31;
  const RX = 0.62;
  // 홀더: 얕은 통
  f.S(mergeGeos([boxG(0.58, 0.05, 0.34, HX, 0.025, BZ), boxG(0.58, 0.09, 0.02, HX, 0.045, BZ - 0.17), boxG(0.58, 0.07, 0.02, HX, 0.035, BZ + 0.17)]), M.black);
  f.S(mergeGeos([TP, TN].map((x) => cylG(0.02, 0.026, CY + 0.012, x, 0, BZ, 14))), M.brass);

  // 직렬: 한 줄 / 병렬: 나란히
  const ser = new THREE.Group();
  const par = new THREE.Group();
  const strap = new THREE.Group();
  f.g.add(ser, par);
  par.add(strap);
  const s1 = cell(c);
  s1.position.set(HX - CELL_L / 2, CY, BZ);
  const s2 = cell(c);
  s2.position.set(HX + CELL_L / 2, CY, BZ);
  ser.add(s1, s2, rigid([[mergeGeos([wireG([[TN, CY, BZ], [HX - CELL_L, CY, BZ]], 0.01), wireG([[TP, CY, BZ], [HX + CELL_L, CY, BZ]], 0.01)]), M.copper]]));
  const p1 = cell(c);
  p1.position.set(HX, CY, BZ - 0.075);
  const p2 = cell(c);
  p2.position.set(HX, CY, BZ + 0.075);
  par.add(p1, p2);
  strap.add(rigid([[mergeGeos([-1, 1].flatMap((d) => [boxG(0.014, 0.05, 0.22, HX + d * 0.133, CY, BZ), wireG([[HX + d * 0.133, CY, BZ], [HX + d * 0.31, CY, BZ]], 0.01)])), M.copper]]));

  // 길: 홀더 + → 오른쪽 → (잇는 전선) → 발광 다이오드 → 저항기 → 왼쪽 → 홀더 −
  const LX = 0.28;
  const QX = -0.18;
  const w1: P3[] = [[TP, CY, BZ], [TP + 0.1, WY, BZ], [RX, WY, BZ], [RX, WY, FZ]];
  const w2: P3[] = [[LX - LED_H, WY, FZ], [QX + RES_H, WY, FZ]];
  const w3: P3[] = [[QX - RES_H, WY, FZ], [-0.76, WY, FZ], [-0.76, WY, BZ], [TN, CY, BZ]];
  f.S(mergeGeos([w1, w2, w3].map((w) => wireG(w, 0.012))), M.wire);
  f.S(cylG(0.02, 0.026, 0.065, RX, 0, FZ, 14), M.brass);
  const link = new THREE.Group();
  link.position.set(RX, WY + 0.012, FZ);
  link.add(new THREE.Mesh(wireG([[0, 0, 0], [-(RX - LX - LED_H), 0, 0]], 0.014), M.red));
  f.g.add(link);
  const led = new Led(c, f.g, LX, FZ);
  fixedResistor(c, f, QX, 0, FZ);
  // 전압 표시(건전지 홀더의 두 끝에 이은 계기)
  const meter = digitalMeter(c, h, -1.02, BZ + 0.02);
  f.S(mergeGeos([wireG([[-0.88, WY, BZ + 0.02], [-0.7, 0.06, BZ + 0.05], [TN, CY, BZ]], 0.006), wireG([[-1.16, WY, BZ + 0.02], [-1.2, WY, BZ - 0.24], [TP, WY, BZ - 0.24], [TP, CY, BZ]], 0.006)]), M.blue);
  // 태양 전지(쉬고 있는 본보기)
  f.S(boxG(0.34, 0.24, 0.015).rotateX(-0.7).translate(1.12, 0.1, 0.26), M.white);
  f.S(mergeGeos([0, 1, 2].flatMap((i) => [0, 1].map((j) => boxG(0.095, 0.1, 0.006, -0.105 + i * 0.105, -0.055 + j * 0.11, 0.009)))).rotateX(-0.7).translate(1.12, 0.1, 0.26), M.blue);
  f.label(t.labels.cell!, HX, 0.24, BZ - 0.12);
  f.label(t.labels.volt!, -1.02, 0.28, BZ + 0.02);
  f.label(t.labels.holder!, HX, 0.035, BZ + 0.2);
  f.label(t.labels.led!, LX, 0.045, FZ + 0.12);
  f.label(t.labels.res!, QX - 0.06, 0.045, FZ + 0.12);
  f.label(t.labels.solar!, 1.12, 0.03, 0.46);

  const S = { par: false, rev: false, linked: false, k: 0, lit: false };
  const volts = (): number => (S.par ? 1.5 : S.rev ? 0 : 3);
  const seats = (): P3[] =>
    S.par
      ? [[TN, CY, BZ], [HX - 0.133, CY, BZ], [HX - 0.133, CY, BZ + 0.075], [HX - 0.1, CY + 0.056, BZ + 0.075], [HX + 0.1, CY + 0.056, BZ + 0.075], [HX + 0.133, CY, BZ + 0.075], [HX + 0.133, CY, BZ]]
      : [[TN, CY, BZ], [HX - 0.23, CY + 0.056, BZ], [HX + 0.23, CY + 0.056, BZ]];
  const flow = new Flow(c.beads, 38, [[0, 0, 0], [1, 0, 0]], f.g.matrixWorld, 0.0145);
  const setPath = (): void => flow.setPath([...w1, ...moved(Led.path(), LX, FZ), ...w2, ...moved(reversed(RES_PATH), QX, FZ), ...w3, ...seats()]);

  const board = schemBoard(c, f, 0, 1.72, 0.62, (g, _W, H) => {
    const x0 = 62;
    const x1 = 560;
    const y0 = S.par ? 74 : 92;
    const y1 = H - 78;
    const cx = (x0 + x1) / 2;
    schem(
      g,
      x0,
      y0,
      x1,
      y1,
      {
        top: S.par ? [{ k: 'battery', a: 40 }] : [{ k: 'battery', a: 40 }, { k: 'battery', a: 40, rev: S.rev }],
        bottom: [{ k: 'led', lit: S.lit ? 0.7 : 0, a: 44 }, { k: 'res', a: 50 }]
      },
      { live: S.lit, lw: 6, arrow: 0.3 }
    );
    if (S.par) {
      g.lineWidth = 6;
      g.strokeStyle = INK;
      const y = y0 + 74;
      for (const d of [-1, 1]) {
        g.beginPath();
        // 방향이 어긋난 채로는 이어 주지 않는다(모형의 이음쇠도 빠져 있다)
        g.moveTo(cx + d * 78, S.rev ? y - 26 : y0);
        g.lineTo(cx + d * 78, y);
        g.lineTo(cx + d * 40, y);
        g.stroke();
      }
      g.save();
      g.translate(cx, y);
      drawSym(g, { k: 'battery', rev: S.rev }, 40);
      g.restore();
    }
    const bad = S.rev;
    text(g, bad ? E.voltsRev : S.par ? E.voltsPar : E.volts, cx, S.par ? y0 + 138 : y0 + 68, 30, bad ? '#b8442e' : '#1f6b3a', 'center', x1 - x0 - 30);
    text(g, SYM.led, x1 - 124, y1 - 40, 26, INK);
    text(g, SYM.res, x0 + 124, y1 - 40, 26, INK);
    // 직류와 교류
    g.fillStyle = 'rgba(63,154,82,.4)';
    g.fillRect(600, 24, 4, H - 48);
    [0, 1].forEach((i) => {
      const y = 104 + i * ((H - 60) / 2);
      g.strokeStyle = INK;
      g.lineWidth = 6;
      g.save();
      g.translate(676, y);
      drawSym(g, { k: i ? 'ac' : 'battery' }, 46);
      g.restore();
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(36,72,58,.55)';
      g.beginPath();
      g.moveTo(752, y - 40);
      g.lineTo(752, y + 40);
      g.moveTo(752, y);
      g.lineTo(980, y);
      g.stroke();
      g.strokeStyle = i ? '#c8553a' : '#2f7fb5';
      g.lineWidth = 7;
      g.beginPath();
      for (let k = 0; k <= 60; k++) {
        const x = 756 + (k / 60) * 214;
        const yy = i ? y - Math.sin((k / 60) * Math.PI * 4) * 30 : y - 26;
        if (k) g.lineTo(x, yy);
        else g.moveTo(x, yy);
      }
      g.stroke();
      text(g, i ? E.ac : E.dc, 806, y - 62, 27, INK, 'center', 370);
    });
    text(g, E.wave, 866, H - 30, 20, 'rgba(36,72,58,.8)');
  });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.36 });

  const show = (): void => {
    ser.visible = !S.par;
    par.visible = S.par;
    strap.visible = !S.rev;
    s2.rotation.y = p2.rotation.y = S.rev ? Math.PI : 0;
    meter.set(S.par && S.rev ? E.off : `${volts()} V`);
    setPath();
  };
  let pj: { set(i: number): void } | null = null;
  let bT: HTMLButtonElement | null = null;
  const change = (l: StationLab, fn: () => void): void => {
    S.linked = false;
    fn();
    l.say('', '');
    show();
  };
  const test = (l: StationLab): void => {
    if (S.linked) {
      S.linked = false;
      return l.say('', '');
    }
    if (S.par && S.rev) return l.fail(E.badRevPar, E.hint);
    S.linked = true;
    if (S.par) l.fail(E.badPar, E.hint);
    else if (S.rev) l.fail(E.badRev, E.hint);
    else l.win(E.ok, E.why, E.whyBad);
  };
  const lab = new StationLab(c, {
    t,
    color: A_COLOR,
    view: f.view(2.45, 1.5, 0.36),
    orbit: [1.2, 5],
    how: E.how,
    notes: ['exp', 'simple'],
    ui(l, host) {
      pj = l.pick(host, E.join, E.joins, 'j', (i) => change(l, () => (S.par = i === 1)));
      const bs = [l.btn(E.flip, 'flip', () => change(l, () => (S.rev = !S.rev)))];
      bT = l.btn('', 'test', () => test(l));
      if (l.easy) bs.length = 0;
      l.row(host, ...bs, bT);
    },
    paint() {
      pj?.set(S.par ? 1 : 0);
      if (bT) {
        bT.textContent = S.linked ? E.untest : E.test;
        bT.classList.toggle('pt-on', S.linked);
      }
    },
    reset(l) {
      Object.assign(S, { par: true, rev: !l.easy, linked: false, k: 1 });
      show();
    },
    demo(l) {
      if (!l.easy) l.after(0.6, () => change(l, () => (S.rev = false)));
      l.after(1.2, () => test(l));
      l.after(4.4, () => change(l, () => (S.par = false)));
      l.after(5.6, () => test(l));
      l.after(9, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { par: false, rev: false, linked: true, k: 0 });
      show();
    },
    state: () => ({ par: S.par, rev: S.rev, linked: S.linked, volts: volts(), lit: S.lit, beads: flow.running })
  });
  lab.s.idle();
  register(c, f, lab, 1.2);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      S.k = S.linked ? Math.max(0, S.k - dt * 5) : ease(S.k, 1, dt, 9);
      link.rotation.z = -S.k * 0.8;
      S.lit = S.linked && S.k === 0 && volts() > 2;
      led.set(S.lit ? 0.5 : 0);
      flow.run(dt, S.lit ? 0.2 : 0);
      board.sync([S.par, S.rev, S.lit].join());
    }
  };
}
