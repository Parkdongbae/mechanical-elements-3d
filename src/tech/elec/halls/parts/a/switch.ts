// parts-switch 스위치 — 켜고 끄기(쉬움), 스위치를 끈 상태에서 전구 바꿔 끼우기(보통, 값 표 E2-009·E2-070).
// 실패: 켜진 채로 바꾸려 함(바꿔 주지 않음) · 전구 자리가 빈 채로 켬.

import { type Ctx, type P3, type Part, Flow, StationLab, boxG, cylG, frameOf, light, mergeGeos, photoStand, plinth, register, schemBoard, tagSheet, wireG, A_COLOR } from '../common';
import { E_SWITCH as E, STATIONS, SYM, UI } from '../data';
import { SLOTS } from '../zone';
import { Bulb, KNIFE_H, Knife, WY, fixedCells, hostOf, moved } from '../gear';
import { schem } from '../sym';

export function buildSwitch(c: Ctx): Part {
  const t = STATIONS['parts-switch'];
  const s = SLOTS['parts-switch'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const h = hostOf(f);
  const BZ = -0.18;
  const FZ = 0.36;
  const LX = 0.62;
  f.S(boxG(1.62, 0.02, 0.92, 0, 0.01, 0.09), M.pcb);
  // 뒤: 전지 두 칸(+ 가 오른쪽), 앞: 스위치(오른쪽) → 전구(왼쪽)
  fixedCells(c, f, 2, 0, 0.1, BZ);
  f.S(boxG(0.52, 0.03, 0.12, 0, 0.035, BZ), M.black);
  const SX = 0.24;
  const BX = -0.3;
  const knife = new Knife(c, h, SX, FZ, 0.02);
  const y = WY + 0.02;
  const w1: P3[] = [[0.24, 0.1, BZ], [0.34, y, BZ], [LX, y, BZ], [LX, y, FZ], [SX + KNIFE_H, 0.075, FZ]];
  const w2: P3[] = [[SX - KNIFE_H, 0.075, FZ], [0.04, y, FZ], [BX + 0.14, y, FZ]];
  const w3: P3[] = [[BX - 0.14, y, FZ], [-LX, y, FZ], [-LX, y, BZ], [-0.34, y, BZ], [-0.24, 0.1, BZ]];
  f.S(mergeGeos([w1, w2, w3].map((w) => wireG(w, 0.012))), M.wire);
  f.S(mergeGeos([BX - 0.14, BX + 0.14].map((x) => cylG(0.02, 0.025, 0.06, x, 0.02, FZ, 14))), M.brass);
  const bulb = new Bulb(c, f.g, BX, FZ);
  bulb.g.position.y = 0.02;
  /** 새 전구(받침 오른쪽 앞에 쉬고 있음) */
  const spare = new Bulb(c, f.g, 0.92, 0.36);
  spare.g.position.y = 0;
  f.label(t.labels.battery!, 0, 0.22, BZ + 0.02);
  f.label(t.labels.sw!, SX + 0.04, 0.055, FZ + 0.13);
  f.label(t.labels.seat!, BX, 0.055, FZ + 0.13);
  // 새 전구의 이름표는 전구와 함께 사라진다(다 끼운 뒤 빈자리에 이름표만 남지 않게)
  spare.g.add(tagSheet([{ text: t.labels.spare!, pos: [0, 0.045, 0.16], color: A_COLOR }], 0.05));

  const S = { on: false, step: 0, seat: true, fresh: true, lit: false, easy: true };
  const path: P3[] = [...w1, [SX + KNIFE_H, 0.09, FZ], [SX - KNIFE_H, 0.09, FZ], ...w2, ...moved(Bulb.path(), BX, FZ, Math.PI, 0.02), ...w3, [-0.23, 0.155, BZ], [0.23, 0.155, BZ]];
  const flow = new Flow(c.beads, 34, path, f.g.matrixWorld, 0.0145);
  const board = schemBoard(c, f, -0.28, 1.24, 0.6, (g, W, H) => {
    schem(
      g,
      130,
      96,
      W - 130,
      H - 96,
      {
        top: [{ k: 'battery', n: 2, name: SYM.battery }],
        bottom: [{ k: S.on ? 'swClosed' : 'swOpen', name: S.on ? t.book[1]!.sym![1]![1] : t.book[1]!.sym![0]![1], a: 74 }, S.seat ? { k: 'box', name: SYM.lamp, lit: S.lit ? 0.9 : 0, a: 60 } : { k: 'gap', name: t.labels.seat! }]
      },
      { live: S.lit, a: 54, fs: 34, lw: 7 }
    );
  });
  photoStand(c, f, { lx: 0.98, lz: -0.5, width: 0.42 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.36 });

  const show = (): void => {
    bulb.g.visible = S.seat;
    // 새 전구는 바꿔 끼우고 나면 자리에서 없어진다(쉬움에서는 바꾸지 않으므로 그대로)
    spare.g.visible = !S.fresh || !S.seat || S.easy;
  };
  let bSw: HTMLButtonElement | null = null;
  let bBulb: HTMLButtonElement | null = null;
  let goal: HTMLElement | null = null;
  const toggle = (l: StationLab): void => {
    S.on = !S.on;
    knife.want = S.on;
    if (l.easy) {
      if (S.on) {
        S.step = 1;
        l.info(E.lit);
      } else if (S.step === 1) l.win(E.ok);
      return;
    }
    if (!S.on) return l.say('', '');
    if (!S.seat) return l.fail(E.badSeat, E.hintSeat);
    if (!S.fresh) return l.info(E.badLater);
    S.step = 3;
    l.win(E.ok2, E.why, E.whyBad);
  };
  const swap = (l: StationLab): void => {
    if (S.on) return l.fail(E.badHot, E.hintHot);
    if (S.seat) {
      S.seat = false;
      S.step = 1;
      l.info(E.out);
    } else {
      S.seat = true;
      S.fresh = true;
      S.step = 2;
      l.info(E.put2);
    }
    show();
  };
  const lab = new StationLab(c, {
    t,
    color: A_COLOR,
    view: f.view(2.35, 1.45, 0.36),
    orbit: [1.2, 5],
    how: E.how,
    notes: ['simple'],
    ui(l, host) {
      goal = document.createElement('div');
      goal.className = 'pt-goal';
      host.appendChild(goal);
      bSw = l.btn('', 'sw', () => toggle(l));
      bBulb = l.easy ? null : l.btn('', 'bulb', () => swap(l));
      l.row(host, ...[bSw, bBulb].filter((b): b is HTMLButtonElement => !!b));
    },
    paint(l) {
      if (bSw) bSw.textContent = S.on ? UI.swOff : UI.swOn;
      if (bBulb) {
        bBulb.textContent = S.seat ? E.off : E.put;
        bBulb.disabled = S.seat && S.fresh;
      }
      if (goal) goal.textContent = (l.easy ? E.steps : E.steps2)[Math.min(S.step, l.easy ? 1 : 2)]!;
    },
    reset(l) {
      // 보통: 헌 전구가 끼워져 있고 스위치가 켜져 있다
      Object.assign(S, { on: !l.easy, step: 0, seat: true, fresh: l.easy, easy: l.easy });
      knife.snap(S.on);
      show();
    },
    demo(l) {
      if (l.easy) {
        l.after(0.8, () => toggle(l));
        l.after(4.2, () => toggle(l));
        l.after(7.5, () => l.demoEnd());
        return;
      }
      l.after(1.2, () => toggle(l));
      l.after(2.8, () => swap(l));
      l.after(4.4, () => swap(l));
      l.after(6.0, () => toggle(l));
      l.after(9.0, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { on: true, step: 0, seat: true, fresh: true, easy: true });
      knife.snap(true);
      show();
    },
    state: () => ({ on: S.on, seat: S.seat, fresh: S.fresh, lit: S.lit, beads: flow.running })
  });
  lab.s.idle();
  register(c, f, lab, 1.2);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      knife.update(dt);
      S.lit = S.seat && knife.closed;
      bulb.set(S.lit ? 0.85 : 0);
      flow.run(dt, S.lit ? 0.34 : 0);
      board.sync([S.on, S.seat, S.lit].join());
    }
  };
}
