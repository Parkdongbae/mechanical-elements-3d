// bridge-dam 골짜기에 댐 놓기 — 보는 사람은 하류(앞)에 서고, 물은 댐 뒤(−z)에 고인다. 골짜기 둘(넓고 약한 땅 / 좁고 단단한 바위) × 댐 셋.
// 물이 미는 힘(노란 화살표)은 −z 에서 댐 쪽으로. 아치식은 붉은 화살표가 휜 벽을 따라 양옆 바위로, 중력식과 필댐은 무게가 바닥을 누른다.

import * as THREE from 'three';
import { btn, clamp01, ease, photoStand, rng, type Part } from '../common';
import { DAM, DAM_CARDS, UI } from '../data';
import { DEV, Lab, Todo, cards, picks, show, type Frame, type Picks } from '../kit';
import { X_DAM as X } from '../labs';
import { Arrows, C_LOAD, C_PUSH, COL, box, join, paint, slab, type V2, type V3 } from '../mech';

/** 골짜기: 바닥 반폭 · 위 반폭 · 깊이 */
const V = [
  { b: 0.62, t: 1.12, h: 0.42 },
  { b: 0.2, t: 0.46, h: 0.62 }
];
const OUT = 1.45;
const FLOOR = 0.08;
const DEEP = 1.3;
/** 물이 차는 정도의 끝(댐 높이 가운데): [골짜기][댐] */
const FULL = [
  [0.6, 0.22, 0.86],
  [0.86, 0.86, 0.86]
];

/** 옆에서 자른 모습(뒤에 세운 판): 판 가운데 x · 바닥 y · 앞면 z, 물 높이가 1 일 때의 높이, 댐 뒷면(물이 닿는 면)의 자리 */
const CUT = { x: -0.62, y: 0.8, z: -0.68, h: 0.34, back: 0.02 };
/** 자른 꼴: 물이 닿는 면이 u = back 에서 시작하고 하류(오른쪽)로 두꺼워진다. 아래가 두껍다 */
const CUT_G: V2[] = [[0, 0], [0.24, 0], [0.05, 0.86], [0.05, 1.05], [0, 1.05]];
const CUT_A: V2[] = [[0, 0], [0.075, 0], [0.05, 1.05], [0, 1.05]];
const CUT_F: V2[] = [[-0.26, 0], [0.34, 0], [0.07, 1.05], [0.01, 1.05]];
const CUT_CORE: V2[] = [[0.0, 0], [0.09, 0], [0.055, 1.05], [0.025, 1.05]];

/** 휜 벽의 뒤(상류) 면: x → z. 상류 쪽으로 볼록하다 */
const bow = (x: number, half: number): number => -0.24 * (1 - (x / half) ** 2);

class DamLab extends Lab {
  private v = 0;
  private d = -1;
  private filling = false;
  private stopped = false;
  /** 물이 찬 정도(댐 높이 가운데 0~1) */
  private rise = 0;
  private sink = 0;
  private did = [false, false];
  private land: THREE.Mesh[];
  private dams: THREE.Mesh[][];
  private water: THREE.Mesh[][];
  /** 「고인 물」 이름표: 물이 차 있을 때만 보인다 */
  private waterTag: THREE.Mesh;
  private cuts: THREE.Mesh[];
  private cutWater: THREE.Mesh;
  private arrows: Arrows;
  private ui: { v: Picks; d: Picks; go: HTMLButtonElement; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, DAM, X);
    this.land = V.map((q, i) => {
      const top = FLOOR + q.h + 0.02;
      const p: V2[] = [[-OUT, 0], [OUT, 0], [OUT, top], [q.t, top], [q.b, FLOOR], [-q.b, FLOOR], [-q.t, top], [-OUT, top]];
      const g = [paint(slab(p, DEEP), i ? COL.rock : COL.soil), paint(box(OUT - q.t, 0.012, DEEP - 0.02, (OUT + q.t) / 2, top + 0.006, 0), COL.grass), paint(box(OUT - q.t, 0.012, DEEP - 0.02, -(OUT + q.t) / 2, top + 0.006, 0), COL.grass)];
      return f.solid(join(g));
    });
    this.dams = V.map((q) => {
      const h = q.h;
      const w = q.t * 2 + 0.06;
      const y = FLOOR - 0.03;
      const wall = (pts: V2[], len: number, color: number): THREE.BufferGeometry => paint(slab(pts, len).rotateY(-Math.PI / 2).translate(0, y, 0), color);
      // 중력식: 뒤(상류)는 곧고 앞(하류)은 비스듬한 세모꼴. 단면의 x 가 z 로 간다
      const grav = wall([[-0.06, 0], [0.34, 0], [0.02, h * 0.86], [0.02, h + 0.03], [-0.06, h + 0.03]], w, COL.concrete);
      const arc: V2[] = [];
      const n = 20;
      for (let i = 0; i <= n; i++) arc.push([-q.t + (i / n) * q.t * 2, bow(-q.t + (i / n) * q.t * 2, q.t)]);
      for (let i = n; i >= 0; i--) arc.push([-q.t + (i / n) * q.t * 2, bow(-q.t + (i / n) * q.t * 2, q.t) + 0.055]);
      const arch = paint(new THREE.ExtrudeGeometry(new THREE.Shape(arc.map(([a, b]) => new THREE.Vector2(a, -b))), { depth: h + 0.03, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0), COL.white);
      // 하류 비탈에 드러난 돌들(콘크리트 댐과 구별되게). 비탈 위 점: 높이 가운데 u → z
      const r = rng(29);
      const rocks = Array.from({ length: 90 }, (_, i) => {
        const u = 0.06 + r() * 0.86;
        const half = q.b + (q.t - q.b) * u - 0.03;
        return paint(new THREE.DodecahedronGeometry(0.014 + (i % 4) * 0.004, 0).translate((r() * 2 - 1) * half, y + u * (h + 0.02), 0.5 - 0.44 * u), [COL.rock, COL.stone, COL.soilDark][i % 3]!);
      });
      const fillD = join([wall([[-0.5, 0], [0.5, 0], [0.06, h + 0.02], [-0.06, h + 0.02]], w, COL.stoneDark), ...rocks,paint(box(w - 0.05, 0.006, 0.05, 0, y + h + 0.022, 0), COL.clay)]);
      return [grav, arch, fillD].map((g) => f.solid(g));
    });
    // 물: 곧은 앞면과 휜 앞면. 높이 1 로 짓고 세로로 늘인다. 옆은 골짜기 벽 속에 묻힌다
    this.water = V.map((q) => {
      const flat = box(q.t * 2, 1, DEEP / 2 - 0.05, 0, 0.5, -(DEEP / 2 + 0.05) / 2);
      const p: V2[] = [[-q.t, -DEEP / 2], [q.t, -DEEP / 2]];
      for (let i = 0; i <= 20; i++) p.push([q.t - (i / 20) * q.t * 2, bow(q.t - (i / 20) * q.t * 2, q.t) + 0.004]);
      const bent = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, -b))), { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2);
      return [flat, bent].map((g) => {
        const m = new THREE.Mesh(g, f.c.M.water);
        m.renderOrder = 1;
        m.position.y = FLOOR;
        f.g.add(m);
        return m;
      });
    });
    // 옆에서 자른 모습: 판과 땅은 움직이지 않고, 댐 꼴 셋 가운데 하나와 물 높이만 바뀐다
    const at = (p: V2[]): V2[] => p.map(([a, b]) => [CUT.x + CUT.back + a, CUT.y + b * CUT.h]);
    f.still(
      join([
        paint(box(0.96, 0.6, 0.02, CUT.x, CUT.y + 0.2, CUT.z - 0.015), 0x1f3f42),
        paint(box(0.96, 0.08, 0.012, CUT.x, CUT.y - 0.04, CUT.z), COL.rock),
        ...[-0.4, 0.4].map((x) => paint(box(0.024, CUT.y, 0.024, CUT.x + x, CUT.y / 2, CUT.z - 0.03), COL.dark))
      ])
    );
    this.cuts = [
      f.solid(paint(slab(at(CUT_G), 0.014, CUT.z), COL.concrete)),
      f.solid(paint(slab(at(CUT_A), 0.014, CUT.z), COL.concrete)),
      f.solid(join([paint(slab(at(CUT_F), 0.014, CUT.z), COL.stoneDark), paint(slab(at(CUT_CORE), 0.018, CUT.z), COL.clay)]))
    ];
    this.cutWater = f.solid(paint(box(0.5, 1, 0.006, CUT.x + CUT.back - 0.25 + 0.012, 0.5, CUT.z - 0.002), COL.water), 0, CUT.y, 0);
    f.label(X.labels.cut, CUT.x, CUT.y + 0.56, CUT.z + 0.01);
    this.arrows = new Arrows(24, f.c.M.rod, [0, 0.6, 0], 1.6, 0.013);
    f.g.add(this.arrows.group);
    this.waterTag = f.tags(f.g, [[X.labels.water, 0, 0.72, -0.62]]);
    DEV.report[DAM.id] = () => ({ v: this.v, d: this.d, lv: this.rise, filling: this.filling, sink: this.sink, did: this.did, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement): void {
    this.ui = {
      todo: new Todo(b, X.todo),
      // 끝낸 뒤에도 다른 꼴을 놓아 볼 수 있다
      v: picks(b, 'v', X.valleys, 0, (i) => this.act(() => this.setV(i), true), X.valleyHead),
      d: picks(b, 'd', X.dams, -1, (i) => this.act(() => this.setD(i), true), X.damHead),
      go: btn(X.fill, 'go', () => this.act(() => this.go(), true), 'mk-btn mk-btn-primary')
    };
    b.appendChild(this.ui.go);
  }
  protected reset(): void {
    this.v = 0;
    this.d = -1;
    this.did = [false, false];
    this.dry();
  }
  protected closed(): void {
    this.ui = null;
  }
  private dry(): void {
    this.filling = this.stopped = false;
    this.rise = 0;
  }
  private setV(i: number): void {
    this.v = i;
    this.d = -1;
    this.dry();
    this.res?.set('', '');
  }
  private setD(i: number): void {
    this.d = i;
    this.dry();
    this.res?.set('info', X.placed[i]!);
  }
  private go(): void {
    if (this.d < 0) return void this.res?.set('info', X.pick);
    this.dry();
    this.filling = true;
    this.res?.set('info', X.filling);
  }
  private full(): void {
    this.filling = false;
    this.stopped = true;
    const { v, d } = this;
    const good = X.good[v]![d]!;
    if (good) this.did[v] = true;
    const text = X.tell[v]![d]!;
    if (good && this.did.every(Boolean)) this.finish(`${text} ${X.ok} ${X.seep}`);
    else this.res?.set(v === 0 && !good ? 'bad' : 'info', text);
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.v.set(this.v);
    u.d.set(this.d);
    const hint = this.easy && !this.showing;
    u.d.buttons.forEach((q, i) => q.classList.toggle('good', this.easy && X.good[this.v]![i]!));
    u.go.classList.toggle('brg-blink', hint && !this.done && this.d >= 0 && !this.filling && !this.stopped);
    show(u.todo.root, true);
    u.todo.set(this.did);
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.6, () => this.setD(1)],
      [1.6, () => this.go()],
      [6.0, () => this.setD(2)],
      [7.0, () => this.go()],
      [13.5, () => this.setV(1)],
      [14.5, () => this.setD(1)],
      [15.5, () => this.go()]
    ];
  }
  tick(dt: number, t: number): void {
    const free = !this.open;
    const v = free ? 1 : this.v;
    const d = free ? 1 : this.d;
    const goal = d < 0 ? 0 : FULL[v]![d]!;
    if (free) this.rise = goal;
    else if (this.filling) {
      this.rise = Math.min(goal, this.rise + dt * 0.22);
      if (this.rise >= goal) this.full();
    }
    const weak = v === 0 && d === 0;
    this.sink = ease(this.sink, weak ? 0.012 + 0.03 * clamp01(this.rise / 0.6) : 0, dt, 3);
    const q = V[v]!;
    this.land.forEach((m, i) => (m.visible = i === v));
    this.dams.forEach((l, i) =>
      l.forEach((m, j) => {
        m.visible = i === v && j === d;
        m.position.y = j === 0 && i === 0 ? -this.sink : 0;
      })
    );
    this.waterTag.visible = d >= 0 && this.rise > 0.3;
    this.waterTag.position.y = v ? 0.26 : 0; // 좁은 골짜기에서는 벽 위의 힘 화살표를 비켜 올린다
    this.water.forEach((l, i) =>
      l.forEach((m, j) => {
        m.visible = i === v && d >= 0 && this.rise > 0.01 && j === (d === 1 ? 1 : 0);
        m.scale.y = Math.max(0.01, this.rise * q.h);
      })
    );
    this.cuts.forEach((m, i) => (m.visible = i === d));
    this.cutWater.visible = d >= 0 && this.rise > 0.01;
    this.cutWater.scale.y = Math.max(0.01, this.rise * CUT.h);
    const A = this.arrows;
    A.begin();
    if (d >= 0 && this.rise > 0.1) {
      // 자른 모습: 물이 미는 힘은 깊은 곳일수록 크다(깊이에 비례하는 길이). 댐의 물 닿는 면에서 끝난다
      const wh = this.rise * CUT.h;
      for (const u of [0.3, 0.53, 0.76, 0.97]) {
        const h = 1 - u; // 바닥에서의 높이(물 높이 가운데)
        const face = d === 2 ? -0.26 + ((h * wh) / CUT.h / 1.05) * 0.27 : 0;
        const x1 = CUT.x + CUT.back + face - 0.004;
        const y1 = CUT.y + Math.max(0.014, h * wh);
        A.add([x1 - 0.2 * u * this.rise, y1, CUT.z + 0.014], [x1, y1, CUT.z + 0.014], C_LOAD, 0.6);
      }
      // 큰 모형: 물 윗면 바로 아래(물이 비쳐 보인다)
      const y = FLOOR + this.rise * q.h - 0.012;
      const k = 0.6 + 0.7 * this.rise;
      const w = q.b + (q.t - q.b) * this.rise;
      const s = 0.03 * Math.sin(t * 2.2);
      const zw = (x: number): number => (d === 1 ? bow(x, q.t) : d === 2 ? -0.07 - 0.44 * (1 - this.rise) : -0.07);
      for (const u of [-0.66, -0.22, 0.22, 0.66]) {
        const x = u * w;
        const z = zw(x) - 0.03 + s;
        A.add([x, y, z - 0.12 - 0.18 * this.rise], [x, y, z], C_LOAD, k);
      }
      const top = FLOOR + q.h + 0.07;
      if (d === 1) {
        // 누르는 힘이 휜 벽을 따라 양옆 바위로
        const P = (u: number): V3 => [u * q.t, top, bow(u * q.t, q.t) + 0.028];
        for (const e of [-1, 1]) for (const [a, b] of [[0.05, 0.42], [0.48, 0.96]] as const) A.add(P(e * a), P(e * b), C_PUSH, k);
      } else {
        // 무게가 바닥을 누른다(댐 앞면 앞에 그린다). 필댐은 넓게 나뉜다
        const xs = d === 0 ? [-0.5, 0, 0.5] : [-0.8, -0.4, 0, 0.4, 0.8];
        for (const u of xs) {
          const x = u * q.b;
          const z0 = d === 0 ? 0.2 : 0.28;
          const y0 = FLOOR + q.h * (d === 0 ? 0.42 : 0.5);
          A.add([x, y0 + 0.2, z0 + 0.06], [x, y0, z0 + 0.06], C_PUSH, d === 0 ? 1.5 : 0.8);
        }
      }
    }
    A.end();
  }
  protected extra(b: HTMLElement): void {
    cards(b, DAM_CARDS);
  }
}

export function buildDam(f: Frame): Part {
  const lab = new DamLab(f);
  photoStand(f.c, f.slot, f.top, { lx: 0.85, lz: -0.72, y: 1.12, width: 0.6 });
  lab.mount({ dist: 2.4, h: 1.3, look: 0.32, legend: UI.water });
  return { update: (dt, t) => lab.update(dt, t) };
}
