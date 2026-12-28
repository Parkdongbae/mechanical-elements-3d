// craft-celadon-why 청자는 왜, 누가 — 청자 병 하나를 겉모습 · 유약을 반만 떼어 낸 모습 · 반으로 자른 모습 · 굽이 보이게 뒤집은 모습으로 본다.
// 오른쪽에는 나온 차례를 놓아 볼 네 그릇(해무리굽 청자 · 비색 청자 · 분청사기 · 백자)이 있다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, ease, el, photoStand } from '../common';
import { CELWHY, X_WHY as X } from '../data';
import { DEV, Lab, Order, picks, setText, show, type Frame, type Picks } from '../kit';
import { COL, box, cylY, join, lathe, paint, type V2 } from '../mech';
import { bowlG, curve, potG } from '../props';

/** 병 바깥 윤곽(아래 → 위) */
const VASE = curve([[0.105, 0], [0.11, 0.03], [0.1, 0.05], [0.12, 0.14], [0.165, 0.28], [0.2, 0.4], [0.195, 0.48], [0.15, 0.55], [0.085, 0.585], [0.062, 0.61], [0.065, 0.64], [0.082, 0.66]]);
const T = 0.022;
const G = 0.012;
const PALE = 0xc7b8a0;
const BUN = 0xa8a79a;

/** 돌림 꼴의 잘린 두 면(반만 돌렸을 때 드러나는 단면): x = ±, z = 0 평면 */
function cutFace(out: V2[], inn: V2[], color: number): THREE.BufferGeometry[] {
  return [1, -1].map((s) => {
    const sh = new THREE.Shape([...out, ...[...inn].reverse()].map(([r, y]) => new THREE.Vector2(s * r, y)));
    return paint(new THREE.ShapeGeometry(sh), color);
  });
}

class WhyLab extends Lab {
  private vase = new THREE.Group();
  private models: THREE.Mesh[];
  private marks: THREE.Mesh[];
  private view = 0;
  private seen = new Set<number>();
  private n = 0;
  private bad = -1;
  private tilt = 0;
  private spin = 0;
  private ui: { view: Picks; ord: Order; ask: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, CELWHY, X);
    this.vase.position.set(-0.45, 0.42, 0.05);
    f.g.add(this.vase);
    const glaze = VASE.map(([r, y]) => [r + G, y] as V2);
    const inner = (list: V2[], t: number): V2[] => list.filter(([, y]) => y >= 0.03).map(([r, y]) => [r - t, y]);
    const H = Math.PI;
    const add = (list: THREE.BufferGeometry[]): THREE.Mesh => {
      const m = new THREE.Mesh(join(list), f.c.M.vcShine);
      m.position.y = -0.33;
      m.castShadow = true;
      this.vase.add(m);
      return m;
    };
    // 해무리굽: 굽 둘레가 넓고 두툼하며 가운데만 오목하다
    const foot = (): THREE.BufferGeometry[] => [paint(lathe([[0.046, -0.001], [0.05, -0.005], [0.1, -0.005], [0.114, 0.004]], 48), PALE), paint(new THREE.CircleGeometry(0.047, 40).rotateX(Math.PI / 2).translate(0, -0.0015, 0), COL.celadon)];
    const whole = [paint(potG(glaze, T + G, 56), COL.celadon), ...foot()];
    // 유약을 반만 뗀 모습: 앞의 오른쪽 반은 흙이 드러난다
    const half = [paint(potG(VASE, T, 56), PALE), paint(lathe(glaze, 40, Math.PI / 2 + 0.3, H + 0.2), COL.celadon), paint(lathe([...glaze].reverse().map(([r, y]) => [r - G * 0.9, y] as V2), 40, Math.PI / 2 + 0.3, H + 0.2), COL.celadon), ...foot()];
    // 반으로 자른 모습(뒤쪽 반만). 자른 면에서 흙과 유약이 갈린다
    const cut = [
      paint(potG(glaze, T + G, 40, Math.PI / 2, H), COL.celadon),
      ...cutFace(VASE, [[0.0001, 0.03], ...inner(VASE, T)], PALE).map((g) => g.translate(0, 0, 0.001)),
      ...cutFace(glaze, VASE, COL.teal).map((g) => g.translate(0, 0, 0.002)),
      ...cutFace(inner(VASE, T), inner(VASE, T + G * 0.8), COL.teal).map((g) => g.translate(0, 0, 0.003)),
      paint(box(0.2, 0.03, 0.001, 0, 0.015, 0.002), PALE)
    ];
    this.models = [add(whole), add(half), add(cut)];
    const holder = [paint(cylY(0.2, 0.05, -0.45, 0.025, 0.05, 40), COL.woodDark), paint(cylY(0.13, 0.04, -0.45, 0.07, 0.05, 36), COL.wood)];
    // 네 그릇(차례 놓기의 그림)
    const sx = [0.32, 0.62, 0.95, 1.26];
    for (const x of sx) holder.push(paint(cylY(0.125, 0.05, x, 0.025, 0.12, 32), COL.wood));
    f.still(holder);
    const mini = (k: number, t: number): THREE.BufferGeometry => potG(VASE.map(([r, y]) => [r * k, y * k]), t * k, 36);
    const jar = curve([[0.05, 0], [0.055, 0.02], [0.1, 0.09], [0.115, 0.16], [0.095, 0.225], [0.055, 0.25], [0.056, 0.272], [0.062, 0.28]]);
    const band = jar.filter(([, y]) => y > 0.085 && y < 0.228).map(([r, y]) => [r + 0.0016, y] as V2);
    f.solid(
      join([
        paint(bowlG(0.125), 0x9caf8c).translate(sx[0]!, 0.05, 0.12),
        paint(mini(0.52, T), COL.celadon).translate(sx[1]!, 0.05, 0.12),
        paint(potG(jar, 0.012, 36), BUN).translate(sx[2]!, 0.05, 0.12),
        // 분청사기: 흰 흙을 바른 띠
        paint(lathe(band, 36), COL.whiteClay).translate(sx[2]!, 0.05, 0.12),
        paint(potG(jar, 0.012, 36), COL.white).translate(sx[3]!, 0.05, 0.12)
      ]),
      0,
      0,
      0,
      true
    );
    const L = X.labels;
    const up = [0.24, 0.47, 0.4, 0.4];
    sx.forEach((x, i) => f.label(L.set[i]!, x + (i === 0 ? -0.02 : 0), up[i]! + (i % 2 ? 0.1 : 0), 0.12));
    this.marks = [f.tag(f.g, L.glaze, 0, 0, 0), f.tag(f.g, L.body, 0, 0, 0), f.tag(f.g, L.foot, 0, 0, 0)];
    DEV.report[CELWHY.id] = () => ({ view: this.view, seen: this.seen.size, n: this.n, done: this.done, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const view = picks(b, 'view', X.views, -1, (i) => this.act(() => this.look(i), true));
    const ask = el('p', 'crf-tip');
    b.appendChild(ask);
    const ord = new Order(b, X.plain, X.mix, (i) => this.act(() => this.card(i)));
    this.ui = { view, ord, ask };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.view = 0;
    this.seen.clear();
    this.n = 0;
    this.bad = -1;
    this.spin = 0;
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.view.set(this.seen.size ? this.view : -1);
    u.view.buttons.forEach((b, i) => b.classList.toggle('good', this.seen.has(i) && i !== this.view));
    show(u.ord.root, !this.easy);
    show(u.ask, !this.easy);
    setText(u.ask, this.n === 4 ? '' : this.seen.size < 4 ? X.first : X.askCards);
    u.ord.set(this.n, this.bad);
  }
  private look(i: number): void {
    this.view = i;
    this.spin = 0;
    this.seen.add(i);
    this.sync();
    if (this.easy && this.seen.size === 4 && !this.done) this.finish(`${X.says[i]!} ${X.ok}`);
    else this.res?.set('info', X.says[i]!);
  }
  private card(i: number): void {
    if (i < this.n) return;
    if (this.seen.size < 4) {
      this.res?.set('info', X.first);
      return;
    }
    if (i !== this.n) {
      this.bad = i;
      this.sync();
      this.res?.set('bad', X.bad);
      return;
    }
    this.bad = -1;
    this.n++;
    this.sync();
    if (this.n === 4) this.finish(X.okN);
    else this.res?.set('info', X.cards[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [0, 1, 2, 3].map((i) => [0.4 + i * 3, () => this.look(i)]);
    if (!this.easy) for (let i = 0; i < 4; i++) s.push([12.8 + i * 1.4, () => this.card(i)]);
    return s;
  }

  tick(dt: number, _t: number): void {
    const v = this.open ? this.view : 0;
    this.models.forEach((m, i) => (m.visible = i === (v === 3 ? 0 : v)));
    this.tilt = ease(this.tilt, v === 3 ? 1.95 : 0, dt || 0.02, 5);
    if (v === 0) this.spin += dt * 0.4;
    this.vase.rotation.set(-this.tilt, v === 1 ? 0.35 : v === 0 ? this.spin : 0, 0);
    // 뒤집을 때는 받침에 걸리지 않게 들어 올린다(손잡이 없는 그림이라 아래에 받침대를 둔다)
    this.vase.position.y = 0.42 + 0.18 * Math.min(1, this.tilt);
    const [g, b, ft] = this.marks as [THREE.Mesh, THREE.Mesh, THREE.Mesh];
    g.visible = this.open && (v === 1 || v === 2);
    b.visible = g.visible;
    ft.visible = this.open && v === 3 && this.tilt > 1.6;
    if (v === 1) {
      g.position.set(-0.78, 0.6, 0.12);
      b.position.set(-0.06, 0.6, 0.12);
    } else if (v === 2) {
      g.position.set(-0.76, 0.52, 0.08);
      b.position.set(-0.08, 0.3, 0.08);
    }
    ft.position.set(-0.45, 0.98, 0.3);
  }
}

export function buildCelWhy(f: Frame): Part {
  const l = new WhyLab(f);
  l.mount({ dist: 2.5, h: 0.5, look: 0.45, lookX: 0.32, notes: X.notes, wide: 1.15 });
  photoStand(f.c, f.slot, 0, { lx: -2.2, lz: -0.4, y: 1.45, width: 0.8 });
  return { update: (dt, t) => l.update(dt, t) };
}
