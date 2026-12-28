// sustain-reuse 「다시 쓰기·고쳐 쓰기·재활용」 — 앞줄 세 받침(쓰던 물건 → 하는 일 → 그다음)에서 고른 카드의 일이 차례로 보이고, 뒤의 세 상자에 나눠 담는다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { B_COLOR, C_COLOR, A_COLOR, ease, el, smooth, tagSheet } from '../common';
import { REUSE, X_REUSE as X, fill } from '../data';
import { COL, TAU, box, cylX, cylY, cylZ, join, lathe, paint } from '../geo';
import { Deck, type Frame, Lab, DEV } from '../kit';
import { bottleG, cartonG, chairG, heapG, jeansG, paperG } from '../things';

const PAD = [-0.72, 0, 0.72];
const PZ = 0.3;
const BIN = [-0.78, 0, 0.78];
const BZ = -0.42;
const KIND_COL = [A_COLOR, B_COLOR, C_COLOR];

const patch = (x: number, y: number, z: number): THREE.BufferGeometry[] => [paint(box(0.05, 0.045, 0.003, x, y, z), COL.orange), ...[-1, 1].map((s) => paint(box(0.05, 0.004, 0.004, x, y + s * 0.02, z + 0.001), COL.cream))];
const hole = (): THREE.BufferGeometry => join([jeansG(), paint(cylZ(0.018, 0.003, -0.066, 0.1, 0.014, 16), COL.black)]);
/** 물 대야에 담긴 병 */
const wash = (): THREE.BufferGeometry =>
  join([bottleG(), paint(lathe([[0, 0], [0.11, 0], [0.14, 0.09], [0.146, 0.09], [0.146, 0.098], [0.134, 0.098], [0.106, 0.008]], 36), COL.white), paint(cylY(0.127, 0.004, 0, 0.066, 0, 36), COL.blue), ...[[0.08, 0.05], [-0.07, 0.07], [0.03, -0.09]].map(([x, z]) => paint(new THREE.SphereGeometry(0.018, 14, 10).translate(x!, 0.072, z!), 0xdff2fb))]);
const wrench = (): THREE.BufferGeometry[] => [paint(box(0.13, 0.016, 0.01, 0, 0, 0).rotateZ(0.5).translate(0.14, 0.13, 0.085), COL.steel), paint(new THREE.TorusGeometry(0.017, 0.007, 8, 18, TAU * 0.8).rotateZ(0.9).translate(0.078, 0.096, 0.085), COL.steel)];
/** 카드마다 [쓰던 물건, 하는 일, 그다음] */
const scene = (i: number): THREE.BufferGeometry[] => {
  if (i === 0) return [bottleG(), wash(), join([bottleG(), paint(cylY(0.05, 0.008, 0, 0.21, 0, 20), COL.blue)])];
  if (i === 1) return [bottleG(), heapG(COL.bottle, { color2: 0x8fd6bb, size: 0.026 }), bottleG(0x6fb8a0, COL.gold)];
  if (i === 2) return [chairG(true), join([chairG(true), ...wrench()]), chairG(false)];
  if (i === 3) return [cartonG(), cartonG(true), join([cartonG(true), paint(cylX(0.045, 0.12, -0.02, 0.13, 0, 24), COL.teal), paint(box(0.07, 0.1, 0.08, 0.06, 0.13, 0.02), COL.plum)])];
  if (i === 4) return [cartonG(), heapG(COL.card, { color2: COL.cream, flat: true, size: 0.024, n: 60 }), paperG()];
  return [hole(), join([hole(), paint(cylY(0.003, 0.11, 0, 0, 0, 8).rotateZ(0.9).translate(-0.01, 0.13, 0.03), COL.steel), paint(box(0.05, 0.045, 0.003, -0.066, 0.1, 0.02).rotateZ(0.0), COL.orange)]), join([jeansG(), ...patch(-0.066, 0.1, 0.0155)])];
};

class ReuseLab extends Lab {
  private card = -1;
  private put = X.cards.map(() => false);
  private asked = false;
  private phase = 0;
  private view = 0;
  private sets: THREE.Mesh[][];
  private minis: THREE.Mesh[];
  private miniK = X.cards.map(() => 0);
  private arrows: THREE.Mesh[];
  private deck: Deck | null = null;
  private bins: Deck | null = null;
  private ans: Deck | null = null;
  private ask: HTMLElement | null = null;
  private count: HTMLElement | null = null;
  private idle = 0;

  constructor(f: Frame) {
    super(f, REUSE, X);
    const M = f.c.M;
    f.S(box(2.5, 0.012, 1.3, 0, 0.006, 0), M.woodLight);
    for (const x of PAD) {
      f.S(cylY(0.22, 0.03, 0, 0, 0, 40), M.plinth, x, 0.027, PZ);
      f.S(new THREE.TorusGeometry(0.22, 0.008, 8, 48).rotateX(Math.PI / 2), M.olive, x, 0.042, PZ);
    }
    // 받침 사이 화살표
    this.arrows = [-0.36, 0.36].map((x) => {
      const m = new THREE.Mesh(join([paint(box(0.13, 0.02, 0.045, -0.02, 0, 0), COL.white), paint(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 3).rotateY(Math.PI / 2).translate(0.065, 0, 0), COL.white)]), M.off);
      m.position.set(x, 0.026, PZ);
      f.g.add(m);
      return m;
    });
    // 세 상자
    const crates: THREE.BufferGeometry[] = [];
    BIN.forEach((x, i) => {
      const c = KIND_COL[i]!;
      crates.push(paint(box(0.66, 0.02, 0.34, x, 0.022, BZ), COL.woodDark), paint(box(0.66, 0.22, 0.016, x, 0.12, BZ - 0.16), COL.wood), paint(box(0.66, 0.08, 0.016, x, 0.052, BZ + 0.16), c));
      for (const s of [-1, 1]) crates.push(paint(box(0.016, 0.16, 0.32, x + s * 0.322, 0.092, BZ), COL.wood));
    });
    f.solid(join(crates));
    f.g.add(tagSheet(BIN.map((x, i) => ({ text: X.bins[i]!, pos: [x, 0.31, BZ - 0.14] as [number, number, number], color: KIND_COL[i] })), 0.06));
    X.pads.forEach((t, i) => f.label(t, PAD[i]!, 0.06, PZ + 0.26));
    this.sets = X.cards.map((_, i) =>
      scene(i).map((g, k) => {
        const m = f.solid(g, PAD[k]!, 0.042, PZ);
        m.visible = false;
        return m;
      })
    );
    const seen = [0, 0, 0];
    this.minis = X.cards.map((q, i) => {
      const n = seen[q.kind]!++;
      const m = new THREE.Mesh(this.sets[i]![2]!.geometry, M.vc);
      m.position.set(BIN[q.kind]! + (n ? 0.15 : -0.15), 0.033, BZ - 0.01);
      f.g.add(m);
      return m;
    });
    DEV.report[REUSE.id] = () => ({ 카드: this.card, 넣음: this.put.map(Number), 물음: this.asked, err: 0 });
    this.reset();
    this.mount({ dist: 2.15, h: 0.98, look: 0.2, notes: ['simple'] });
  }
  protected build(p: ExpPanel): void {
    this.deck = new Deck(p.body, 'card', X.cards.length, this.act((i: number) => this.choose(i)), 'one');
    this.bins = new Deck(p.body, 'bin', 3, this.act((i: number) => this.drop(i)));
    this.count = el('p', 'ssn-count');
    p.body.appendChild(this.count);
    this.ask = el('p', 'ssn-tip', X.ask);
    p.body.appendChild(this.ask);
    this.ans = new Deck(p.body, 'ans', 3, this.act((i: number) => this.answer(i)), 'one');
    X.answers.forEach((t, i) => this.ans!.set(i, { text: t }));
  }
  protected closed(): void {
    this.deck = this.bins = this.ans = null;
    this.ask = this.count = null;
  }
  protected reset(): void {
    this.card = -1;
    this.put = X.cards.map(() => false);
    this.asked = false;
    this.phase = 0;
    this.idle = 0;
    this.deck?.order(this.easy ? [0, 1, 2, 3, 4, 5] : [4, 2, 0, 5, 1, 3]);
    this.paint();
  }
  private paint(pick = -1): void {
    const all = this.put.every(Boolean);
    X.cards.forEach((q, i) => this.deck?.set(i, { text: q.t, sub: this.easy ? q.hint : '', cls: this.put[i] ? 'good' : i === this.card ? 'sel' : '', off: this.put[i]!, blink: this.easy && this.card < 0 && i === this.put.indexOf(false) }));
    X.bins.forEach((t, i) => this.bins?.set(i, { text: t, sub: X.binSub[i]!, blink: this.easy && this.card >= 0 && X.cards[this.card]!.kind === i, off: all }));
    if (this.count) this.count.textContent = fill(X.count, { 수: this.put.filter(Boolean).length });
    if (this.ask) this.ask.style.display = this.asked ? '' : 'none';
    this.ans?.show(this.asked);
    X.answers.forEach((_, i) => this.ans?.set(i, { cls: pick === i ? (i === 0 ? 'good' : 'sel') : '' }));
  }
  private choose(i: number): void {
    if (this.put[i]) return;
    this.card = i;
    this.phase = 0;
    this.res?.set('', '');
    this.paint();
  }
  private drop(k: number): void {
    const q = X.cards[this.card];
    if (!q) {
      if (!this.put.every(Boolean)) this.res?.set('info', X.first);
      return;
    }
    if (q.kind !== k) {
      this.res?.set('bad', X.bad[q.kind]![k]!);
      return;
    }
    this.put[this.card] = true;
    this.card = -1;
    if (this.put.every(Boolean)) {
      this.asked = !this.easy;
      this.res?.set('ok', X.ok);
    } else this.res?.set('info', fill(X.good, { 이름: X.bins[k]! }));
    this.paint();
  }
  private answer(i: number): void {
    if (!this.asked) return;
    this.res?.set(i ? 'bad' : 'ok', i ? X.askBad : X.okAsk);
    this.paint(i);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [
      [0.6, () => this.choose(1)],
      [4.2, () => this.drop(0)],
      [7.4, () => this.drop(2)]
    ];
    let t = 8.8;
    for (const i of [0, 2, 3, 4, 5]) {
      out.push([t, () => this.choose(i)], [t + 3.6, () => this.drop(X.cards[i]!.kind)]);
      t += 4.8;
    }
    if (!this.easy) out.push([t + 0.8, () => this.answer(0)]);
    return out;
  }
  tick(dt: number): void {
    let show = this.card;
    if (!this.open) {
      this.idle += dt;
      show = Math.floor(this.idle / 5) % X.cards.length;
      if (show !== this.view) this.phase = 0;
    }
    if (show >= 0) this.view = show;
    this.phase += dt;
    // 세 받침이 차례로 나타난다. 넣은 뒤에도 마지막 카드의 모습은 남겨 둔다
    const t = this.phase;
    const at = [0, 0.9, 2.1];
    this.sets.forEach((s, i) =>
      s.forEach((m, k) => {
        const v = i === this.view && (show >= 0 || this.put[i]!) ? smooth(at[k]!, at[k]! + 0.45, t) : 0;
        m.visible = v > 0.01;
        m.scale.setScalar(Math.max(0.01, v));
        m.position.y = 0.042 + Math.sin(Math.PI * v) * 0.09;
      })
    );
    this.arrows.forEach((a, k) => (a.material = (show >= 0 || this.put[this.view]) && t > at[k + 1]! - 0.3 ? this.f.c.M.on : this.f.c.M.off));
    this.minis.forEach((m, i) => {
      this.miniK[i] = ease(this.miniK[i]!, this.put[i] || !this.open ? 1 : 0, dt, 6);
      m.visible = this.miniK[i]! > 0.02;
      m.scale.setScalar(Math.max(0.01, this.miniK[i]! * 0.72));
    });
  }
}

export const buildReuse = (f: Frame): Lab => new ReuseLab(f);
