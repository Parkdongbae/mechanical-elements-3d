// new-think 생각 카드 — 상 위의 카드 다섯 장. 뽑은 카드가 서고 뒤의 판에 물음이 뜬다. 정답도 점수도 없다. 까닭을 하나 이상 골라야 「확인」이 된다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT } from '../../../../../musk/kit/text';
import { type Part, Board, btn, ease, el } from '../common';
import { THINK, X_THINK as X, fill } from '../data';
import { DEV, Lab, addRow, blinkOnly, picks, setText, show, type Frame, type Picks } from '../kit';
import { COL, join, pbox } from '../mech';

const CC = [0x3f7fd6, 0x8a5fd2, 0x1f9a94, 0x6a9a34, 0xd0803a];

class ThinkLab extends Lab {
  private card = -1;
  private mine = -1;
  private why = new Set<number>();
  private cards: THREE.Mesh[] = [];
  private up = [0, 0, 0, 0, 0];
  private board: Board;
  private deckP: Picks | null = null;
  private q: HTMLElement | null = null;
  private mineP: Picks | null = null;
  private whyP: Picks | null = null;
  private secs: HTMLElement[] = [];
  private okB: HTMLButtonElement | null = null;

  constructor(f: Frame) {
    super(f, THINK, X);
    f.still(join([pbox(COL.wood, 2.3, 0.05, 1.0, 0, 0.025, 0.05), pbox(COL.dark, 1.72, 0.76, 0.03, 0, 0.62, -0.5), ...[-0.7, 0.7].map((x) => pbox(COL.steelDark, 0.04, 0.3, 0.04, x, 0.15, -0.51))]));
    CC.forEach((c, i) => {
      const m = f.solid(join([pbox(COL.paper, 0.26, 0.012, 0.36, 0, 0.006, -0.18), pbox(c, 0.22, 0.004, 0.32, 0, 0.0135, -0.18), pbox(COL.paper, 0.13, 0.003, 0.13, 0, 0.0165, -0.18)]), -0.76 + i * 0.38, 0.05, 0.42);
      this.cards.push(m);
    });
    this.board = new Board(1024, 432, 1.66, 0.7, (g, w, h) => this.paint(g, w, h));
    this.board.mesh.position.set(0, 0.62, -0.482);
    f.g.add(this.board.mesh);
    DEV.report[THINK.id] = () => ({ 카드: this.card, 생각: this.mine, 까닭: [...this.why].join(''), res: this.res?.kind() });
  }
  private paint(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = '#fbf8f1';
    g.fillRect(0, 0, w, h);
    const i = this.card;
    g.fillStyle = i < 0 ? '#8a8f98' : `#${CC[i]!.toString(16).padStart(6, '0')}`;
    g.fillRect(0, 0, w, 16);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 40px ${FONT}`;
    g.fillText(i < 0 ? X.labels.table : X.deck[i]!, w / 2, 74);
    // 물음을 폭에 맞춰 두세 줄로
    const words = (i < 0 ? THINK.line : X.qs[i]!.q).split(' ');
    g.font = `800 48px ${FONT}`;
    g.fillStyle = '#23262c';
    const lines: string[] = [];
    let cur = '';
    for (const t of words) {
      const next = cur ? `${cur} ${t}` : t;
      if (g.measureText(next).width > w - 110 && cur) {
        lines.push(cur);
        cur = t;
      } else cur = next;
    }
    lines.push(cur);
    lines.forEach((l, k) => g.fillText(l, w / 2, h / 2 + 34 + (k - (lines.length - 1) / 2) * 64));
  }
  protected build(p: ExpPanel): void {
    const sec = (t: string): HTMLElement => {
      const e = el('p', 'mnw-sec', t);
      p.body.appendChild(e);
      this.secs.push(e);
      return e;
    };
    sec(X.card);
    this.deckP = picks(p.body, 'deck', X.deck, -1, (i) => this.act(() => this.draw1(i), true));
    this.q = el('p', 'mnw-sec');
    p.body.appendChild(this.q);
    sec(X.mine);
    this.mineP = picks(p.body, 'mine', ['', '', ''], -1, (i) => this.act(() => this.pickMine(i), true));
    for (const b of this.mineP.buttons) b.style.flex = '1 1 100%';
    sec(X.reason);
    this.whyP = picks(p.body, 'why', ['', '', '', ''], -1, (i) => this.act(() => this.pickWhy(i), true));
    for (const b of this.whyP.buttons) b.style.flex = '1 1 45%';
    this.okB = btn(X.ok, 'ok', () => this.act(() => this.confirm(), true), 'mk-btn mk-btn-primary');
    addRow(p.body, this.okB);
  }
  protected closed(): void {
    this.deckP = this.mineP = this.whyP = null;
    this.q = null;
    this.okB = null;
    this.secs = [];
  }
  protected reset(): void {
    this.card = this.mine = -1;
    this.why.clear();
    this.board.redraw();
    this.draw();
  }
  private draw1(i: number): void {
    this.card = i;
    this.mine = -1;
    this.why.clear();
    this.done = false;
    this.res?.set('', '');
    this.board.redraw();
    this.draw();
  }
  private pickMine(i: number): void {
    if (this.card < 0) return this.res?.set('info', X.noCard);
    this.mine = i;
    this.edit();
  }
  private pickWhy(i: number): void {
    if (this.card < 0) return this.res?.set('info', X.noCard);
    if (this.why.has(i)) this.why.delete(i);
    else this.why.add(i);
    this.edit();
  }
  /** 확인한 뒤에 고르는 것을 바꾸면 다시 확인을 기다린다 */
  private edit(): void {
    this.done = false;
    this.res?.set('', '');
    this.draw();
  }
  private confirm(): void {
    if (this.card < 0) return this.res?.set('info', X.noCard);
    if (this.mine < 0) return this.res?.set('info', X.noMine);
    if (!this.why.size) return this.res?.set('info', X.noReason);
    const q = X.qs[this.card]!;
    this.finish(fill(X.done, { 생각: q.a[this.mine]!, 까닭: [...this.why].sort().map((k) => q.r[k]!).join(', ') }));
    this.draw();
  }
  private draw(): void {
    if (!this.open) return;
    const q = this.card >= 0 ? X.qs[this.card]! : null;
    this.deckP?.set(this.card);
    setText(this.q, q?.q ?? '');
    show(this.q, !!q);
    for (const s of this.secs.slice(1)) show(s, !!q);
    show(this.mineP?.row ?? null, !!q);
    show(this.whyP?.row ?? null, !!q);
    this.mineP?.buttons.forEach((b, i) => setText(b, q?.a[i] ?? ''));
    this.mineP?.set(this.mine);
    this.whyP?.buttons.forEach((b, i) => {
      show(b, !!q && i < q.r.length);
      setText(b, q?.r[i] ?? '');
      b.classList.toggle('sel', this.why.has(i));
      b.setAttribute('aria-pressed', String(this.why.has(i)));
    });
    show(this.okB, !!q);
    this.todo(X.goal[!q ? 0 : this.mine < 0 ? 1 : 2]!);
    blinkOnly([this.okB], !this.done && this.mine >= 0 && this.why.size ? this.okB : null);
  }
  protected demoSteps(): [number, () => void][] {
    return [[0.5, () => this.draw1(1)], [2.4, () => this.pickMine(0)], [3.8, () => this.pickWhy(1)], [4.8, () => this.pickWhy(2)], [6.2, () => this.confirm()]];
  }
  tick(dt: number): void {
    this.cards.forEach((m, i) => {
      this.up[i] = ease(this.up[i]!, i === this.card ? 1 : 0, dt, 6);
      // 앞 모서리를 축으로 일어선다(상에 닿은 채)
      m.rotation.x = this.up[i]! * 1.15;
    });
  }
}

export function buildThink(f: Frame): Part {
  const l = new ThinkLab(f);
  l.mount({ dist: 2.3, h: 0.95, look: 0.42, notes: [], bubbleY: 2.25 });
  return { update: (dt, t) => l.update(dt, t) };
}
