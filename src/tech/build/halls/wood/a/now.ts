// wood-gudeul-now 앉아 지내는 방 — 방바닥 마감을 반쯤 걷은 방. 바닥 밑이 고래 · 관 · 전기판으로 바뀌고, 어느 것이나 바닥이 먼저 데워진다.

import * as THREE from 'three';
import { ease, type Part } from '../common';
import { NOW } from '../data';
import { AskRun, DEV, Lab, Todo, picks, show, type Frame, type Picks, type Step } from '../kit';
import { X_NOW as X } from '../labs';
import { Beads, COL, ball, box, cylY, flameG, join, paint, rodG, type V3 } from '../mech';

/** 방바닥 윗면 */
const TOP = 0.3;
const EMBER = new THREE.Color(COL.ember);
const SMOKE = new THREE.Color(COL.smoke);
const HOTW = new THREE.Color(0xf08a3a);
const COOLW = new THREE.Color(0x6fc3bf);
const ZAP = new THREE.Color(0xffd23f);
const WARM = new THREE.Color(0xf6b27a);
const mix = new THREE.Color();

/** 데운 물이 도는 관(바닥 밑 구불구불한 길) */
const PIPE: V3[] = (() => {
  const p: V3[] = [[-1.2, 0.36, 0.3], [-1.2, 0.23, 0.3], [-0.86, 0.23, 0.3]];
  for (let i = 0; i < 6; i++) {
    const z = 0.3 - i * 0.13;
    p.push(i % 2 ? [-0.72, 0.23, z] : [0.86, 0.23, z], i % 2 ? [-0.72, 0.23, z - 0.13] : [0.86, 0.23, z - 0.13]);
  }
  p.push([-1.2, 0.23, -0.48], [-1.2, 0.36, -0.48]);
  return p;
})();

class NowLab extends Lab {
  private kind = 0;
  private seen = [false, false, false];
  private kinds: THREE.Group[];
  private tag: THREE.Mesh[];
  private flow: Beads;
  private rise: Beads;
  private warm = 0;
  private easyAsk = new AskRun([X.last]);
  private asks = new AskRun([...X.asks, X.last]);
  private ui: { todo: Todo; pick: Picks; easy: HTMLElement; hard: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, NOW, X);
    // 방: 바닥 틀, 뒤쪽 벽, 앉은 사람과 낮은 상(걷지 않은 오른쪽 뒤에)
    const g: THREE.BufferGeometry[] = [
      paint(box(2.8, 0.05, 1.2, 0, 0.025, 0), COL.soil),
      paint(box(1.86, 1.0, 0.05, 0.05, 0.55, -0.565), COL.plaster),
      paint(box(0.05, 0.25, 1.08, -0.905, 0.175, 0), COL.stoneDark),
      paint(box(0.05, 0.25, 1.08, 1.005, 0.175, 0), COL.stoneDark)
    ];
    for (const x of [-0.88, 0.98]) g.push(paint(box(0.06, 1.0, 0.06, x, 0.55, -0.54), COL.wood));
    // 마감(뒤쪽만 덮고 앞은 걷었다)
    g.push(paint(box(1.86, 0.03, 0.46, 0.05, TOP - 0.015, -0.31), 0xe0bd84));
    g.push(paint(new THREE.CapsuleGeometry(0.07, 0.12, 4, 12).translate(0.55, TOP + 0.19, -0.36), COL.person2), paint(ball(0.058, 0.55, TOP + 0.39, -0.36), COL.skin), paint(new THREE.CapsuleGeometry(0.045, 0.2, 4, 10).rotateZ(Math.PI / 2).translate(0.55, TOP + 0.046, -0.28), COL.dark));
    g.push(paint(box(0.36, 0.025, 0.22, 0.05, TOP + 0.15, -0.32), COL.woodDark));
    for (const [dx, dz] of [[-0.15, -0.08], [0.15, -0.08], [-0.15, 0.08], [0.15, 0.08]] as const) g.push(paint(box(0.022, 0.138, 0.022, 0.05 + dx, TOP + 0.069, -0.32 + dz), COL.woodDark));
    f.still(join(g));
    const grp = (list: THREE.BufferGeometry[]): THREE.Group => {
      const q = new THREE.Group();
      q.add(new THREE.Mesh(join(list), f.c.M.vc));
      f.g.add(q);
      return q;
    };
    // ① 고래: 고래둑과 구들장(앞쪽 구들장은 걷어 속을 보인다), 왼쪽 아궁이, 오른쪽 굴뚝
    const a: THREE.BufferGeometry[] = [];
    for (const z of [-0.5, -0.24, 0.02, 0.28, 0.5]) a.push(paint(box(1.6, 0.17, 0.05, 0.05, 0.135, z), COL.stone));
    a.push(paint(box(1.86, 0.045, 0.52, 0.05, 0.2425, -0.28), COL.stoneLight));
    a.push(paint(box(0.3, 0.14, 0.05, -1.1, 0.12, 0.33), COL.stone), paint(box(0.3, 0.14, 0.05, -1.1, 0.12, -0.03), COL.stone), paint(box(0.32, 0.05, 0.42, -1.1, 0.215, 0.15), COL.stoneLight));
    a.push(paint(box(0.2, 0.95, 0.2, 1.16, 0.525, -0.1), COL.brick));
    a.push(...flameG(0.75, -1.16, 0.05, 0.15));
    // ② 관: 구불구불한 관과 보일러(그림)
    const b: THREE.BufferGeometry[] = [paint(box(1.86, 0.15, 1.08, 0.05, 0.125, 0), 0xb9b2a6)];
    for (let i = 0; i + 1 < PIPE.length; i++) b.push(paint(rodG(PIPE[i]!, PIPE[i + 1]!, 0.02, 10), 0xe9e4da), paint(ball(0.02, ...PIPE[i + 1]!, 10), 0xe9e4da));
    b.push(paint(box(0.24, 0.5, 0.94, -1.2, 0.61, -0.09), COL.white), paint(cylY(0.05, 0.12, -1.2, 0.92, -0.09, 14), COL.steel), paint(box(0.012, 0.12, 0.2, -1.075, 0.66, 0.1), COL.dark));
    // ③ 전기판: 얇은 판과 전선, 벽의 조절기
    const e: THREE.BufferGeometry[] = [paint(box(1.86, 0.17, 1.08, 0.05, 0.135, 0), 0xb9b2a6)];
    for (let i = 0; i < 4; i++) {
      const x = -0.63 + i * 0.45;
      e.push(paint(box(0.4, 0.012, 1.0, x, 0.227, 0), COL.dark));
      for (let j = 0; j < 7; j++) e.push(paint(box(0.32, 0.006, 0.03, x, 0.236, -0.42 + j * 0.14), COL.gold));
    }
    e.push(paint(rodG([-0.84, 0.236, 0.5], [0.94, 0.236, 0.5], 0.008, 6), COL.white), paint(rodG([0.94, 0.236, 0.5], [0.94, 0.236, -0.52], 0.008, 6), COL.white), paint(rodG([0.94, 0.236, -0.52], [0.94, 0.7, -0.52], 0.008, 6), COL.white), paint(box(0.1, 0.14, 0.02, 0.9, 0.76, -0.53), COL.white));
    this.kinds = [grp(a), grp(b), grp(e)];
    this.tag = [f.tags(f.g, [[X.labels[0]!, -1.1, 0.33, 0.4]]), f.tags(f.g, [[X.labels[1]!, -1.05, 0.93, 0.42]]), f.tags(f.g, [[X.labels[2]!, 0.6, 0.12, 0.62]])];
    this.flow = new Beads(130, f.c.M.rod, [0, 0.5, 0], 2, 0.018);
    this.rise = new Beads(30, f.c.M.mist, [0, 0.6, 0], 1.4, 0.026);
    f.g.add(this.flow.mesh, this.rise.mesh);
    DEV.report[NOW.id] = () => ({ kind: this.kind, seen: this.seen, ask: this.easy ? this.easyAsk.i : this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement): void {
    const todo = new Todo(b, X.todo);
    const pick = picks(b, 'kind', X.kinds, 0, (i) => this.act(() => this.look(i)), X.head);
    const easy = document.createElement('div');
    const hard = document.createElement('div');
    b.append(easy, hard);
    this.easyAsk.mount(easy, (i) => this.stay(() => this.answer(this.easyAsk, i)));
    this.asks.mount(hard, (i) => this.stay(() => this.answer(this.asks, i)));
    this.ui = { todo, pick, easy, hard };
  }
  protected reset(): void {
    this.kind = 0;
    this.seen = [false, false, false];
    this.easyAsk.reset();
    this.asks.reset();
  }
  protected closed(): void {
    this.ui = null;
  }
  private look(i: number): void {
    this.kind = i;
    this.seen[i] = true;
    this.warm = 0.2;
    this.res?.set('info', X.tell[i]!);
  }
  private answer(run: AskRun, i: number): void {
    const r = run.pick(i);
    if (run.over) this.finish(`${r.why} ${X.ok}`);
    else {
      if (r.ok && !this.easy) this.kind = Math.min(2, run.i);
      this.res?.set(r.ok ? 'info' : 'bad', r.why);
    }
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    const free = this.easy || this.showing;
    show(u.todo.root, this.easy);
    show(u.pick.root, free);
    u.todo.set(this.seen);
    u.pick.set(this.seen.some(Boolean) ? this.kind : -1);
    show(u.easy, this.easy);
    show(u.hard, !this.easy);
    this.easyAsk.view(this.easy && !this.showing && this.seen.every(Boolean));
    this.asks.view(!this.easy && !this.showing);
  }
  protected demoSteps(): Step[] {
    return [
      [0.6, () => this.look(0)],
      [4.6, () => this.look(1)],
      [8.8, () => this.look(2)],
      [12.8, () => this.finish(X.ok)]
    ];
  }
  tick(dt: number, t: number): void {
    // 창이 닫혀 있을 때는 세 바닥을 번갈아 보인다
    const k = this.open ? this.kind : Math.floor(t / 7) % 3;
    this.kinds.forEach((g, i) => (g.visible = i === k));
    const name = !this.open || this.easy || this.showing;
    this.tag.forEach((m, i) => (m.visible = name && i === k));
    this.warm = ease(this.warm, 1, dt, 0.5);
    const f = this.flow;
    f.begin();
    if (k === 0)
      for (const z of [0.15, 0.4]) {
        const p: V3[] = [[-1.16, 0.13, 0.15], [-0.86, 0.16, z], [0.86, 0.17, z], [1.0, 0.2, z], [1.16, 0.32, 0.03], [1.16, 1.02, 0.01], [1.24, 1.3, 0.01]];
        const L = 3.4;
        for (let s = (t * 0.3) % 0.09; s < L; s += 0.09) {
          const q = at(p, s);
          if (q) f.put(q, mix.copy(EMBER).lerp(SMOKE, Math.min(1, s / 1.4)));
        }
      }
    else if (k === 1) {
      const up = PIPE.map(([x, y, z]): V3 => [x, y + 0.026, z]);
      const L = 12;
      for (let s = (t * 0.3) % 0.13; s < L; s += 0.13) {
        const q = at(up, s);
        if (q) f.put(q, mix.copy(HOTW).lerp(COOLW, Math.min(1, s / 11)), 0.9);
      }
    } else
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const on = 0.5 + 0.5 * Math.sin(t * 3 + i + j * 0.7);
          f.put([-0.63 + i * 0.45, 0.247, 0.04 + j * 0.14], ZAP, 0.35 + 0.35 * on);
        }
    f.end();
    this.rise.begin();
    for (let i = 0; i < 24; i++) {
      const u = (t * 0.15 + i * 0.137) % 1;
      this.rise.put([-0.8 + ((i * 0.618) % 1) * 1.7, TOP + 0.03 + u * 0.55, -0.48 + ((i * 0.37) % 1) * 0.32], WARM, this.warm * (1 - u) * 1.1);
    }
    this.rise.end();
  }
}

/** 길을 따라 s 만큼 간 자리(길보다 길면 null) */
function at(p: readonly V3[], s: number): V3 | null {
  for (let i = 0; i + 1 < p.length; i++) {
    const [a, b] = [p[i]!, p[i + 1]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (s <= l) {
      const u = s / l;
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    }
    s -= l;
  }
  return null;
}

export function buildNow(f: Frame): Part {
  const lab = new NowLab(f);
  lab.mount({ dist: 2.95, h: 1.3, look: 0.5, side: -0.4, notes: ['simple', 'size', 'faster'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
