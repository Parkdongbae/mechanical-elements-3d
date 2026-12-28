// craft-compare 그때 → 지금(견줌) — 다섯 자를 같은 비율(실제의 2배)로 나란히 세워 길이를 견주고, 같은 청자를 다른 불로 구운 두 그릇을 나란히 놓는다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, ease, el } from '../common';
import { COMPARE, X_CMP as X, X_RULER, fill } from '../data';
import { DEV, Lab, bar, picks, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, cylY, join, paint } from '../mech';
import { bowlG } from '../props';

const K = 0.02;
const X0 = -1.22;
const STEP = 0.31;
const BASE = 0.08;
const HUE = [0xd8aa52, 0x7fa0c8, 0x9ab87a, 0xc98a5a, 0xb48ac0];
const R = X_RULER.rulers;
/** 짧은 자부터의 차례 */
const SORT = R.map((_, i) => i).sort((a, b) => R[a]!.cm - R[b]!.cm);

class CompareLab extends Lab {
  private rods: THREE.Mesh[];
  private sel = -1;
  private seen = new Set<number>();
  private n = 0;
  private bad = -1;
  private ui: { p: Picks; b: Bar } | null = null;

  constructor(f: Frame) {
    super(f, COMPARE, X);
    const still: THREE.BufferGeometry[] = [paint(box(1.62, BASE, 0.34, X0 + STEP * 2, BASE / 2, -0.02), COL.woodDark)];
    const bx = [0.72, 1.22];
    for (const x of bx) still.push(paint(cylY(0.2, 0.08, x, 0.04, 0.05, 36), COL.wood));
    // 자를 견줄 가로줄이 그려진 뒤판
    still.push(paint(box(1.62, 1.12, 0.02, X0 + STEP * 2, BASE + 0.56, -0.17), 0xefe6d0));
    for (let i = 1; i < 6; i++) still.push(paint(box(1.62, 0.004, 0.002, X0 + STEP * 2, BASE + i * 0.2, -0.159), 0xb9a988));
    f.still(still);
    this.rods = R.map((r, i) => {
      const h = r.cm * K;
      const marks = Array.from({ length: 9 }, (_, k) => paint(box(k === 4 ? 0.05 : 0.03, 0.004, 0.0225, k === 4 ? 0 : 0.0101, ((k + 1) * h) / 10, 0), COL.black));
      return f.solid(join([paint(box(0.05, h, 0.02, 0, h / 2, 0), HUE[i]!), ...marks]), X0 + i * STEP, BASE, 0.0);
    });
    R.forEach((r, i) => f.label(r.name, X0 + i * STEP, 0.04, 0.17));
    // 같은 그릇, 다른 불
    const bowls = [0x86b8a4, COL.tan].map((k, i) => paint(bowlG(0.17), k).translate(bx[i]!, 0.08, 0.05));
    f.solid(join(bowls), 0, 0, 0, true);
    f.label(X.labels.blue, bx[0]! + 0.02, 0.35, 0.05);
    f.label(X.labels.brown, bx[1]!, 0.45, 0.05);
    DEV.report[COMPARE.id] = () => ({ sel: this.sel, seen: this.seen.size, n: this.n, 차례: SORT, done: this.done, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const pk = picks(b, 'rod', R.map((r) => r.name), -1, (i) => this.act(() => this.pick(i), this.easy));
    this.ui = { p: pk, b: bar(b, X.seen) };
  }
  protected extra(p: ExpPanel): void {
    const t = el('table', 'crf-table');
    t.appendChild(el('caption', '', X.table));
    for (const [a, d] of X.rows) {
      const r = el('tr');
      r.append(el('th', '', a), el('td', '', d));
      t.appendChild(r);
    }
    p.body.appendChild(t);
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.sel = this.bad = -1;
    this.seen.clear();
    this.n = 0;
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.p.set(this.sel);
    u.p.buttons.forEach((b, i) => {
      b.classList.toggle('good', i !== this.sel && (this.easy ? this.seen.has(i) : SORT.indexOf(i) < this.n));
      b.classList.toggle('bad', i === this.bad);
    });
    const n = this.easy ? this.seen.size : this.n;
    u.b.set(n / 5, fill(X.count, { 수: n }), 'rgba(63,154,132,.8)');
  }
  private pick(i: number): void {
    const r = R[i]!;
    const v = { 자: r.name, 길이: r.cm, 쓰임: r.use };
    if (this.easy) {
      this.sel = i;
      this.seen.add(i);
      this.sync();
      const text = fill(X.tell, v);
      if (this.seen.size === 5 && !this.done) this.finish(`${text} ${X.ok}`);
      else this.res?.set('info', text);
      return;
    }
    const at = SORT.indexOf(i);
    if (at < this.n) return;
    this.sel = i;
    this.bad = at === this.n ? -1 : i;
    if (at !== this.n) {
      this.sync();
      this.res?.set('bad', X.bad);
      return;
    }
    this.n++;
    this.sync();
    const text = fill(X.right, v);
    if (this.n === 5) this.finish(`${text} ${X.ok}`);
    else this.res?.set('info', text);
  }
  protected demoSteps(): [number, () => void][] {
    return SORT.map((i, k) => [0.5 + k * 1.9, () => this.pick(i)]);
  }
  tick(dt: number, _t: number): void {
    // 고른 자는 앞으로 조금 나온다(높이는 그대로라 길이를 견줄 수 있다)
    this.rods.forEach((m, i) => (m.position.z = dt ? ease(m.position.z, this.open && i === this.sel ? 0.09 : 0, dt, 8) : 0));
  }
}

export function buildCompare(f: Frame): Part {
  const l = new CompareLab(f);
  l.mount({ dist: 2.75, h: 0.6, look: 0.5, notes: X.notes, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
