// bridge-cable-types 현수교와 사장교 — 두 모형을 나란히 두고, 부품 카드를 「눌려요 / 당겨져요」 칸에 넣으면 그 부품에 힘의 색과 화살표가 켜진다.

import { ease, photoStand, type Part } from '../common';
import { TYPES, UI, fill } from '../data';
import { STAYED, SUSP } from '../force';
import { AskRun, DEV, Lab, Sorter, show, type Frame } from '../kit';
import { X_TYPES as X } from '../labs';
import { COL, box, join, paint } from '../mech';
import { Span, sideL, towerH } from '../spans';
import { Loads } from './beam';

const L = 0.98;
const Y = 0.3;
const AX = [-1.0, 1.0];
const Z = 0.12;

class TypesLab extends Lab {
  private put = X.cards.map(() => false);
  private sel = -1;
  private susp: Span;
  private stayed: Span;
  private lit = [0, 0];
  private loads: Loads[];
  private sorter: Sorter | null = null;
  private asks = new AskRun(X.asks);

  constructor(f: Frame) {
    super(f, TYPES, X);
    const side = sideL(L);
    f.still(
      join([
        paint(box(4.1, 0.02, 1.05, 0, 0.01, 0), COL.grass),
        ...AX.map((x) => paint(box(L * 0.92, 0.004, 1.05, x, 0.022, 0), COL.water)),
        // 앵커리지: 케이블 끝을 묶는 큰 콘크리트 덩이(현수교에만). 땅에 놓여 있다
        ...[-1, 1].map((s) => paint(box(0.16, 0.24, 0.3, AX[0]! + s * (L / 2 + side * 0.9 + 0.03), 0.14, Z), COL.concrete))
      ])
    );
    this.susp = new Span(f.c.M, f.g, [AX[0]!, 0.4, 0], 1.1);
    this.stayed = new Span(f.c.M, f.g, [AX[1]!, 0.4, 0], 1.1);
    this.loads = AX.map(() => new Loads(f.c.M.vc, f.g, 0.62));
    const T = X.labels;
    const h1 = Y + towerH(SUSP, L);
    const h2 = Y + towerH(STAYED, L);
    f.label(T.susp, AX[0]!, h1 + 0.17, Z);
    f.label(T.stay, AX[1]!, h2 + 0.17, Z);
    f.label(T.tower, AX[0]! - L / 2, h1 + 0.06, Z + 0.16);
    f.label(T.cable, AX[0]!, h1 + 0.02, Z + 0.16);
    f.label(T.hanger, AX[0]! + 0.02, 0.2, Z + 0.22);
    f.label(T.anchor, AX[0]! - L / 2 - side * 0.86, 0.08, Z + 0.24);
    f.label(T.tower, AX[1]! + L / 2, h2 + 0.06, Z + 0.16);
    f.label(T.line, AX[1]! - L / 2 + 0.24, h2 + 0.02, Z + 0.16);
    DEV.report[TYPES.id] = () => ({ put: this.put, sel: this.sel, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  private get sorted(): boolean {
    return this.put.every(Boolean);
  }
  protected build(b: HTMLElement): void {
    this.sorter = new Sorter(b, X.cards, X.bins, (i) => this.act(() => ((this.sel = i), this.res?.set('', ''))), (k) => this.act(() => this.drop(k)));
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
  }
  protected reset(): void {
    this.put = X.cards.map(() => false);
    this.sel = -1;
    this.asks.reset();
  }
  protected closed(): void {
    this.sorter = null;
  }
  private drop(k: number): void {
    if (this.sel < 0) return void this.res?.set('info', X.pick);
    const q = X.cards[this.sel]!;
    if (q.bin !== k) return void this.res?.set('bad', q.bin === 0 ? X.wrongTower : X.wrongLine);
    this.put[this.sel] = true;
    this.sel = -1;
    if (this.sorted && !this.showing) this.res?.set('info', X.next);
    else this.res?.set('info', fill(X.right, { 이름: q.name, 힘: X.words[k]! }));
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (r.ok && (this.asks.over || (this.easy && this.asks.i >= X.askEasy))) this.finish(`${r.why} ${X.ok}`);
    else this.res?.set(r.ok ? 'info' : 'bad', r.why);
  }
  protected sync(): void {
    if (!this.sorter) return;
    this.sorter.update(this.easy, this.sel, this.put, !this.showing);
    show(this.sorter.root, !this.sorted || this.showing);
    this.asks.view(this.sorted && !this.showing && !this.done);
  }
  protected demoSteps(): [number, () => void][] {
    const list: [number, () => void][] = [];
    X.cards.forEach((q, i) => list.push([0.6 + i * 2.2, () => (this.sel = i)], [1.4 + i * 2.2, () => this.drop(q.bin)]));
    list.push([12.4, () => this.finish(X.ok)]);
    return list;
  }
  tick(dt: number, t: number): void {
    // 창이 닫혀 있을 때는 늘 켜 두어 지나가며 볼 수 있게, 열려 있을 때는 맞힌 부품만 켠다
    const free = !this.open;
    const ok = (names: number[]): boolean => free || names.every((i) => this.put[i]);
    // 카드 차례: 현수 케이블 · 사장 주탑 · 행어 · 현수 주탑 · 사장 줄
    this.lit = [ok([0, 2, 3]), ok([1, 4])].map((v, i) => ease(this.lit[i]!, v ? 1 : 0, dt, 5));
    const parts = [
      { line: ok([0]), hanger: ok([2]), tower: ok([3]) },
      { line: ok([4]), hanger: true, tower: ok([1]) }
    ];
    [this.susp, this.stayed].forEach((s, i) => {
      const lx = 0.3 * L * Math.sin(t * 0.35 + i);
      const top = s.draw({ shape: i ? STAYED : SUSP, L, y: Y, ground: 0.02, ox: AX[i]!, oz: Z, d: 0.2, w: 0.8, lx, k: 0.7, beads: this.lit[i]! > 0.9, lit: parts[i]! }, t);
      this.loads[i]!.set(1, AX[i]! + lx, top(lx), Z);
    });
  }
}

export function buildTypes(f: Frame): Part {
  const lab = new TypesLab(f);
  photoStand(f.c, f.slot, f.top, { lx: 0, lz: -0.46, y: 1.0, width: 0.72 });
  lab.mount({ dist: 3.95, h: 1.0, look: 0.36, legend: UI.load });
  return { update: (dt, t) => lab.update(dt, t) };
}
