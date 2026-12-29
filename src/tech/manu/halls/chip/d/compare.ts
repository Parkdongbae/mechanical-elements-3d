// chip-compare 그때 → 지금 — 담는 수 · 소자 잇기 · 깎기 세 줄을 한 줄 안에서만 견준다. 쉬움은 여섯 단추를 모두 읽고, 보통은 카드를 「그때/지금」 칸에 넣는다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, el } from '../common';
import { COMPARE, X_CMP as X, fill } from '../data';
import { DEV, Lab, Sorter, setText, show, type Frame } from '../kit';
import { COL, archG, ball, box, coneY, cylY, cylZ, paint } from '../mech';
import { Boxes } from '../props';

const COLX = [-1.02, 0, 1.02];
const OFF = 0.24;
const spot = (i: number): number => COLX[Math.floor(i / 2)]! + (i % 2 ? OFF : -OFF);

class CompareLab extends Lab {
  private seen = Array<boolean>(6).fill(false);
  private put = Array<boolean>(6).fill(false);
  private sel = -1;
  private last = -1;
  private pads: Boxes;
  private spin: THREE.Mesh;
  private time = 0;
  private ui: { read: HTMLElement; cards: HTMLButtonElement[]; sort: Sorter; count: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, COMPARE);
    const y = 0.05;
    const [a, b, c, d, e, g] = [0, 1, 2, 3, 4, 5].map(spot) as [number, number, number, number, number, number];
    const pins = (x: number): THREE.BufferGeometry[] => [-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => paint(box(0.04, 0.012, 0.02, x + s * 0.13, y + 0.035, -0.075 + i * 0.05), COL.alu)));
    const devs = (x: number, col: number): THREE.BufferGeometry[] => [-0.1, 0, 0.1].map((q) => paint(box(0.05, 0.02, 0.08, x + q, y + 0.09, 0), col));
    f.still([
      // 진공관: 밑동 · 다리 · 유리 안의 전극(유리는 따로)
      paint(cylY(0.075, 0.09, a, y + 0.045, 0), COL.black),
      paint(cylY(0.045, 0.16, a, y + 0.19, 0), COL.steel),
      paint(cylY(0.008, 0.24, a, y + 0.21, 0, 10), COL.orange),
      // 칩(감싼 모습)
      paint(box(0.22, 0.05, 0.22, b, y + 0.045, 0), COL.black),
      paint(cylY(0.014, 0.003, b - 0.08, y + 0.0715, -0.08, 14), COL.steel),
      ...pins(b),
      // 게르마늄 조각과 금선
      paint(box(0.32, 0.08, 0.18, c, y + 0.04, 0), COL.ge),
      ...devs(c, COL.teal),
      ...[-0.1, 0].map((q) => archG([c + q, y + 0.1, 0], [c + q + 0.1, y + 0.1, 0], 0.1, 0.005, COL.gold)),
      // 실리콘 조각 · 산화막 · 입힌 금속선
      paint(box(0.32, 0.06, 0.18, d, y + 0.03, 0), COL.si),
      paint(box(0.32, 0.02, 0.18, d, y + 0.07, 0), COL.oxide),
      ...devs(d, COL.teal),
      paint(box(0.27, 0.014, 0.034, d, y + 0.106, 0), 0x6f7c8e),
      // 손으로 맞추는 기계: 받침 · 덩어리 · 공구 · 손잡이 기둥
      paint(box(0.34, 0.05, 0.24, e, y + 0.025, 0), COL.navy),
      paint(box(0.18, 0.06, 0.12, e - 0.03, y + 0.08, 0), COL.alu),
      paint(box(0.05, 0.34, 0.05, e - 0.03, y + 0.22, -0.1), COL.teal),
      paint(box(0.06, 0.05, 0.14, e - 0.03, y + 0.36, -0.05), COL.teal),
      paint(cylY(0.012, 0.22, e - 0.03, y + 0.225, 0.0, 12), COL.brass),
      paint(cylZ(0.01, 0.06, e + 0.12, y + 0.09, 0.13, 10), COL.steel),
      paint(box(0.03, 0.07, 0.03, e + 0.12, y + 0.07, 0.1), COL.steel),
      // 컴퓨터가 움직이는 기계: 덮개 · 창 안의 공구 · 화면
      paint(box(0.36, 0.05, 0.26, g, y + 0.025, 0), COL.navy),
      paint(box(0.34, 0.34, 0.03, g, y + 0.22, -0.11), COL.white),
      paint(box(0.03, 0.34, 0.2, g - 0.155, y + 0.22, 0), COL.white),
      paint(box(0.1, 0.34, 0.2, g + 0.13, y + 0.22, 0), COL.white),
      paint(box(0.34, 0.03, 0.24, g, y + 0.405, 0), COL.white),
      paint(box(0.07, 0.07, 0.008, g + 0.13, y + 0.28, 0.104), 0x4a90e8),
      paint(box(0.05, 0.03, 0.008, g + 0.13, y + 0.2, 0.104), COL.dark),
      paint(cylY(0.012, 0.2, g - 0.05, y + 0.29, 0, 12), COL.brass),
      paint(box(0.12, 0.08, 0.1, g - 0.05, y + 0.09, 0), COL.alu)
    ]);
    const glass = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.2, 6, 24).translate(a, y + 0.24, 0), f.c.M.glass);
    f.g.add(glass);
    this.spin = f.solid([paint(new THREE.TorusGeometry(0.05, 0.008, 8, 28), COL.red), paint(box(0.094, 0.01, 0.01), COL.steel), paint(box(0.01, 0.094, 0.01), COL.steel), paint(ball(0.012, 0, 0.05, 0.012, 10), COL.black), paint(coneY(0.012, 0.012, 0.02), COL.steel)], e + 0.12, y + 0.09, 0.17);
    this.pads = new Boxes(f.g, 6, 0xffffff);
    const L = X.labels;
    [L.count, L.join, L.cut].forEach((t, i) => f.label(t, COLX[i]!, 0.72, 0));
    for (let i = 0; i < 6; i++) f.label(i % 2 ? L.now : L.then, spot(i), 0.56, 0);
    DEV.report[COMPARE.id] = () => ({ easy: this.easy, seen: this.seen, put: this.put, sel: this.sel, bins: X.cards.map((q) => q.bin), done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const read = el('div', 'chp-pick');
    const cards = X.cards.map((q, i) => {
      const c = btn('', `read${i}`, () => this.act(() => this.read(i)), '');
      c.style.flex = '1 1 45%';
      c.append(el('span', '', q.name), el('small', '', q.hint));
      read.appendChild(c);
      return c;
    });
    b.appendChild(read);
    const sort = new Sorter(b, X.cards, X.bins, (i) => this.act(() => this.pick(i)), (k) => this.act(() => this.drop(k)));
    const count = el('p', 'chp-count');
    b.appendChild(count);
    this.ui = { read, cards, sort, count };
  }
  protected extra(p: ExpPanel): void {
    const t = document.createElement('table');
    t.className = 'chp-table';
    t.createCaption().textContent = X.table;
    for (const [name, use] of X.rows) {
      const r = t.insertRow();
      const h = document.createElement('th');
      h.scope = 'row';
      h.textContent = name;
      r.append(h);
      r.insertCell().textContent = use;
    }
    p.body.appendChild(t);
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.seen.fill(false);
    this.put.fill(false);
    this.sel = this.last = -1;
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    show(u.read, this.easy);
    show(u.sort.root, !this.easy);
    show(u.count, this.easy);
    u.cards.forEach((c, i) => (c.className = this.seen[i] ? 'good' : ''));
    u.sort.update(false, this.sel, this.put);
    setText(u.count, `${X.seen} ${fill(X.count, { 수: this.seen.filter(Boolean).length })}`);
  }
  private read(i: number): void {
    this.seen[i] = true;
    this.last = i;
    const t = X.cards[i]!.tell;
    if (this.seen.every(Boolean)) this.finish(`${t} ${X.ok}`);
    else this.res?.set('info', t);
    this.sync();
  }
  private pick(i: number): void {
    this.last = i;
    if (this.put[i]) {
      this.put[i] = false;
      this.sel = -1;
      this.res?.set('info', fill(X.taken, { 이름: X.cards[i]!.name }));
    } else {
      this.sel = i;
      this.res?.set('', '');
    }
    this.sync();
  }
  private drop(k: number): void {
    const i = this.sel;
    if (i < 0) this.res?.set('info', X.pick);
    else if (X.cards[i]!.bin !== k) this.res?.set('bad', X.wrongBin[k]!);
    else {
      this.put[i] = true;
      this.sel = -1;
      const t = X.cards[i]!.tell;
      if (this.put.every(Boolean)) this.finish(`${t} ${X.ok}`);
      else this.res?.set('info', t);
    }
    this.sync();
  }
  protected demoSteps(): [number, () => void][] {
    if (this.easy) return X.cards.map((_, i): [number, () => void] => [0.6 + i * 2.2, () => this.read(i)]);
    return X.cards.flatMap((q, i): [number, () => void][] => [
      [0.6 + i * 2.2, () => this.pick(i)],
      [1.4 + i * 2.2, () => this.drop(q.bin)]
    ]);
  }
  tick(dt: number, _t: number): void {
    this.time += dt;
    this.spin.rotation.z = Math.sin(this.time * 0.9) * 1.6;
    for (let i = 0; i < 6; i++) {
      const lit = this.seen[i] || this.put[i];
      this.pads.put(i, spot(i), 0, 0.01, 0.44, 0.048, 0.42, i === this.sel || i === this.last ? COL.gold : lit ? 0x7fd6a0 : i % 2 ? 0x8fb8ea : 0xc4b49c);
    }
    this.pads.show(6);
  }
}

export function buildCompare(f: Frame): Part {
  const l = new CompareLab(f);
  l.mount({ dist: 2.75, h: 0.95, look: 0.32, notes: X.notes, wide: 1.2 });
  return { update: (dt, t) => l.update(dt, t) };
}
