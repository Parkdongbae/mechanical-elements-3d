// sustain-build 「건물 이음 벽」 — 가운데 건물 모형과 양옆의 이음 문 둘(건설·에너지). 궁금한 점 카드를 알맞은 문에 놓으면 문이 조금씩 열린다.
// 두 문이 모두 맞는 카드는 둘 다 인정한다. 자세한 내용은 다른 박물관에서 — 여기에는 에너지 숫자를 쓰지 않는다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { ease, el, photoStand, tagSheet } from '../common';
import { BUILD, X_BUILD as X, fill } from '../data';
import { COL, type V3, box, cylY, gable, join, paint, rodG, tubeG } from '../geo';
import { Deck, type Frame, Lab, DEV } from '../kit';

const DX = [-0.92, 0.92];
const D_COL = [COL.orange, COL.teal];
const DW = 0.42;
const DH = 0.74;
/** 문마다 맞는 카드 수(문이 열리는 몫) */
const NEED = [0, 1].map((d) => X.cards.filter((c) => c.ok.includes(d)).length);

class BuildLab extends Lab {
  private card = -1;
  private put = [-1, -1, -1, -1];
  private leaf: THREE.Mesh[];
  private feat: THREE.Object3D[];
  private lamp: THREE.Mesh;
  private k = [0, 0, 0, 0];
  private open2 = [0, 0];
  private deck: Deck | null = null;
  private doors: Deck | null = null;
  private count: HTMLElement | null = null;
  private idle = 0;

  constructor(f: Frame) {
    super(f, BUILD, X);
    const M = f.c.M;
    f.S(box(2.4, 0.012, 1.3, 0, 0.006, 0), M.woodLight);
    // ── 이음 문 둘 ──
    const frame: THREE.BufferGeometry[] = [];
    DX.forEach((x, i) => {
      const c = D_COL[i]!;
      for (const s of [-1, 1]) frame.push(paint(box(0.05, DH + 0.06, 0.1, x + s * (DW / 2 + 0.025), (DH + 0.06) / 2, -0.2), c));
      frame.push(paint(box(DW + 0.1, 0.07, 0.1, x, DH + 0.075, -0.2), c), paint(box(DW, DH, 0.01, x, DH / 2, -0.245), i ? 0xbfe6dc : 0xf6dcb4));
      // 문 뒤 그림: 건설 = 벽돌과 흙손 줄, 에너지 = 해와 번개 꼴
      if (i === 0) for (let r = 0; r < 6; r++) for (let k = 0; k < 3; k++) frame.push(paint(box(0.11, 0.05, 0.012, x - 0.125 + k * 0.125 + (r % 2 ? 0.03 : -0.02), 0.1 + r * 0.07, -0.236), COL.red));
      else frame.push(paint(cylY(0.1, 0.012, 0, 0, 0, 30).rotateX(Math.PI / 2).translate(x, 0.5, -0.236), COL.gold), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => paint(box(0.05, 0.014, 0.012, 0.145, 0, 0).rotateZ((k * Math.PI) / 4).translate(x, 0.5, -0.236), COL.orange)), paint(box(0.2, 0.12, 0.012, x, 0.18, -0.236), COL.navy));
    });
    f.solid(join(frame));
    this.leaf = DX.map((x, i) => f.solid(join([paint(box(DW - 0.01, DH - 0.01, 0.028, (DW / 2) * (i ? -1 : 1), DH / 2, 0), COL.cream), ...[0.2, 0.54].map((y) => paint(box(DW - 0.12, 0.24, 0.01, (DW / 2) * (i ? -1 : 1), y, 0.016), D_COL[i]!)), paint(cylY(0.012, 0.03, 0, 0, 0, 14).rotateX(Math.PI / 2).translate((i ? -1 : 1) * (DW - 0.05), 0.37, 0.028), COL.gold)]), x + (i ? DW / 2 : -DW / 2), 0.004, -0.16));
    // ── 건물 모형(앞이 트인 두 층) ──
    const h: THREE.BufferGeometry[] = [paint(box(0.86, 0.04, 0.5, 0, 0.03, 0), COL.steel), paint(box(0.8, 0.03, 0.46, 0, 0.33, 0), COL.cream), paint(box(0.8, 0.56, 0.02, 0, 0.33, -0.23), COL.cream), ...[-1, 1].map((s) => paint(box(0.02, 0.56, 0.46, s * 0.4, 0.33, 0), COL.cream)), paint(box(0.02, 0.27, 0.42, 0.02, 0.19, 0), COL.cream)];
    // 창과 살림
    for (const x of [-0.2, 0.2]) h.push(paint(box(0.18, 0.13, 0.008, x, 0.48, -0.217), 0x9fd0ea));
    h.push(paint(box(0.2, 0.03, 0.12, -0.2, 0.15, -0.05), COL.wood), ...[-1, 1].map((s) => paint(box(0.02, 0.1, 0.1, -0.2 + s * 0.08, 0.1, -0.05), COL.woodDark)), paint(box(0.24, 0.07, 0.14, 0.2, 0.09, -0.08), COL.plum), paint(box(0.24, 0.12, 0.03, 0.2, 0.14, -0.15), COL.plum), paint(box(0.22, 0.08, 0.16, -0.18, 0.385, -0.06), COL.blue), paint(box(0.07, 0.03, 0.12, -0.25, 0.435, -0.06), COL.white));
    // 아직 손보지 않은 민 지붕: 늘 있어서 태양 전지판을 먼저 놓아도 판이 허공에 뜨지 않는다. 지붕 카드를 놓으면 붉은 지붕이 이것을 덮는다
    h.push(paint(box(0.86, 0.04, 0.52, 0, 0.63, 0), COL.cream), paint(gable(0.96, 0.234, 0.606).translate(0, 0.65, 0), COL.steel));
    f.solid(join(h));
    // 카드마다 건물에서 달라지는 것: 기둥과 지붕 · 태양 전지판(전선 두 가닥) · 두꺼운 벽 · 꺼진 불
    const frameG = [...[-1, 1].flatMap((s) => [-1, 1].map((q) => paint(box(0.045, 0.6, 0.045, s * 0.41, 0.33, q * 0.23), COL.woodDark))), paint(box(0.98, 0.03, 0.6, 0, 0.635, 0), COL.woodDark), paint(gable(0.98, 0.24, 0.62).translate(0, 0.65, 0), COL.red)];
    const solar = new THREE.Group();
    // 지붕 앞면(기울기 0.24 : 0.31)에 붙인 판
    f.solid(join([paint(box(0.42, 0.012, 0.22), COL.navy), ...[-1, 0, 1].map((i) => paint(box(0.006, 0.014, 0.22, i * 0.105, 0, 0), COL.white)), paint(box(0.42, 0.014, 0.006), COL.white)]), 0.1, 0.782, 0.164, solar).rotation.x = Math.atan2(0.24, 0.31);
    f.solid(join([-1, 1].map((s) => paint(tubeG([[0.3, 0.79, 0.164 + s * 0.012], [0.44, 0.79, 0.17 + s * 0.012], [0.52, 0.74, 0.18 + s * 0.012], [0.53, 0.5, 0.18 + s * 0.012], [0.53, 0.2, 0.18 + s * 0.012]], 0.005, 48, 6), s > 0 ? COL.red : COL.black)).concat(paint(box(0.05, 0.12, 0.08, 0.53, 0.14, 0.18), COL.white))), 0, 0, 0, solar);
    f.g.add(solar);
    this.feat = [f.solid(join(frameG)), solar, f.solid(join([...[-1, 1].map((s) => paint(box(0.035, 0.54, 0.44, s * 0.372, 0.33, 0), COL.gold)), paint(box(0.7, 0.54, 0.03, 0, 0.33, -0.204), COL.gold)].concat([-0.2, 0.2].map((x) => paint(box(0.2, 0.15, 0.034, x, 0.48, -0.202), 0xbfe3f2)))))];
    f.S(rodG([-0.2, 0.31, 0.02], [-0.2, 0.27, 0.02], 0.004, 6), M.steelDark);
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 18, 12), M.lamp);
    this.lamp.position.set(-0.2, 0.25, 0.02);
    f.g.add(this.lamp);
    f.g.add(tagSheet(DX.map((x, i) => ({ text: X.doors[i]!, pos: [x, DH + 0.19, -0.16] as V3, color: D_COL[i] })), 0.05));
    f.label(X.labels.house, 0, 0.07, 0.42);
    photoStand(f.c, f.slot, 0, { lx: -1.95, lz: -0.45, y: 1.4, width: 1.05, index: 0 });
    photoStand(f.c, f.slot, 0, { lx: 1.95, lz: -0.45, y: 1.4, width: 1.05, index: 1 });
    DEV.report[BUILD.id] = () => ({ 카드: this.card, 놓음: this.put, 문: this.open2, err: 0 });
    this.reset();
    this.mount({ dist: 2.3, h: 0.9, look: 0.42, notes: ['simple'] });
  }
  protected build(p: ExpPanel): void {
    this.deck = new Deck(p.body, 'card', 4, this.act((i: number) => this.choose(i)), 'one');
    this.doors = new Deck(p.body, 'door', 2, this.act((i: number) => this.drop(i)), 'two');
    this.count = el('p', 'ssn-count');
    p.body.appendChild(this.count);
  }
  protected closed(): void {
    this.deck = this.doors = null;
    this.count = null;
  }
  protected reset(): void {
    this.card = -1;
    this.put = [-1, -1, -1, -1];
    this.idle = 0;
    this.paint();
  }
  private paint(): void {
    const all = this.put.every((v) => v >= 0);
    X.cards.forEach((q, i) => this.deck?.set(i, { text: q.t, sub: this.put[i]! >= 0 ? X.doors[this.put[i]!]! : '', cls: this.put[i]! >= 0 ? 'good' : i === this.card ? 'sel' : '', off: this.put[i]! >= 0, blink: this.easy && this.card < 0 && i === this.put.indexOf(-1) }));
    X.doors.forEach((t, i) => this.doors?.set(i, { text: t, sub: X.doorSub[i]!, off: all, blink: this.easy && this.card >= 0 && X.cards[this.card]!.ok.includes(i) }));
    if (this.count) this.count.textContent = fill(X.count, { 수: this.put.filter((v) => v >= 0).length });
  }
  private choose(i: number): void {
    if (this.put[i]! >= 0) return;
    this.card = i;
    this.res?.set('', '');
    this.paint();
  }
  private drop(d: number): void {
    const q = X.cards[this.card];
    if (!q) {
      this.res?.set('info', X.first);
      return;
    }
    if (!q.ok.includes(d)) {
      this.res?.set('bad', q.bad);
      return;
    }
    this.put[this.card] = d;
    this.card = -1;
    const say = fill(q.ok.length > 1 ? X.both : X.good, { 문: X.doors[d]! });
    const all = this.put.every((v) => v >= 0);
    this.res?.set(all ? 'ok' : 'info', all ? `${q.ok.length > 1 ? `${say} ` : ''}${X.ok}` : say);
    this.paint();
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.8, () => this.choose(0)],
      [2.4, () => this.drop(1)],
      [6, () => this.drop(0)],
      [8.5, () => this.choose(1)],
      [10, () => this.drop(1)],
      [12.5, () => this.choose(2)],
      [14, () => this.drop(0)],
      [18, () => this.choose(3)],
      [19.5, () => this.drop(1)]
    ];
  }
  tick(dt: number): void {
    let put = this.put;
    if (!this.open) {
      this.idle = (this.idle + dt) % 16;
      put = [0, 1, 0, 1].map((d, i) => (this.idle > 1 + i * 2.4 && this.idle < 14 ? d : -1));
    }
    const all = put.every((v) => v >= 0);
    put.forEach((v, i) => (this.k[i] = ease(this.k[i]!, v >= 0 || (i === this.card && this.open) ? 1 : 0, dt, 5)));
    this.feat.forEach((o, i) => {
      const k = this.k[i]!;
      o.visible = k > 0.02;
      o.position.y = (1 - k) * (i === 2 ? 0 : 0.22);
      o.scale.setScalar(i === 2 ? 1 : 0.8 + 0.2 * k);
    });
    // 쓰지 않는 방의 불: 카드를 놓으면 꺼진다
    this.lamp.material = put[3]! >= 0 ? this.f.c.M.off : this.f.c.M.lamp;
    this.open2 = this.open2.map((v, d) => ease(v, all ? 1 : (put.filter((q) => q === d).length / NEED[d]!) * 0.6, dt, 3));
    this.leaf.forEach((m, i) => (m.rotation.y = (i ? 1 : -1) * 1.75 * this.open2[i]!));
  }
}

export const buildBuild = (f: Frame): Lab => new BuildLab(f);
