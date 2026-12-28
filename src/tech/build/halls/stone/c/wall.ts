// stone-wall 돌 쌓는 법 — 실제 크기 성돌(너비 30·두께 20 cm)을 한 단씩 다섯 단. 바닥·세로 이음·물림(퇴물림)을 고른다.
// 잘못 고른 것은 둘째 단에서 드러난다(기울기·벌어진 이음으로만 보이고 무너지는 모습은 그리지 않는다).

import * as THREE from 'three';
import { btn, clamp01, ease, rng, type Part } from '../common';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { WALL, fill } from '../data';
import { DEV, Lab, bar, picks, type Bar, type Frame, type Hint, type Picks, type Step } from '../kit';
import { X_WALL as X } from '../labs';
import { Beads, Blocks, COL, box, join, paint, rock, type V3 } from '../mech';
const [SW, SH, SD] = [0.3, 0.2, 0.26];
const COLS = 6;
const ROWS = 5;
const G = 0.16;
/** 벽 앞면의 자리·채움의 뒤쪽 끝 */
const ZF = 0.34;
const ZB = -0.6;

class WallLab extends Lab {
  private base = -1;
  private joint = -1;
  private inset = 0;
  private n = 0;
  private fault = '';
  private drop = 1;
  private lean = 0;
  private open2 = 0;
  private wall = new THREE.Group();
  private stones: Blocks;
  private back: Blocks;
  private rockBase: THREE.Mesh;
  private softBase: THREE.Mesh;
  private beads: Beads;
  private tagBase: THREE.Mesh[];
  private tagStone: THREE.Mesh;
  private ui: { base: Picks; joint: Picks; inset: { input: HTMLInputElement; set(v: number): void }; lay: HTMLButtonElement; bar: Bar } | null = null;

  constructor(f: Frame) {
    super(f, WALL, X);
    // 벽 뒤의 땅(비탈)
    f.still(join([paint(box(2.6, 0.06, 1.5, 0, 0.03, 0), COL.soilDark)]));
    const steps = [paint(box(2.3, G - 0.06, 1.2, 0, 0.06 + (G - 0.06) / 2, -0.1), COL.stoneDark), paint(box(2.3, 0.05, 0.12, 0, 0.085, 0.56), COL.stone)];
    this.rockBase = f.solid(join(steps));
    this.softBase = f.solid(join([paint(box(2.3, G - 0.06, 1.32, 0, 0.06 + (G - 0.06) / 2, -0.04), COL.soilLight), ...Array.from({ length: 14 }, (_, i) => paint(rock(0.05, 0.03, 0.05, 90 + i, 0.2).translate(-1.05 + i * 0.16, G + 0.005, 0.45 + (i % 3) * 0.04), COL.soil))]));
    f.g.add(this.wall);
    this.wall.position.set(0, G, ZF);
    this.stones = new Blocks(COLS * ROWS + ROWS, rock(1, 1, 1, 12, 0.05), f.c.M.many, [0, 0.5, 0], 1.6);
    this.back = new Blocks(ROWS, new THREE.BoxGeometry(1, 1, 1), f.c.M.many, [0, 0.5, 0], 1.6);
    const r = rng(77);
    const c = new THREE.Color();
    for (let i = 0; i < this.stones.n; i++) this.stones.color(i, c.set(COL.stone).lerp(new THREE.Color(COL.stoneLight), r()));
    for (let i = 0; i < ROWS; i++) this.back.color(i, c.set(i % 2 ? COL.soil : COL.soilLight));
    this.wall.add(this.stones.mesh, this.back.mesh);
    this.beads = new Beads(80, f.c.M.sign, [0, 0.5, 0], 1.6, 0.016);
    this.wall.add(this.beads.mesh);
    this.tagBase = X.labels.base.map((t) => f.tags(f.g, [[t, -0.72, 0.1, 0.72]], 0.05));
    this.tagStone = f.tags(f.g, [[X.labels.stone, 0.42, 0.1, 0.72]], 0.046);
    DEV.report[WALL.id] = () => ({ base: this.base, joint: this.joint, inset: this.inset, n: this.n, fault: this.fault });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const base = picks(b, 'base', X.base, (i) => this.act(() => this.change(() => (this.base = i))), X.baseHead);
    const joint = picks(b, 'joint', X.joint, (i) => this.act(() => this.change(() => (this.joint = i))), X.jointHead);
    const inset = p.slider({ label: X.inset, min: 0, max: 10, step: 1, value: 0, format: (v) => `${v} cm`, onInput: (v) => this.act(() => this.change(() => (this.inset = v))) });
    inset.input.dataset.k = 'inset';
    const lay = btn(X.lay, 'lay', () => this.act(() => this.lay()), 'mk-btn mk-btn-primary');
    b.appendChild(lay);
    this.ui = { base, joint, inset, lay, bar: bar(b, X.count) };
  }
  protected reset(): void {
    this.base = this.open ? -1 : 1;
    this.joint = this.open ? -1 : 1;
    this.inset = this.open ? 0 : 4;
    this.n = this.open ? 0 : ROWS;
    this.fault = '';
    this.drop = 1;
    this.lean = this.open2 = 0;
  }
  protected closed(): void {
    this.ui = null;
  }
  private change(f: () => void): void {
    const key = (): string => `${this.base}/${this.joint}/${this.inset}`;
    const was = key();
    f();
    if (was === key()) return;
    const used = this.n > 0;
    this.n = 0;
    this.fault = '';
    this.res?.set(used ? 'info' : '', used ? X.fresh : '');
  }
  /** 고른 방법의 흠(첫 단에서는 아직 드러나지 않는다) */
  private why(): string {
    if (this.base === 0) return X.soft;
    if (this.joint === 0) return X.line;
    return this.inset < 2 ? X.flat : this.inset > 6 ? X.far : '';
  }
  private lay(): void {
    if (this.base < 0 || this.joint < 0) return this.info(X.pick);
    if (this.fault) return this.bad(this.fault);
    this.n++;
    this.drop = 0;
    if (this.n >= 2) this.fault = this.why();
    if (this.fault) this.bad(this.fault);
    else if (this.n === ROWS) this.complete(X.ok);
    else this.info(fill(X.layed, { 수: this.n }));
  }
  protected sync(): void {
    const u = this.ui!;
    u.base.set(this.base);
    u.joint.set(this.joint);
    if (Number(u.inset.input.value) !== this.inset) u.inset.set(this.inset);
    u.lay.disabled = this.base < 0 || this.joint < 0;
    u.bar.set(this.n / ROWS, `${this.n}단`, 'rgba(155,123,85,.85)');
  }
  protected hint(): Hint | null {
    const u = this.ui!;
    if (this.base !== 1) return [X.tips[0]!, u.base.buttons[1]];
    if (this.joint !== 1) return [X.tips[1]!, u.joint.buttons[1]];
    if (this.inset < 2 || this.inset > 6) return [X.tips[2]!, u.inset.input];
    return [X.tips[3]!, u.lay];
  }
  protected demoSteps(): Step[] {
    const list: Step[] = [
      [0.6, () => this.change(() => ((this.base = 1), (this.joint = 0), (this.inset = 4)))],
      [1.8, () => this.lay()],
      [3.2, () => this.lay()],
      [7.4, () => this.change(() => (this.joint = 1))]
    ];
    for (let i = 0; i < ROWS; i++) list.push([9 + i * 1.6, () => this.lay()]);
    return list;
  }
  tick(dt: number, t: number): void {
    this.drop = dt ? clamp01(this.drop + dt / 0.5) : 1;
    // 무른 흙: 앞으로 기울고, 한 줄 이음: 돌기둥 사이가 벌어진다
    this.lean = ease(this.lean, this.fault === X.soft ? 0.09 : 0, dt || 1, 2.4);
    this.open2 = ease(this.open2, this.fault === X.line ? 1 : 0, dt || 1, 2.4);
    this.wall.rotation.x = this.lean;
    this.wall.position.y = G - this.lean * 0.35;
    this.rockBase.visible = this.base !== 0;
    this.softBase.visible = this.base === 0;
    this.tagBase[0]!.visible = this.base === 0;
    this.tagBase[1]!.visible = this.base === 1;
    this.tagStone.visible = this.n > 0;
    const step = this.inset / 100;
    const W = COLS * SW;
    let i = 0;
    for (let r = 0; r < ROWS; r++) {
      const on = r < this.n;
      const fall = r === this.n - 1 ? (1 - this.drop) ** 2 * 0.22 : 0;
      const y = SH * (r + 0.5) + fall;
      const z = -SD / 2 - step * r;
      const stag = this.joint !== 0 && r % 2 === 1;
      // 엇갈린 단은 양 끝에 반쪽 돌을 둔다
      for (let k = 0; k <= COLS; k++, i++) {
        if (!on || (!stag && k === COLS)) {
          this.stones.hide(i);
          continue;
        }
        const half = stag && (k === 0 || k === COLS);
        const x = stag ? (k === 0 ? -W / 2 + SW / 4 : k === COLS ? W / 2 - SW / 4 : -W / 2 + k * SW) : -W / 2 + (k + 0.5) * SW;
        this.stones.set(i, [x * (1 + 0.035 * this.open2 * (r + 1)), y, z], [(half ? SW / 2 : SW) - 0.008, SH - 0.004, SD]);
      }
      if (on) {
        const d = ZF - ZB - SD - step * r;
        this.back.set(r, [0, y, -SD - step * r - d / 2], [W - 0.02, SH, d]);
      } else this.back.hide(r);
    }
    const paths: V3[][] = [];
    if (this.n >= 2 && this.drop >= 1 && !this.fault) {
      for (const s of [[1, 1, 1, 1], [1, -1, 1, -1], [-1, 1, -1, 1], [-1, -1, -1, -1]]) {
        const stag = (this.n - 1) % 2 === 1;
        let x = stag ? 0 : SW / 2;
        const p: V3[] = [[x, SH * (this.n - 0.5), 0.03 - step * (this.n - 1)]];
        for (let r = this.n - 2; r >= 0; r--) {
          x += s[this.n - 2 - r]! * (SW / 2);
          p.push([x, SH * (r + 0.5), 0.03 - step * r]);
        }
        p.push([x, -0.05, 0.05]);
        paths.push(p);
      }
    }
    this.beads.set(paths, t, 0.1, 0.14);
  }
}

export function buildWall(f: Frame): Part {
  const lab = new WallLab(f);
  lab.mount({ dist: 3.0, h: 1.35, look: 0.6, side: -1.3, legend: ['load'], notes: ['simple'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
