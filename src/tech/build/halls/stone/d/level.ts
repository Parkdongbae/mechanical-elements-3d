// stone-level 수평과 수직 재기 — 코로바테스(곧은 막대 + 다리 둘 + 세로 금 + 추줄 + 물 홈)의 한쪽 높이를 맞추고, 다림줄로 벽을 곧게 세운다.
// 추줄은 막대가 기울어도 늘 땅 쪽으로 늘어진다. 기울기는 눈에 보이게 크게 그렸다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, ease, type Part } from '../common';
import { LEVEL } from '../data';
import { DEV, Lab, Todo, addRow, setText, show, type Frame, type Hint, type Step } from '../kit';
import { X_LEVEL as X } from '../labs';
import { Blocks, COL, ball, box, cylY, join, paint, rock, unitRod } from '../mech';

/** 막대: 왼쪽 발 x·발 사이·윗면 높이(발에서)·가로 막대 높이 */
const FX = -1.5;
const SPAN = 1.8;
const BAR = 0.62;
const LOW = 0.2;
const BASE = 0.2;
const ZF = 0.075;
/** 추줄의 자리(막대를 따라)·홈의 반 길이·깊이 */
const HANG = [0.32, 1.48];
const [GL, GD] = [0.72, 0.045];
/** 기울기: 조작값 1 마다(rad) */
const STEP = 0.0105;
/** 벽 */
const WX = 1.22;
const [WW, WH] = [0.26, 0.78];
const LX = WX - WW / 2 - 0.1;
const START = [5, -4];

interface Slide {
  el: HTMLElement;
  input: HTMLInputElement;
  set(v: number): void;
}

class LevelLab extends Lab {
  private tilt = 0;
  private lean = 0;
  private wind = false;
  private water = false;
  private did = [false, false, false];
  private a = 0;
  private b = 0;
  private gust = 0;
  private bench = new THREE.Group();
  private foot: THREE.Mesh;
  private pool: THREE.Mesh;
  private wall: THREE.Mesh;
  private lines: Blocks;
  private bobs: Blocks;
  private flags: THREE.Mesh;
  private ui: { tilt: Slide; lean: Slide; wind: HTMLButtonElement; water: HTMLButtonElement; level: HTMLButtonElement; wall: HTMLButtonElement; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, LEVEL, X);
    f.still(
      join([
        paint(box(3.36, 0.04, 1.0, 0, 0.02, 0), COL.soilLight),
        paint(rock(0.3, BASE - 0.04, 0.34, 3, 0.05).translate(FX, 0.04 + (BASE - 0.04) / 2, 0), COL.stone),
        paint(box(WW + 0.2, 0.06, 0.6, WX, 0.07, -0.05), COL.stoneDark),
        // 다림줄을 매다는 막대
        paint(cylY(0.014, 1.02, LX - 0.13, 0.55, 0.12, 10), COL.woodDark),
        paint(box(0.2, 0.024, 0.024, LX - 0.05, 1.05, 0.12), COL.woodDark)
      ])
    );
    f.g.add(this.bench);
    const [w, d] = [0.055, 0.15];
    const mid = SPAN / 2;
    const g: THREE.BufferGeometry[] = [];
    for (const x of [0, SPAN]) g.push(paint(box(w, BAR - 0.05, d, x, (BAR - 0.05) / 2, 0), COL.woodDark));
    // 막대: 윗면 가운데의 홈은 앞쪽을 잘라 보인다
    g.push(paint(box(SPAN + 0.3, 0.09 - GD, d, mid, BAR - 0.05 + (0.09 - GD) / 2, 0), COL.wood));
    const end = (SPAN + 0.3) / 2 - GL;
    for (const s of [-1, 1]) g.push(paint(box(end, GD, d, mid + s * (GL + end / 2), BAR + 0.04 - GD / 2, 0), COL.wood));
    g.push(paint(box(GL * 2, GD, 0.03, mid, BAR + 0.04 - GD / 2, -d / 2 + 0.015), COL.wood));
    g.push(paint(box(SPAN, 0.05, 0.06, mid, LOW, 0), COL.wood));
    // 세로 금
    for (const x of HANG) g.push(paint(box(0.008, 0.052, 0.004, x, LOW, 0.031), COL.black));
    const m = new THREE.Mesh(join(g), f.c.M.vc);
    this.bench.add(m);
    this.pool = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.115), f.c.M.water);
    this.bench.add(this.pool);
    this.foot = f.solid(paint(rock(0.3, 1, 0.34, 9, 0.03).translate(0, 0.5, 0), COL.stone), FX + SPAN, 0.04, 0);
    const blocks: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) blocks.push(paint(box(WW, WH / 6 - 0.005, 0.44, 0, (WH / 6) * (i + 0.5), 0), i % 2 ? COL.stoneLight : COL.stone));
    this.wall = f.solid(join(blocks), WX, 0.1, -0.05);
    this.lines = new Blocks(3, unitRod(6), f.c.M.many, [0, 0.5, 0], 2);
    this.bobs = new Blocks(3, join([ball(0.026, 0, 0, 0, 14), new THREE.ConeGeometry(0.021, 0.045, 14).rotateX(Math.PI).translate(0, -0.033, 0)].map((q) => paint(q, 0xffffff))), f.c.M.many, [0, 0.5, 0], 2);
    f.g.add(this.lines.mesh, this.bobs.mesh);
    // 바람 표시: 가는 줄무늬 셋
    this.flags = f.solid(join([0, 1, 2].map((i) => paint(box(0.34, 0.009, 0.004, -0.15 + i * 0.12, i * 0.055, 0), 0xb9d4d8))));
    const L = X.labels;
    f.label(L.bar, FX + SPAN / 2, BASE + BAR + 0.2, 0.05);
    f.label(L.line, FX + 0.6, BASE + 0.4, 0.1);
    f.label(L.mark, FX + 0.6, 0.27, 0.12);
    f.label(L.wall, WX + 0.02, WH + 0.21, 0.05);
    f.label(L.plumb, LX - 0.23, 0.55, 0.16);
    DEV.report[LEVEL.id] = () => ({ tilt: this.tilt, lean: this.lean, wind: this.wind, water: this.water, did: this.did });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const fmt = (v: number): string => (v > 0 ? `+${v}` : `${v}`);
    const tilt = p.slider({ label: X.tilt, min: -7, max: 7, step: 1, value: START[0]!, format: fmt, ends: [X.tiltEnds[0]!, X.tiltEnds[1]!], onInput: (v) => this.act(() => this.move(() => (this.tilt = v))) });
    tilt.input.dataset.k = 'tilt';
    const wind = btn('', 'wind', () => this.act(() => this.blow(), false, true));
    const water = btn('', 'water', () => this.act(() => this.pour(), false, true));
    addRow(b, wind, water);
    const level = btn(X.checkLevel, 'level', () => this.act(() => this.checkLevel()), 'mk-btn mk-btn-primary');
    b.appendChild(level);
    const lean = p.slider({ label: X.lean, min: -7, max: 7, step: 1, value: START[1]!, format: fmt, ends: [X.leanEnds[0]!, X.leanEnds[1]!], onInput: (v) => this.act(() => this.move(() => (this.lean = v))) });
    lean.input.dataset.k = 'lean';
    const wall = btn(X.checkWall, 'wall', () => this.act(() => this.checkWall()), 'mk-btn mk-btn-primary');
    b.appendChild(wall);
    this.ui = { tilt, lean, wind, water, level, wall, todo: new Todo(b, X.todo) };
  }
  protected reset(): void {
    [this.tilt, this.lean] = this.open ? (START as [number, number]) : [0, 0];
    this.wind = false;
    this.water = !this.open;
    this.did = [false, false, false];
  }
  protected closed(): void {
    this.ui = null;
  }
  private move(f: () => void): void {
    f();
    this.res?.set('', '');
  }
  private blow(): void {
    this.wind = !this.wind;
    this.info(this.wind ? X.windOn : X.windOff);
  }
  private pour(): void {
    this.water = !this.water;
    this.info(this.water ? X.waterOn : X.waterOff);
  }
  private checkLevel(): void {
    if (this.wind && !this.water) return this.bad(X.windy);
    if (this.tilt !== 0) return this.bad(this.water ? X.offWater : X.offLevel);
    if (this.wind) this.did[1] = true;
    else this.did[0] = true;
    this.after(this.wind ? X.levelWater : X.level);
  }
  private checkWall(): void {
    if (this.wind) return this.bad(X.windWall);
    if (this.lean !== 0) return this.bad(X.offWall);
    this.did[2] = true;
    this.after(X.wall);
  }
  private after(text: string): void {
    if (this.did.every(Boolean)) this.complete(`${text} ${X.ok}`);
    else this.info(text);
  }
  protected sync(): void {
    const u = this.ui!;
    if (Number(u.tilt.input.value) !== this.tilt) u.tilt.set(this.tilt);
    if (Number(u.lean.input.value) !== this.lean) u.lean.set(this.lean);
    setText(u.wind, X.wind[Number(this.wind)]!);
    setText(u.water, X.water[Number(this.water)]!);
    u.todo.set(this.did);
    show(u.todo.root, true);
  }
  protected hint(): Hint | null {
    const u = this.ui!;
    if (!this.did[0]) {
      if (this.wind) return [X.calm, u.wind];
      return [X.tips[0]!, this.tilt ? u.tilt.input : u.level];
    }
    if (!this.did[1]) {
      if (!this.wind) return [X.tips[1]!, u.wind];
      if (!this.water) return [X.tips[2]!, u.water];
      return [X.tips[3]!, this.tilt ? u.tilt.input : u.level];
    }
    if (this.wind) return [X.calm, u.wind];
    return [X.tips[4]!, this.lean ? u.lean.input : u.wall];
  }
  protected demoSteps(): Step[] {
    const list: Step[] = [];
    for (let i = 1; i <= 5; i++) list.push([0.8 + i * 0.35, () => (this.tilt = 5 - i)]);
    list.push([3.6, () => this.checkLevel()], [6.4, () => this.blow()], [8.4, () => this.pour()], [11, () => this.checkLevel()], [14.4, () => this.blow()]);
    for (let i = 1; i <= 4; i++) list.push([15.4 + i * 0.35, () => (this.lean = -4 + i)]);
    list.push([18, () => this.checkWall()]);
    return list;
  }
  tick(dt: number, t: number): void {
    this.a = dt ? ease(this.a, this.tilt * STEP, dt, 9) : this.tilt * STEP;
    this.b = dt ? ease(this.b, this.lean * STEP, dt, 9) : this.lean * STEP;
    this.gust = ease(this.gust, this.wind ? 1 : 0, dt || 1, 3);
    const { a } = this;
    this.bench.position.set(FX, BASE, 0);
    this.bench.rotation.z = a;
    this.foot.position.x = FX + SPAN * Math.cos(a);
    this.foot.scale.y = BASE - 0.04 + SPAN * Math.sin(a);
    const at = (x: number, y: number): [number, number] => [FX + x * Math.cos(a) - y * Math.sin(a), BASE + x * Math.sin(a) + y * Math.cos(a)];
    const green = this.easy && this.open;
    const len = BAR - LOW + 0.045;
    HANG.forEach((x, i) => {
      const [px, py] = at(x, BAR - 0.05);
      const s = this.gust * (0.13 + 0.08 * Math.sin(t * 2.3 + i)) * (0.4 + 0.6 * Math.sin(t * 5.1 + i * 1.7));
      const z = ZF - 0.03;
      const bx = px + Math.sin(s) * len;
      const by = py - Math.cos(s) * len;
      this.lines.rod(i, [px, py, z], [bx, by, z], 0.0035);
      this.bobs.set(i, [bx, by - 0.018, z], 1, [0, 0, s]);
      const c = green && this.tilt === 0 && !this.wind ? this.good : this.dark;
      this.lines.color(i, c);
      this.bobs.color(i, c);
    });
    const s = this.gust * 0.12 * Math.sin(t * 4.3);
    const L = 0.84;
    this.lines.rod(2, [LX, 1.04, 0.12], [LX + Math.sin(s) * L, 1.04 - Math.cos(s) * L, 0.12], 0.0035);
    this.bobs.set(2, [LX + Math.sin(s) * L, 1.04 - Math.cos(s) * L - 0.018, 0.12], 1, [0, 0, s]);
    const c = green && this.lean === 0 && !this.wind ? this.good : this.dark;
    this.lines.color(2, c);
    this.bobs.color(2, c);
    this.wall.rotation.z = -this.b;
    this.flags.visible = this.gust > 0.4;
    this.flags.position.set(-1.45 + ((t * 0.9) % 2.6), 0.99, 0.2);
    this.pool.visible = this.water;
    if (this.water) this.puddle(a);
  }
  /** 홈 속의 물: 막대가 기울어도 윗면은 수평이다(낮은 쪽으로 몰리고 홈 깊이를 넘으면 넘쳐 준다) */
  private puddle(a: number): void {
    const h0 = GD * 0.8;
    const k = Math.tan(Math.abs(a));
    let [lo, hi, from] = [h0 + k * GL, h0 - k * GL, GL];
    if (hi < 0) {
      let l = Math.sqrt((4 * GL * h0) / k);
      if (l * k > GD) l = GD / k;
      [lo, hi, from] = [l * k, 0, l - GL];
    } else if (lo > GD) {
      lo = GD;
      hi = Math.max(0, GD - 2 * GL * k);
      if (hi === 0) from = GD / k - GL;
    }
    // 낮은 쪽: a > 0 이면 왼쪽
    const s = a >= 0 ? -1 : 1;
    const mid = SPAN / 2;
    const y0 = BAR + 0.04 - GD;
    const p = this.pool.geometry.attributes.position as THREE.BufferAttribute;
    const base = (this.base ??= Float32Array.from(p.array));
    for (let i = 0; i < p.count; i++) {
      const low = Math.sign(base[i * 3]!) === s;
      const top = base[i * 3 + 1]! > 0;
      p.setXYZ(i, mid + (low ? s * GL : -s * from), y0 + (top ? (low ? lo : hi) : 0), base[i * 3 + 2]! + 0.017);
    }
    p.needsUpdate = true;
  }
  private base: Float32Array | null = null;
  private good = new THREE.Color(COL.green);
  private dark = new THREE.Color(0x4a4640);
}

export function buildLevel(f: Frame): Part {
  const lab = new LevelLab(f);
  lab.mount({ dist: 3.9, h: 1.0, look: 0.52, notes: ['simple', 'bigger'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
