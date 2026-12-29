// ai-picture 잡음을 걷어 그린 그림 — 8×8 구슬판. 설명 카드를 꽂고 손잡이를 돌리면 잡음 구슬이 여덟 개씩 제 색으로 돌아간다(32 → 0). 셈은 logic.ts 의 beads.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, Board, btn, ease, fitText } from '../common';
import { PICTURE, X_PICTURE as X } from '../data';
import { Asker, DEV, Lab, addRow, head, picks, show, type Frame, type Picks } from '../kit';
import { SIDE, beads, noiseLeft } from '../logic';
import { COL, box, cylZ, paint } from '../mech';
import { Dots } from '../props';

const S = 0.128;
const BX = -0.22;
/** 그림마다 켜진 구슬 · 바탕 구슬 색 */
const INK = [
  [0xe0603a, 0xbfe0f4],
  [0xf6f2e2, 0x2f7fc4]
] as const;

class PictureLab extends Lab {
  private card = -1;
  private step = 0;
  /** 그림마다 알아본 단계(0 = 아직) */
  private when = [0, 0];
  private made = [false, false];
  private turnK = 0;
  private flip: number[] = Array.from({ length: SIDE * SIDE }, () => 1);
  private was: boolean[] = [];
  private beads: Dots;
  private knob: THREE.Mesh;
  private slip: Board;
  private ui: { cards: Picks; now: HTMLButtonElement; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, PICTURE);
    const w = SIDE * S + 0.12;
    f.still([
      paint(box(w, w, 0.05, BX, 0.62, -0.05), COL.navy),
      ...[-1, 1].flatMap((s) => [paint(box(0.05, w + 0.1, 0.08, BX + s * (w / 2 + 0.025), 0.62, -0.05), COL.wood), paint(box(w + 0.1, 0.05, 0.08, BX, 0.62 + s * (w / 2 + 0.025), -0.05), COL.wood)]),
      ...[-0.4, 0.4].map((x) => paint(box(0.06, 0.04, 0.4, BX + x, 0.02, 0), COL.woodDark)),
      // 손잡이 기둥과 카드 꽂이
      paint(box(0.42, 0.62, 0.16, 0.84, 0.31, 0), COL.violet),
      paint(cylZ(0.17, 0.02, 0.84, 0.4, 0.085, 40), COL.cream),
      ...[0, 1, 2, 3, 4].map((i) => paint(box(0.012, 0.045, 0.01, 0, 0.145, 0).rotateZ(1.1 - i * 0.55).translate(0.84, 0.4, 0.1), COL.dark)),
      paint(box(0.46, 0.04, 0.12, 0.84, 0.7, 0), COL.brass)
    ]);
    this.beads = new Dots(f.g, SIDE * SIDE, 0.054, 0xffffff, false, 16);
    this.knob = f.solid([paint(cylZ(0.08, 0.06, 0, 0, 0.03, 28), COL.rose), paint(box(0.02, 0.12, 0.02, 0, 0.05, 0.065), COL.white)], 0.84, 0.4, 0.1);
    this.slip = new Board(f.g, 384, 224, 0.42, 0.245, [0.84, 0.86, 0.03], (g, gw, gh) => {
      g.fillStyle = '#fbf7ea';
      g.fillRect(0, 0, gw, gh);
      g.strokeStyle = '#c65a72';
      g.lineWidth = 10;
      g.strokeRect(5, 5, gw - 10, gh - 10);
      fitText(g, X.tag, 16, 16, gw - 32, 60, { size: 40, color: '#8a5a68' });
      fitText(g, this.card < 0 ? '' : X.cards[this.card]!, 16, 76, gw - 32, 130, { size: 100 });
    });
    const L = X.labels;
    f.label(L.board, BX, 1.31, -0.03);
    f.label(L.knob, 0.84, 0.13, 0.1);
    f.label(L.slot, 0.84, 1.08, 0.05);
    DEV.report[PICTURE.id] = () => ({ card: this.card, step: this.step, left: this.card < 0 ? null : noiseLeft(this.card, this.step), when: this.when, made: this.made, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel): void {
    const b = p.body;
    head(b, X.head);
    const cards = picks(b, 'card', X.cards, (i) => this.act(() => this.slot(i)), '45%');
    addRow(b, btn(X.less, 'less', () => this.act(() => this.turnKnob(1)), 'mk-btn mk-btn-primary'), btn(X.more, 'more', () => this.act(() => this.turnKnob(-1))));
    const now = btn(X.now, 'now', () => this.act(() => this.saw()));
    addRow(b, now);
    this.ui = { cards, now, ask: new Asker(b, 4, (i) => this.stay(() => this.answer(i + 1))) };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.card = this.open ? -1 : 1;
    this.step = this.open ? 0 : 4;
    this.when = [0, 0];
    this.made = [false, false];
    this.slip.redraw();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.cards.set(this.card, this.made);
    show(u.now, !this.easy);
    const at = this.card < 0 ? 0 : this.when[this.card]!;
    u.ask.show(this.easy && this.card >= 0 && (this.step === 4 || at > 0) ? X.ask : null, -1, -1, at - 1);
  }
  private slot(i: number): void {
    this.card = i;
    this.step = 0;
    this.slip.redraw();
    this.res?.set('info', X.slot(X.cards[i]!));
  }
  private turnKnob(d: number): void {
    if (this.card < 0) return void this.res?.set('info', X.first);
    const s = this.step + d;
    if (s > 4) return void this.res?.set('info', this.waiting() || X.end);
    if (s < 0) return void this.res?.set('info', X.begin);
    this.step = s;
    if (s === 4) return this.full();
    this.res?.set('info', this.easy ? X.step(s, noiseLeft(this.card, s)) : d > 0 ? X.stepN : X.stepB);
  }
  /** 다 걷었는데 아직 알아본 때를 고르지 않았으면 할 일 */
  private waiting(): string {
    return this.showing || this.when[this.card] ? '' : this.easy ? X.clear : X.clearN;
  }
  private full(): void {
    const wait = this.waiting();
    if (wait || this.showing) return void this.res?.set('info', wait || X.end);
    this.complete();
  }
  private complete(): void {
    this.made[this.card] = true;
    if (this.made.every(Boolean)) this.finish(X.ok);
    else this.res?.set('info', `${X.each} ${X.other}`);
  }
  private answer(n: number): void {
    this.when[this.card] = n;
    if (this.step === 4 || this.made[this.card]) this.complete();
  }
  private saw(): void {
    if (this.card < 0) return void this.res?.set('info', X.first);
    if (this.step === 0) return void this.res?.set('info', X.zero);
    this.when[this.card] = this.step;
    if (this.step === 4) this.complete();
    else this.res?.set('info', X.noted);
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [[0.6, () => this.slot(1)]];
    [1, 1, 1, 1, -1, -1, 1, 1].forEach((d, i) => s.push([2.6 + i * 1.7, () => this.turnKnob(d)]));
    s.push([2.6 + 8 * 1.7, () => undefined]);
    return s;
  }
  tick(dt: number, _t: number): void {
    this.turnK = dt ? ease(this.turnK, this.step, dt, 7) : this.step;
    this.knob.rotation.z = 1.1 - this.turnK * 0.55;
    this.slip.mesh.visible = this.card >= 0;
    const now = this.card < 0 ? null : beads(this.card, this.step);
    for (let i = 0; i < SIDE * SIDE; i++) {
      const v = now ? now[i]! : false;
      if (this.was[i] !== v) {
        this.was[i] = v;
        this.flip[i] = 0;
      }
      this.flip[i] = Math.min(1, this.flip[i]! + (dt ? dt / 0.45 : 1));
      const sx = Math.abs(Math.cos(this.flip[i]! * Math.PI)) * 0.8 + 0.2; // 뒤집히는 동안 납작해졌다 돌아온다
      const x = BX + ((i % SIDE) - (SIDE - 1) / 2) * S;
      const y = 0.62 - (Math.floor(i / SIDE) - (SIDE - 1) / 2) * S;
      this.beads.at(i, sx, 1, 1, x, y, 0, now ? INK[this.card]![v ? 0 : 1] : 0xa9a6c0);
    }
    this.beads.flush();
  }
}

export function buildPicture(f: Frame): Part {
  const lab = new PictureLab(f);
  lab.mount({ dist: 2.45, h: 0.85, look: 0.64, lookX: 0.1, notes: X.notes, bubbleY: 2.45 });
  return { update: (dt, t) => lab.update(dt, t) };
}
