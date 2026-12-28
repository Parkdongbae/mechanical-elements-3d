// wood-compare 그때 → 지금(견줌) — 짐을 받치는 줄 가닥 수(1 · 2 · 4 · 8)를 바꾸면 힘과 당길 줄은 달라지고, 둘을 곱한 일은 그대로인 것을 막대 셋으로 본다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { ease, tableInto, type Part } from '../common';
import { COMPARE, COMPARE_TABLES, fill } from '../data';
import { STONE, pullForce, ropeLen, work } from '../force';
import { AskRun, DEV, Lab, bar, show, slide, type Bar, type Frame, type Slide, type Step } from '../kit';
import { X_CMP as X, X_CRANE } from '../labs';
import { COL, Rods, box, join, paint, type V3 } from '../mech';
import { C_STRAND } from '../c/crane';

const N = [1, 2, 4, 8];
/** 눈금 한 칸의 높이 */
const U = 0.1;
const BX = [0.2, 0.68, 1.16];
const COLORS = [0xe0a030, 0x9a78c8, 0x2a9d8f];
const LX = -0.85;

class CompareLab extends Lab {
  private i = 0;
  private seen = [true, false, false, false];
  private v = [STONE, 1, STONE];
  private cols: THREE.Mesh[];
  private rope: Rods;
  private asks = new AskRun(X.asks);
  private ui: { n: Slide; bars: Bar[]; count: Bar } | null = null;

  constructor(f: Frame) {
    super(f, COMPARE, X);
    const g: THREE.BufferGeometry[] = [];
    // 왼쪽: 위 나무와 짐, 그 사이의 줄
    for (const s of [-1, 1]) g.push(paint(box(0.05, 1.1, 0.05, LX + s * 0.42, 0.55, -0.1), COL.wood));
    g.push(paint(box(0.94, 0.06, 0.1, LX, 1.13, -0.1), COL.woodDark), paint(box(0.5, 0.24, 0.26, LX, 0.4, -0.1), COL.stone), paint(box(0.56, 0.03, 0.1, LX, 0.535, -0.1), COL.woodLight));
    // 오른쪽: 막대의 받침과 여덟 칸 눈금
    g.push(paint(box(1.5, 0.03, 0.4, 0.68, 0.015, 0), COL.woodLight));
    for (let k = 0; k <= STONE; k++) g.push(paint(box(1.46, 0.004, 0.006, 0.68, 0.03 + k * U, -0.15), COL.dark));
    f.still(join(g));
    this.cols = COLORS.map((c, i) => f.solid(paint(box(0.24, 1, 0.24, 0, 0.5, 0), c), BX[i]!, 0.03, 0));
    this.rope = new Rods(8, f.c.M.bar, [LX, 0.8, 0], 0.8);
    f.g.add(this.rope.mesh);
    X.bars.forEach((t, i) => f.label(t, BX[i]!, 0.97, 0.02));
    f.label(X_CRANE.labels.stone, LX, 0.4, 0.06);
    DEV.report[COMPARE.id] = () => ({ n: N[this.i], seen: this.seen, v: this.v, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const n = slide(p, 'n', { label: X.slide, min: 0, max: 3, value: 0, format: (v) => fill(X.fmt, { 수: N[v]! }), ends: X.ends, onInput: (v) => this.act(() => this.set(v)) });
    const bars = X.bars.map((t) => bar(b, t));
    const count = bar(b, X.count);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { n, bars, count };
  }
  protected reset(): void {
    this.i = 0;
    this.seen = [true, false, false, false];
    this.asks.reset();
    if (this.open) this.res?.set('info', X.tell[0]!);
  }
  protected closed(): void {
    this.ui = null;
  }
  private set(i: number): void {
    this.i = i;
    this.seen[i] = true;
    if ((this.easy || this.showing) && this.seen.every(Boolean)) this.finish(`${X.tell[i]!} ${X.ok}`);
    else this.res?.set('info', X.tell[i]!);
  }
  private answer(i: number): void {
    const q = this.asks.pick(i);
    if (this.asks.over) this.finish(`${q.why} ${X.ok}`);
    else this.res?.set(q.ok ? 'info' : 'bad', q.why);
  }
  /** 힘 · 당길 줄 · 일(짐이 한 칸 오를 때) */
  private get goal(): number[] {
    const n = N[this.i]!;
    return [pullForce(STONE, n), ropeLen(1, n), work(STONE, n, 1)];
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.n.set(this.i);
    this.goal.forEach((v, i) => {
      show(u.bars[i]!.root, this.easy);
      u.bars[i]!.set(v / STONE, fill(X_CRANE.barFmt, { 수: v }), ['rgba(224,160,48,.75)', 'rgba(154,120,200,.75)', 'rgba(42,157,143,.75)'][i]);
    });
    const k = this.seen.filter(Boolean).length;
    show(u.count.root, this.easy);
    u.count.set(k / 4, `${k} / 4`, 'rgba(80,170,110,.7)');
    this.asks.view(!this.easy && !this.showing);
  }
  protected demoSteps(): Step[] {
    return [1, 2, 3].map((i): Step => [1.6 + (i - 1) * 3.4, () => this.set(i)]);
  }
  tick(dt: number, t: number): void {
    if (!this.open) this.i = Math.floor(t / 4) % 4;
    this.goal.forEach((g, i) => {
      this.v[i] = ease(this.v[i]!, g, dt, 6);
      this.cols[i]!.scale.y = this.v[i]! * U;
    });
    const n = N[this.i]!;
    this.rope.begin();
    for (let k = 0; k < n; k++) {
      const x = LX + (k - (n - 1) / 2) * 0.065;
      const p: V3[] = [[x, 0.55, -0.1], [x, 1.1, -0.1]];
      this.rope.line(p, 0.011, C_STRAND);
    }
    this.rope.end();
  }
  protected extra(b: HTMLElement): void {
    for (const t of COMPARE_TABLES) tableInto(b, t.caption, t.rows);
  }
}

export function buildCompare(f: Frame): Part {
  const lab = new CompareLab(f);
  lab.mount({ dist: 2.8, h: 0.95, look: 0.55, notes: X.notes });
  return { update: (dt, t) => lab.update(dt, t) };
}
