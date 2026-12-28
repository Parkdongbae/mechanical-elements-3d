// ai-balance 좋은 점과 걱정되는 점 — 크기와 색의 진하기가 같은 추를 양쪽에 하나씩. 한쪽만 올리면 기울고, 두 쪽을 다 올리면 늘 수평이다(logic.ts 의 tiltOf).
// 어느 쪽에 찬성하는지 묻거나 표를 모으지 않는다. 저울은 크기를 잰 결과가 아니다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, ease, el } from '../common';
import { BALANCE, X_BALANCE as X } from '../data';
import { DEV, Lab, addRow, head, picks, setText, show, type Frame, type Picks } from '../kit';
import { tiltOf } from '../logic';
import { COL, ball, box, coneY, cylY, cylZ, paint, rodG, type V3 } from '../mech';
import { Herd } from '../props';

const ARM = 0.82;
const PIVOT = 1.02;
const HANG = 0.5;
/** 두 쪽 추의 색(진하기가 같은 두 색) */
const SIDE_COLOR = [0x4f86c6, 0xb98232];

class BalanceLab extends Lab {
  private topic = -1;
  private on = [false, false];
  private read = X.topics.map(() => false);
  private tilt = 0;
  private drop = [1, 1];
  private bad = -1;
  private beam: THREE.Mesh;
  private pans: THREE.Mesh[];
  private weights: Herd;
  private ui: { topics: Picks; easy: HTMLElement; put: HTMLButtonElement[]; mixBox: HTMLElement; mix: Picks; text: HTMLElement[]; ask: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, BALANCE);
    f.still([
      paint(cylY(0.26, 0.05, 0, 0.025, 0, 40), COL.navy),
      paint(coneY(0.03, 0.06, PIVOT - 0.05, 0, PIVOT / 2 + 0.02, 0, 24), COL.brass),
      paint(ball(0.045, 0, PIVOT + 0.07, 0, 20), COL.brass),
      // 다섯 주제의 추 놓는 선반(양쪽)
      paint(box(2.7, 0.04, 0.2, 0, 0.02, 0.5), COL.wood)
    ]);
    this.beam = f.solid([paint(box(ARM * 2, 0.035, 0.03, 0, 0, 0), COL.brass), paint(cylZ(0.05, 0.05, 0, 0, 0, 24), COL.dark), ...[-1, 1].map((s) => paint(cylZ(0.022, 0.05, s * ARM, 0, 0, 16), COL.dark)), paint(coneY(0.002, 0.014, 0.16, 0, -0.09, 0.03, 10), COL.red)], 0, PIVOT, 0.05);
    const pan = (): THREE.BufferGeometry[] => [
      ...[0, 1, 2].map((i) => {
        const a = (i * Math.PI * 2) / 3 + Math.PI / 2;
        return paint(rodG([0, 0, 0], [Math.cos(a) * 0.22, -HANG, Math.sin(a) * 0.22] as V3, 0.004, 6), COL.steel);
      }),
      paint(coneY(0.25, 0.18, 0.04, 0, -HANG, 0, 40), COL.brass)
    ];
    this.pans = [f.solid(pan(), -ARM, PIVOT, 0.05), f.solid(pan(), ARM, PIVOT, 0.05)];
    X.sides.forEach((t, i) => f.tags(this.pans[i]!, [[t, 0, -HANG - 0.09, 0.26]], 0.058));
    // 추 열 개: 왼쪽 다섯 · 오른쪽 다섯. 크기는 모두 같다
    this.weights = new Herd(f.g, 10, cylY(0.09, 0.13, 0, 0.065, 0, 28), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.35 }));
    X.topics.forEach((t, i) => {
      f.label(t, -1.22 + i * 0.24, 0.24, 0.51);
      f.label(t, 0.26 + i * 0.24, 0.24, 0.51);
    });
    DEV.report[BALANCE.id] = () => ({ topic: this.topic, on: this.on, read: this.read, tilt: this.tilt, target: tiltOf(this.on[0]!, this.on[1]!), done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel): void {
    const b = p.body;
    head(b, X.topicHead);
    const topics = picks(b, 'topic', X.topics, (i) => this.act(() => this.choose(i), true), '18%');
    const put = X.put.map((t, i) => btn(t, `side${i}`, () => this.act(() => this.add(i))));
    const easy = addRow(b, ...put);
    const two = el('div', 'aih-two');
    const text = X.sides.map((t) => {
      const d = el('div');
      const s = el('span');
      d.append(el('b', '', t), s);
      two.appendChild(d);
      return s;
    });
    b.appendChild(two);
    const ask = el('p', 'aih-tip');
    b.appendChild(ask);
    const mixBox = el('div');
    b.appendChild(mixBox);
    head(mixBox, X.mixHead);
    const mix = picks(mixBox, 'w', [...X.good, ...X.worry], (i) => this.act(() => this.find(i)), '100%');
    for (const i of X.mix) mix.row.appendChild(mix.buttons[i]!);
    this.ui = { topics, easy, put, mixBox, mix, text, ask };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.topic = this.open ? -1 : 0;
    this.on = this.open ? [false, false] : [true, true];
    this.read = X.topics.map(() => false);
    this.drop = [1, 1];
    this.bad = -1;
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.topics.set(this.topic, this.read);
    show(u.easy, this.easy);
    u.put.forEach((b, i) => {
      b.disabled = this.topic < 0 || this.on[i]!;
    });
    u.text.forEach((s, i) => setText(s, this.topic >= 0 && this.on[i] ? (i ? X.worry : X.good)[this.topic]! : X.empty));
    setText(u.ask, this.topic >= 0 && this.on[0] && this.on[1] ? X.ask[this.topic]! : '');
    show(u.mixBox, !this.easy);
    u.mix.set(
      -1,
      [...X.good, ...X.worry].map((_, i) => this.read[i % 5]! || (i % 5 === this.topic && this.on[i < 5 ? 0 : 1]!)),
      this.bad
    );
  }
  private choose(i: number): void {
    this.topic = i;
    this.bad = -1;
    this.on = this.read[i] ? [true, true] : [false, false];
    this.drop = [1, 1];
    if (!this.done) this.res?.set('info', this.read[i] ? X.seen : X.start(X.topics[i]!));
  }
  private add(s: number): void {
    this.bad = -1;
    if (this.topic < 0) return void this.res?.set('info', X.first);
    if (this.on[s]) return void this.res?.set('info', this.read[this.topic] ? X.seen : X.on);
    this.on[s] = true;
    this.drop[s] = 0;
    if (!this.on[1 - s]) return void this.res?.set('info', X.other);
    this.read[this.topic] = true;
    if (this.read.every(Boolean)) this.finish(X.ok);
    else this.res?.set('info', X.both);
  }
  private find(i: number): void {
    if (this.topic < 0) return void this.res?.set('info', X.first);
    if (i % 5 !== this.topic) {
      this.bad = i;
      return void this.res?.set('bad', X.wrong(X.topics[i % 5]!, X.topics[this.topic]!));
    }
    this.add(i < 5 ? 0 : 1);
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.6, () => this.choose(0)],
      [2, () => this.add(0)],
      [5.6, () => this.add(1)],
      [9.6, () => this.choose(1)],
      [11, () => this.add(1)],
      [14.6, () => this.add(0)],
      [18, () => undefined]
    ];
  }
  tick(dt: number, _t: number): void {
    const goal = tiltOf(this.on[0]!, this.on[1]!) * 0.2;
    this.tilt = dt ? ease(this.tilt, goal, dt, 3.5) : goal;
    this.beam.rotation.z = this.tilt;
    this.pans.forEach((p, i) => {
      const s = i ? 1 : -1;
      p.position.set(s * ARM * Math.cos(this.tilt), PIVOT + s * ARM * Math.sin(this.tilt), 0.05);
    });
    for (let i = 0; i < 10; i++) {
      const side = i < 5 ? 0 : 1;
      const k = i % 5;
      if (k === this.topic && this.on[side]) {
        this.drop[side] = Math.min(1, this.drop[side]! + (dt ? dt / 0.5 : 1));
        const p = this.pans[side]!.position;
        this.weights.at(i, 1, 1, 1, p.x, p.y - HANG + 0.02 + (1 - this.drop[side]!) * 0.22, p.z, SIDE_COLOR[side]);
      } else this.weights.at(i, 1, 1, 1, (side ? 0.26 : -1.22) + k * 0.24, 0.04, 0.48, SIDE_COLOR[side]);
    }
    this.weights.flush();
  }
}

export function buildBalance(f: Frame): Part {
  const lab = new BalanceLab(f);
  lab.mount({ dist: 2.75, h: 0.95, look: 0.62, notes: X.notes, bubbleY: 2.35 });
  return { update: (dt, t) => lab.update(dt, t) };
}
