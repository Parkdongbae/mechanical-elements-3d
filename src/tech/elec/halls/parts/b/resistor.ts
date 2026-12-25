// parts-resistor 저항기 — 3 V 전지와 빨간 발광 다이오드(켜지는 전압 2 V) 회로에서 저항기를 바꿔 끼워 전류를 목표에 맞춘다.
// 전류 = (3 V − 2 V) ÷ 저항(값 표 E2-062, 100 Ω → 10 mA, 220 Ω → 약 4.5 mA). 실패: 스위치 열림 · 자리 비움 · 목표보다 큼/작음.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, StationLab, boxG, cylG, frameOf, light, mergeGeos, photoStand, plinth, register, rigid, schemBoard, wireG, B_COLOR } from '../common';
import { E_RES as E, STATIONS, SYM, UI, fill } from '../data';
import { SLOTS } from '../zone';
import { KNIFE_H, Knife, LED_H, Led, RES_H, RES_PATH, VAR_H, VarRes, WY, digitalMeter, fixedCells, hostOf, moved, resistorMesh, reversed, valueTag } from '../gear';
import { INK, type SymItem, schem, text } from '../sym';

/** 목표 전류(mA)와 허용 폭 */
const GOALS: [number, number][][] = [
  [[10, 0.3], [4.5, 0.15]],
  [[4.5, 0.15], [10, 0.3], [2, 0.11]]
];
const H = 0.18;

export const mA = (v: number): string => {
  const r = Math.round(v * 10) / 10;
  return `${Math.abs(r - v) > 0.004 ? '약 ' : ''}${r} mA`;
};

export function buildResistor(c: Ctx): Part {
  const t = STATIONS['parts-resistor'];
  const s = SLOTS['parts-resistor'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const h = hostOf(f);
  const BZ = -0.18;
  const FZ = 0.34;
  const CX = -0.34;
  const KX = 0.3;
  const AX = 0.52;
  const QX = 0.0;
  const LX = -0.46;
  const RX = 0.84;
  f.S(boxG(0.54, 0.05, 0.12, CX, 0.025, BZ), M.black);
  fixedCells(c, f, 2, CX, 0.1, BZ);
  const knife = new Knife(c, h, KX, BZ);
  const meter = digitalMeter(c, h, AX, FZ);
  const led = new Led(c, f.g, LX, FZ);
  // 저항기 자리: 고정 저항기(값 이름표) · 가변 저항기 · 빈자리
  const seat = (g: THREE.Group, half: number): THREE.Group => {
    g.add(rigid([[mergeGeos([wireG([[-H, WY, 0], [-half, WY, 0]], 0.009), wireG([[H, WY, 0], [half, WY, 0]], 0.009)]), M.lead]]));
    return g;
  };
  const fix = new THREE.Group();
  fix.add(seat(resistorMesh(c), RES_H));
  const varG = new THREE.Group();
  const vr = new VarRes(c, varG, 0, 0);
  seat(varG, VAR_H);
  for (const g of [fix, varG]) {
    g.position.set(QX, 0, FZ);
    f.g.add(g);
  }
  f.S(mergeGeos([-H, H].map((d) => cylG(0.02, 0.026, 0.062, QX + d, 0, FZ, 14))), M.brass);
  const tag = valueTag(h, QX, 0.045, FZ + 0.15, 0.24);
  const w1: P3[] = [[CX + 0.24, 0.1, BZ], [CX + 0.34, WY, BZ], [KX - KNIFE_H, 0.06, BZ]];
  const w2: P3[] = [[KX + KNIFE_H, 0.06, BZ], [RX, WY, BZ], [RX, WY, FZ], [AX + 0.14, WY, FZ]];
  const w3: P3[] = [[AX - 0.14, WY, FZ], [QX + H, WY, FZ]];
  const w4: P3[] = [[QX - H, WY, FZ], [LX + LED_H, WY, FZ]];
  const w5: P3[] = [[LX - LED_H, WY, FZ], [-RX, WY, FZ], [-RX, WY, BZ], [CX - 0.34, WY, BZ], [CX - 0.24, 0.1, BZ]];
  f.S(mergeGeos([w1, w2, w3, w4, w5].map((w) => wireG(w, 0.012))), M.wire);
  f.label(t.labels.battery!, CX, 0.23, BZ);
  f.label(t.labels.meter!, AX, 0.27, FZ + 0.02);
  f.label(t.labels.led!, LX, 0.045, FZ + 0.13);
  f.label(t.labels.seat!, QX, 0.045, FZ + 0.27);

  const S = { part: 0, knob: 100, on: true, k: 0, lit: false };
  const ohm = (): number => (S.part === 0 ? 100 : S.part === 1 ? 220 : S.part === 2 ? S.knob : Infinity);
  /** 이어졌을 때의 전류(mA) */
  const amp = (): number => 1000 / ohm();
  const flow = new Flow(c.beads, 44, [[0, 0, 0], [1, 0, 0]], f.g.matrixWorld, 0.0145);
  const board = schemBoard(c, f, -0.28, 1.24, 0.62, (g, W, HH) => {
    const mid: SymItem = S.part === 3 ? { k: 'gap', name: t.labels.seat! } : S.part === 2 ? { k: 'var', name: SYM.varr } : { k: 'res', name: SYM.res };
    schem(
      g,
      110,
      86,
      W - 110,
      HH - 138,
      { top: [{ k: 'battery', n: 2, name: SYM.battery }, { k: S.on ? 'swClosed' : 'swOpen', name: SYM.sw }], bottom: [{ k: 'box', name: SYM.meter, a: 58 }, mid, { k: 'led', name: SYM.led, lit: S.lit ? Math.min(1, amp() / 14) : 0 }] },
      { live: S.lit, a: 56, fs: 30, lw: 7, arrow: amp() / 14 }
    );
    text(g, S.lit ? fill(E.formula, { 저항: ohm().toLocaleString('en-US'), 전류: mA(amp()) }) : E.open, W / 2, HH - 42, 40, S.lit ? '#1f6b3a' : INK, 'center', W - 60, 900);
  });
  photoStand(c, f, { lx: 0.98, lz: -0.5, width: 0.42 });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.36 });

  const show = (): void => {
    fix.visible = S.part < 2;
    varG.visible = S.part === 2;
    vr.turn((S.knob - 100) / 900);
    tag.set(S.part === 3 ? E.empty : `${ohm().toLocaleString('en-US')} Ω`);
    const body = S.part === 2 ? VarRes.path() : RES_PATH;
    flow.setPath([[CX + 0.23, 0.156, BZ], ...w1, [KX - KNIFE_H, 0.07, BZ], [KX + KNIFE_H, 0.07, BZ], ...w2, ...w3, ...moved(reversed(body), QX, FZ), ...w4, ...moved(Led.path(), LX, FZ), ...w5, [CX - 0.23, 0.156, BZ]]);
  };
  const goals = (l: StationLab): [number, number][] => GOALS[l.easy ? 0 : 1]!;
  const check = (l: StationLab): void => {
    const g = goals(l)[S.k];
    if (!g) return;
    if (S.part === 3) return l.fail(E.badEmpty);
    if (!S.on) return l.fail(E.badOff);
    const d = amp() - g[0];
    if (Math.abs(d) > g[1]) return l.fail(d > 0 ? E.badBig : E.badSmall, E.hint);
    S.k++;
    if (S.k >= goals(l).length) l.win(E.ok, E.why, E.whyBad);
    else l.info(fill(E.step, { 저항: ohm(), 전류: mA(amp()) }));
  };
  const swap = (l: StationLab, i: number): void => {
    if (i === S.part) return;
    S.part = i;
    if (S.on) {
      S.on = knife.want = false;
      if (l.kind() !== 'ok') l.info(E.autoOff);
    } else if (l.kind() !== 'ok') l.say('', '');
    show();
  };
  let pp: { set(i: number): void } | null = null;
  let bSw: HTMLButtonElement | null = null;
  let goal: HTMLElement | null = null;
  let slider: { el: HTMLElement; set(v: number): void } | null = null;
  const knob = (v: number): void => {
    S.knob = v;
    slider?.set(v);
    show();
  };
  const toggle = (l: StationLab): void => {
    S.on = knife.want = !S.on;
    if (S.on && S.part === 3) l.fail(E.badEmpty);
    else if (l.kind() !== 'ok') l.say('', '');
  };
  const lab = new StationLab(c, {
    t,
    color: B_COLOR,
    view: f.view(2.4, 1.5, 0.36),
    orbit: [1.2, 5],
    how: E.how,
    notes: ['exp', 'simple', E.drop],
    ui(l, host) {
      goal = document.createElement('div');
      goal.className = 'pt-goal';
      host.appendChild(goal);
      const order = l.easy ? [0, 1, 3] : [0, 1, 2, 3];
      const p = l.pick(host, E.part, order.map((i) => E.parts[i]!), 'p', (i) => swap(l, order[i]!));
      if (!l.easy) p.list.forEach((b) => (b.style.flexBasis = '20%'));
      pp = { set: (i) => p.set(order.indexOf(i)) };
      slider = null;
      if (!l.easy) {
        slider = l.x!.panel.slider({
          label: E.knob,
          min: 100,
          max: 1000,
          step: 10,
          value: 100,
          ends: E.ends,
          format: (v: number) => `${v.toLocaleString('en-US')} Ω`,
          onInput: (v: number) => {
            l.touch();
            knob(v);
          }
        });
        host.appendChild(slider.el);
      }
      bSw = l.btn('', 'sw', () => toggle(l));
      l.row(host, bSw, l.btn(E.check, 'check', () => check(l)));
    },
    paint(l) {
      pp?.set(S.part);
      if (slider) slider.el.style.display = S.part === 2 ? '' : 'none';
      if (bSw) bSw.textContent = S.on ? UI.swOff : UI.swOn;
      const g = goals(l)[S.k];
      if (goal) goal.textContent = g ? fill(E.goal, { 수: S.k + 1, 전류: g[0] === 4.5 ? '약 4.5 mA' : `${g[0]} mA` }) : '';
    },
    reset(l) {
      Object.assign(S, { part: l.easy ? 1 : 3, on: false, k: 0 });
      knife.snap(false);
      knob(1000);
    },
    demo(l) {
      const plan = l.easy ? [0, 1] : [1, 0, 2];
      l.after(0.3, () => {
        S.on = knife.want = false;
      });
      plan.forEach((p, i) => {
        const at = 0.6 + i * 4;
        l.after(at, () => {
          S.on = knife.want = false;
          S.part = p;
          show();
        });
        if (p === 2) l.after(at + 0.4, () => knob(500));
        l.after(at + 1, () => {
          S.on = knife.want = true;
        });
        l.after(at + 2.4, () => check(l));
      });
      l.after(1.6 + plan.length * 4, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { part: 0, on: true, k: 0, knob: 100 });
      knife.snap(true);
      show();
    },
    state: () => ({ part: S.part, ohm: S.part === 3 ? null : ohm(), on: S.on, k: S.k, lit: S.lit, amp: S.lit ? +amp().toFixed(2) : 0, beads: flow.running })
  });
  lab.s.idle();
  register(c, f, lab, 1.2);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      knife.update(dt);
      S.lit = S.part !== 3 && knife.closed;
      led.set(S.lit ? amp() / 20 : 0);
      meter.set(S.lit ? mA(amp()) : '0 mA');
      flow.run(dt, S.lit ? 0.06 + amp() * 0.022 : 0);
      board.sync([S.part, S.on, S.lit, S.part === 2 ? S.knob : 0].join());
    }
  };
}
