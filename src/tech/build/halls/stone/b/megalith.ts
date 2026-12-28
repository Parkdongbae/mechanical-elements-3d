// stone-megalith 고인돌은 어떤 돌일까 — 세 꼴의 모형을 보고 이름과 무게를 맞힌다. 덮개돌을 매달아 들면 받침이 드러나고, 내려놓으면 무게의 길이 보인다.
// 땅은 앞쪽을 잘라 낸 모습이라 개석식의 땅속 방이 보인다. 물음은 쉬움·보통 모두에서 풀고, 쉬움에는 실마리가 붙는다.

import * as THREE from 'three';
import { btn, ease, photoStand, type Part } from '../common';
import { DOLMEN } from '../data';
import { Asker, DEV, Lab, addRow, setText, type Frame, type Hint, type Step } from '../kit';
import { X_DOLMEN as X } from '../labs';
import { Arrows, Beads, Blocks, C_LOAD, COL, box, join, paint, rock, unitRod, type V3 } from '../mech';

/** 땅 높이·세 모형의 가운데 */
const G = 0.24;
const AT = [-1.22, 0, 1.22];
/** 덮개돌 아랫면(땅에서)·크기 */
const FOOT = [0.3, 0.1, 0];
const CAP: V3[] = [
  [0.98, 0.1, 0.6],
  [0.78, 0.34, 0.54],
  [0.84, 0.2, 0.6]
];
const LIFT = 0.34;
const BAR_Y = 1.36;
const FRONT = 0.24;

class DolmenLab extends Lab {
  private q = new Asker(X.asks);
  private lifted = false;
  private flow = false;
  private up = 0;
  private caps: THREE.Mesh[] = [];
  private names: THREE.Mesh[] = [];
  private inner: THREE.Mesh;
  private capTag: THREE.Mesh;
  private ropes: Blocks;
  private arrows: Arrows;
  private beads: Beads;
  private mark: Arrows;
  private which: THREE.Mesh;
  private ui: { lift: HTMLButtonElement; flow: HTMLButtonElement } | null = null;

  constructor(f: Frame) {
    super(f, DOLMEN, { how: X.how, easy: X.easy, normal: X.normal });
    const [a, b, c] = AT as [number, number, number];
    const D = 1.0;
    const zc = FRONT - D / 2;
    // 땅: 셋째 모형 밑에는 땅속 방(앞이 열린 빈 곳)을 남긴다
    const rw = 0.42;
    const rd = 0.44;
    const L = c - rw / 2;
    const R = c + rw / 2;
    const E = 1.86;
    const still: THREE.BufferGeometry[] = [
      paint(box(L + E, G - 0.03, D, (L - E) / 2, (G - 0.03) / 2, zc), COL.soil),
      paint(box(L + E, 0.03, D, (L - E) / 2, G - 0.015, zc), COL.grass),
      paint(box(E - R, G - 0.03, D, (E + R) / 2, (G - 0.03) / 2, zc), COL.soil),
      paint(box(E - R, 0.03, D, (E + R) / 2, G - 0.015, zc), COL.grass),
      paint(box(rw, G - 0.03, D - rd, c, (G - 0.03) / 2, FRONT - rd - (D - rd) / 2), COL.soil),
      paint(box(rw, 0.03, D - rd, c, G - 0.015, FRONT - rd - (D - rd) / 2), COL.grass),
      paint(box(rw, 0.05, rd, c, 0.025, FRONT - rd / 2), COL.soilDark)
    ];
    // 땅속 방의 돌
    for (const k of [-1, 1]) still.push(paint(box(0.035, G - 0.055, rd - 0.02, c + k * (rw / 2 - 0.018), 0.05 + (G - 0.055) / 2, FRONT - rd / 2), COL.stoneDark));
    still.push(paint(box(rw - 0.07, G - 0.055, 0.035, c, 0.05 + (G - 0.055) / 2, FRONT - rd + 0.02), COL.stoneDark));
    // 탁자식: 긴 판돌 둘과 짧은 판돌 하나(땅에 묻혀 선다)
    for (const z of [-0.17, 0.13]) still.push(paint(rock(0.72, FOOT[0]! + 0.08, 0.075, z > 0 ? 5 : 8, 0.1).translate(a, G - 0.08 + (FOOT[0]! + 0.08) / 2, z), COL.stoneLight));
    still.push(paint(rock(0.07, FOOT[0]! + 0.06, 0.2, 9, 0.1).translate(a - 0.26, G - 0.07 + (FOOT[0]! + 0.06) / 2, -0.02), COL.stone));
    // 바둑판식: 작은 받침돌 여섯
    [-0.28, 0, 0.28].forEach((x, i) => {
      for (const z of [-0.19, 0.17]) still.push(paint(rock(0.16, FOOT[1]! + 0.03, 0.13, 20 + i + (z > 0 ? 5 : 0), 0.12).translate(b + x, G - 0.03 + (FOOT[1]! + 0.03) / 2, z), i % 2 ? COL.stoneDark : COL.stoneLight));
    });
    // 덮개돌을 매다는 틀
    for (const k of [-1, 1]) still.push(paint(box(0.045, BAR_Y, 0.045, k * 1.88, BAR_Y / 2, -0.03), COL.woodDark));
    still.push(paint(box(3.8, 0.05, 0.05, 0, BAR_Y, -0.03), COL.woodDark));
    f.still(join(still));
    this.caps = CAP.map(([w, h, d], i) => f.solid(paint(rock(w, h, d, 40 + i, 0.09).translate(0, h / 2, 0), i === 1 ? COL.stone : COL.stoneDark), AT[i], 0, -0.02));
    this.ropes = new Blocks(6, unitRod(8), f.c.M.many, [0, 0.9, 0], 2.2);
    for (let i = 0; i < 6; i++) this.ropes.color(i, new THREE.Color(COL.rope));
    this.arrows = new Arrows(16, f.c.M.sign, [0, 0.4, 0], 2, 0.012);
    this.beads = new Beads(90, f.c.M.sign, [0, 0.4, 0], 2, 0.016);
    this.mark = new Arrows(1, f.c.M.sign, [0, 1, 0], 2, 0.024);
    f.g.add(this.ropes.mesh, this.arrows.group, this.beads.mesh, this.mark.group);
    this.names = X.labels.names.map((t, i) => f.tags(f.g, [[t, AT[i]!, 0.1, FRONT + 0.03]], 0.062));
    // 땅속 방은 덮개돌을 들었을 때만 이름을 보인다(셋째 이름의 답이 드러나지 않게)
    this.inner = f.tags(f.g, [[X.labels.room, c, G + 0.1, FRONT + 0.03], [X.labels.slab, a + 0.1, G + 0.16, FRONT], [X.labels.foot, b, G + 0.05, FRONT + 0.02]], 0.044);
    this.which = f.tags(f.g, [[X.labels.which, 0, 0, 0]], 0.05);
    this.capTag = f.tags(f.g, [[X.labels.cap, a, G + FOOT[0]! + 0.05, 0.31]], 0.05);
    photoStand(f.c, f.slot, f.top, { lx: 0, lz: -0.6, y: 1.8, width: 0.62 });
    DEV.report[DOLMEN.id] = () => ({ q: this.q.i, lifted: this.lifted, flow: this.flow, up: this.up });
  }
  protected build(b: HTMLElement): void {
    // 시범이 보여 주는 물음은 뒤의 물음일 수 있으므로, 그때 누른 답으로 첫 물음을 매기지 않는다
    this.q.mount(b, (i) => this.act(() => this.guess(i), false, true));
    this.ui = {
      lift: btn('', 'lift', () => this.act(() => this.setLift(!this.lifted), true, true)),
      flow: btn('', 'flow', () => this.act(() => this.setFlow(!this.flow), true, true))
    };
    addRow(b, this.ui.lift, this.ui.flow);
  }
  protected reset(): void {
    this.q.reset();
    this.lifted = false;
    this.flow = !this.open;
  }
  protected closed(): void {
    this.ui = null;
  }
  private setLift(on: boolean): void {
    this.lifted = on;
    if (on) this.flow = false;
    if (!this.done) this.info(on ? X.liftText : '');
    if (!on && !this.done) this.res?.set('', '');
  }
  private setFlow(on: boolean): void {
    if (on && this.lifted) {
      if (!this.done) this.info(X.flowOff);
      return;
    }
    this.flow = on;
    if (!this.done) this.res?.set(on ? 'info' : '', on ? X.flowText : '');
  }
  private guess(i: number): void {
    if (this.q.over) return;
    const r = this.q.pick(i);
    if (this.q.over) this.complete(`${r.why} ${X.ok}`);
    else if (r.ok) this.info(r.why);
    else this.bad(r.why);
  }
  protected sync(): void {
    this.q.view(!this.done && !this.q.over);
    setText(this.ui!.lift, X.lift[Number(this.lifted)]!);
    setText(this.ui!.flow, X.flow[Number(this.flow)]!);
  }
  protected hint(): Hint | null {
    return this.q.over ? null : [X.hints[this.q.i]!];
  }
  protected demoSteps(): Step[] {
    const list: Step[] = [
      [0.8, () => this.setLift(true)],
      [3.6, () => this.setLift(false)],
      [5.0, () => this.setFlow(true)]
    ];
    X.asks.forEach((q, i) => list.push([8.4 + i * 3.0, () => this.guess(q.ok)]));
    return list;
  }
  tick(dt: number, t: number): void {
    this.up = dt ? ease(this.up, this.lifted ? LIFT : 0, dt, 3) : 0;
    if (!this.lifted && this.up < 0.002) this.up = 0;
    this.capTag.position.y = this.up;
    this.caps.forEach((m, i) => {
      const y =G + FOOT[i]! + this.up;
      m.position.y = y;
      const [w, h] = CAP[i]!;
      for (const k of [0, 1]) {
        const s = (k ? 1 : -1) * w * 0.32;
        if (this.up > 0) this.ropes.rod(i * 2 + k, [AT[i]! + s, y + h * 0.9, -0.03], [AT[i]! + s * 0.4, BAR_Y, -0.03], 0.008);
        else this.ropes.hide(i * 2 + k);
      }
    });
    const on = this.flow && this.up === 0;
    const [a, b, c] = AT as [number, number, number];
    const A = this.arrows;
    A.begin();
    if (on) {
      for (const s of [-0.22, 0.22]) A.pair([a + s, G + FOOT[0]! - 0.01, 0.2], [a + s, G + 0.02, 0.2], true, 0.9);
      for (const s of [-0.28, 0.28]) A.pair([b + s, G + FOOT[1]! + 0.03, 0.27], [b + s, G - 0.05, 0.27], true, 0.7);
    }
    A.end();
    const z = 0.29;
    const paths: V3[][] = [];
    if (on) {
      const down = (x: number, s: number, i: number): void => {
        const top = G + FOOT[i]! + CAP[i]![1] * 0.6;
        paths.push([[x, top, z + 0.03], [x + s, top, z + 0.03], [x + s, 0.03, z]]);
      };
      for (const s of [-0.13, 0.13]) down(a, s * 2.4, 0);
      for (const s of [-0.2, 0.2]) down(b, s, 1);
      for (const s of [-0.31, 0.31]) down(c, s, 2);
    }
    this.beads.set(paths, t, 0.075, 0.13);
    const i = this.open && !this.done && !this.showing ? this.q.i : 9;
    this.mark.begin();
    if (i < 3) this.mark.add([AT[i]!, 1.2 + Math.sin(t * 3) * 0.02, 0.32], [AT[i]!, 0.98 + Math.sin(t * 3) * 0.02, 0.32], C_LOAD);
    this.mark.end();
    this.which.visible = i < 3;
    if (i < 3) this.which.position.set(AT[i]!, 1.27, 0.32);
    this.names.forEach((m, k) => (m.visible = !this.open || this.done || this.q.i > k));
    this.inner.visible = this.lifted && this.up > LIFT * 0.7;
  }
}

export function buildDolmen(f: Frame): Part {
  const lab = new DolmenLab(f);
  lab.mount({ dist: 4.4, h: 1.2, look: 0.72, legend: ['push', 'load'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
