// sustain-mean 「지속가능한 발전의 뜻」 — 세 바퀴(경제 성장·사회 안정·환경 보전) 수레가 길 위를 간다. 수레는 제자리에 있고 길 무늬가 뒤로 흐른다.
// 도는 바퀴는 길이 흐르는 만큼만 돌고(미끄러지지 않음), 멈춘 바퀴는 돌지 않고 끌린다. 뒤쪽 한 바퀴가 멈추면 그쪽으로 돌다가 길 가장자리에 멈춘다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { A_COLOR, clamp, ease, el, tagSheet } from '../common';
import { MEAN, X_MEAN as X, fill } from '../data';
import { COL, TAU, box, cylX, cylY, cylZ, join, paint, personG } from '../geo';
import { type Bar, Deck, type Frame, Lab, DEV, bar } from '../kit';

const R = 0.13;
const W_COL = [0xe39a2e, 0x3d8fc4, 0x4fa860];
/** 바퀴 자리: 경제(뒤 먼 쪽) · 사회(뒤 가까운 쪽) · 환경(앞). 수레 앞 = +x */
const AT: [number, number][] = [
  [-0.24, -0.23],
  [-0.24, 0.23],
  [0.3, 0]
];
const ROAD = 2.2;
const DASH = 0.3;

class MeanLab extends Lab {
  private on = [true, true, true];
  private tried = [false, false, false];
  private v = 1;
  private yaw = 0;
  private side = 0;
  private flow = 0;
  private asked = false;
  private done = false;
  private cart: THREE.Group;
  private wheels: THREE.Mesh[];
  private dashes: THREE.Mesh;
  private deck: Deck | null = null;
  private ans: Deck | null = null;
  private ask: HTMLElement | null = null;
  private count: HTMLElement | null = null;
  private meter: Bar | null = null;

  constructor(f: Frame) {
    super(f, MEAN, X);
    const M = f.c.M;
    f.S(box(ROAD + 0.1, 0.05, 1.02, 0, 0.025, 0), M.woodDark);
    f.S(box(ROAD, 0.012, 0.9, 0, 0.056, 0), M.steelDark);
    for (const s of [-1, 1]) f.S(box(ROAD, 0.05, 0.03, 0, 0.075, s * 0.48), M.olive);
    const list: THREE.BufferGeometry[] = [];
    for (let i = 0; i < Math.round(ROAD / DASH) - 1; i++) for (const z of [-0.36, 0.36]) list.push(paint(box(0.14, 0.004, 0.035, -ROAD / 2 + DASH * (i + 0.5), 0, z), COL.cream));
    this.dashes = f.solid(join(list), 0, 0.064, 0);
    // ── 수레 ──
    this.cart = new THREE.Group();
    this.cart.position.y = 0.062;
    f.g.add(this.cart);
    f.solid(
      join([
        paint(box(0.62, 0.035, 0.36, -0.03, 0.2, 0), COL.woodLight),
        ...[-1, 1].map((s) => paint(box(0.62, 0.07, 0.018, -0.03, 0.25, s * 0.172), COL.wood)),
        paint(box(0.018, 0.07, 0.36, -0.332, 0.25, 0), COL.wood),
        // 뒤 두 바퀴 축과 앞바퀴를 잡는 갈래
        paint(cylZ(0.012, 0.5, -0.24, R, 0, 14), COL.steel),
        ...[-1, 1].map((s) => paint(box(0.03, 0.06, 0.03, -0.24, 0.165, s * 0.13), COL.dark)),
        ...[-1, 1].map((s) => paint(box(0.03, 0.14, 0.012, 0.3, 0.175, s * 0.045), COL.dark)),
        paint(box(0.09, 0.02, 0.11, 0.3, 0.25, 0), COL.dark),
        paint(box(0.12, 0.03, 0.08, 0.245, 0.222, 0), COL.dark),
        paint(cylZ(0.01, 0.11, 0.3, R, 0, 14), COL.steel)
      ]),
      0,
      0,
      0,
      this.cart
    );
    f.solid(personG(0.42, COL.orange), -0.17, 0.218, -0.02, this.cart).rotation.y = 0.5;
    f.solid(personG(0.29, COL.teal, COL.dark), 0.08, 0.218, 0.03, this.cart).rotation.y = 0.5;
    this.wheels = AT.map(([x, z], i) => {
      const c = W_COL[i]!;
      const t = i === 2 ? 0.05 : 0.055;
      return f.solid(
        join([
          paint(new THREE.TorusGeometry(R - 0.02, 0.02, 12, 40), COL.black),
          paint(cylZ(0.032, t, 0, 0, 0, 22), c),
          ...[0, 1, 2].map((k) => paint(box((R - 0.03) * 2, 0.022, t * 0.5).rotateZ((k * TAU) / 6), c)),
          paint(cylZ(0.012, t + 0.012, 0.075, 0, 0, 12), COL.white)
        ]),
        x,
        R,
        z,
        this.cart
      );
    });
    // 이름표는 수레와 함께 움직인다
    this.cart.add(
      tagSheet(
        [
          { text: X.labels[0]!, pos: [-0.44, 0.34, -0.23], color: W_COL[0] },
          { text: X.labels[1]!, pos: [-0.01, 0.1, 0.27], color: W_COL[1] },
          { text: X.labels[2]!, pos: [0.47, 0.3, 0.02], color: W_COL[2] },
          { text: X.gens[0]!, pos: [-0.2, 0.7, 0], color: A_COLOR },
          { text: X.gens[1]!, pos: [0.13, 0.565, 0.03], color: A_COLOR }
        ],
        0.045
      )
    );
    // 길 끝 푯말(가는 쪽)
    f.solid(join([paint(cylY(0.008, 0.3, 0, 0.15, 0, 10), COL.steel), paint(box(0.12, 0.022, 0.012, 0, 0.27, 0), COL.olive), paint(new THREE.ConeGeometry(0.03, 0.05, 3).rotateZ(-Math.PI / 2).translate(0.08, 0.27, 0), COL.olive), paint(cylX(0.004, 0.01, 0, 0.27, 0, 8), COL.olive)]), 0.95, 0.06, -0.42);
    DEV.report[MEAN.id] = () => ({ 도는바퀴: this.on.map(Number), 멈춰봄: this.tried.map(Number), 빠르기: this.v, 틀어짐: this.yaw, 옆: this.side, err: 0 });
    this.reset();
    this.mount({ dist: 2.25, h: 1.05, look: 0.24, notes: [X.note, 'simple'] });
  }
  protected build(p: ExpPanel): void {
    this.deck = new Deck(p.body, 'wheel', 3, this.act((i: number) => this.toggle(i)), 'one');
    this.count = el('p', 'ssn-count');
    p.body.appendChild(this.count);
    this.meter = bar(p.body, X.speed);
    this.ask = el('p', 'ssn-tip', X.ask);
    p.body.appendChild(this.ask);
    this.ans = new Deck(p.body, 'ans', 3, this.act((i: number) => this.answer(i)), 'one');
    X.answers.forEach((t, i) => this.ans!.set(i, { text: t }));
  }
  protected closed(): void {
    this.deck = this.ans = null;
    this.ask = this.count = null;
    this.meter = null;
  }
  protected reset(): void {
    this.on = [true, true, true];
    this.tried = [false, false, false];
    this.asked = this.done = false;
    this.paint();
    this.res?.set('info', X.all);
  }
  private paint(pick = -1): void {
    this.on.forEach((v, i) => this.deck?.set(i, { text: X.names[i]!, sub: v ? X.run : X.stop, cls: v ? 'good' : '', blink: this.easy && !this.done && (v ? !this.tried[i] && this.on.every(Boolean) : this.on.filter(Boolean).length === 2) }));
    if (this.count) this.count.textContent = fill(X.tried, { 수: this.tried.filter(Boolean).length });
    if (this.ask) this.ask.style.display = this.asked ? '' : 'none';
    this.ans?.show(this.asked);
    X.answers.forEach((_, i) => this.ans?.set(i, { cls: pick === i ? (i === 1 ? 'good' : 'sel') : '' }));
  }
  private toggle(i: number): void {
    this.on[i] = !this.on[i];
    if (!this.on[i]) this.tried[i] = true;
    const n = this.on.filter(Boolean).length;
    if (n === 3) {
      if (this.tried.every(Boolean)) {
        this.done = true;
        this.asked = !this.easy;
        this.res?.set('ok', X.ok);
      } else this.res?.set('info', X.allMore);
    } else if (n === 2) {
      const k = this.on.indexOf(false);
      this.res?.set('info', fill(k === 2 ? X.front : X.side, { 이름: X.names[k]! }));
    } else if (n === 1) this.res?.set('info', fill(X.one, { 이름: X.names[this.on.indexOf(true)]! }));
    else this.res?.set('info', X.none);
    this.paint();
  }
  private answer(i: number): void {
    if (!this.asked) return;
    this.res?.set(i === 1 ? 'ok' : 'bad', i === 1 ? X.okAsk : X.bad[i]!);
    this.paint(i);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    let t = 1.2;
    for (const i of [0, 1, 2]) {
      out.push([t, () => this.toggle(i)], [t + 3.4, () => this.toggle(i)]);
      t += 5.6;
    }
    if (!this.easy) out.push([t, () => this.answer(1)]);
    return out;
  }
  tick(dt: number): void {
    const n = this.on.filter(Boolean).length;
    const off = this.on.indexOf(false);
    const edge = 0.075;
    let v = 1;
    let yaw = 0;
    if (n === 2 && off < 2) {
      // 멈춘 바퀴가 있는 쪽으로 돈다(+x 로 갈 때 z− 쪽은 +yaw)
      yaw = off === 0 ? 0.3 : -0.3;
      v = Math.abs(this.side) >= edge - 0.003 ? 0 : 0.45;
    } else if (n === 2) v = 0.35;
    else if (n === 1) v = 0.07;
    else if (n === 0) v = 0;
    this.v = ease(this.v, v, dt, 3.5);
    if (v === 0 && this.v < 0.004) this.v = 0;
    // 바퀴가 굴러가야 수레도 돌 수 있다
    this.yaw = ease(this.yaw, yaw, dt, 3 * this.v);
    const go = this.v * 0.42 * dt;
    if (n === 3) this.side = ease(this.side, 0, dt, 1.4 * this.v);
    else this.side = clamp(this.side - Math.sin(this.yaw) * go, -edge, edge);
    this.flow = (this.flow + go) % DASH;
    this.dashes.position.x = DASH / 2 - this.flow;
    this.cart.position.z = this.side;
    this.cart.rotation.y = this.yaw;
    this.wheels.forEach((w, i) => {
      if (this.on[i]) w.rotation.z -= go / R;
    });
    this.meter?.set(this.v, fill(X.pct, { 수: Math.round(this.v * 100) }));
  }
}

export const buildMean = (f: Frame): Lab => new MeanLab(f);
