// stone-compare 그때 → 지금 — 지레와 비탈길의 비를 바꾸며 힘(줄어듦)과 거리(늘어남), 일(그대로)을 막대로 견준다. 비탈은 마찰이 없다고 친다.

import * as THREE from 'three';
import { el, smooth, type Part } from '../common';
import { COMPARE, COMPARE_CARDS, fill } from '../data';
import { DEV, Lab, Todo, bar, cards, picks, setText, type Bar, type Frame, type Hint, type Picks, type Step } from '../kit';
import { X_COMP as X } from '../labs';
import { Arrows, C_PULL, C_PUSH, COL, box, cylZ, join, paint, rock, rodG, slab, type V3 } from '../mech';

const RATIO = [
  [2, 4, 6],
  [2, 4, 8]
];
const G = 0.06;
/** 지레: 길이·받침점 높이·돌이 오르는 높이 */
const LEN = 2.3;
const PIV = 0.17;
const UP = 0.075;
/** 짐 쪽 끝의 x */
const XE = -1.2;
/** 비탈: 높이·꼭대기 x */
const H = 0.32;
const XT = 1.06;
const Z = 0.12;

class CompareLab extends Lab {
  private tool = 0;
  private ratio = 1;
  private seen: Set<number>[] = [new Set(), new Set()];
  private touched = false;
  private lever: THREE.Mesh;
  private pivot: THREE.Mesh;
  private rest: THREE.Mesh;
  private load: THREE.Mesh;
  private ramps: THREE.Mesh[];
  private sled: THREE.Mesh;
  private rope: THREE.Mesh;
  private arrows: Arrows;
  private tagL: THREE.Mesh;
  private tagR: THREE.Mesh;
  private ui: { tool: Picks; ratio: Picks; head: HTMLElement; bars: Bar[]; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, COMPARE, X);
    f.still(join([paint(box(3.06, G, 1.1, 0, G / 2, 0), COL.soilLight)]));
    // 원점 = 짐의 무게가 걸리는 곳. 거기서 누르는 곳까지가 LEN 이고 양 끝은 조금 더 나온다
    this.lever = f.solid(paint(box(LEN + 0.21, 0.045, 0.11, (LEN - 0.09) / 2, 0, 0), COL.wood));
    this.pivot = f.solid(paint(slab([[-0.09, 0], [0.09, 0], [0, PIV - 0.022]], -0.1, 0.1), COL.stoneDark));
    // 들기 전에 지레의 짐 쪽 끝이 놓여 있는 낮은 받침
    this.rest = f.solid(paint(box(0.16, PIV - 0.08, 0.2, XE + 0.1, G + (PIV - 0.08) / 2, 0), COL.woodDark));
    this.load = f.solid(paint(rock(0.27, 0.22, 0.24, 6, 0.08).translate(0, 0.11, 0), COL.stone));
    this.ramps = RATIO[1]!.map((r) => {
      const w = Math.sqrt(r * r - 1) * H;
      return f.solid(join([paint(slab([[XT - w, G], [XT + 0.4, G], [XT + 0.4, G + H], [XT, G + H]], Z - 0.24, Z + 0.2), COL.soil), paint(cylZ(0.022, 0.34, XT + 0.36, G + H + 0.02, Z - 0.02), COL.woodDark)]));
    });
    this.sled = f.solid(join([paint(box(0.32, 0.03, 0.2, 0, 0.015, 0), COL.woodDark), paint(rock(0.25, 0.19, 0.2, 6, 0.08).translate(0, 0.125, 0), COL.stone)]));
    this.rope = f.solid(paint(rodG([0, -0.5, 0], [0, 0.5, 0], 1, 8), COL.rope));
    this.arrows = new Arrows(2, f.c.M.sign, [0, 0.5, 0], 2, 0.018);
    f.g.add(this.arrows.group);
    this.tagL = f.tags(f.g, [[X.labels.pivot, 0, 0, 0]], 0.046);
    this.tagR = f.tags(f.g, [[X.labels.ramp, XT - 0.02, G + 0.1, Z + 0.23]], 0.046);
    DEV.report[COMPARE.id] = () => ({ tool: this.tool, ratio: this.ratio, seen: this.seen.map((s) => [...s]) });
  }
  protected build(b: HTMLElement): void {
    const tool = picks(b, 'tool', X.tools, (i) => this.act(() => { if (i !== this.tool) (this.tool = i), (this.touched = false), this.res?.set('', ''); }), X.toolHead);
    const head = el('p', 'stn-sec', X.ratioHead[0]!);
    b.appendChild(head);
    const ratio = picks(b, 'ratio', X.ratios[0]!, (i) => this.act(() => this.pick(i), false, true));
    this.ui = { tool, ratio, head, bars: X.bars.map((t) => bar(b, t)), todo: new Todo(b, X.todo) };
  }
  protected reset(): void {
    this.tool = 0;
    this.ratio = 1;
    this.touched = !this.open;
    this.seen = [new Set(), new Set()];
  }
  protected closed(): void {
    this.ui = null;
  }
  private get r(): number {
    return RATIO[this.tool]![this.ratio]!;
  }
  private pick(i: number): void {
    this.ratio = i;
    this.touched = true;
    this.seen[this.tool]!.add(i);
    const text = fill(this.tool ? X.ramp : X.lever, { 수: this.r });
    if (this.seen.every((s) => s.size === 3)) this.complete(`${text} ${X.ok}`);
    else this.info(text);
  }
  protected sync(): void {
    const u = this.ui!;
    u.tool.set(this.tool);
    setText(u.head, X.ratioHead[this.tool]!);
    u.ratio.buttons.forEach((q, i) => {
      setText(q, X.ratios[this.tool]![i]!);
      q.classList.toggle('done', this.seen[this.tool]!.has(i));
    });
    u.ratio.set(this.touched ? this.ratio : -1);
    const on = this.touched;
    u.bars[0]!.set(on ? 1 / this.r : 0, on ? fill(X.force, { 수: this.r }) : '', this.tool ? 'rgba(92,156,255,.8)' : 'rgba(232,85,60,.75)');
    u.bars[1]!.set(on ? this.r / 8 : 0, on ? fill(X.far, { 수: this.r }) : '', 'rgba(155,123,85,.9)');
    u.bars[2]!.set(on ? 0.5 : 0, on ? X.same : '', 'rgba(80,170,110,.75)');
    u.todo.set(this.seen.map((s) => s.size === 3));
  }
  protected hint(): Hint | null {
    const u = this.ui!;
    const i = this.seen[0]!.size < 3 ? 0 : 1;
    if (this.tool !== i) return [X.tips[i]!, u.tool.buttons[i]];
    const k = [0, 1, 2].find((n) => !this.seen[i]!.has(n)) ?? 0;
    return [X.tips[i]!, u.ratio.buttons[k]];
  }
  protected demoSteps(): Step[] {
    const list: Step[] = [];
    for (let k = 0; k < 2; k++) {
      list.push([0.5 + k * 11, () => ((this.tool = k), (this.touched = false))]);
      for (let i = 0; i < 3; i++) list.push([1.4 + k * 11 + i * 3.4, () => this.pick(i)]);
    }
    return list;
  }
  tick(_dt: number, t: number): void {
    const { r } = this;
    const lv = this.tool === 0;
    // 4초마다: 올리고, 잠깐 멈추고, 내린다
    const c = (t % 4) / 4;
    const u = this.touched ? smooth(0.08, 0.45, c) - smooth(0.7, 0.98, c) : 0;
    for (const m of [this.lever, this.pivot, this.rest, this.load, this.tagL]) m.visible = lv;
    this.ramps.forEach((m, i) => (m.visible = !lv && i === this.ratio));
    this.sled.visible = this.rope.visible = this.tagR.visible = !lv;
    const A = this.arrows;
    A.begin();
    if (lv) {
      const load = LEN / (1 + r);
      const px = XE + load;
      // 돌 쪽 끝 높이 → 기울기(시작할 때 낮고, 다 누르면 수평보다 조금 높다)
      const y0 = PIV - 0.055 + UP * u;
      const a = Math.asin((PIV - y0) / load);
      this.pivot.position.set(px, G, 0);
      this.lever.position.set(px - Math.cos(a) * load, G + PIV - Math.sin(a) * load, 0);
      this.lever.rotation.z = a;
      this.load.position.set(px - Math.cos(a) * load - Math.sin(a) * 0.022, G + PIV - Math.sin(a) * load + Math.cos(a) * 0.022, 0);
      this.load.rotation.z = a;
      this.tagL.position.set(px, G + 0.04, 0.16);
      const e = LEN - load;
      const ey = G + PIV + Math.sin(a) * e + 0.03;
      const ex = px + Math.cos(a) * e;
      A.add([ex, ey + 0.1 + 0.5 / r, 0], [ex, ey, 0], C_PUSH, 0.8 + 1.2 / r);
    } else {
      const w = Math.sqrt(r * r - 1) * H;
      const a = Math.asin(1 / r);
      const L = r * H;
      const s = 0.02 + (L - 0.2) * u;
      const p: V3 = [XT - w + Math.cos(a) * s, G + Math.sin(a) * s, Z];
      this.sled.position.set(...p);
      this.sled.rotation.z = a;
      const from: V3 = [p[0] + Math.cos(a) * 0.16 - Math.sin(a) * 0.05, p[1] + Math.sin(a) * 0.16 + Math.cos(a) * 0.05, Z];
      const to: V3 = [XT + 0.36, G + H + 0.045, Z];
      const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], 0);
      this.rope.position.set((to[0] + from[0]) / 2, (to[1] + from[1]) / 2, Z);
      this.rope.rotation.z = Math.atan2(d.y, d.x) - Math.PI / 2;
      this.rope.scale.set(0.007, d.length(), 0.007);
      A.add(to, [to[0] + 0.1 + 0.4 / r, to[1], Z], C_PULL, 0.8 + 1.2 / r);
    }
    A.end();
  }
  protected extra(b: HTMLElement): void {
    cards(b, COMPARE_CARDS);
  }
}

export function buildCompare(f: Frame): Part {
  const lab = new CompareLab(f);
  lab.mount({ dist: 3.6, h: 0.95, look: 0.36, notes: ['simple', 'size'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
