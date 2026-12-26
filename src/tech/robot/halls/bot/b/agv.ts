// bot-agv 길을 따라 짐을 나르는 로봇 — 왼쪽: 바닥 선을 따라가는 차량, 오른쪽: 센서로 둘레를 보며 길을 찾는 로봇. 같은 창고로 보내며 견준다.
// 과제: 1 바닥 선 옮기기 · 2 선을 지웠을 때 · 3(보통) 상자가 놓였을 때. 차는 길(곡선)을 간 거리로 놓고, 바퀴는 그 거리만큼 구른다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, el } from '../common';
import { AGV, X_AGV as X, fill } from '../data';
import { DEV, Lab, Lamp, addRow, picks, setText, show, type Frame, type Picks } from '../kit';
import { COL, box, cylY, cylZ, join, paint } from '../mech';

const CX = 0.74;
const V = 0.3;
const WR = 0.034;
/** 창고 앞 자리(칸 가운데 기준) */
const DOCK: [number, number][] = [[-0.34, -0.42], [0.34, -0.42]];
const START: [number, number] = [0, 0.66];
/** 상자 자리(1번으로 가는 바닥 선 위) */
const BOX: [number, number] = [-0.21, 0.05];

const curve = (pts: [number, number][]): THREE.CatmullRomCurve3 => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
/** 바닥 선 둘 */
const LINES = [curve([START, [0, 0.42], [-0.08, 0.24], [-0.21, 0.05], [-0.32, -0.16], DOCK[0]!]), curve([START, [0, 0.42], [0.08, 0.24], [0.21, 0.05], [0.32, -0.16], DOCK[1]!])];
/** 길을 찾는 로봇의 길: 1번 · 2번 · 상자를 비켜 1번 */
const FREE = [curve([START, [-0.06, 0.4], [-0.2, 0.0], DOCK[0]!]), curve([START, [0.06, 0.4], [0.2, 0.0], DOCK[1]!]), curve([START, [0.02, 0.44], [0.07, 0.16], [0.05, -0.08], [-0.16, -0.24], DOCK[0]!])];

class Car {
  readonly group = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  readonly head: THREE.Group | null = null;
  s = 0;
  constructor(f: Frame, free: boolean) {
    const mk = (p: THREE.Object3D, geo: THREE.BufferGeometry): THREE.Mesh => {
      const m = new THREE.Mesh(geo, f.c.M.vc);
      m.castShadow = true;
      p.add(m);
      return m;
    };
    const main = free ? COL.teal : COL.orange;
    const b = [paint(box(0.2, 0.05, 0.13, 0, 0.055, 0), main), paint(box(0.21, 0.014, 0.135, 0, 0.034, 0), COL.dark), paint(box(0.012, 0.03, 0.1, 0.104, 0.055, 0), COL.black), paint(box(0.1, 0.07, 0.1, -0.035, 0.117, 0), COL.wood), paint(box(0.102, 0.014, 0.102, -0.035, 0.117, 0), COL.cream)];
    for (const x of [-0.08, 0.08]) b.push(paint(new THREE.SphereGeometry(0.013, 12, 8).translate(x, 0.013, 0), COL.steel));
    if (!free) b.push(paint(box(0.05, 0.012, 0.09, 0.08, 0.022, 0), COL.navy));
    mk(this.group, join(b));
    for (const z of [-0.075, 0.075]) {
      const w = [paint(cylZ(WR, 0.02, 0, 0, 0, 26), COL.black), paint(cylZ(WR * 0.55, 0.024, 0, 0, 0, 20), COL.steel)];
      for (let i = 0; i < 3; i++) w.push(paint(box(WR * 1.5, 0.006, 0.028).rotateZ((i * Math.PI) / 3), COL.white));
      const m = mk(this.group, join(w));
      m.position.set(0, WR, z);
      this.wheels.push(m);
    }
    if (free) {
      this.head = new THREE.Group();
      this.head.position.set(0.07, 0.092, 0);
      mk(this.head, join([paint(cylY(0.022, 0.024, 0, 0, 0, 20), COL.black), paint(box(0.012, 0.012, 0.022, 0.018, 0, 0), COL.red)]));
      this.group.add(this.head);
    }
    f.g.add(this.group);
  }
  /** 길 위 s(m)에 놓는다. cx = 칸 가운데 */
  put(c: THREE.CatmullRomCurve3, s: number, cx: number): void {
    const L = c.getLength();
    const u = Math.min(1, Math.max(0, s / L));
    const p = c.getPointAt(u);
    const t = c.getTangentAt(u);
    this.group.position.set(cx + p.x, 0.012, p.z);
    this.group.rotation.y = Math.atan2(-t.z, t.x);
    // 굽은 길에서는 바깥 바퀴가 더 많이 구른다(두 바퀴의 빠르기 차이로 방향이 바뀐다) — 그래야 바퀴가 미끄러지지 않는다
    for (const w of this.wheels) w.rotation.z = -(s + w.position.z * this.group.rotation.y) / WR;
    this.s = s;
  }
}

function ribbon(c: THREE.CatmullRomCurve3, w: number): THREE.BufferGeometry {
  const n = 80;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n);
    const t = c.getTangentAt(i / n);
    pos.push(p.x + (t.z * w) / 2, 0, p.z - (t.x * w) / 2, p.x - (t.z * w) / 2, 0, p.z + (t.x * w) / 2);
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

class AgvLab extends Lab {
  private a: Car;
  private b: Car;
  private strips: THREE.Mesh[];
  private plans: THREE.Mesh[];
  private crates: THREE.Mesh[];
  private rings: THREE.Mesh[];
  private scan: THREE.Mesh;
  private lamps: Lamp[] = [];
  private task = 0;
  private line = 0;
  private guess = -1;
  private phase: 'set' | 'run' | 'end' = 'set';
  private hold = 0;
  private goal: HTMLElement | null = null;
  private lineP: Picks | null = null;
  private guessP: Picks | null = null;
  private secL: HTMLElement | null = null;
  private secG: HTMLElement | null = null;
  private goB: HTMLButtonElement | null = null;
  private nextB: HTMLButtonElement | null = null;

  constructor(f: Frame) {
    super(f, AGV, X);
    const { c } = f;
    // 두 칸 바닥과 창고
    const deck: THREE.BufferGeometry[] = [];
    for (const k of [-1, 1]) {
      deck.push(paint(box(1.4, 0.01, 1.7, k * CX, 0.005, 0), 0xe9e4da));
      DOCK.forEach(([x, z], i) => {
        const col = i ? COL.blue : COL.green;
        const X0 = k * CX + x;
        deck.push(paint(box(0.34, 0.2, 0.03, X0, 0.11, z - 0.36), col), paint(box(0.03, 0.2, 0.2, X0 - 0.17, 0.11, z - 0.27), COL.cream), paint(box(0.03, 0.2, 0.2, X0 + 0.17, 0.11, z - 0.27), COL.cream), paint(box(0.37, 0.02, 0.23, X0, 0.22, z - 0.265), COL.dark));
        deck.push(paint(box(0.09, 0.08, 0.08, X0 - 0.08, 0.05, z - 0.29), COL.wood), paint(box(0.09, 0.1, 0.08, X0 + 0.07, 0.06, z - 0.29), 0xc79a62));
        f.label(X.labels.d[i]!, X0, 0.27, z - 0.14);
      });
    }
    deck.push(paint(box(0.03, 0.05, 1.7, 0, 0.025, 0), COL.dark));
    const dm = new THREE.Mesh(join(deck), c.M.vc);
    dm.receiveShadow = true;
    f.g.add(dm);
    const flat = (geo: THREE.BufferGeometry, color: number, x: number, y: number, opacity = 1): THREE.Mesh => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity >= 1 }));
      m.position.set(x, y, 0);
      f.g.add(m);
      return m;
    };
    this.strips = LINES.map((q) => flat(ribbon(q, 0.034), 0x22252a, -CX, 0.0115));
    this.plans = FREE.map((q) => flat(ribbon(q, 0.016), 0x2f9a8a, CX, 0.0116, 0.55));
    this.rings = [-1, 1].map((k) => flat(new THREE.RingGeometry(0.13, 0.15, 40).rotateX(-Math.PI / 2), 0xf2a62a, k * CX, 0.0125));
    // 둘레를 재는 부채꼴(실제로는 보이지 않는다)
    this.scan = flat(new THREE.CircleGeometry(0.36, 30, -0.6, 1.2).rotateX(-Math.PI / 2), 0x2f9a8a, CX, 0.05, 0.22);
    this.crates = [-1, 1].map((k) => f.solid(join([paint(box(0.13, 0.12, 0.13, 0, 0.06, 0), 0xc79a62), paint(box(0.134, 0.02, 0.134, 0, 0.03, 0), COL.woodDark), paint(box(0.134, 0.02, 0.134, 0, 0.09, 0), COL.woodDark)]), k * CX + BOX[0], 0.01, BOX[1]));
    this.a = new Car(f, false);
    this.b = new Car(f, true);
    this.lamps.push(new Lamp(this.a.group, 0.009, 0.075, 0.09, 0.045), new Lamp(this.b.group, 0.009, 0.04, 0.09, 0.05));
    f.label(X.labels.left, -CX, 0.055, 0.86);
    f.label(X.labels.right, CX, 0.055, 0.86);
    DEV.report[AGV.id] = () => ({ task: this.task, line: this.line, phase: this.phase, 왼쪽: this.a.group.position.toArray(), 오른쪽: this.b.group.position.toArray(), 상자틈: this.a.group.position.distanceTo(this.crates[0]!.position), 오른틈: this.b.group.position.distanceTo(this.crates[1]!.position), result: this.res?.kind() });
  }
  private get n(): number {
    return this.easy ? 2 : 3;
  }
  private get dest(): number {
    return this.task === 0 ? 1 : 0;
  }
  private get freePath(): number {
    return this.task === 0 ? 1 : this.task === 1 ? 0 : 2;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    this.goal = el('p', 'rbt-tip');
    p.body.appendChild(this.goal);
    this.secL = el('p', 'rbt-sec', X.line);
    p.body.appendChild(this.secL);
    this.lineP = picks(p.body, 'line', X.lines, 0, (i) =>
      this.act(() => {
        if (this.phase === 'run') return;
        if (this.phase === 'end') this.home();
        this.line = i;
        this.res?.set('', '');
        this.draw();
      })
    );
    this.secG = el('p', 'rbt-sec', X.guess);
    p.body.appendChild(this.secG);
    this.guessP = picks(p.body, 'guess', X.guesses, -1, (i) =>
      this.stay(() => {
        if (this.phase !== 'set') return;
        this.guess = i;
        this.res?.set('', '');
        this.draw();
      })
    );
    this.goB = btn(X.go, 'go', () => this.stay(() => this.go()), 'mk-btn mk-btn-primary');
    this.nextB = btn(X.next, 'next', () => this.stay(() => this.toTask(this.task + 1)), 'mk-btn mk-btn-primary');
    addRow(p.body, this.goB, this.nextB);
  }
  protected reset(): void {
    this.toTask(0);
  }
  protected closed(): void {
    this.goal = this.secL = this.secG = this.goB = this.nextB = null;
    this.lineP = this.guessP = null;
  }
  private toTask(i: number): void {
    this.task = i;
    this.line = 0;
    this.guess = -1;
    this.res?.set('', '');
    this.home();
    this.draw();
  }
  private home(): void {
    this.phase = 'set';
    this.hold = 0;
    this.a.s = this.b.s = 0;
  }
  private draw(): void {
    if (!this.open) return;
    const t = this.task;
    setText(this.goal, `${fill(X.task, { 수: t + 1, 모두: this.n })} — ${X.tasks[t]!}`);
    show(this.secL, t === 0);
    show(this.lineP!.row, t === 0);
    show(this.secG, t > 0);
    show(this.guessP!.row, t > 0);
    this.lineP!.set(this.line);
    this.guessP!.set(this.guess);
    const ready = t === 0 ? this.line === 1 : this.guess >= 0;
    this.lineP!.buttons[1]!.classList.toggle('rbt-blink', this.easy && this.phase === 'set' && !ready);
    const ended = this.phase === 'end' && (t > 0 || this.line === 1);
    show(this.goB, !ended);
    show(this.nextB, ended && t < this.n - 1);
    this.goB!.classList.toggle('rbt-blink', this.easy && this.phase === 'set' && ready);
    this.nextB!.classList.toggle('rbt-blink', this.easy);
  }
  private go(): void {
    if (this.phase === 'run') return;
    if (this.task > 0 && this.guess < 0) {
      this.res?.set('info', X.pick);
      return;
    }
    this.home();
    this.phase = 'run';
    this.res?.set('', '');
    this.draw();
  }
  private judge(): void {
    this.phase = 'end';
    const t = this.task;
    if (t === 0 && this.line !== 1) this.res?.set('bad', X.wrongLine);
    else {
      const say = [X.t1, X.t2, X.t3][t]!;
      const text = t === 0 ? say : `${this.guess === 1 ? X.right : X.notRight} ${say}`;
      if (t === this.n - 1) this.finish(`${text} ${X.ok}`);
      else this.res?.set('info', text);
    }
    this.draw();
  }
  protected demoSteps(): [number, () => void][] {
    const pickLine = (i: number) => (): void => {
      this.line = i;
      this.draw();
    };
    const pickGuess = (): void => {
      this.guess = 1;
      this.draw();
    };
    const out: [number, () => void][] = [
      [1, () => this.go()],
      [8, () => { this.home(); pickLine(1)(); this.res?.set('', ''); }],
      [9.5, () => this.go()],
      [18.5, () => this.toTask(1)],
      [19.8, pickGuess],
      [21, () => this.go()]
    ];
    if (!this.easy) out.push([30.5, () => this.toTask(2)], [31.8, pickGuess], [33, () => this.go()]);
    return out;
  }
  tick(dt: number, t: number): void {
    if (!this.open) {
      // 진열: 두 차가 2번 창고로 갔다가 다시 처음 자리로
      this.task = 0;
      this.line = 1;
      if (this.phase === 'set' && (this.hold += dt) > 1.5) this.phase = 'run';
      if (this.phase === 'end' && (this.hold += dt) > 3) this.home();
    }
    const erased = this.task === 1;
    const boxed = this.task === 2;
    const la = LINES[this.line]!;
    const lb = FREE[this.freePath]!;
    let sensed = false;
    // 왼쪽 차가 멈출 자리: 선이 없으면 제자리, 상자가 있으면 앞 센서가 알아챈 자리
    let endA = erased ? 0 : la.getLength();
    if (boxed) {
      const d = new THREE.Vector3(BOX[0], 0, BOX[1]);
      let s = 0;
      while (s < endA && la.getPointAt(s / endA).distanceTo(d) > 0.27) s += 0.01;
      endA = s;
    }
    const endB = lb.getLength();
    if (this.phase === 'run') {
      const slow = (s: number, e: number): number => V * dt * Math.min(1, 0.2 + (e - s) * 6, 0.35 + s * 5);
      this.a.s = Math.min(endA, this.a.s + slow(this.a.s, endA));
      this.b.s = Math.min(endB, this.b.s + slow(this.b.s, endB));
      if (this.a.s >= endA && this.b.s >= endB) {
        this.hold = 0;
        this.judge();
      }
    }
    sensed = boxed && this.a.s >= endA - 0.02;
    this.a.put(la, this.a.s, -CX);
    this.b.put(lb, this.b.s, CX);
    if (this.b.head) this.b.head.rotation.y = t * 7;
    this.strips.forEach((m, i) => (m.visible = !erased && i === this.line));
    this.plans.forEach((m, i) => (m.visible = i === this.freePath && this.phase !== 'set'));
    for (const m of this.crates) m.visible = boxed;
    this.rings.forEach((m, k) => {
      const [x, z] = DOCK[this.dest]!;
      m.position.set((k ? CX : -CX) + x, 0.0125, z);
    });
    const go = this.phase === 'run';
    this.scan.position.set(this.b.group.position.x, 0.052, this.b.group.position.z);
    this.scan.rotation.y = this.b.group.rotation.y + 0.5 * Math.sin(t * 5);
    this.scan.visible = go;
    this.lamps[0]!.set(sensed || (!erased && go), sensed ? 0xff5a3c : 0x5ee08a);
    this.lamps[1]!.set(go);
  }
}

export function buildAgv(f: Frame): Part {
  const l = new AgvLab(f);
  l.mount({ dist: 2.35, h: 1.75, look: 0.05, notes: ['simple', 'size'], bubbleY: 2.0 });
  return { update: (dt, t) => l.update(dt, t) };
}
