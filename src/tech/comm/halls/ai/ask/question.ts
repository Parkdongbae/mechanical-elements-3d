// ai-question 벽 너머에서 온 답 — 물음 카드를 넣으면 두 창구에서 답 종이가 한 장씩 나온다. 규칙으로 만든 쪽을 맞히면 벽이 양옆으로 밀려 규칙 상자와 책상이 보인다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, Board, btn, ease, el, fitText } from '../common';
import { QUESTION, X_QUESTION as X } from '../data';
import { DEV, Lab, addRow, head, picks, show, type Frame, type Picks } from '../kit';
import { COL, box, coneY, cylX, cylY, paint } from '../mech';

const SIDE = 0.47;

class QuestionLab extends Lab {
  private q = -1;
  private got = [false, false, false];
  /** 답 종이가 나온 정도 · 벽이 열린 정도 */
  private out = 0;
  private wall = 0;
  private wallL: THREE.Mesh;
  private wallR: THREE.Mesh;
  private ruleBox: THREE.Group;
  private desk: THREE.Group;
  private gear: THREE.Mesh;
  private slips: Board[];
  private ask: Board;
  private ui: { cards: Picks; sides: HTMLButtonElement[]; rulesHead: HTMLElement; rules: HTMLElement; lines: HTMLElement[] } | null = null;

  constructor(f: Frame) {
    super(f, QUESTION);
    f.still([
      // 문틀과 레일, 창구 턱
      paint(box(3.0, 0.05, 0.12, 0, 1.24, 0), COL.navy),
      paint(box(3.0, 0.04, 0.12, 0, 0.02, 0), COL.navy),
      ...[-1.47, 1.47].map((x) => paint(box(0.06, 1.26, 0.12, x, 0.63, 0), COL.navy)),
      ...[-SIDE, SIDE].map((x) => paint(box(0.78, 0.04, 0.34, x, 0.12, 0.32), COL.wood)),
      ...[-SIDE, SIDE].flatMap((x) => [-0.34, 0.34].map((d) => paint(box(0.04, 0.12, 0.3, x + d, 0.06, 0.32), COL.woodDark))),
      // 뒤쪽 받침대
      paint(box(1.4, 0.44, 0.36, 0, 0.22, -0.42), 0x8c88b8)
    ]);
    const door = (): THREE.BufferGeometry[] => [
      paint(box(0.92, 1.16, 0.05, 0, 0.62, 0), 0xdcd8f2),
      paint(box(0.62, 0.04, 0.07, 0, 0.6, 0), COL.navy),
      paint(box(0.62, 0.1, 0.056, 0, 0.53, 0), 0x3a376a),
      paint(box(0.8, 0.03, 0.06, 0, 1.08, 0), 0xb9b3e0)
    ];
    this.wallL = f.solid(door(), -SIDE, 0, 0);
    this.wallR = f.solid(door(), SIDE, 0, 0);
    // 규칙 상자: 카드 서랍 셋과 돌아가는 바퀴
    this.ruleBox = new THREE.Group();
    f.g.add(this.ruleBox);
    f.solid(
      [
        paint(box(0.5, 0.4, 0.28, 0, 0.64, 0), COL.violet),
        ...[0, 1, 2].flatMap((i) => [paint(box(0.4, 0.09, 0.02, 0, 0.75 - i * 0.12, 0.145), COL.paper), paint(box(0.06, 0.02, 0.02, 0, 0.75 - i * 0.12, 0.16), COL.brass)])
      ],
      0,
      0,
      0,
      this.ruleBox
    );
    this.gear = f.solid([paint(cylX(0.1, 0.03, 0, 0, 0, 24), COL.brass), ...[0, 1, 2, 3].map((i) => paint(box(0.032, 0.25, 0.04, 0, 0, 0).rotateX((i * Math.PI) / 4), COL.brass))], 0.27, 0.64, 0, this.ruleBox);
    // 글 쓰는 책상: 종이와 연필, 등
    this.desk = new THREE.Group();
    f.g.add(this.desk);
    f.solid(
      [
        paint(box(0.56, 0.03, 0.32, 0, 0.47, 0), COL.wood),
        paint(box(0.24, 0.006, 0.18, -0.06, 0.49, 0.04), COL.paper),
        ...[0, 1, 2].map((i) => paint(box(0.17, 0.004, 0.008, -0.06, 0.495, 0 + i * 0.045), COL.navy)),
        paint(coneY(0.009, 0.009, 0.2, 0, 0, 0, 8).rotateZ(1.0).translate(0.08, 0.545, 0.06), COL.gold),
        paint(cylY(0.05, 0.02, 0.2, 0.495, -0.08, 20), COL.dark),
        paint(cylY(0.009, 0.24, 0.2, 0.61, -0.08, 8), COL.dark),
        paint(coneY(0.03, 0.08, 0.07, 0.17, 0.74, -0.06, 20), COL.teal)
      ],
      0,
      0,
      0,
      this.desk
    );
    const L = X.labels;
    f.tags(this.ruleBox, [[L.box, 0, 0.95, 0.1]]);
    f.tags(this.desk, [[L.desk, 0, 0.95, 0.1]]);
    f.label(L.left, -SIDE, 1.33, 0.08);
    f.label(L.right, SIDE, 1.33, 0.08);
    this.slips = [0, 1].map((i) => {
      const b = new Board(f.g, 512, 256, 0.74, 0.37, [i ? SIDE : -SIDE, 0.34, 0.32], (g, w, h) => {
        g.fillStyle = '#fbf7ea';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#8f88c8';
        g.lineWidth = 8;
        g.strokeRect(4, 4, w - 8, h - 8);
        const c = X.cards[this.q];
        if (c) fitText(g, (i === 0) === c.left ? c.rule : c.human, 30, 24, w - 60, h - 48, { size: 60 });
      });
      b.mesh.rotation.x = -0.25;
      return b;
    });
    this.ask = new Board(f.g, 1024, 160, 1.7, 0.266, [0, 1.52, 0.02], (g, w, h) => {
      g.fillStyle = '#2b2858';
      g.fillRect(0, 0, w, h);
      fitText(g, this.q < 0 ? '?' : X.cards[this.q]!.q, 30, 10, w - 60, h - 20, { size: 72, color: '#f6f4ff' });
    });
    DEV.report[QUESTION.id] = () => ({ q: this.q, got: this.got, out: this.out, wall: this.wall, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel): void {
    const b = p.body;
    head(b, X.head);
    const cards = picks(b, 'card', X.cards.map((c) => c.q), (i) => this.act(() => this.put(i)), '100%');
    const sides = [X.left, X.right].map((t, i) => btn(t, i ? 'right' : 'left', () => this.stay(() => this.guess(i === 0))));
    addRow(b, ...sides);
    const rulesHead = head(b, X.rulesHead);
    const rules = el('ul', 'aih-list plain');
    const lines = X.rules.map((t) => {
      const li = el('li', '', t);
      rules.appendChild(li);
      return li;
    });
    b.appendChild(rules);
    this.ui = { cards, sides, rulesHead, rules, lines };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.q = this.open ? -1 : 0;
    this.got = [false, false, false];
    this.out = this.open ? 0 : 1;
    this.wall = 0;
    this.redraw();
  }
  private redraw(): void {
    this.ask.redraw();
    for (const s of this.slips) s.redraw();
  }
  private get solved(): boolean {
    return this.q >= 0 && this.got[this.q]!;
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.cards.set(this.q, this.got);
    u.sides.forEach((b, i) => {
      b.disabled = this.q < 0;
      b.classList.toggle('mk-btn-primary', this.solved && X.cards[this.q]!.left === (i === 0));
    });
    const seen = this.easy || this.solved;
    show(u.rulesHead, seen);
    show(u.rules, seen);
    u.lines.forEach((l, i) => (l.className = this.solved && X.cards[this.q]!.by === i ? 'lit' : ''));
  }
  protected busy(): boolean {
    return this.q >= 0 && this.out < 1;
  }
  private put(i: number): void {
    if (i === this.q) return void this.res?.set('info', this.got[i] ? X.already : this.out < 1 ? X.wait : X.came);
    this.q = i;
    this.out = this.got[i] ? 1 : 0;
    this.redraw();
    this.res?.set(this.got[i] ? 'info' : '', this.got[i] ? X.already : '');
  }
  private guess(left: boolean): void {
    if (this.q < 0) return void this.res?.set('info', X.first);
    if (this.out < 1) return void this.res?.set('info', X.wait);
    if (this.solved) return void this.res?.set('info', X.already);
    const c = X.cards[this.q]!;
    if (c.left !== left) return void this.res?.set('bad', X.wrong);
    this.got[this.q] = true;
    const say = c.by === 2 ? X.right2 : X.right1;
    if (this.got.every(Boolean)) this.finish(`${say} ${X.ok}`);
    else this.res?.set('info', `${say} ${X.next}`);
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.6, () => this.put(0)],
      [3.6, () => this.guess(true)],
      [8.5, () => undefined]
    ];
  }
  tick(dt: number, t: number): void {
    if (this.q >= 0 && this.out < 1) {
      this.out = Math.min(1, this.out + dt / 1.3);
      if (this.out >= 1 && this.open) this.res?.set('info', X.came);
    }
    this.wall = dt ? ease(this.wall, this.solved ? 1 : 0, dt, 3.5) : this.wall;
    this.wallL.position.x = -SIDE - this.wall * 0.92 * 0.58;
    this.wallR.position.x = SIDE + this.wall * 0.92 * 0.58;
    this.wallR.position.z = this.wallL.position.z = 0;
    const left = X.cards[Math.max(0, this.q)]!.left;
    this.ruleBox.position.set(left ? -0.3 : 0.3, 0, -0.42);
    this.desk.position.set(left ? 0.36 : -0.36, 0, -0.42);
    // 벽이 닫혀 있으면 뒤의 것은 그리지 않는다(이름표가 먼저 보이지 않게)
    this.ruleBox.visible = this.desk.visible = this.wall > 0.35;
    if (this.solved) this.gear.rotation.x = t * 1.5;
    this.slips.forEach((s) => {
      s.mesh.visible = this.q >= 0;
      s.mesh.position.set(s.mesh.position.x, 0.5 - 0.17 * this.out, 0.06 + 0.28 * this.out);
      s.mesh.scale.setScalar(0.25 + 0.75 * this.out);
    });
  }
}

export function buildQuestion(f: Frame): Part {
  const lab = new QuestionLab(f);
  lab.mount({ dist: 2.7, h: 1.0, look: 0.72, notes: X.notes, bubbleY: 2.6 });
  return { update: (dt, t) => lab.update(dt, t) };
}
