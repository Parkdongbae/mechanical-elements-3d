// bridge-arch 아치 다리의 두 발 — 누르는 힘이 곡선을 따라 두 받침으로 간다. 받침이 약하면 두 발이 바깥으로 벌어지려 하고(무너지지 않고 멈춘다),
// 아치가 낮을수록 바깥으로 미는 힘이 커진다(force.ts 의 sideForce: H = wL²/8f).

import { clamp01, ease, photoStand, type Part } from '../common';
import { ARCH_ST, UI } from '../data';
import { ARCH, sideForce } from '../force';
import { AskRun, DEV, Lab, Todo, bar, picks, show, type Bar, type Frame, type Picks } from '../kit';
import { LOADS, X_ARCH as X } from '../labs';
import { C_PUSH, COL, box, join, paint, Arrows, type V3 } from '../mech';
import { Span } from '../spans';
import { Loads } from './beam';

const L = 1.75;
const Y = 0.68;
const RISE = [0.5, 0.27];
const W = [0.3, 0.6, 1];
/** 바깥으로 미는 힘(0~1, 체험용 눈금) */
export const thrust = (load: number, rise: number): number => sideForce(0.35 + W[load]!, 1, RISE[rise]!) / sideForce(1.35, 1, RISE[1]!);

class ArchLab extends Lab {
  private hold = 1;
  private rise = 0;
  private load = 0;
  private r = RISE[0]!;
  private spread = 0;
  private h = 0;
  private lx = 0;
  private did = [false, false, false];
  private span: Span;
  private out: Arrows;
  private loads: Loads;
  private asks = new AskRun(X.asks);
  private ui: { hold: Picks; rise: Picks; load: Picks; bar: Bar; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, ARCH_ST, X);
    f.still(join([paint(box(3.1, 0.02, 1.05, 0, 0.01, 0), COL.grass), paint(box(1.5, 0.004, 1.05, 0, 0.022, 0), COL.water)]));
    this.span = new Span(f.c.M, f.g, [0, 0.4, 0], 1.6);
    this.out = new Arrows(4, f.c.M.rod, [0, 0.3, 0.2], 1.6, 0.02);
    f.g.add(this.out.group);
    this.loads = new Loads(f.c.M.vc, f.g);
    DEV.report[ARCH_ST.id] = () => ({ hold: this.hold, rise: this.rise, load: this.load, spread: this.spread, h: this.h, did: this.did, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement): void {
    this.ui = {
      todo: new Todo(b, X.todo),
      hold: picks(b, 'hold', X.hold, 1, (i) => this.act(() => ((this.hold = i), this.look())), X.holdHead),
      rise: picks(b, 'rise', X.rise, 0, (i) => this.act(() => ((this.rise = i), this.look(true))), X.riseHead),
      load: picks(b, 'load', LOADS, 0, (i) => this.act(() => ((this.load = i), (this.lx = -L / 2), this.look())), X.loadHead),
      bar: bar(b, X.bar)
    };
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
  }
  protected reset(): void {
    this.hold = 1;
    this.rise = 0;
    this.load = 0;
    this.did = [false, false, false];
    this.asks.reset();
  }
  protected closed(): void {
    this.ui = null;
  }
  private look(rise = false): void {
    if (this.hold === 0) {
      const heavy = this.load === 2;
      this.res?.set('bad', heavy ? X.weak : X.weakLight);
      if (heavy) this.did[0] = true;
    } else {
      if (this.did[0]) this.did[1] = true;
      this.res?.set('info', rise ? (this.rise ? X.low : X.high) : X.firm);
    }
    if (rise && this.rise === 1) this.did[2] = true;
    if (this.easy && this.did.every(Boolean) && this.hold === 1) this.finish(X.ok);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (this.asks.over) this.finish(`${r.why} ${X.okAsk}`);
    else this.res?.set(r.ok ? 'info' : 'bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.hold.set(this.hold);
    u.rise.set(this.rise);
    u.load.set(this.load);
    show(u.todo.root, this.easy);
    u.todo.set(this.did);
    this.asks.view(!this.easy && !this.showing);
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.5, () => ((this.hold = 0), this.look())],
      [2.8, () => ((this.load = 2), (this.lx = -L / 2), this.look())],
      [6.2, () => ((this.hold = 1), this.look())],
      [9.2, () => ((this.rise = 1), this.res?.set('info', X.low))],
      [12.4, () => ((this.did = [true, true, true]), this.finish(X.ok))]
    ];
  }
  tick(dt: number, t: number): void {
    this.r = ease(this.r, RISE[this.rise]!, dt, 4);
    this.h = ease(this.h, thrust(this.load, this.rise), dt, 4);
    this.spread = ease(this.spread, this.hold === 0 ? 0.35 + 0.65 * this.h : 0, dt, 3);
    this.lx += Math.max(-1, Math.min(1, (0 - this.lx) * 6)) * dt * 0.7;
    const w = W[this.load]!;
    const top = this.span.draw({ shape: ARCH, L, y: Y, ground: 0.02, w, lx: this.lx, k: 0.25 + 0.75 * this.h, spread: this.spread, rise: this.r, d: 0.3 }, t);
    this.loads.set(this.load, this.lx, top(this.lx), 0);
    // 두 발이 바깥으로 미는 화살표(붉음 = 누르는 힘이 나가는 쪽)
    const y = Y - 0.045 - this.r * (1 - 0.1 * this.spread) + 0.03;
    this.out.begin();
    for (const s of [-1, 1]) {
      const x = s * (L / 2 + 0.19 + this.spread * 0.05);
      const a: V3 = [x, y, 0.24];
      const len = 0.12 + 0.34 * this.h;
      this.out.add(a, [x + s * len, y, 0.24], C_PUSH, 0.8 + 0.6 * this.h);
      // 단단한 받침은 같은 크기로 안쪽으로 되받아 민다(약한 받침에는 없다)
      if (this.hold === 1) this.out.add([x + s * len, y - 0.1, 0.24], [x, y - 0.1, 0.24], C_PUSH, 0.8 + 0.6 * this.h);
    }
    this.out.end();
    this.ui?.bar.set(clamp01(this.h), '', 'rgba(216,85,60,.85)');
  }
}

export function buildArch(f: Frame): Part {
  const lab = new ArchLab(f);
  f.label(X.labels.abut, -1.2, 0.05, 0.42);
  f.label(X.labels.abut, 1.2, 0.05, 0.42);
  photoStand(f.c, f.slot, f.top, { lx: 0.0, lz: -0.46, y: 1.12, width: 0.5 });
  lab.mount({ dist: 2.9, h: 0.95, look: 0.42, legend: UI.load });
  return { update: (dt, t) => lab.update(dt, t) };
}
