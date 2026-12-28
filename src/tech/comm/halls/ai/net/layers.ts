// ai-layers 층층이 더하는 신경망 — 첫 판 칸 아홉, 가운데 판 마디 넷, 끝 판 마디 셋. 칸을 켜면 빛이 이음줄을 따라 끝 판으로 흐른다. 셈은 logic.ts 의 net.

import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, Board, btn, el, fitText, table } from '../common';
import { LAYERS, X_LAYERS as X } from '../data';
import { DEV, Lab, Todo, head, picks, type Frame, type Picks } from '../kit';
import { GLYPH, LETTERS, MID, WEIGHT, cellsOf, net } from '../logic';
import { COL, box, cylY, paint, type V3 } from '../mech';
import { Boxes, Dots, Rods } from '../props';

const CELL = (i: number): V3 => [-1.12 + ((i % 3) - 1) * 0.23, 0.72 - (Math.floor(i / 3) - 1) * 0.23, 0];
const NODE = (i: number): V3 => [0, 1.14 - i * 0.28, 0];
const LAST = (i: number): V3 => [1.1, 1.06 - i * 0.34, 0];
/** 앞 층 → 다음 층 이음줄 24개(칸 → 가운데 12, 가운데 → 끝 12) */
const LINKS: { a: V3; b: V3; from: number; to: number; layer: 0 | 1; w: number }[] = [
  ...MID.flatMap((l, m) => l.map((c) => ({ a: CELL(c), b: NODE(m), from: c, to: m, layer: 0 as const, w: 1 }))),
  ...WEIGHT.flatMap((ws, k) => ws.map((w, m) => ({ a: NODE(m), b: LAST(k), from: m, to: k, layer: 1 as const, w })))
];
const same = (a: readonly boolean[], b: readonly boolean[]): boolean => a.every((v, i) => v === b[i]);

class LayersLab extends Lab {
  private on = cellsOf([]);
  /** 마지막에 부른 본보기(−1 없음) */
  private base = -1;
  private drew = [false, false, false];
  private flow = 1;
  private cells: Boxes;
  private nodes: Dots;
  private links: Rods;
  private pulse: Dots;
  private score: Board;
  private ui: { grid: HTMLButtonElement[]; load: Picks; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, LAYERS);
    f.still([
      ...[[-1.12, 0.86], [0, 0.34], [1.1, 0.34]].flatMap(([x, w]) => [paint(box(w!, 0.03, 0.34, x!, 0.015, 0), COL.navy), ...[-1, 1].map((s) => paint(box(0.03, 1.36, 0.03, x! + s * (w! / 2), 0.68, -0.05), COL.brass)), paint(box(w! + 0.03, 0.03, 0.03, x!, 1.36, -0.05), COL.brass)]),
      paint(box(2.6, 0.012, 0.06, 0, 0.012, 0), COL.brass),
      paint(cylY(0.05, 0.02, -1.12, 0.03, 0.1, 20), COL.brass)
    ]);
    // 세 판의 옅은 바탕(뒤)
    f.still([paint(box(0.84, 1.3, 0.012, -1.12, 0.7, -0.06), 0x37336c), paint(box(0.32, 1.3, 0.012, 0, 0.7, -0.06), 0x37336c), paint(box(0.32, 1.3, 0.012, 1.1, 0.7, -0.06), 0x37336c)]);
    this.links = new Rods(f.g, LINKS.length, 0x8d96a4);
    this.cells = new Boxes(f.g, 9, 0x6b7480, true);
    this.nodes = new Dots(f.g, 7, 0.062, 0x6b7480, true, 22);
    this.pulse = new Dots(f.g, LINKS.length, 0.022, 0xffd84a, true, 10);
    this.score = new Board(f.g, 288, 640, 0.36, 0.8, [1.46, 0.72, 0], (g, w, h) => {
      const n = net(this.on);
      g.fillStyle = '#1c1a3a';
      g.fillRect(0, 0, w, h);
      LETTERS.forEach((t, i) => {
        const y = (i * h) / 3;
        if (i === n.best) {
          g.fillStyle = '#6a5a10';
          g.fillRect(0, y, w, h / 3);
        }
        const v = n.score[i]! + 0;
        fitText(g, `${t} ${v < 0 ? `−${-v}` : v}`, 10, y + 10, w - 20, h / 3 - 20, { size: 110, color: i === n.best ? '#ffe27a' : '#ffffff' });
      });
    });
    const L = X.labels;
    f.label(L.first, -1.12, 1.47, 0);
    f.label(L.mid, 0, 1.47, 0);
    f.label(L.last, 1.16, 1.47, 0);
    X.mids.forEach((t, i) => f.label(t, 0.02, NODE(i)[1] - 0.115, 0.07));
    f.label(L.plus, 0.55, 0.2, 0.1);
    f.label(L.minus, 0.55, 0.09, 0.1);
    DEV.report[LAYERS.id] = () => ({ on: this.on.map((v, i) => (v ? i + 1 : 0)).filter(Boolean), net: net(this.on), base: this.base, drew: this.drew, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel): void {
    const b = p.body;
    const g = el('div', 'aih-grid');
    const grid = this.on.map((_, i) => {
      const c = btn(String(i + 1), `cell${i + 1}`, () => this.act(() => this.flip(i)), '');
      g.appendChild(c);
      return c;
    });
    b.appendChild(g);
    head(b, X.loadHead);
    const load = picks(b, 'load', [...LETTERS, X.clear], (i) => this.act(() => this.load(i)), '20%');
    const todo = new Todo(b, [...X.todo, X.todoN]);
    this.ui = { grid, load, todo };
  }
  protected override extra(p: ExpPanel): void {
    table(p.body, X.tableHead, X.table);
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.on = cellsOf(this.open ? [] : GLYPH[0]!);
    this.base = -1;
    this.drew = [false, false, false];
    this.flow = 1;
    this.score.redraw();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.grid.forEach((b, i) => {
      b.className = this.on[i] ? 'on' : '';
      b.setAttribute('aria-pressed', String(this.on[i]));
    });
    u.load.set(-1);
    for (const i of [0, 1, 2]) u.todo.only(i, this.easy);
    u.todo.only(3, !this.easy);
    u.todo.set(...this.drew, this.done && !this.easy);
  }
  protected busy(): boolean {
    return this.flow < 1;
  }
  private changed(): void {
    this.flow = 0;
    this.score.redraw();
  }
  private load(i: number): void {
    if (i > 2) {
      this.on = cellsOf([]);
      this.base = -1;
      this.changed();
      return void this.res?.set('info', X.start);
    }
    this.on = cellsOf(GLYPH[i]!);
    this.base = i;
    this.changed();
    this.res?.set('info', this.showing ? X.shown(LETTERS[i]!) : `${X.shown(LETTERS[i]!)} ${this.easy ? X.shownE : X.shownN}`);
  }
  private flip(i: number): void {
    const was = net(this.on).score;
    this.on = this.on.map((v, k) => (k === i ? !v : v));
    this.changed();
    const n = net(this.on);
    const say = this.explain(i, was, n);
    if (this.easy) {
      if (!this.on.some(Boolean)) this.base = -1; // 손으로 모두 끈 것도 「모두 끄기」와 같다
      const k = GLYPH.findIndex((g) => same(this.on, cellsOf(g)));
      // 본보기를 부른 뒤 모두 끄지 않고 한 칸만 껐다 켠 것은 직접 그린 것으로 세지 않는다
      if (k >= 0 && this.base < 0) {
        this.drew[k] = true;
        if (this.drew.every(Boolean)) return this.finish(`${X.drew(LETTERS[k]!)} ${X.okE}`);
        return void this.res?.set('info', X.drew(LETTERS[k]!));
      }
      return void this.res?.set('info', k >= 0 ? `${say} ${X.shownE}` : say);
    }
    if (this.base < 0) return void this.res?.set('info', say);
    const gone = GLYPH[this.base]!.filter((c) => !this.on[c]);
    const extra = this.on.filter((v, c) => v && !GLYPH[this.base]!.includes(c)).length;
    if (!gone.length && !extra) return void this.res?.set('info', X.shown(LETTERS[this.base]!));
    if (gone.length === 1 && !extra) {
      if (n.best >= 0 && n.best !== this.base) return this.finish(`${say} ${X.okN}`);
      return void this.res?.set('info', n.best < 0 ? say : X.same);
    }
    if (gone.length + extra > 1) return void this.res?.set('info', X.tooMany);
    this.res?.set('info', say);
  }
  private explain(i: number, was: readonly number[], n: ReturnType<typeof net>): string {
    const off = (list: readonly number[]): boolean => same(this.on, cellsOf(GLYPH[2]!.filter((c) => !list.includes(c))));
    if (this.on.every(Boolean)) return X.all;
    if (i === 4 && was.every((v, k) => v === n.score[k])) return X.none;
    if (off([2])) return X.three;
    if (off([6])) return X.seven;
    if (n.mid.every((v) => !v)) return this.on.some(Boolean) ? `${X.zero} ${X.tie}` : X.start;
    return n.best < 0 ? X.tie : X.right(LETTERS[n.best]!);
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.6, () => this.load(2)],
      [
        4.6,
        () => {
          this.on = cellsOf(GLYPH[2]!.filter((c) => c !== 2));
          this.changed();
          this.res?.set('info', X.three);
        }
      ],
      [8.6, () => undefined]
    ];
  }
  tick(dt: number, _t: number): void {
    if (this.flow < 1) this.flow = Math.min(1, this.flow + dt / 1.3);
    const n = net(this.on);
    const k0 = Math.min(1, this.flow * 2);
    const k1 = Math.max(0, this.flow * 2 - 1);
    this.on.forEach((v, i) => {
      const [x, y] = CELL(i);
      this.cells.put(i, x, y - 0.1, 0, 0.2, 0.2, 0.03, v ? 0xffd84a : 0x59607a);
    });
    MID.forEach((_, i) => this.nodes.put(i, ...NODE(i), 1, n.mid[i] && k0 >= 1 ? 0xffd84a : 0x59607a));
    LETTERS.forEach((_, i) => this.nodes.put(4 + i, ...LAST(i), i === n.best && k1 >= 1 ? 1.35 : 1, i === n.best && k1 >= 1 ? 0xffd84a : 0x59607a));
    LINKS.forEach((q, i) => {
      const on = q.layer ? !!n.mid[q.from] : !!this.on[q.from];
      const plus = q.w > 0;
      const color = q.layer ? (on ? (plus ? 0x3cc864 : 0xf0503a) : plus ? 0x3f7a58 : 0x8a4a48) : on ? 0xffd84a : 0x59607a;
      this.links.put(i, q.a, q.b, on ? 0.0095 : 0.005, color);
      const k = q.layer ? k1 : k0;
      if (on && k > 0 && k < 1) this.pulse.put(i, q.a[0] + (q.b[0] - q.a[0]) * k, q.a[1] + (q.b[1] - q.a[1]) * k, 0.02);
      else this.pulse.hide(i);
    });
    for (const h of [this.cells, this.nodes, this.links, this.pulse]) h.flush();
  }
}

export function buildLayers(f: Frame): Part {
  const lab = new LayersLab(f);
  lab.mount({ dist: 3.1, h: 1.0, look: 0.72, lookX: 0.05, notes: X.notes, bubbleY: 2.6 });
  return { update: (dt, t) => lab.update(dt, t) };
}
