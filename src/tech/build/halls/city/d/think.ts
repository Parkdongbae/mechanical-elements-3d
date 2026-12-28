// city-think 생각 카드 — 물음 넷에 내 생각과 가까운 것을 골라 「생각 벽」에 붙인다. 정답이 없으므로 틀렸다는 말도 없다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, el, type Part } from '../common';
import { THINK } from '../data';
import { DEV, Lab, blinkOnly, picks, setText, show, type Frame, type Picks, type Step } from '../kit';
import { X_THINK as X } from '../labs';
import { Boxes, COL, box, cylY, join, paint } from '../mech';

const NOTE = [0xf6e3a1, 0xcfe8d6, 0xe4d8f6, 0xf6d3bb];
const LAMP = new THREE.Color(0xffd46a);
const OFF = new THREE.Color(0x8b8798);
const EX = [0, 1, 0, 2];
const at = (i: number): [number, number] => [(i % 2 ? 1 : -1) * 0.59, i < 2 ? 0.92 : 0.5];

class ThinkLab extends Lab {
  private mine: number[] = [];
  private q = -1;
  private notes: THREE.Mesh[];
  private words: THREE.Mesh[][];
  private lamps: Boxes;
  private ui: { cards: Picks; ask: HTMLElement; text: HTMLElement; opts: HTMLButtonElement[]; names: HTMLElement[]; hints: HTMLElement[] } | null = null;

  constructor(f: Frame) {
    super(f, THINK, X);
    f.still(
      join([
        paint(box(2.46, 1.06, 0.05, 0, 0.7, -0.2), 0x6f6a86),
        paint(box(2.54, 0.05, 0.09, 0, 1.25, -0.2), COL.wood),
        paint(box(2.54, 0.05, 0.09, 0, 0.16, -0.2), COL.wood),
        ...[-1.1, 1.1].flatMap((x) => [paint(box(0.06, 0.16, 0.06, x, 0.08, -0.2), COL.wood), paint(box(0.12, 0.03, 0.5, x, 0.015, -0.16), COL.wood)]),
        // 앞의 물음 상자
        paint(box(0.5, 0.18, 0.24, 0, 0.09, 0.26), COL.woodLight),
        ...[0, 1, 2, 3].map((i) => paint(box(0.1, 0.14, 0.02, -0.165 + i * 0.11, 0.22, 0.24 + (i % 2) * 0.04), NOTE[i]!)),
        paint(cylY(0.03, 0.01, 0, 0.185, 0.33, 12), COL.wood)
      ])
    );
    this.notes = X.cards.map((_, i) => {
      const [x, y] = at(i);
      return f.solid(join([paint(box(1.12, 0.34, 0.012, x, y, -0.166), NOTE[i]!), paint(cylY(0.016, 0.02, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(x, y + 0.14, -0.152), COL.iron)]));
    });
    this.words = X.cards.map((name, i) =>
      X.opts[i]!.map((o) => {
        const [x, y] = at(i);
        return f.tags(f.g, [[name, x, y + 0.06, -0.14], [o, x, y - 0.07, -0.14]], 0.044);
      })
    );
    this.lamps = new Boxes(9, f.c.M.rod, [0, 1.3, -0.15], 1.5);
    f.g.add(this.lamps.mesh);
    f.label(X.wall, 0, 1.42, -0.18);
    DEV.report[THINK.id] = () => ({ mine: this.mine, q: this.q, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, _p: ExpPanel): void {
    const cards = picks(b, 'q', X.cards, -1, (i) => this.act(() => this.openQ(i), true), X.head);
    const ask = el('div');
    const text = el('p', 'cty-tip');
    const row = el('div', 'cty-pick');
    const names: HTMLElement[] = [];
    const hints: HTMLElement[] = [];
    const opts = [0, 1, 2].map((i) => {
      const o = btn('', `ans${i}`, () => this.stay(() => this.choose(i), true), '');
      o.style.flex = '1 1 100%';
      const n = el('span');
      const h = el('small');
      o.append(n, h);
      names.push(n);
      hints.push(h);
      return o;
    });
    row.append(...opts);
    ask.append(text, row);
    b.appendChild(ask);
    this.ui = { cards, ask, text, opts, names, hints };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.mine = this.open ? [-1, -1, -1, -1] : [...EX];
    this.q = -1;
  }
  private get count(): number {
    return this.mine.filter((v) => v >= 0).length;
  }
  private openQ(i: number): void {
    this.q = i;
    if (!this.done) this.res?.set('', '');
  }
  private choose(i: number): void {
    const was = this.mine[this.q]!;
    this.mine[this.q] = i;
    const n = this.count;
    if (n === 4) this.finish(was >= 0 ? `${X.change} ${X.done}` : X.done);
    else this.res?.set('info', was >= 0 ? X.change : n === 2 ? X.lit : X.put);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    const hint = this.easy && !this.showing && !this.done;
    u.cards.buttons.forEach((b, i) => {
      b.className = `${i === this.q ? 'sel ' : ''}${this.mine[i]! >= 0 ? 'good' : ''}`.trim();
      b.setAttribute('aria-pressed', String(i === this.q));
    });
    const open = this.q >= 0;
    const next = this.mine.indexOf(-1);
    blinkOnly(u.cards.buttons, hint && next >= 0 && (!open || this.mine[this.q]! >= 0) ? u.cards.buttons[next]! : null);
    show(u.ask, true);
    setText(u.text, open ? X.qs[this.q]! : X.open);
    u.opts.forEach((b, i) => {
      show(b, open);
      if (!open) return;
      setText(u.names[i]!, X.opts[this.q]![i]!);
      setText(u.hints[i]!, X.hints[this.q]![i]!);
      show(u.hints[i]!, this.easy);
      b.className = this.mine[this.q] === i ? 'sel' : '';
    });
  }
  protected demoSteps(): Step[] {
    return X.cards.flatMap((_, i): Step[] => [
      [0.6 + i * 4, () => this.openQ(i)],
      [2.6 + i * 4, () => this.choose(EX[i]!)]
    ]);
  }
  tick(): void {
    this.notes.forEach((m, i) => (m.visible = this.mine[i]! >= 0));
    this.words.forEach((w, i) => w.forEach((m, k) => (m.visible = this.mine[i] === k)));
    const lit = this.count >= 2;
    this.lamps.begin();
    for (let i = 0; i < 9; i++) this.lamps.put([-1.12 + i * 0.28, 1.21, -0.145], [0.05, 0.03, 0.03], lit ? LAMP : OFF);
    this.lamps.end();
  }
}

export function buildThink(f: Frame): Part {
  const lab = new ThinkLab(f);
  lab.mount({ dist: 2.7, h: 0.85, look: 0.68, notes: [X.note] });
  return { update: (dt, t) => lab.update(dt, t) };
}
