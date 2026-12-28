// ai-think 함께 정하는 약속 — 둥근 이야기 탁자. 카드 네 장 가운데 하나를 골라 세 가지 생각 가운데 하나를 고르면, 이어지는 물음 종이가 나온다.
// 정답도 점수도 없고, 고른 생각을 저장하지 않는다. 쉬움과 보통을 나누지 않는다.

import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, Board, ease, fitText } from '../common';
import { THINK, X_THINK as X } from '../data';
import { Asker, DEV, Lab, head, picks, type Frame, type Picks } from '../kit';
import { COL, coneY, cylY, paint } from '../mech';
import { Boxes, RING, Rings } from '../props';

const CARD = (i: number): [number, number] => [-0.72 + i * 0.48, -0.2];
const TRAY = (i: number): [number, number] => [-0.5 + i * 0.5, 0.36];
const TINT = [0xc65a72, 0xcf8a2e, 0x2a9a94, 0x5b54c8];

class ThinkLab extends Lab {
  private at = -1;
  private pick = -1;
  private told = X.cards.map(() => false);
  private rise = 0;
  private lift = 0;
  private cards: Boxes;
  private rings: Rings;
  private paper: Board;
  private face: Board;
  private ui: { cards: Picks; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, THINK);
    f.still([
      paint(cylY(1.12, 0.05, 0, 0.16, 0, 64).scale(1, 1, 0.7), COL.wood),
      paint(cylY(1.14, 0.02, 0, 0.14, 0, 64).scale(1, 1, 0.7), COL.woodDark),
      paint(coneY(0.16, 0.3, 0.13, 0, 0.065, 0, 32), COL.woodDark),
      ...[0, 1, 2].flatMap((i) => [paint(cylY(0.17, 0.02, TRAY(i)[0], 0.195, TRAY(i)[1], 36), COL.cream), paint(cylY(0.13, 0.024, TRAY(i)[0], 0.196, TRAY(i)[1], 36), 0xd8cfe8)]),
      // 둘러앉는 낮은 의자 넷
      ...[[-1.24, 0.5], [1.24, 0.5], [-1.24, -0.5], [1.24, -0.5]].flatMap(([x, z]) => [paint(cylY(0.13, 0.05, x!, 0.13, z!, 24), COL.teal), paint(cylY(0.035, 0.11, x!, 0.055, z!, 12), COL.dark)])
    ]);
    this.cards = new Boxes(f.g, 4, COL.white);
    this.rings = new Rings(f.g, 1);
    this.face = new Board(f.g, 768, 320, 1.3, 0.54, [0, 0.78, -0.5], (g, w, h) => {
      const c = X.cards[this.at];
      g.fillStyle = '#fbf7ea';
      g.fillRect(0, 0, w, h);
      g.fillStyle = c ? `#${TINT[this.at]!.toString(16).padStart(6, '0')}` : '#8f88c8';
      g.fillRect(0, 0, w, 20);
      if (c) fitText(g, c.q, 34, 34, w - 68, h - 50, { size: 64 });
    });
    this.paper = new Board(f.g, 768, 224, 1.0, 0.29, [0, 0.36, 0.1], (g, w, h) => {
      const c = X.cards[this.at];
      g.fillStyle = '#2b2858';
      g.fillRect(0, 0, w, h);
      if (c && this.pick >= 0) fitText(g, c.ask, 30, 16, w - 60, h - 32, { size: 60, color: '#ffe9a8' });
    });
    this.paper.mesh.rotation.x = -0.35;
    X.names.forEach((t, i) => f.label(t, CARD(i)[0], 0.25, CARD(i)[1] + 0.17));
    DEV.report[THINK.id] = () => ({ at: this.at, pick: this.pick, told: this.told, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel): void {
    const b = p.body;
    head(b, X.head);
    this.ui = { cards: picks(b, 'card', X.names, (i) => this.act(() => this.openCard(i), true), '45%'), ask: new Asker(b, 3, (i) => this.stay(() => this.choose(i), true)) };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.at = this.pick = -1;
    this.told = X.cards.map(() => false);
    this.rise = this.lift = 0;
    this.face.redraw();
    this.paper.redraw();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.cards.set(this.at);
    const c = X.cards[this.at];
    u.ask.show(c ? { q: c.q, a: c.a } : null, -1, -1, this.pick);
  }
  private openCard(i: number): void {
    if (i !== this.at) this.lift = 0;
    this.at = i;
    this.pick = -1;
    this.rise = 0;
    this.face.redraw();
    this.paper.redraw();
    const c = X.cards[i]!;
    this.res?.set('info', c.fact ? `${X.open} ${c.fact}` : X.open);
  }
  private choose(i: number): void {
    const c = X.cards[this.at];
    if (!c) return void this.res?.set('info', X.first);
    if (this.pick < 0) this.rise = 0;
    this.pick = i;
    this.told[this.at] = true;
    this.paper.redraw();
    const say = X.chose(c.a[i]!, c.ask);
    if (this.told.filter(Boolean).length >= 2 && !this.done) this.finish(`${say} ${X.ok}`);
    else this.res?.set('info', `${say} ${X.free}`);
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.6, () => this.openCard(2)],
      [4, () => this.choose(0)],
      [8, () => this.choose(2)],
      [11.5, () => undefined]
    ];
  }
  tick(dt: number, _t: number): void {
    this.rise = dt ? ease(this.rise, this.pick >= 0 ? 1 : 0, dt, 5) : 0;
    this.lift = dt ? ease(this.lift, this.at >= 0 ? 1 : 0, dt, 5) : 0;
    for (let i = 0; i < 4; i++) {
      const [x, z] = CARD(i);
      this.cards.put(i, x, 0.186 + (i === this.at ? 0.05 * this.lift : 0), z, 0.26, 0.012, 0.18, TINT[i]);
    }
    this.face.mesh.visible = this.at >= 0;
    this.face.mesh.scale.setScalar(0.2 + 0.8 * this.lift);
    this.paper.mesh.visible = this.pick >= 0;
    this.paper.mesh.position.y = 0.24 + this.rise * 0.14;
    if (this.pick >= 0) this.rings.put(0, TRAY(this.pick)[0], 0.21, TRAY(this.pick)[1], 0.16, RING.pick);
    else this.rings.hide(0);
    this.cards.flush();
    this.rings.flush();
  }
}

export function buildThink(f: Frame): Part {
  const lab = new ThinkLab(f);
  lab.mount({ dist: 2.5, h: 1.25, look: 0.42, notes: X.notes, bubbleY: 1.9, oneLevel: true });
  return { update: (dt, t) => lab.update(dt, t) };
}
