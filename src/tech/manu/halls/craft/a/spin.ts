// craft-spin 가락바퀴에서 물레로 — 왼쪽: 섬유 걸이에 매달려 도는 가락바퀴, 오른쪽: 실 잣는 물레(큰 바퀴와 가락을 물레줄이 감아 돈다), 앞: 목화에서 실까지의 네 모습.
// 물레줄은 꼬지 않고 두 바퀴를 바로 감으므로 큰 바퀴와 가락은 같은 쪽으로 돌고, 도는 수의 비는 두 바퀴 지름의 비 그대로다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp01, ease, el, photoStand } from '../common';
import { SPIN, X_SPIN as X, fill } from '../data';
import { Asker, DEV, Lab, Order, Todo, addRow, bar, picks, setText, show, type Bar, type Frame, type Picks } from '../kit';
import { COL, TAU, ball, box, coneY, cylX, cylY, cylZ, join, paint, rodG } from '../mech';
import { Link } from '../props';

const WX = -1.12;
const HANG = 1.2;
/** 큰 바퀴·가락 */
const BX = 0.78;
const BY = 0.6;
const BR = 0.42;
const SX = 0.0;
const SY = 0.5;
const SR = 0.03;
const TURN = 3.4;

class SpinLab extends Lab {
  private spindle: THREE.Mesh;
  private cop: THREE.Mesh;
  private yarn: Link;
  private fluff: THREE.Mesh;
  private wheel: THREE.Mesh;
  private iron: THREE.Mesh;
  private samples: THREE.Mesh[];
  private sec = 0;
  /** 가락바퀴의 빠르기 0~1, 늘어진 길이 0~1, 감긴 실 0~1 */
  private w = 0;
  private drop = 0;
  private made = 0;
  private pull = 0;
  private a = 0;
  private over = 0;
  private turnT = -1;
  private wa = 0;
  private got = [false, false, false];
  private bad = -1;
  private ui: { sec: Picks; boxes: HTMLElement[]; pull: { set(v: number): void }; w: Bar; pullBar: Bar; made: Bar; todo: Todo; ask: Asker; ord: Order; tip: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, SPIN, X);
    const { c } = f;
    // 섬유 걸이와 물레의 틀(움직이지 않음)
    const still: THREE.BufferGeometry[] = [
      paint(cylY(0.2, 0.04, WX - 0.2, 0.02, -0.12, 32), COL.woodDark),
      paint(cylY(0.022, 1.36, WX - 0.2, 0.7, -0.12, 14), COL.wood),
      paint(rodG([WX - 0.2, 1.34, -0.12], [WX, 1.34, 0], 0.016), COL.wood),
      paint(box(1.62, 0.07, 0.16, 0.42, 0.07, 0), COL.wood),
      paint(box(0.1, 0.07, 0.56, BX, 0.035, 0), COL.woodDark),
      paint(box(0.1, 0.07, 0.46, SX, 0.035, 0), COL.woodDark)
    ];
    for (const s of [-1, 1]) {
      still.push(paint(box(0.07, BY + 0.04, 0.04, BX, (BY + 0.04) / 2 + 0.05, s * 0.09), COL.wood));
      still.push(paint(box(0.05, SY + 0.0, 0.035, SX, SY / 2 + 0.05, s * 0.06), COL.wood));
    }
    // 고치를 걸쳐 두는 받침
    still.push(paint(cylY(0.09, 0.03, -0.34, 0.015, 0.36, 24), COL.woodDark), paint(cylY(0.012, 0.5, -0.34, 0.26, 0.36, 10), COL.wood), paint(cylX(0.034, 0.2, -0.36, 0.54, 0.36, 20), COL.yarn));
    f.still(still);
    this.spindle = f.solid(join([paint(cylY(0.0075, 0.4, 0, 0, 0, 12), COL.wood), paint(cylY(0.085, 0.032, 0, -0.13, 0, 36), COL.stone), paint(box(0.018, 0.034, 0.04, 0.07, -0.13, 0), COL.red), paint(coneY(0.002, 0.0075, 0.03, 0, 0.215, 0, 10), COL.wood)]));
    this.cop = new THREE.Mesh(paint(new THREE.SphereGeometry(1, 20, 14), COL.yarn), c.M.vc);
    this.cop.position.y = -0.03;
    this.spindle.add(this.cop);
    this.yarn = new Link(f.g, c, 0.0055, COL.yarn);
    f.still([ball(0.075, 0, 0.05, 0), ball(0.06, 0.055, 0.02, 0.01), ball(0.06, -0.05, 0.015, 0), ball(0.045, 0, -0.035, 0)].map((g) => paint(g.translate(WX, 1.24, 0), COL.yarn)));
    // 꼬이지 않아 흩어진 섬유
    this.fluff = f.solid(join(Array.from({ length: 12 }, (_, i) => paint(rodG([0, 0, 0], [Math.sin(i * 2.4) * 0.12, -0.12 - (i % 4) * 0.03, Math.cos(i * 2.4) * 0.09], 0.0022, 5), COL.yarn))), WX, 1.19, 0);
    // 큰 바퀴: 테, 살, 꼭지마리
    const wh: THREE.BufferGeometry[] = [paint(new THREE.TorusGeometry(BR - 0.012, 0.014, 10, 64), COL.wood), paint(cylZ(0.05, 0.1, 0, 0, 0, 24), COL.woodDark), paint(cylZ(0.016, 0.3, 0, 0, 0, 14), COL.dark)];
    for (let i = 0; i < 8; i++) wh.push(paint(box(BR - 0.05, 0.022, 0.022, (BR + 0.02) / 2, 0, 0).rotateZ((i * TAU) / 8), i ? COL.wood : COL.orange));
    wh.push(paint(box(0.2, 0.03, 0.016, 0.09, 0, 0.145), COL.woodDark), paint(cylZ(0.014, 0.12, 0.18, 0, 0.2, 14), COL.orange));
    this.wheel = f.solid(join(wh), BX, BY, 0);
    this.iron = f.solid(join([paint(cylZ(SR, 0.07, 0, 0, 0, 24), COL.dark), paint(cylZ(0.007, 0.5, 0, 0, 0.13, 10), COL.steel), paint(new THREE.SphereGeometry(1, 20, 12).scale(0.036, 0.036, 0.085).translate(0, 0, 0.2), COL.yarn), paint(box(0.008, 0.075, 0.03, 0, 0.04, 0.11), COL.red)]), SX, SY, 0);
    // 물레줄: 두 바퀴의 바깥 접선 둘과 감긴 활
    const d = Math.hypot(BX - SX, BY - SY);
    const base = Math.atan2(BY - SY, BX - SX);
    const off = Math.acos((BR - SR) / d);
    const pts: THREE.Vector3[] = [];
    // 접점의 각: 두 바퀴 모두 중심선에서 ±(π − off) (가락 쪽을 볼 때)
    const t = Math.PI - off;
    for (let i = 0; i <= 40; i++) {
      const q = base - t + (2 * t * i) / 40;
      pts.push(new THREE.Vector3(BX + Math.cos(q) * (BR + 0.004), BY + Math.sin(q) * (BR + 0.004), 0));
    }
    for (let i = 0; i <= 14; i++) {
      const q = base + t + (2 * off * i) / 14;
      pts.push(new THREE.Vector3(SX + Math.cos(q) * (SR + 0.004), SY + Math.sin(q) * (SR + 0.004), 0));
    }
    const cord: THREE.BufferGeometry[] = [];
    pts.forEach((p, i) => {
      const n = pts[(i + 1) % pts.length]!;
      if (p.distanceTo(n) > 1e-4) cord.push(paint(rodG([p.x, p.y, p.z], [n.x, n.y, n.z], 0.0045, 6), COL.red));
    });
    f.solid(join(cord));
    new Link(f.g, c, 0.004, COL.yarn).set([SX, SY, 0.375], [-0.29, 0.54, 0.36]);
    // 목화에서 실까지 네 모습
    const seed = [0, 1, 2, 3, 4].map((i) => paint(ball(0.012, Math.cos(i * 1.3) * 0.055, 0.075 + Math.sin(i * 2) * 0.02, Math.sin(i * 1.3) * 0.055, 10), COL.woodDark));
    const cotton = (r: number): THREE.BufferGeometry[] => [ball(r, 0, r * 0.8, 0), ball(r * 0.8, r * 0.7, r * 0.7, 0), ball(r * 0.8, -r * 0.7, r * 0.7, 0), ball(r * 0.75, 0, r * 0.7, r * 0.6)].map((g) => paint(g, COL.white));
    const at = [-0.95, -0.7, 0.35, 0.62];
    this.samples = [
      [...cotton(0.055), ...seed.map((g) => g.translate(0.16, -0.07, 0))],
      cotton(0.085),
      [0, 1, 2].map((i) => paint(cylX(0.026, 0.17, 0, 0.027 + (i === 2 ? 0.044 : 0), i === 2 ? 0 : (i - 0.5) * 0.054, 18), COL.yarn)),
      [paint(new THREE.TorusGeometry(0.06, 0.026, 12, 32).rotateX(Math.PI / 2).translate(0, 0.027, 0), COL.yarn), paint(new THREE.TorusGeometry(0.06, 0.022, 12, 32).rotateX(Math.PI / 2).translate(0, 0.066, 0), COL.cream)]
    ].map((g, i) => f.solid(join(g), at[i]!, 0, 0.55));
    const L = X.labels;
    f.label(L.wool, WX + 0.22, 1.33, 0.08);
    f.label(L.name, BX, 1.17, 0);
    f.label(L.wheel, BX + 0.52, BY + 0.34, 0.05);
    f.label(L.post, BX + 0.17, 0.2, 0.14);
    f.label(L.spindle, SX - 0.1, SY + 0.3, 0.02);
    f.label(L.cord, 0.36, 0.78, 0.02);
    f.label(L.roll, -0.36, 0.63, 0.36);
    this.tags = [f.tag(f.g, L.whorl, 0, 0, 0), f.tag(f.g, L.rod, 0, 0, 0), f.tag(f.g, L.grip, 0, 0, 0)];
    DEV.report[SPIN.id] = () => ({ sec: this.sec, w: this.w, made: this.made, pull: this.pull, turnT: this.turnT, 바퀴: this.wa / TAU, 가락배수: BR / SR, got: this.got, ord: this.ui?.ord.n, done: this.done, result: this.res?.kind() });
  }
  private tags: THREE.Mesh[];

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const sec = picks(b, 'sec', X.parts, 0, (i) =>
      this.act(() => {
        this.sec = i;
        this.res?.set('', '');
        this.sync();
      }, true)
    );
    const boxes = [0, 1, 2].map(() => {
      const d = el('div');
      b.appendChild(d);
      return d;
    });
    const move = (from: HTMLElement, to: HTMLElement): void => void to.appendChild(from);
    // 가락바퀴
    addRow(boxes[0]!, btn(X.whirl, 'whirl', () => this.act(() => this.whirl()), 'mk-btn mk-btn-primary'));
    const pull = p.slider({ label: X.pull, min: 0, max: 100, value: 0, ends: X.pullEnds, format: () => '', onInput: (v) => this.act(() => this.setPull(v / 100)) });
    pull.input.dataset.k = 'pull';
    move(pull.el, boxes[0]!);
    const pullBar = bar(boxes[0]!, X.pull, [0.2, 0.6]);
    const w = bar(boxes[0]!, X.twist);
    const made = bar(boxes[0]!, X.yarn);
    // 물레
    addRow(boxes[1]!, btn(X.turn, 'turn', () => this.act(() => this.turn()), 'mk-btn mk-btn-primary'));
    const ask = new Asker(boxes[1]!, 3, (i) => this.stay(() => this.answer(i)));
    // 차례 카드
    const ord = new Order(boxes[2]!, X.cards, X.mix, (i) => this.act(() => this.card(i)));
    const tip = el('p', 'crf-tip');
    b.appendChild(tip);
    this.ui = { sec, boxes, pull, pullBar, w, made, todo, ask, ord, tip };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.sec = 0;
    this.w = this.drop = this.made = this.pull = this.over = 0;
    this.turnT = -1;
    this.wa = 0;
    this.got = [false, false, false];
    this.bad = -1;
    this.ui?.ord.set(0);
    this.ui?.ask.show(null);
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.sec.set(this.sec);
    u.boxes.forEach((d, i) => show(d, i === this.sec));
    u.pull.set(Math.round(this.pull * 100));
    u.pullBar.band(this.easy);
    this.got.forEach((g, i) => u.todo.set(i, g));
    u.ord.set(u.ord.n, this.bad, this.easy);
    // 해낸 일에는 안내를 되풀이하지 않는다
    setText(u.tip, this.got[this.sec] ? '' : [X.tip, X.turnTip, X.cardTip][this.sec]!);
  }
  private whirl(): void {
    this.w = 1;
    if (this.res?.kind() === 'bad') this.res.set('', '');
  }
  private setPull(v: number): void {
    this.pull = v;
    this.sync();
  }
  private turn(): void {
    if (this.turnT >= 0) return;
    this.turnT = 0;
    this.wa = 0;
    this.res?.set('', '');
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) this.win(1, X.ask.why[i]!);
    else this.res?.set('bad', X.ask.why[i]!);
  }
  private card(i: number): void {
    const o = this.ui?.ord;
    if (!o || i < o.n) return;
    if (i !== o.n) {
      this.bad = i;
      this.sync();
      this.res?.set('bad', X.cardBad);
      return;
    }
    this.bad = -1;
    o.set(o.n + 1);
    this.sync();
    if (o.n === X.cards.length) this.win(2, X.cardOk);
    else this.res?.set('', '');
  }
  private win(i: number, text: string): void {
    this.got[i] = true;
    this.sync();
    const left = this.got.findIndex((g) => !g);
    if (left < 0) this.finish(`${text} ${X.ok}`);
    else this.res?.set('info', `${text} ${fill(X.next, { 일: X.parts[left]! })}`);
  }
  protected demoSteps(): [number, () => void][] {
    const go = (i: number) => (): void => {
      this.sec = i;
      this.sync();
    };
    const s: [number, () => void][] = [[0.4, () => this.whirl()], [1.0, () => this.setPull(0.4)], [3.2, () => this.whirl()], [5.6, () => this.whirl()], [9.6, go(1)], [10.2, () => this.turn()]];
    let t = 14.6;
    if (!this.easy) {
      s.push([t + 1.6, () => this.answer(1)]);
      t += 3.4;
    }
    s.push([t, go(2)]);
    for (let i = 0; i < 4; i++) s.push([t + 1 + i * 1.1, () => this.card(i)]);
    return s;
  }

  tick(dt: number, _t: number): void {
    const idle = !this.open;
    // ── 가락바퀴
    if (idle) {
      this.w = 0.8;
      this.drop = (this.drop + dt * 0.09) % 1;
      this.made = 0.4;
    } else {
      this.w = Math.max(0, this.w - dt * 0.24);
      const live = this.sec === 0 && !this.got[0];
      if (live && this.pull > 0.04) {
        if (this.w < 0.12) {
          if (this.made > 0.001 && this.w > 0) this.say(X.slow);
          else if (this.w <= 0) this.stop(this.made > 0.02 ? X.slow : X.noTwist);
        } else if (this.pull > 0.72) {
          this.over += dt;
          if (this.over > 0.45) this.stop(X.snap);
        } else {
          this.over = 0;
          const k = this.pull >= 0.2 && this.pull <= 0.6 ? 1 : 0.35;
          this.made = clamp01(this.made + dt * 0.17 * k);
          this.drop = (this.drop + dt * 0.3 * k) % 1;
          if (this.made >= 1) {
            this.pull = 0;
            this.win(0, X.yarnOk);
          }
        }
      }
    }
    this.a += dt * this.w * 16;
    // 다 내려가면 뽑은 실을 막대에 감으며 다시 올라온다(뚝 뛰어오르지 않게)
    const y = HANG - 0.34 - 0.5 * (this.drop < 0.8 ? this.drop / 0.8 : (1 - this.drop) / 0.2);
    this.spindle.position.set(WX, y, 0);
    this.spindle.rotation.y = this.a;
    const r = 0.012 + 0.034 * Math.sqrt(this.made);
    this.cop.scale.set(r, 0.06, r);
    this.yarn.set([WX, HANG, 0], [WX, y + 0.2, 0]);
    const loose = !idle && this.res?.el.textContent === X.noTwist;
    this.fluff.visible = loose;
    this.tags[0]!.position.set(WX + 0.29, y - 0.13, 0.02);
    this.tags[1]!.position.set(WX + 0.26, y + 0.08, 0.02);
    // ── 물레
    if (idle) this.wa = (this.wa + dt * 0.9) % TAU;
    else if (this.turnT >= 0) {
      this.turnT += dt;
      const k = clamp01(this.turnT / TURN);
      this.wa = TAU * k * k * (3 - 2 * k);
      if (k >= 1) {
        this.turnT = -1;
        if (this.easy) this.win(1, X.turnOk);
        else if (!this.got[1]) {
          this.ui?.ask.show(X.ask);
          this.res?.set('info', X.turnOk);
        }
      }
    }
    this.wheel.rotation.z = -this.wa;
    this.iron.rotation.z = -(this.wa * BR) / SR;
    this.tags[2]!.position.set(BX + Math.cos(this.wa) * 0.18 + 0.02, BY - Math.sin(this.wa) * 0.18 - 0.08, 0.28);
    const n = idle ? 4 : (this.ui?.ord.n ?? 0);
    this.samples.forEach((m, i) => {
      const s = ease(m.scale.x, i < n ? 1 : 0.001, Math.max(dt, 0.001), 9);
      m.scale.setScalar(s);
      m.visible = s > 0.02;
    });
    const u = this.ui;
    if (u) {
      u.w.set(this.w, '', this.w < 0.12 ? 'rgba(200,90,70,.8)' : 'rgba(224,138,60,.8)');
      u.made.set(this.made, `${Math.round(this.made * 100)} %`, 'rgba(63,154,132,.8)');
      u.pullBar.set(this.pull, '', 'rgba(74,122,192,.75)');
    }
  }
  private say(t: string): void {
    if (this.res?.el.textContent !== t) this.res?.set('info', t);
  }
  private stop(t: string): void {
    this.over = 0;
    this.pull = 0;
    this.sync();
    this.res?.set('bad', t);
  }
}

export function buildSpin(f: Frame): Part {
  const l = new SpinLab(f);
  l.mount({ dist: 2.95, h: 0.75, look: 0.62, notes: X.notes, wide: 1.15 });
  photoStand(f.c, f.slot, 0, { lx: -2.45, lz: -0.4, y: 1.45, width: 0.8 });
  return { update: (dt, t) => l.update(dt, t) };
}
