// city-quake-why 건물의 흔들리는 시간 — 층수와 땅의 빠르기를 바꿔 흔들고, 크게 흔들리는 짝과 땅보다 작게 흔들리는 짝을 찾는다.
// 움직임은 force.ts Swing(한 덩어리·용수철·감쇠), 판정은 같은 식의 자리 잡은 값 transmit.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, clamp01, smooth, type Part } from '../common';
import { QWHY, fill } from '../data';
import { Swing, groundPeriod, towerPeriod, transmit } from '../force';
import { AskRun, DEV, Lab, Todo, bar, blinkOnly, slide, type Bar, type Frame, type Slide, type Step } from '../kit';
import { X_QWHY as X } from '../labs';
import { COL, box, cylX, join, paint } from '../mech';
import { Tower } from './tower';

const AMP = 0.032;
const LEN = 9;
const BIG = 3.5;
const SMALL = 0.8;
/** 여기까지는 「땅과 비슷하거나 조금 커요」 */
const NEAR = 1.8;
const H = 0.1;
const BASE = 0.12;

class WhyLab extends Lab {
  private floors = 3;
  private speed = 3;
  private swing = new Swing();
  private tower: Tower;
  private table: THREE.Mesh;
  private topTag: THREE.Mesh;
  /** 흔든 뒤 흐른 시간. −1 = 가만히 */
  private t = -1;
  private free = 0;
  private peak = 0;
  private last = -1;
  private found = [false, false];
  private asks = new AskRun([X.ask]);
  private ui: { floors: Slide; speed: Slide; run: HTMLButtonElement; bars: Bar[]; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, QWHY, X);
    // 흔들림 판을 받치는 틀(움직이지 않음)과 미끄러지는 판
    f.still(join([paint(box(1.9, 0.04, 0.96, 0, 0.02, 0), COL.concreteDark), ...[-0.3, 0.3].map((z) => paint(box(1.7, 0.03, 0.05, 0, 0.055, z), COL.steel))]));
    this.table = f.solid(join([paint(box(1.3, 0.04, 0.8, 0, 0.1, 0), COL.soil), ...[-0.45, 0, 0.45].flatMap((x) => [-0.3, 0.3].map((z) => paint(cylX(0.012, 0.08, x, 0.075, z, 10), COL.iron)))]));
    f.tags(this.table, [[X.labels.table, 0, 0.105, 0.43]]);
    this.tower = new Tower(f.g, f.c.M.bar, f.c.M.bar, { floors: 12, w: 0.5, d: 0.42, h: H, at: [0, BASE, 0], r: 0.014 });
    this.topTag = f.tags(f.g, [[X.labels.top, 0, 0, 0]]);
    DEV.report[QWHY.id] = () => ({ floors: this.floors, speed: this.speed, T: towerPeriod(this.floors), Tg: groundPeriod(this.speed), k: transmit(towerPeriod(this.floors), groundPeriod(this.speed)), found: this.found, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const floors = slide(p, 'floors', { label: X.floors, min: 1, max: 12, value: 3, format: (v) => fill(X.floorFmt, { 수: v }), onInput: (v) => this.act(() => this.setFloors(v)) });
    const speed = slide(p, 'speed', { label: X.speed, min: 1, max: 5, value: 3, format: (v) => X.speedText[v - 1]!, onInput: (v) => this.act(() => this.setSpeed(v)) });
    const run = btn(X.shake, 'shake', () => this.act(() => this.shake()), 'mk-btn mk-btn-primary');
    b.appendChild(run);
    const bars = X.bars.map((s) => bar(b, s));
    const todo = new Todo(b, X.todo);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { floors, speed, run, bars, todo };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.floors = this.open ? 3 : 8;
    this.speed = 3;
    this.found = [false, false];
    this.asks.reset();
    this.stop();
    this.last = -1;
    this.swing.reset();
  }
  private stop(): void {
    this.t = -1;
    this.peak = 0;
  }
  private setFloors(v: number): void {
    this.floors = v;
    this.change();
  }
  private setSpeed(v: number): void {
    this.speed = v;
    this.change();
  }
  private change(): void {
    this.stop();
    this.last = -1;
    this.swing.reset();
    if (!this.found.every(Boolean)) this.res?.set('', '');
  }
  private shake(): void {
    this.stop();
    this.swing.reset();
    this.t = 0;
    this.last = -1;
    this.res?.set('info', X.shaking);
  }
  private settle(): void {
    const T = towerPeriod(this.floors);
    const Tg = groundPeriod(this.speed);
    const k = transmit(T, Tg);
    this.last = k;
    const which = k > BIG ? 0 : k < SMALL ? 1 : -1;
    let text = which === 0 ? X.big : which === 1 ? X.small : T < Tg && k < 1.3 ? X.midLow : k < NEAR ? X.midNear : X.midHigh;
    if (which >= 0) {
      this.found[which] = true;
      const left = this.found.indexOf(false);
      if (left >= 0) text += ` ${X.next[left]!}`;
      else if (this.easy || this.showing) return this.finish(`${text} ${X.done}`);
      else if (!this.asks.over) text += ` ${X.askGo}`;
    }
    this.res?.set('info', text);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (r.ok) this.finish(`${r.why} ${X.done}`);
    else this.res?.set('bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.floors.set(this.floors);
    u.speed.set(this.speed);
    u.todo.set(this.found);
    const showT = this.easy || this.showing || this.done;
    u.bars[0]!.set(showT ? towerPeriod(this.floors) / 2.3 : 0, showT ? '' : X.hidden, 'rgba(154,120,200,.75)');
    u.bars[1]!.set(groundPeriod(this.speed) / 2.3, '', 'rgba(169,130,88,.8)');
    const ready = this.found.every(Boolean) && !this.easy && !this.showing && !this.done;
    this.asks.view(ready);
    blinkOnly([u.run], this.easy && !this.showing && !this.done && this.t < 0 && this.last < 0 ? u.run : null);
  }
  protected demoSteps(): Step[] {
    return [
      [0.5, () => this.setFloors(6)],
      [1.6, () => this.shake()],
      [12.5, () => this.setSpeed(5)],
      [13.5, () => this.setFloors(12)],
      [14.6, () => this.shake()]
    ];
  }
  tick(dt: number): void {
    // 닫혀 있을 때는 스스로 천천히 흔들려 보인다
    const T = towerPeriod(this.floors);
    const w = (Math.PI * 2) / groundPeriod(this.speed);
    let g = 0;
    let gv = 0;
    if (this.t >= 0) {
      this.t += dt;
      const e = smooth(0, 0.8, this.t) * (1 - smooth(LEN - 1.2, LEN, this.t));
      g = e * Math.sin(w * this.t);
      gv = e * w * Math.cos(w * this.t);
    } else if (!this.open) {
      this.free += dt;
      g = 0.5 * Math.sin(w * this.free);
      gv = 0.5 * w * Math.cos(w * this.free);
    }
    for (let i = 0; i < 4; i++) this.swing.step(dt / 4, T, g, gv);
    this.peak = Math.max(this.peak, this.t >= 0 ? Math.abs(this.swing.x) : 0);
    const n = this.floors;
    const gx = g * AMP;
    const top = this.swing.x * AMP;
    const x = Array.from({ length: n + 1 }, (_, i) => gx + (top - gx) * (Math.sin(((i / n) * Math.PI) / 2) * 0.6 + (i / n) * 0.4));
    this.table.position.x = gx;
    this.tower.draw({ x, ground: gx });
    this.topTag.position.set(top, this.tower.y(n) + 0.09, 0.1);
    if (this.t >= LEN) {
      this.stop();
      this.settle();
      this.sync();
    }
    const u = this.ui;
    if (!u) return;
    const k = this.last >= 0 ? this.last : this.t >= 0 ? this.peak : 0;
    u.bars[2]!.set(clamp01(k / 6), this.last < 0 ? '' : X.size[k < SMALL ? 0 : k < NEAR ? 1 : k < BIG ? 2 : 3]!, 'rgba(224,150,60,.8)');
  }
}

export function buildWhy(f: Frame): Part {
  const lab = new WhyLab(f);
  lab.mount({ dist: 3.3, h: 1.2, look: 0.72, notes: ['exp', 'simple', '흔들림은 실제보다 크게 그렸어요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
