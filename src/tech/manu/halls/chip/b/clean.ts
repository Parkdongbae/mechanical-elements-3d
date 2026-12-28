// chip-cleanroom 깨끗한 방 — 천장 필터로 걸러 낸 공기가 위에서 작업대를 지나 바닥 거름망으로 흘러 먼지를 쓸어 낸다. 사람이 움직이면 입자가 늘고, 흐르는 공기가 다시 줄인다.
// 입자 수는 체험용 숫자(기준선 3,520개만 국제 표준 5등급 값). 하나도 없게 되지는 않는다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, clamp01, btn, el, rng } from '../common';
import { CLEAN, X_CLEAN as X, fill } from '../data';
import { DEV, Lab, addRow, bar, flip, picks, show, type Bar, type Flip, type Frame, type Picks } from '../kit';
import { COL, box, cylY, paint } from '../mech';
import { Boxes, Dots, personG } from '../props';

const LIMIT = 3520;
const FULL = 14000;
const N = 150;
/** 셀 입자 크기마다의 비율(작은 입자까지 세면 많아진다) */
const SIZE = [2.9, 1, 0.24];
const HW = 1.15;
const TOP = 1.2;

class CleanLab extends Lab {
  private flow = false;
  private filter = false;
  private size = 1;
  private n = 9000;
  private stir = 0;
  private moved = false;
  private hold = 0;
  private time = 0;
  private dust: Dots;
  private air: Boxes;
  private who: THREE.Mesh;
  private seed: { x: number; y: number; z: number; s: number }[];
  private ui: { flow: Flip; filter: Flip; sizeBox: HTMLElement; size: Picks; band: Bar; plain: Bar } | null = null;

  constructor(f: Frame) {
    super(f, CLEAN);
    const still: THREE.BufferGeometry[] = [
      // 바닥 거름망 · 뒷벽 · 옆 기둥 · 천장 틀
      paint(box(HW * 2 + 0.1, 0.05, 0.9, 0, 0.025, 0), COL.steel),
      paint(box(HW * 2 + 0.1, TOP, 0.03, 0, TOP / 2 + 0.05, -0.46), 0xdfe7f0),
      paint(box(HW * 2 + 0.1, 0.05, 0.9, 0, TOP + 0.13, 0), COL.steel),
      ...[-1, 1].flatMap((s) => [-0.43, 0.43].map((z) => paint(box(0.04, TOP + 0.1, 0.04, s * (HW + 0.03), TOP / 2 + 0.06, z), COL.steel)))
    ];
    for (let i = 0; i < 18; i++) still.push(paint(box(0.05, 0.006, 0.84, -HW + 0.1 + i * 0.123, 0.053, 0), COL.dark));
    // 천장 필터 넷(주름)
    for (let i = 0; i < 4; i++) {
      const x = -HW + 0.31 + i * 0.565;
      still.push(paint(box(0.52, 0.07, 0.82, x, TOP + 0.07, 0), COL.white));
      for (let k = 0; k < 8; k++) still.push(paint(box(0.012, 0.012, 0.78, x - 0.22 + k * 0.063, TOP + 0.03, 0), 0x9fb4cc));
    }
    // 작업대와 웨이퍼
    still.push(paint(box(0.8, 0.04, 0.42, -0.4, 0.46, 0), COL.steel), ...[-0.74, -0.06].flatMap((x) => [-0.16, 0.16].map((z) => paint(cylY(0.016, 0.4, x, 0.25, z, 10), COL.steel))));
    still.push(paint(cylY(0.13, 0.012, -0.5, 0.486, 0.02, 40), 0x5a86c8), paint(cylY(0.13, 0.012, -0.2, 0.486, 0.02, 40), 0x6a9ad8));
    f.still(still);
    this.who = f.solid(personG(0.74, 0xf2f6fa, true), 0.55, 0.055, 0.1);
    this.dust = new Dots(f.g, N, 0.011, 0xd06a3a);
    this.air = new Boxes(f.g, 26, 0x7fc0ff, { opacity: 0.55, basic: true });
    const r = rng(9);
    this.seed = Array.from({ length: N }, () => ({ x: -HW + 0.06 + r() * (HW * 2 - 0.12), y: r(), z: -0.38 + r() * 0.78, s: 0.6 + r() * 0.8 }));
    const L = X.labels;
    f.label(L.filter, -0.95, TOP + 0.24, 0.45);
    f.label(L.bench, -0.4, 0.4, 0.26);
    f.label(L.wafer, -0.32, 0.56, 0.2);
    f.label(L.floor, -0.95, -0.02, 0.48);
    f.label(L.person, 0.6, 0.9, 0.3);
    DEV.report[CLEAN.id] = () => ({ flow: this.flow, filter: this.filter, size: this.size, n: Math.round(this.n), counted: Math.round(this.counted()), moved: this.moved, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const flow = flip('flow', X.flow[0]!, X.flow[1]!, () => this.act(() => this.setFlow(!this.flow), true));
    const filter = flip('filter', X.filter[0]!, X.filter[1]!, () => this.act(() => this.setFilter(!this.filter), true));
    addRow(b, flow.b, filter.b);
    addRow(b, btn(X.move, 'move', () => this.act(() => this.move(), true)));
    const sizeBox = el('div');
    b.appendChild(sizeBox);
    sizeBox.appendChild(el('p', 'chp-sec', X.sizeHead));
    const size = picks(sizeBox, 'size', X.sizes, 1, (i) => this.act(() => this.setSize(i), true));
    b.appendChild(el('p', 'chp-sec', X.bar));
    const band = bar(b, X.sizes[1]!, [0, LIMIT / FULL]);
    const plain = bar(b, '');
    b.appendChild(el('p', 'mk-exp-note', X.limit));
    this.ui = { flow, filter, sizeBox, size, band, plain };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.flow = this.filter = !this.open; // 닫혀 있을 때는 켜진 모습
    this.size = this.open && !this.easy ? 2 : 1;
    this.n = this.open ? 9000 : 1400;
    this.stir = 0;
    this.moved = false;
    this.hold = 0;
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.flow.set(this.flow);
    u.filter.set(this.filter);
    u.size.set(this.size);
    show(u.sizeBox, !this.easy);
    show(u.band.root, this.size === 1);
    show(u.plain.root, this.size !== 1);
  }
  private counted(): number {
    return this.n * SIZE[this.size]!;
  }
  private setFlow(v: boolean): void {
    this.flow = v;
    this.moved = false;
    this.sync();
    this.say();
  }
  private setFilter(v: boolean): void {
    this.filter = v;
    this.moved = false;
    this.sync();
    this.say();
  }
  private setSize(i: number): void {
    this.size = i;
    this.sync();
    this.say();
  }
  private move(): void {
    this.stir = 2.2;
    this.moved = this.flow && this.filter; // 공기를 걸러 흘리는 동안 움직인 것만 센다
    this.hold = 0;
    this.say();
  }
  private say(): void {
    if (this.done) return;
    this.hold = 0;
    if (!this.flow) this.res?.set('bad', X.noFlow);
    else if (!this.filter) this.res?.set('bad', X.noFilter);
    else if (this.size !== 1) this.res?.set('bad', X.wrongSize);
    else this.res?.set('info', this.moved ? X.moved : '');
    if (this.flow && this.filter && this.size === 1 && !this.moved) this.res?.set('', '');
  }
  protected busy(): boolean {
    return this.moved && !this.over();
  }
  private over(): boolean {
    return this.hold < 0;
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.6, () => this.setFlow(true)],
      [3.0, () => this.setFilter(true)],
      [3.6, () => this.setSize(1)],
      [6.4, () => this.move()]
    ];
  }
  tick(dt: number, _t: number): void {
    this.time += dt;
    // 가만히 두면 다가가는 수: 걸러서 흘리면 적고, 거르지 않거나 흐르지 않으면 많다
    const rest = this.flow ? (this.filter ? 1300 : 9500) : 12500;
    this.n += (rest - this.n) * (1 - Math.exp(-dt * (this.flow ? 1.1 : 0.35)));
    if (this.stir > 0) {
      this.stir -= dt;
      this.n = Math.min(13500, this.n + dt * 6500);
    }
    // 사람: 움직일 때 좌우로 오간다
    this.who.position.x = 0.55 + (this.stir > 0 ? Math.sin((2.2 - this.stir) * 5.7) * 0.2 : 0);
    const seen = Math.round(clamp01(this.n / FULL) * N);
    for (let i = 0; i < N; i++) {
      const s = this.seed[i]!;
      const fall = this.flow ? (1 - ((s.y + this.time * 0.42 * s.s) % 1)) : 0.5 + 0.46 * Math.sin(this.time * 0.12 * s.s + s.y * 40);
      const y = 0.08 + fall * (TOP - 0.1);
      const wob = this.flow ? 0.015 : 0.07;
      this.dust.put(i, s.x + Math.sin(this.time * 0.6 + i) * wob, y, s.z + Math.cos(this.time * 0.5 + i * 2) * wob, i < seen ? s.s : 0);
    }
    this.dust.show(N);
    // 흐르는 공기: 위에서 아래로 내려오는 옅은 줄
    for (let i = 0; i < 26; i++) {
      const k = (i * 0.37 + this.time * 0.55) % 1;
      const x = -HW + 0.1 + ((i * 5) % 26) * 0.082;
      this.air.put(i, x, TOP - 0.16 - k * (TOP - 0.24), 0.3 - (i % 3) * 0.28, 0.007, this.flow ? 0.13 : 0, 0.007);
    }
    this.air.show(26);
    const u = this.ui;
    if (!u) return;
    const c = this.counted();
    const text = fill(X.unit, { 수: (Math.round(c / 100) * 100).toLocaleString('ko-KR') });
    const ok = c <= LIMIT && this.size === 1;
    u.band.set(c / FULL, text, ok ? 'rgba(80,180,110,.85)' : 'rgba(224,110,70,.85)');
    u.plain.set(c / FULL, `${X.sizes[this.size]!} · ${text}`, 'rgba(125,140,165,.85)');
    if (this.done || this.hold < 0) return;
    const good = this.flow && this.filter && ok;
    if (good && !this.moved && this.res?.kind() !== 'info' && !this.showing) this.res?.set('info', X.below);
    this.hold = good && this.moved && this.stir <= 0 ? this.hold + dt : 0;
    if (this.hold > 0.7) {
      this.hold = -1;
      this.finish(X.ok);
    }
  }
}

export function buildClean(f: Frame): Part {
  const l = new CleanLab(f);
  l.mount({ dist: 2.75, h: 0.95, look: 0.62, notes: X.notes, wide: 1.15, bubbleY: 2.6 });
  return { update: (dt, t) => l.update(dt, t) };
}
