// ai-word 다음 낱말 헤아리기 — 배운 문장 열 개에서 바로 앞 낱말 뒤에 온 낱말을 세어, 막대에서 다음 낱말을 고른다. 셈은 logic.ts 의 nextOf.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, Board, btn, ease, el, fitText } from '../common';
import { WORD, X_WORD as X } from '../data';
import { Asker, DEV, Lab, Todo, head, picks, setText, show, type Frame, type Picks } from '../kit';
import { FIRST, LINES, nextOf, type Next } from '../logic';
import { COL, box, cylX, cylZ, paint } from '../mech';
import { Boxes } from '../props';

const CAR = (i: number): number => -0.36 + i * 0.62;
const BAR = (i: number): number => 0.75 + i * 0.36;
const BARS = [0x2a9a94, 0xe08a4a, 0x5b54c8];

class WordLab extends Lab {
  private words: string[] = [];
  /** 이 문장에 바르게 답했나 */
  private judged = false;
  private badAns = -1;
  /** 두루마리를 펼쳤나(보통은 답을 고른 뒤) */
  private reveal = false;
  private got = [false, false];
  private roll = 0;
  private lift = [0, 0, 0];
  private bars: Boxes;
  private cars: Board[];
  private carG: THREE.Mesh[];
  private scroll: Board;
  private names: Board;
  private sheet: THREE.Mesh;
  private ui: { first: Picks; next: { box: HTMLElement; head: HTMLElement; b: HTMLButtonElement[]; bar: HTMLElement[]; label: HTMLElement[]; note: HTMLElement }; ask: Asker; scroll: HTMLElement[]; closed: HTMLElement; list: HTMLElement; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, WORD);
    f.still([
      // 두루마리 걸이
      ...[-1.62, -0.78].map((x) => paint(box(0.03, 1.3, 0.03, x, 0.65, -0.34), COL.woodDark)),
      paint(cylX(0.035, 0.94, -1.2, 1.28, -0.34, 20), COL.wood),
      // 기찻길
      paint(box(2.1, 0.02, 0.3, 0.26, 0.01, 0.42), 0x8c88b8),
      ...[-0.09, 0.09].map((z) => paint(box(2.1, 0.02, 0.02, 0.26, 0.03, 0.42 + z), COL.steel)),
      // 막대 받침
      paint(box(1.16, 0.62, 0.2, 1.11, 0.31, -0.35), COL.navy),
      ...[0.53, 1.69].map((x) => paint(box(0.02, 1.24, 0.02, x, 0.62, -0.42), COL.steel))
    ]);
    // 기관차
    f.still([paint(box(0.24, 0.16, 0.2, -0.88, 0.16, 0.42), COL.rose), paint(box(0.1, 0.14, 0.2, -0.95, 0.3, 0.42), COL.navy), paint(new THREE.CylinderGeometry(0.03, 0.02, 0.1, 12).translate(-0.82, 0.28, 0.42), COL.dark), ...[-0.95, -0.82].flatMap((x) => [-0.11, 0.11].map((z) => paint(cylZ(0.04, 0.02, x, 0.075, 0.42 + z, 18), COL.black)))]);
    this.carG = [0, 1, 2].map((i) => f.solid([paint(box(0.54, 0.05, 0.22, 0, 0.12, 0), COL.navy), ...[-0.18, 0.18].flatMap((x) => [-0.11, 0.11].map((z) => paint(cylZ(0.04, 0.02, x, 0.075, z, 18), COL.black))), paint(box(0.1, 0.02, 0.03, -0.31, 0.11, 0), COL.steel)], CAR(i), 0, 0.42));
    this.cars = [0, 1, 2].map(
      (i) =>
        new Board(f.g, 384, 192, 0.5, 0.25, [CAR(i), 0.28, 0.45], (g, w, h) => {
          g.fillStyle = this.words[i] ? '#fbf7ea' : '#b7b3d4';
          g.fillRect(0, 0, w, h);
          g.strokeStyle = '#4a43a0';
          g.lineWidth = 8;
          g.strokeRect(4, 4, w - 8, h - 8);
          fitText(g, this.words[i] ?? '?', 14, 10, w - 28, h - 20, { size: 96 });
        })
    );
    this.scroll = new Board(f.g, 640, 860, 0.8, 1.075, [-1.2, 0.72, -0.31], (g, w, h) => {
      g.fillStyle = '#f7ecd0';
      g.fillRect(0, 0, w, h);
      const now = this.words.join(' ');
      LINES.forEach((l, i) => {
        const y = 14 + i * 83;
        if (this.words.length === 3 && l === now) {
          g.fillStyle = '#ffd84a';
          g.fillRect(8, y, w - 16, 78);
        }
        fitText(g, l, 24, y, w - 48, 78, { size: 58, align: 'left', color: '#3a2f1a' });
      });
    });
    this.sheet = f.solid([paint(cylX(0.055, 0.86, 0, 0, 0, 24), COL.cream), paint(cylX(0.02, 0.96, 0, 0, 0, 16), COL.woodDark)], -1.2, 0.2, -0.3);
    this.bars = new Boxes(f.g, 3, COL.white);
    this.names = new Board(f.g, 1024, 200, 1.12, 0.219, [1.11, 0.52, -0.24], (g, w, h) => {
      g.fillStyle = '#1c1a3a';
      g.fillRect(0, 0, w, h);
      this.options().forEach((q, i) => {
        const x = ((BAR(i) - 0.55) / 1.12) * w - 158;
        fitText(g, q.word, x, 6, 316, 92, { size: 72, color: '#ffffff' });
        fitText(g, `${q.pct}퍼센트`, x, 100, 316, 88, { size: 58, color: '#ffe27a' });
      });
    });
    const L = X.labels;
    f.label(L.scroll, -1.2, 1.41, -0.3);
    f.label(L.train, -0.9, 0.06, 0.68);
    f.label(L.bars, 1.11, 1.34, -0.36);
    DEV.report[WORD.id] = () => ({ words: this.words, next: this.options(), judged: this.judged, got: this.got, reveal: this.reveal, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  private options(): Next[] {
    const n = this.words.length;
    return n > 0 && n < 3 ? nextOf(this.words[n - 1]!) : [];
  }
  protected build(p: ExpPanel): void {
    const b = p.body;
    head(b, X.firstHead);
    const first = picks(b, 'first', FIRST, (i) => this.act(() => this.start(i)));
    const nb = el('div');
    b.appendChild(nb);
    const nh = head(nb, '');
    const col = el('div', 'aih-pick');
    nb.appendChild(col);
    const bar: HTMLElement[] = [];
    const label: HTMLElement[] = [];
    const bs = [0, 1, 2].map((i) => {
      const q = btn('', `next${i}`, () => this.act(() => this.pick(i)), '');
      q.style.flex = '1 1 100%';
      const d = el('div', 'aih-bar');
      const fill = el('i');
      fill.style.background = `#${BARS[i]!.toString(16).padStart(6, '0')}99`;
      const t = el('b');
      d.append(fill, t);
      q.appendChild(d);
      col.appendChild(q);
      bar.push(fill);
      label.push(t);
      return q;
    });
    const note = el('p', 'mk-exp-note', X.round);
    nb.appendChild(note);
    const ask = new Asker(b, 2, (i) => this.stay(() => this.judge(i === 0)));
    const todo = new Todo(b, X.todo);
    head(b, X.scrollHead);
    const closed = el('p', 'mk-exp-note', X.closed);
    const list = el('ul', 'aih-list plain');
    const scroll = LINES.map((l) => {
      const li = el('li', '', l);
      list.appendChild(li);
      return li;
    });
    b.append(closed, list);
    this.ui = { first, next: { box: nb, head: nh, b: bs, bar, label, note }, ask, scroll, closed, list, todo };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.words = this.open ? [] : ['저녁에', '하늘이', '맑아요'];
    this.judged = false;
    this.badAns = -1;
    this.reveal = !this.open || this.easy;
    this.got = [false, false];
    this.paint();
  }
  private paint(): void {
    for (const c of this.cars) c.redraw();
    this.scroll.redraw();
    this.names.redraw();
  }
  private get full(): boolean {
    return this.words.length === 3;
  }
  private get inScroll(): boolean {
    return LINES.includes(this.words.join(' '));
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.first.set(FIRST.findIndex((w) => w === this.words[0]));
    const o = this.options();
    show(u.next.box, o.length > 0);
    if (o.length) setText(u.next.head, X.nextHead(this.words[this.words.length - 1]!));
    u.next.b.forEach((b, i) => {
      const q = o[i];
      show(b, !!q);
      if (!q) return;
      setText(u.next.label[i]!, X.bar(q.word, q.n, q.pct));
      u.next.bar[i]!.style.width = `${q.pct}%`;
    });
    show(u.next.note, o.reduce((s, q) => s + q.pct, 0) !== 100);
    u.ask.show(this.full ? X.ask : null, this.judged ? (this.inScroll ? 0 : 1) : -1, this.badAns);
    u.todo.set(...this.got);
    show(u.closed, !this.reveal);
    show(u.list, this.reveal);
    const now = this.full && (this.judged || this.badAns >= 0) ? this.words.join(' ') : '';
    u.scroll.forEach((li, i) => (li.className = LINES[i] === now ? 'lit' : ''));
  }
  private start(i: number): void {
    this.words = [FIRST[i]!];
    this.judged = false;
    this.badAns = -1;
    this.reveal = this.easy;
    this.lift = [0, 0, 0];
    this.paint();
    this.res?.set('info', X.picked(FIRST[i]!));
  }
  private pick(i: number): void {
    const q = this.options()[i];
    if (!q) return void this.res?.set('info', X.start);
    this.words.push(q.word);
    this.lift = [0, 0, 0];
    this.paint();
    this.res?.set('info', this.full ? X.made(this.words.join(' ')) : X.picked(q.word));
  }
  private judge(yes: boolean): void {
    if (!this.full) return void this.res?.set('info', X.start);
    if (this.judged) return void this.res?.set('info', X.judged);
    const real = this.inScroll;
    this.reveal = true;
    if (yes !== real) {
      this.badAns = yes ? 0 : 1;
      return void this.res?.set('bad', real ? X.noSeen : X.noUnseen);
    }
    this.badAns = -1;
    this.judged = true;
    this.got[real ? 0 : 1] = true;
    const say = real ? X.seen : X.unseen;
    if (this.got.every(Boolean)) this.finish(`${say} ${X.ok}`);
    else this.res?.set('info', this.showing ? say : `${say} ${this.got[0] ? X.moreUnseen : X.moreSeen}`);
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.6, () => this.start(2)],
      [3.4, () => this.pick(nextOf('저녁에').findIndex((q) => q.word === '바람이'))],
      [6.2, () => this.pick(0)],
      [9, () => (this.reveal = true)],
      [11.4, () => this.judge(false)],
      [14.5, () => undefined]
    ];
  }
  tick(dt: number, _t: number): void {
    this.roll = dt ? ease(this.roll, this.reveal ? 1 : 0, dt, 4) : this.reveal ? 1 : 0;
    const k = Math.max(0.04, this.roll);
    this.scroll.mesh.scale.y = k;
    this.scroll.mesh.position.y = 1.26 - 0.5375 * k;
    this.sheet.position.y = 1.26 - 1.075 * k;
    this.sheet.rotation.x = this.roll * 14;
    const o = this.options();
    [0, 1, 2].forEach((i) => {
      const h = o[i] ? o[i]!.pct / 100 : 0;
      this.lift[i] = dt ? ease(this.lift[i]!, h, dt, 5) : h;
      this.bars.put(i, BAR(i), 0.62, -0.35, 0.24, this.lift[i]! * 0.62, 0.16, BARS[i]);
    });
    this.names.mesh.visible = o.length > 0;
    this.bars.flush();
    this.carG.forEach((c, i) => {
      const on = this.words.length > i;
      c.position.y = 0;
      this.cars[i]!.mesh.position.y = on ? 0.28 : 0.26;
    });
  }
}

export function buildWord(f: Frame): Part {
  const lab = new WordLab(f);
  lab.mount({ dist: 2.95, h: 1.2, look: 0.6, notes: X.notes, bubbleY: 2.6 });
  return { update: (dt, t) => lab.update(dt, t) };
}
