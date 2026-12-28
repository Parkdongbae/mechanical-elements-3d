// chip-smaller 더 작게, 더 많이 — 왼쪽은 금속–산화막–반도체 트랜지스터(금속에 신호를 걸면 산화막 아래로 전류가 이어진다), 오른쪽은 두 빠르기로 자라는 막대(곧은 눈금).

import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, ease } from '../common';
import { SMALL, X_SMALL as X, fill } from '../data';
import { Apart, Asker, DEV, Lab, Lamp, addRow, apartFlip, bar, type Bar, type Flip, type Frame } from '../kit';
import { COL, box, cylY, paint, wireG } from '../mech';
import { Boxes, Dots, Path, flowOn } from '../props';

const H = 0.95;
const MX = -0.75;

class SmallerLab extends Lab {
  private years = 0;
  private ten = false;
  private q = 0;
  private bad = -1;
  private time = 0;
  private a = 0;
  private b = 0;
  private flow = 0;
  private apart = new Apart();
  private bars: Boxes;
  private dots: Dots;
  private gate: Lamp;
  private path = new Path([[0.62, 0.1, 0.36], [0.62, 0.62, 0.36], [0.4, 0.62, 0.3], [0.4, 0.4, 0.27], [0.18, 0.375, 0.27], [-0.18, 0.375, 0.27], [-0.4, 0.4, 0.27], [-0.4, 0.62, 0.3], [-0.62, 0.62, 0.36], [-0.62, 0.1, 0.36], [0.62, 0.1, 0.36]].map(([x, y, z]) => [MX + x!, y!, z!] as [number, number, number]));
  private ui: { years: { set(v: number): void }; a: Bar; b: Bar; ask: Asker; apart: Flip } | null = null;

  constructor(f: Frame) {
    super(f, SMALL);
    // 반도체 덩어리와 양쪽 엔형 자리
    f.still([
      paint(box(1.0, 0.24, 0.5, MX, 0.2, 0), COL.p),
      paint(box(1.1, 0.08, 0.6, MX, 0.04, 0), COL.dark),
      ...[-1, 1].flatMap((s) => [paint(box(0.3, 0.1, 0.502, MX + s * 0.33, 0.3305, 0), COL.n), paint(cylY(0.02, 0.24, MX + s * 0.4, 0.5, 0, 12), COL.alu)]),
      // 닫힌 길: 양쪽 다리를 앞쪽 전선으로 전지에 잇는다
      ...wireG([[MX - 0.4, 0.62, 0], [MX - 0.4, 0.62, 0.36], [MX - 0.62, 0.62, 0.36], [MX - 0.62, 0.1, 0.36], [MX - 0.12, 0.1, 0.36]], 0.007, COL.steel),
      ...wireG([[MX + 0.4, 0.62, 0], [MX + 0.4, 0.62, 0.36], [MX + 0.62, 0.62, 0.36], [MX + 0.62, 0.1, 0.36], [MX + 0.12, 0.1, 0.36]], 0.007, COL.red),
      paint(box(0.24, 0.1, 0.1, MX, 0.1, 0.36), COL.navy),
      // 막대 바닥
      paint(box(1.3, 0.05, 0.4, 0.8, 0.025, 0), COL.dark)
    ]);
    const oxide = this.apart.add(f.solid([paint(box(0.42, 0.03, 0.48, 0, 0, 0), COL.oxide)], MX, 0.396, 0), 0, 0.16, 0);
    const metal = this.apart.add(f.solid([paint(box(0.4, 0.07, 0.46, 0, 0, 0), COL.alu), paint(cylY(0.02, 0.2, 0, 0.13, 0, 12), COL.alu)], MX, 0.447, 0), 0, 0.36, 0);
    this.gate = new Lamp(metal, 0.035, 0, 0.25, 0, 0xffd45a);
    this.dots = new Dots(f.g, 40, 0.013, 0xff7a4a);
    this.bars = new Boxes(f.g, 2, COL.gold);
    const L = X.labels;
    // 벌려도 따라가는 이름표
    f.tags(metal, [[L.metal, 0, 0.36, 0.02]]);
    f.tags(oxide, [[L.oxide, 0, 0, 0.27]]);
    f.label(L.semi, MX, 0.22, 0.27);
    f.label(L.yearly, 0.5, 0.06, 0.26);
    f.label(L.two, 1.15, 0.06, 0.26);
    DEV.report[SMALL.id] = () => ({ years: this.years, ten: this.ten, q: this.q, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const years = p.slider({ label: X.years, min: 0, max: 10, step: 1, value: 0, ends: X.ends, format: (v) => fill(X.unit, { 수: v }), onInput: (v) => this.act(() => this.setYears(v), true) });
    years.input.dataset.k = 'years';
    const A = bar(b, X.bars[0]!);
    const B = bar(b, X.bars[1]!);
    const ask = new Asker(b, 2, (i) => this.stay(() => this.answer(i)));
    const apart = apartFlip(() => this.side(() => (this.apart.on = !this.apart.on)));
    addRow(b, apart.b);
    this.ui = { years, a: A, b: B, ask, apart };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.years = this.open ? 0 : 10;
    this.ten = false;
    this.q = 0;
    this.bad = -1;
    this.apart.on = false;
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.years.set(this.years);
    const last = this.easy ? 0 : 1;
    const q = Math.min(this.q, last);
    u.ask.show(X.asks[q]!, this.q > last ? X.asks[q]!.ok : -1, this.bad);
    u.apart.set(this.apart.on);
  }
  private setYears(v: number): void {
    this.years = v;
    this.sync();
    if (this.done) return;
    if (v === 10) {
      this.ten = true;
      this.res?.set('info', X.ten);
    } else this.res?.set('', '');
  }
  private answer(i: number): void {
    this.bad = -1;
    if (!this.ten) {
      this.res?.set('info', X.early);
      this.sync();
      return;
    }
    const a = X.asks[this.q]!;
    if (i !== a.ok) {
      this.bad = i;
      this.sync();
      this.res?.set('bad', a.why[i]!);
      return;
    }
    this.q++;
    this.sync();
    if (this.q > (this.easy ? 0 : 1)) this.finish(`${a.why[i]!} ${X.ok}`);
    else this.res?.set('info', a.why[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [2, 4, 6, 8, 10].map((v, i) => [0.6 + i * 1.1, () => this.setYears(v)]);
    s.push([8, () => this.answer(1)]);
    if (!this.easy) s.push([10.6, () => this.answer(1)]);
    return s;
  }
  tick(dt: number, _t: number): void {
    this.time += dt;
    this.apart.tick(dt);
    // 처음을 1로 놓은 배수. 막대 높이는 곧은 눈금
    const ya = 2 ** this.years;
    const yb = 2 ** (this.years / 2);
    this.a = dt ? ease(this.a, ya, dt, 5) : ya;
    this.b = dt ? ease(this.b, yb, dt, 5) : yb;
    this.bars.put(0, 0.5, 0.05, 0, 0.26, Math.max(0.004, (H * this.a) / 1024), 0.26, 0xf2a03a);
    this.bars.put(1, 1.15, 0.05, 0, 0.26, Math.max(0.004, (H * this.b) / 1024), 0.26, 0x4a96f0);
    this.bars.show(2);
    // 금속에 신호가 걸린 동안만 산화막 아래로 전류가 이어진다
    const on = Math.sin(this.time * 1.4) > 0 && !this.apart.on;
    this.gate.set(on ? 1 : 0);
    if (on) this.flow += dt * 0.22;
    flowOn(this.dots, 0, 40, this.path, this.flow, on ? 1 : 0);
    this.dots.show(40);
    const u = this.ui;
    if (!u) return;
    u.a.set(ya / 1024, fill(X.times, { 수: Math.round(ya).toLocaleString('ko-KR') }), 'rgba(242,160,58,.85)');
    u.b.set(yb / 1024, fill(X.times, { 수: this.years % 2 ? yb.toFixed(1) : String(yb) }), 'rgba(74,150,240,.85)');
  }
}

export function buildSmaller(f: Frame): Part {
  const l = new SmallerLab(f);
  l.mount({ dist: 2.65, h: 0.9, look: 0.45, lookX: -0.14, side: -0.6, notes: X.notes, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
