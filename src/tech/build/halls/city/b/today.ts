// city-quake-today 면진과 우리나라의 내진 설계 — 납 고무 받침을 반으로 자른 모습. 옆으로 밀어 보고, 뜯어 보고, 있었던 일 셋을 차례로 놓는다.
// 납 기둥이 하는 일은 값 표에 없어 이름만 붙인다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { ease, type Part } from '../common';
import { TODAY, fill } from '../data';
import { AskRun, DEV, Lab, Order, Todo, blinkOnly, show, slide, type Frame, type Slide, type Step } from '../kit';
import { X_TODAY as X } from '../labs';
import { Boxes, COL, box, cylY, join, paint } from '../mech';

const W = 0.92;
const D = 0.46;
const LAYERS = 8;
const TR = 0.05;
const TS = 0.016;
const Y0 = 0.13;
const RUB = new THREE.Color(COL.rubber);
const RUB2 = new THREE.Color(0x45484d);
const STEEL = new THREE.Color(0xd5dbe0);
const LEAD = new THREE.Color(0x8d8f9e);
const CUTS = 4;

class TodayLab extends Lab {
  private push = 0;
  private peel = 0;
  private x = 0;
  private open2 = 0;
  private pushed = false;
  private peeled = false;
  private layers: Boxes;
  private top: THREE.Mesh;
  private posts: THREE.Mesh[];
  private topTag: THREE.Mesh;
  private order: Order | null = null;
  private asks = new AskRun([X.ask]);
  private ui: { push: Slide; peel: Slide; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, TODAY, X);
    const bolt = (y: number): THREE.BufferGeometry[] => [-0.5, 0.5].flatMap((x) => [-0.38, -0.08].map((z) => paint(cylY(0.022, 0.05, x, y, z, 10), COL.iron)));
    f.still(join([paint(box(2.3, 0.05, 1.1, 0, 0.025, 0), COL.concrete), paint(box(1.16, 0.05, 0.56, 0, 0.1 - 0.0, -D / 2), COL.steel), ...bolt(0.13)]));
    this.top = f.solid(join([paint(box(1.16, 0.05, 0.56, 0, 0.025, -D / 2), COL.steel), ...bolt(0.055)]));
    this.topTag = f.tags(this.top, [[X.labels.top, 0, 0.12, 0]]);
    this.layers = new Boxes(LAYERS * CUTS * 2 + LAYERS * 2, f.c.M.bar, [0, 0.4, -0.2], 1);
    f.g.add(this.layers.mesh);
    f.tags(f.g, [[X.labels.rubber, -0.72, 0.36, 0.05], [X.labels.steel, 0.76, 0.42, 0.05], [X.labels.lead, 0, 0.3, 0.06], [X.labels.bottom, -0.72, 0.21, 0.05]]);
    // 있었던 일 팻말(차례를 맞히면 하나씩 선다)
    this.posts = X.years.map((s, i) => {
      const px = -0.78 + i * 0.78;
      const m = f.solid(join([paint(cylY(0.012, 0.16, px, 0.08, 0.44, 10), COL.iron), paint(cylY(0.05, 0.02, px, 0.06, 0.44, 16), COL.iron)]));
      f.tags(m, [[s, px, 0.18, 0.46]]);
      return m;
    });
    DEV.report[TODAY.id] = () => ({ push: this.push, peel: this.peel, n: this.order?.n, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const push = slide(p, 'push', { label: X.push, min: 0, max: 4, value: 0, format: (v) => fill(X.pushFmt, { 수: v }), onInput: (v) => this.act(() => this.setPush(v), true) });
    const peel = slide(p, 'peel', { label: X.peel, min: 0, max: 2, value: 0, format: (v) => X.peelText[v]!, ends: X.peelEnds, onInput: (v) => this.act(() => this.setPeel(v), true) });
    const todo = new Todo(b, X.look);
    this.order = new Order(b, 'card', X.cards, X.mix, (i) => this.act(() => this.put(i)), X.head);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { push, peel, todo };
  }
  protected closed(): void {
    this.ui = null;
    this.order = null;
  }
  protected reset(): void {
    this.push = 0;
    this.peel = 0;
    this.pushed = this.peeled = false;
    this.order?.reset();
    this.asks.reset();
  }
  private setPush(v: number): void {
    this.push = v;
    if (v > 0) {
      this.peel = 0;
      this.pushed = true;
    }
    if (v) this.res?.set(this.done ? 'ok' : 'info', X.pushTell);
    else if (!this.done) this.res?.set('', '');
  }
  private setPeel(v: number): void {
    this.peel = v;
    if (v > 0) this.push = 0;
    if (v === 2) this.peeled = true;
    this.res?.set(this.done ? 'ok' : 'info', X.peelTell[v]!);
  }
  private get looked(): boolean {
    return this.pushed && this.peeled;
  }
  private put(i: number): void {
    const o = this.order!;
    if (!this.looked) return void this.res?.set('info', X.need);
    if (!o.pick(i)) return void this.res?.set('bad', X.wrong[i]!);
    this.res?.set('info', o.over ? `${X.tell[i]!} ${X.askGo}` : X.tell[i]!);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (r.ok) this.finish(`${r.why} ${X.done}`);
    else this.res?.set('bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    const o = this.order;
    if (!u || !o) return;
    u.push.set(this.push);
    u.peel.set(this.peel);
    u.todo.set([this.pushed, this.peeled, o.over, this.asks.over]);
    const hint = this.easy && !this.showing && !this.done;
    o.update(hint && this.looked, !this.showing);
    // 쉬움: 아직 놓지 않은 카드에도 해를 함께 적는다
    o.label((name, k) => (this.easy ? `${X.years[k]!} — ${name}` : name));
    show(o.root, !o.over || this.showing);
    this.asks.view(o.over && !this.done);
    blinkOnly([u.push.input, u.peel.input], !hint || this.looked ? null : this.pushed ? u.peel.input : u.push.input);
  }
  protected demoSteps(): Step[] {
    return [
      [0.6, () => this.setPush(4)],
      [4.6, () => this.setPeel(1)],
      [6.6, () => this.setPeel(2)],
      [9.6, () => this.setPeel(0)],
      [11.0, () => this.put(0)],
      [14.0, () => this.put(1)],
      [17.4, () => this.put(2)],
      [20.4, () => this.answer(X.ask.ok)]
    ];
  }
  tick(dt: number, t: number): void {
    const goal = this.open ? this.push * 0.055 : 0.13 * Math.sin(t * 1.1);
    this.x = ease(this.x, goal, dt, 5);
    this.open2 = ease(this.open2, this.peel, dt, 5);
    const spread = Math.max(0, this.open2 - 1) * 0.028;
    const lift = Math.min(1, this.open2) * 0.09;
    this.layers.begin();
    const total = LAYERS * TR + (LAYERS - 1) * TS;
    const at = (h: number): number => this.x * (h / total);
    let h = 0;
    let y = Y0;
    const put = (th: number, w: number, c: THREE.Color): void => {
      const sx = at(h + th / 2);
      this.layers.put([sx, y + th / 2, -D / 2], [w, th, D], c);
      this.layers.put([sx, y + th / 2, -D / 4 + 0.002], [0.17, th, D / 2], LEAD);
      h += th;
      y += th;
    };
    for (let k = 0; k < LAYERS; k++) {
      for (let q = 0; q < CUTS; q++) put(TR / CUTS, W, k % 2 ? RUB2 : RUB);
      if (k < LAYERS - 1) {
        y += spread / 2;
        put(TS, W + 0.012, STEEL);
        y += spread / 2;
      }
    }
    this.layers.end();
    this.top.position.set(this.x, y + lift, 0);
    this.topTag.visible = true;
    const n = this.open ? (this.order?.n ?? 0) : 3;
    this.posts.forEach((m, i) => (m.visible = i < n));
  }
}

export function buildToday(f: Frame): Part {
  const lab = new TodayLab(f);
  lab.mount({ dist: 2.8, h: 0.95, look: 0.46, notes: ['simple', 'size', '반으로 자른 모습이에요. 고무층은 실제보다 두껍고 층 수는 적게 그렸어요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
