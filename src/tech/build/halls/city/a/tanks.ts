// 물을 다루는 칸을 한 줄로 놓은 모형(정수장·하수 처리장이 함께 쓴다). 왼쪽 칸이 조금 높아 물이 오른쪽으로 저절로 흘러간다.
// 칸은 관이 늘 가지고 있고(움직이지 않음), 물·알갱이·흐름은 놓은 칸 수 n 만큼만 보인다. 물 색이 칸마다 맑아지는 것은 그림 표현이다.

import * as THREE from 'three';
import { clamp01 } from '../common';
import type { Frame } from '../kit';
import { Beads, Boxes, COL, box, cylY, join, paint, type V3 } from '../mech';

/** 칸 속의 일: sand 모래 가라앉음 · mix 섞기 · floc 덩어리 키우기 · settle 덩어리 가라앉음 · filter 모래와 자갈 · dose 소독 · clear 맑은 물 · air 공기 방울과 미생물 */
export type Kind = 'sand' | 'mix' | 'floc' | 'settle' | 'filter' | 'dose' | 'clear' | 'air';
export interface TankSpec {
  name: string;
  kind: Kind;
  /** 물의 맑기 0(끌어온 물) ~ 1(맑은 물) */
  clean: number;
}

const D = 0.52;
const H = 0.42;
const DROP = 0.03;
const SAND = new THREE.Color(COL.sand);
const GRAVEL = new THREE.Color(COL.gravel);
const SLUDGE = new THREE.Color(0x6f5a3e);
const FLOC = new THREE.Color(0xc9a867);
const BUBBLE = new THREE.Color(0xf4ffff);
const DOSE = new THREE.Color(0xf6e27a);
const LIFE = new THREE.Color(0x8f7a3a);

export class TankRow {
  private water: Boxes;
  private bits: Beads;
  private flow: Beads;
  private names: THREE.Mesh;
  readonly w: number;
  private col = new THREE.Color();
  /** 칸마다 찬 정도(놓이면 차오른다) */
  private lv: number[];
  constructor(
    readonly f: Frame,
    readonly g: THREE.Object3D,
    readonly specs: readonly TankSpec[],
    readonly raw: number,
    readonly pure: number,
    readonly x0 = -1.86,
    readonly x1 = 1.86
  ) {
    const n = specs.length;
    this.w = (x1 - x0) / n;
    this.lv = specs.map(() => 0);
    const s: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) {
      const cx = this.cx(i);
      const b = this.base(i);
      s.push(paint(box(this.w, b + 0.03, D, cx, (b + 0.03) / 2, 0), COL.concreteDark));
      s.push(paint(box(this.w, H, 0.03, cx, b + H / 2, -D / 2 + 0.015), COL.concrete));
      s.push(paint(box(this.w, 0.05, 0.03, cx, b + 0.055, D / 2 - 0.015), COL.concrete));
      // 왼쪽 벽: 위에 물이 넘어가는 홈
      s.push(paint(box(0.022, H - 0.06, D, cx - this.w / 2 + 0.011, b + (H - 0.06) / 2, 0), COL.concrete));
      if (specs[i]!.kind === 'mix' || specs[i]!.kind === 'floc') s.push(paint(box(0.05, 0.05, 0.05, cx, b + H + 0.1, 0), COL.iron), paint(cylY(0.008, 0.3, cx, b + H - 0.05, 0, 8), COL.steel), paint(box(0.012, 0.02, D - 0.04, cx, b + H + 0.07, 0), COL.iron));
      if (specs[i]!.kind === 'dose') s.push(paint(cylY(0.05, 0.1, cx, b + H + 0.12, 0, 14), COL.white), paint(cylY(0.008, 0.07, cx, b + H + 0.04, 0, 8), COL.steel), paint(box(0.012, 0.02, D - 0.04, cx, b + H + 0.06, 0), COL.iron));
      if (specs[i]!.kind === 'air') s.push(paint(box(this.w - 0.08, 0.02, 0.03, cx, b + 0.05, 0.1), COL.iron), paint(cylY(0.012, H + 0.1, cx + this.w / 2 - 0.05, b + H / 2 + 0.06, 0.1, 8), COL.steel));
    }
    s.push(paint(box(0.022, H - 0.06, D, x1 - 0.011, this.base(n - 1) + (H - 0.06) / 2, 0), COL.concrete));
    const m = new THREE.Mesh(join(s), f.c.M.vc);
    g.add(m);
    this.water = new Boxes(n * 3, f.c.M.bar, [0, 0.4, 0], 2.2);
    this.bits = new Beads(150, f.c.M.rod, [0, 0.4, 0.2], 2.2, 0.011);
    this.flow = new Beads(60, f.c.M.rod, [0, 0.5, 0.2], 2.4, 0.013);
    g.add(this.water.mesh, this.bits.mesh, this.flow.mesh);
    this.names = f.tags(g, specs.map((q, i) => [q.name, this.cx(i), this.base(i) - 0.0 + 0.105, D / 2 + 0.045] as const), 0.054);
  }
  cx(i: number): number {
    return this.x0 + this.w * (i + 0.5);
  }
  base(i: number): number {
    return 0.03 + DROP * (this.specs.length - 1 - i);
  }
  /** 물 겉면의 높이 */
  top(i: number): number {
    return this.base(i) + 0.03 + (H - 0.1) * this.lv[i]!;
  }
  /** airless = 공기를 불어 넣지 않음: 공기 통부터 뒤의 칸은 그 앞 칸보다 맑아지지 못한다 */
  color(i: number, airless = false): THREE.Color {
    const a = airless ? this.specs.findIndex((q) => q.kind === 'air') : -1;
    return this.col.set(this.raw).lerp(new THREE.Color(this.pure), this.specs[a > 0 && i >= a ? a - 1 : i]!.clean);
  }
  /** 곧바로 n 칸까지 채운 모습 */
  snap(n: number): void {
    this.lv = this.lv.map((_, i) => (i < n ? 1 : 0));
  }
  /**
   * n = 놓은 칸 수, run = 물이 흐르는 정도(0~1), air = 공기 통의 공기, names = 이름표를 보일 칸 수
   */
  draw(dt: number, t: number, o: { n: number; run: number; air?: boolean; names?: number }): void {
    const { water, bits, flow, specs, w } = this;
    water.begin();
    bits.begin();
    flow.begin();
    specs.forEach((q, i) => {
      const goal = i < o.n ? 1 : 0;
      this.lv[i] = clamp01(this.lv[i]! + Math.sign(goal - this.lv[i]!) * Math.min(Math.abs(goal - this.lv[i]!), dt * 1.6));
      const lv = this.lv[i]!;
      if (lv <= 0.01) return;
      const cx = this.cx(i);
      const b = this.base(i) + 0.03;
      const h = (H - 0.1) * lv;
      const iw = w - 0.026;
      let bot = b;
      if (q.kind === 'filter') {
        water.put([cx + 0.011, b + 0.035, 0], [iw, 0.07, D - 0.07], GRAVEL);
        water.put([cx + 0.011, b + 0.125, 0], [iw, 0.11, D - 0.07], SAND);
        bot = b + 0.18;
      }
      const wh = Math.max(0, b + h - bot);
      water.put([cx + 0.011, bot + wh / 2, 0], [iw, wh, D - 0.064], this.color(i, o.air === false));
      const z = D / 2 - 0.026;
      const X = (k: number): number => cx + 0.011 + (((k * 0.618) % 1) - 0.5) * (iw - 0.05);
      const at = (x: number, y: number, c: THREE.Color, k = 1): void => {
        if (y > bot + 0.01 && y < b + h - 0.01) bits.put([x, y, z], c, k);
      };
      const cyc = (k: number, v: number): number => (t * v * (0.4 + 0.6 * o.run) + k * 0.37) % 1;
      if (q.kind === 'sand') for (let k = 0; k < 10; k++) at(X(k), b + h * (1 - cyc(k, 0.3)), SAND, 0.8);
      if (q.kind === 'mix') for (let k = 0; k < 18; k++) at(cx + 0.011 + Math.cos(t * 2.4 + k * 2.1) * (0.04 + 0.012 * (k % 9)), b + 0.04 + ((k * 0.29) % 1) * (h - 0.07), FLOC, 0.5);
      if (q.kind === 'floc') for (let k = 0; k < 12; k++) at(cx + 0.011 + Math.cos(t * 0.9 + k * 2.1) * (0.04 + 0.016 * (k % 7)), b + 0.05 + ((k * 0.29) % 1) * (h - 0.09), FLOC, 1.1 + 0.5 * (k % 3));
      if (q.kind === 'settle') {
        water.put([cx + 0.011, b + 0.022, 0.004], [iw, 0.044, D - 0.064], SLUDGE);
        for (let k = 0; k < 9; k++) at(X(k), b + 0.04 + (h - 0.08) * (1 - cyc(k, 0.16)), FLOC, 1.5);
      }
      if (q.kind === 'filter') for (let k = 0; k < 6; k++) at(X(k), b + h - (h - 0.18) * cyc(k, 0.2), FLOC, 0.45);
      if (q.kind === 'dose') for (let k = 0; k < 4; k++) at(X(k), b + h - (h - 0.05) * cyc(k, 0.3), DOSE, 0.6);
      if (q.kind === 'air') {
        if (o.air !== false) for (let k = 0; k < 16; k++) at(X(k) + 0.006 * Math.sin(t * 5 + k), b + 0.03 + (h - 0.05) * cyc(k, 0.55), BUBBLE, 0.7);
        for (let k = 0; k < 7; k++) at(X(k + 3), b + 0.06 + (h - 0.12) * (0.5 + 0.4 * Math.sin(t * (o.air === false ? 0 : 0.7) + k * 1.7)), LIFE, 1.3);
      }
    });
    // 흐름: 칸에서 칸으로 넘어가는 물방울(놓은 칸까지만)
    if (o.run > 0 && o.n > 0) {
      const path: V3[] = [];
      for (let i = 0; i < o.n; i++) {
        const y = this.top(i) + 0.012;
        path.push([this.cx(i) - w / 2 + 0.03, y, D / 2 - 0.12], [this.cx(i) + w / 2 - 0.03, y, D / 2 - 0.12]);
      }
      flow.flow(path, t, 0.12, 0.42, this.col.setHex(0xe9fffb));
    }
    water.end();
    bits.end();
    flow.end();
    const k = Math.min(specs.length, o.names ?? o.n);
    this.names.visible = k > 0;
    this.names.geometry.setDrawRange(0, 6 * k);
  }
}
