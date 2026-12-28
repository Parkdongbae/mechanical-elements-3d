// ai-perceptron 왼쪽일까 오른쪽일까 — 표시가 한 칸에만 있는 카드를 넣으면 그 칸에만 빛이 흐르고, 바늘이 그 칸의 손잡이 값을 가리킨다.
// 틀리거나 못 가리면 그 손잡이만 1 고친다. 세 바퀴째에 여섯 장을 모두 맞힌다(logic.ts 의 TURN · fits).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, Board, btn, ease, el, fitText } from '../common';
import { PERCEPTRON, X_PERC as X } from '../data';
import { DEV, Lab, addRow, setText, show, type Frame } from '../kit';
import { TURN, fits, isLeft } from '../logic';
import { COL, box, coneY, cylZ, paint } from '../mech';
import { Boxes, Dots, Rods } from '../props';

const CX = (i: number): number => -0.75 + i * 0.3;
const sign = (v: number): string => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');

class PercLab extends Lab {
  private w = [0, 0, 0, 0, 0, 0];
  /** 지금까지 마친 카드 수(18 이면 세 바퀴) */
  private i = 0;
  /** 카드를 넣고 아직 고치지 않았나 */
  private hold = false;
  /** 마지막에 넣은 칸(−1 없음) */
  private cell = -1;
  private stats: { fixes: number; right: number }[] = [];
  private auto = 0;
  private flow = 1;
  private needle = 0;
  private knobs: THREE.Mesh[];
  private dial: THREE.Mesh;
  private cells: Boxes;
  private wires: Rods;
  private lamps: Dots;
  private card: Board;
  private nums: Board;
  private ui: { put: HTMLButtonElement; fix: HTMLButtonElement; up: HTMLButtonElement; down: HTMLButtonElement; quick: HTMLButtonElement; rows: HTMLElement[] } | null = null;

  constructor(f: Frame) {
    super(f, PERCEPTRON);
    f.still([
      paint(box(2.3, 1.5, 0.08, 0, 0.79, -0.3), COL.navy),
      paint(box(2.36, 0.05, 0.12, 0, 1.55, -0.3), COL.brass),
      paint(box(2.36, 0.05, 0.3, 0, 0.025, -0.24), COL.brass),
      ...[0, 1, 2, 3, 4, 5].flatMap((i) => [paint(box(0.24, 0.24, 0.02, CX(i), 0.3, -0.255), COL.dark), paint(cylZ(0.105, 0.012, CX(i), 0.72, -0.255, 28), COL.steel)]),
      // 바늘 판
      paint(cylZ(0.24, 0.02, 0, 1.18, -0.255, 48), COL.cream),
      ...[-3, -2, -1, 0, 1, 2, 3].map((v) => paint(box(0.012, 0.05, 0.01, 0, 0.2, 0).rotateZ((v * Math.PI) / 7).translate(0, 1.18, -0.24), Math.abs(v) >= 2 ? COL.red : COL.dark)),
      ...[-0.8, 0.8].map((x) => paint(cylZ(0.13, 0.03, x, 1.18, -0.25, 32), COL.dark)),
      // 카드 꽂는 턱
      paint(box(1.1, 0.03, 0.26, 0, 0.015, 0.34), COL.brass)
    ]);
    this.cells = new Boxes(f.g, 6, 0x59626d, true);
    this.wires = new Rods(f.g, 6, 0x59626d);
    this.lamps = new Dots(f.g, 2, 0.1, 0x59626d, true, 24);
    this.knobs = [0, 1, 2, 3, 4, 5].map((i) => f.solid([paint(cylZ(0.08, 0.06, 0, 0, 0.03, 28), i < 3 ? COL.cup : COL.plate), paint(box(0.018, 0.07, 0.012, 0, 0.04, 0.065), COL.white)], CX(i), 0.72, -0.25));
    this.dial = f.solid([paint(coneY(0.004, 0.018, 0.2, 0, 0.1, 0, 10), COL.red), paint(cylZ(0.03, 0.03, 0, 0, 0, 20), COL.dark)], 0, 1.18, -0.225);
    this.card = new Board(f.g, 768, 192, 1.0, 0.25, [0, 0.13, 0.34], (g, w, h) => {
      g.fillStyle = '#fbf7ea';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#6a63b8';
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
      for (let i = 0; i < 6; i++) {
        g.strokeStyle = '#b9b3dc';
        g.lineWidth = 5;
        g.strokeRect(24 + i * 121, 44, 114, 104);
        if (i === this.cell) {
          g.fillStyle = '#26224e';
          g.fillRect(24 + i * 121, 44, 114, 104);
        }
      }
    });
    this.card.mesh.rotation.x = -0.75;
    this.nums = new Board(f.g, 1024, 80, 1.8, 0.14, [0, 0.54, -0.25], (g, w, h) => {
      g.fillStyle = '#1c1a3a';
      g.fillRect(0, 0, w, h);
      this.w.forEach((v, i) => fitText(g, sign(v), (i + 0.5) * (w / 6) - 60, 2, 120, h - 4, { size: 66, color: i === this.cell ? '#ffd84a' : '#ffffff' }));
    });
    const L = X.labels;
    f.label(L.cells, -1.0, 0.1, -0.05);
    f.label(L.knobs, -0.95, 0.89, -0.2);
    f.label(L.dial, 0, 1.47, -0.2);
    f.label(L.left, -0.8, 1.38, -0.2);
    f.label(L.right, 0.8, 1.38, -0.2);
    DEV.report[PERCEPTRON.id] = () => ({ w: this.w, i: this.i, hold: this.hold, stats: this.stats, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel): void {
    const b = p.body;
    const put = btn(X.put, 'put', () => this.act(() => this.put()), 'mk-btn mk-btn-primary');
    const fix = btn(X.fix, 'fix', () => this.stay(() => this.fix(0)));
    const up = btn(X.up, 'up', () => this.stay(() => this.fix(1)));
    const down = btn(X.down, 'down', () => this.stay(() => this.fix(-1)));
    const quick = btn(X.quick, 'quick', () => this.act(() => this.fast()));
    addRow(b, put, fix, up, down);
    addRow(b, quick);
    const ul = el('ul', 'aih-list');
    const rows = X.rounds.map((t) => {
      const li = el('li', '', t);
      ul.appendChild(li);
      return li;
    });
    b.appendChild(ul);
    this.ui = { put, fix, up, down, quick, rows };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.w = this.open ? [0, 0, 0, 0, 0, 0] : [2, 2, 2, -2, -2, -2];
    this.i = 0;
    this.hold = false;
    this.cell = this.open ? -1 : 1;
    this.stats = [];
    this.auto = 0;
    this.flow = 1;
    this.card.redraw();
    this.nums.redraw();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    show(u.fix, this.easy);
    show(u.up, !this.easy);
    show(u.down, !this.easy);
    const blink = !this.showing && !this.done && !this.auto;
    u.put.classList.toggle('aih-blink', blink && !this.hold && this.easy);
    u.fix.classList.toggle('aih-blink', blink && this.hold);
    u.rows.forEach((r, k) => {
      const s = this.stats[k];
      setText(r, s ? `${X.rounds[k]!} — ${X.round(s.fixes, s.right)}` : X.rounds[k]!);
      r.className = this.i >= (k + 1) * 6 ? 'on' : '';
    });
  }
  protected busy(): boolean {
    return this.auto > 0 || this.flow < 1;
  }
  /** 다음 카드를 넣는다 */
  private put(): void {
    if (this.auto) return void this.res?.set('info', X.busy);
    if (this.hold) return void this.res?.set('info', X.fixFirst);
    this.drop();
  }
  private drop(): void {
    if (this.i >= 18) return;
    const s = (this.stats[Math.floor(this.i / 6)] ??= { fixes: 0, right: 0 });
    this.cell = TURN[this.i % 6]!;
    this.flow = 0;
    this.card.redraw();
    this.nums.redraw();
    const v = this.w[this.cell]!;
    const name = isLeft(this.cell) ? X.leftCard : X.rightCard;
    if (fits(this.cell, v)) {
      s.right++;
      this.next(X.good(name));
    } else {
      this.hold = true;
      this.res?.set('info', X.none(name, sign(v)));
    }
  }
  private next(say: string): void {
    this.i++;
    if (this.i >= 18) this.finish(`${say} ${X.ok}`);
    else this.res?.set('info', this.i % 6 ? say : `${say} ${X.end(X.rounds[this.i / 6 - 1]!)}`);
  }
  /** dir: 0 = 맞는 쪽으로 저절로, 1 올리기, −1 내리기 */
  private fix(dir: number): void {
    if (this.auto) return void this.res?.set('info', X.busy);
    if (!this.hold) return void this.res?.set('info', X.noFix);
    const right = isLeft(this.cell) ? 1 : -1;
    if (dir && dir !== right) return void this.res?.set('bad', right > 0 ? X.wrongUp : X.wrongDown);
    this.w[this.cell]! += right;
    this.hold = false;
    this.stats[Math.floor(this.i / 6)]!.fixes++;
    this.nums.redraw();
    this.next((right > 0 ? X.up1 : X.down1)(sign(this.w[this.cell]!)).replace(/ 다음 카드를 넣어요\.$/, this.i % 6 === 5 ? '' : ' 다음 카드를 넣어요.'));
  }
  private fast(): void {
    if (this.auto) return void this.res?.set('info', X.busy);
    if (this.hold) return void this.res?.set('info', X.fixFirst);
    if (this.i < 6) return void this.res?.set('info', X.quickEarly);
    this.auto = 0.01;
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.6, () => this.put()],
      [3.0, () => this.fix(0)],
      [5.4, () => this.put()],
      [7.8, () => this.fix(0)],
      [10, () => (this.auto = 0.01)],
      [10.1, () => undefined]
    ];
  }
  tick(dt: number, _t: number): void {
    if (this.flow < 1) this.flow = Math.min(1, this.flow + dt / 0.5);
    if (this.auto) {
      this.auto += dt;
      if (this.auto > (this.showing ? 0.55 : 0.75)) {
        this.auto = 0.01;
        if (this.hold) {
          this.auto = 0;
          this.fix(0);
          this.auto = 0.01;
        } else this.drop();
        // 시범은 세 바퀴를 끝까지, 직접 할 때는 한 바퀴만
        if (!this.hold && (this.i >= 18 || (this.i % 6 === 0 && !this.showing))) this.auto = 0;
      }
    }
    const v = this.cell >= 0 ? this.w[this.cell]! : 0;
    const lit = this.cell >= 0 && this.flow >= 1;
    this.needle = dt ? ease(this.needle, lit ? v : 0, dt, 8) : lit ? v : 0;
    this.dial.rotation.z = (this.needle * Math.PI) / 7; // 왼쪽(+)으로 기울면 왼쪽 등
    this.lamps.put(0, -0.8, 1.18, -0.2, 1, lit && v >= 2 ? 0xffd84a : 0x59626d);
    this.lamps.put(1, 0.8, 1.18, -0.2, 1, lit && v <= -2 ? 0xffd84a : 0x59626d);
    for (let i = 0; i < 6; i++) {
      const on = i === this.cell;
      this.cells.put(i, CX(i), 0.21, -0.24, 0.18, 0.18, 0.02, on ? 0xffd84a : 0x6b7480);
      this.wires.put(i, [CX(i), 0.83, -0.25], [CX(i) * 0.24, 0.96, -0.25], on ? 0.012 : 0.006, on ? 0xffd84a : 0x8d96a4);
      this.knobs[i]!.rotation.z = -(this.w[i]! * Math.PI) / 5;
    }
    for (const h of [this.cells, this.wires, this.lamps]) h.flush();
    this.card.mesh.visible = this.cell >= 0;
    this.card.mesh.position.y = 0.13 + (1 - this.flow) * 0.2;
  }
}

export function buildPerceptron(f: Frame): Part {
  const lab = new PercLab(f);
  lab.mount({ dist: 2.9, h: 1.05, look: 0.78, notes: X.notes, bubbleY: 2.7 });
  return { update: (dt, t) => lab.update(dt, t) };
}
