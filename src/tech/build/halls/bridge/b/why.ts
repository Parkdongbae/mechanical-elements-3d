// bridge-susp-why 배가 지나갈 다리 고르기 — 깊은 바다에 보(교각 촘촘 / 교각 하나)와 줄로 매단 다리를 놓고 배를 보낸다.
// 배는 다리 밑을 앞뒤(z)로 지난다. 교각 사이가 좁으면 다리 앞에서 멈춰 선다(부딪히는 장면 없음).

import * as THREE from 'three';
import { btn, ease, photoStand, type Part } from '../common';
import { SUSP_WHY, UI } from '../data';
import { GIRDER, SUSP } from '../force';
import { AskRun, DEV, Lab, Todo, blinkOnly, picks, show, type Frame, type Picks } from '../kit';
import { X_WHY as X } from '../labs';
import { COL, TAU, box, cylZ, join, paint, slab } from '../mech';
import { Span } from '../spans';
import { Loads } from '../a/beam';

const L = 1.7;
const SEA = 0.3;
const Y = 0.56;
/** 촘촘한 교각 사이(0.19)는 배의 폭(0.2)보다 좁다 */
const PIERS = [Array.from({ length: 8 }, (_, i) => -L / 2 + ((i + 1) * L) / 9), [0], []];
const K = [0.9, 2.2, 0.35];
/** 배가 지나는 옆 자리: 촘촘할 때와 교각 하나일 때는 교각 사이 가운데, 줄 다리는 한가운데 */
const LANE = [0, 0.42, 0];
const Z0 = 0.62;
const ZS = 0.34;
const Z1 = -0.62;

class WhyLab extends Lab {
  private way = 0;
  private did = [false, false, false];
  private going = false;
  private z = Z0;
  private k = K[0]!;
  private span: Span;
  private loads: Loads;
  private ship: THREE.Mesh;
  private asks = new AskRun(X.asks);
  private ui: { way: Picks; go: HTMLButtonElement; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, SUSP_WHY, X);
    // 물 바닥(깊은 골)과 양쪽 둑, 앵커리지 덩이. 앞에서 단면이 보인다
    const shore = 1.55;
    const cut = slab([[-shore, 0], [shore, 0], [shore, Y - 0.05], [1.2, Y - 0.05], [0.98, 0.3], [0.5, 0.05], [-0.5, 0.05], [-0.98, 0.3], [-1.2, Y - 0.05], [-shore, Y - 0.05]], 1.3);
    f.still(join([paint(cut, COL.sand), ...[-1, 1].map((s) => paint(box(0.2, 0.12, 0.34, s * 1.38, Y - 0.02, 0), COL.concrete))]));
    const water = new THREE.Mesh(slab([[-0.98, SEA], [0.98, SEA], [0.5, 0.05], [-0.5, 0.05]], 1.28), f.c.M.water);
    water.renderOrder = 1;
    f.g.add(water);
    this.span = new Span(f.c.M, f.g, [0, 0.5, 0], 1.7);
    this.loads = new Loads(f.c.M.vc, f.g, 0.75);
    const hull = slab([[-0.26, 0.07], [0.3, 0.07], [0.22, -0.03], [-0.22, -0.03]], 0.2);
    this.ship = f.solid(join([paint(hull, COL.iron), paint(box(0.09, 0.09, 0.16, -0.18, 0.115, 0), COL.white), ...[-0.06, 0.05, 0.16].map((x, i) => paint(box(0.095, 0.05, 0.16, x, 0.095, 0), [COL.car, COL.green, COL.gold][i]!))]));
    this.ship.rotation.y = Math.PI / 2;
    // 케이블 속: 굵은 원 안에 가는 강선이 빽빽이(단면 그림, 받침 앞쪽 오른편)
    const disc: THREE.BufferGeometry[] = [paint(cylZ(0.115, 0.05, 0, 0, 0, 40), COL.dark)];
    for (let r = 0; r < 7; r++) for (let i = 0; i < Math.max(1, r * 6); i++) disc.push(paint(cylZ(0.0068, 0.014, Math.cos((i / Math.max(1, r * 6)) * TAU) * r * 0.0163, Math.sin((i / Math.max(1, r * 6)) * TAU) * r * 0.0163, 0.028, 6), COL.steel));
    f.still(join([...disc.map((g) => g.translate(1.16, 0.2, 0.7)), paint(box(0.05, 0.09, 0.04, 1.16, 0.045, 0.7), COL.dark)]));
    f.label(X.labels.cut, 1.16, 0.035, 0.735);
    DEV.report[SUSP_WHY.id] = () => ({ way: this.way, z: this.z, going: this.going, did: this.did, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement): void {
    this.ui = {
      todo: new Todo(b, X.todo),
      way: picks(b, 'way', X.ways, 0, (i) => this.act(() => this.choose(i)), X.head),
      go: btn(X.go, 'go', () => this.act(() => this.sail()), 'mk-btn mk-btn-primary')
    };
    b.appendChild(this.ui.go);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
  }
  protected reset(): void {
    this.way = 0;
    this.did = [false, false, false];
    this.going = false;
    this.z = Z0;
    this.asks.reset();
  }
  protected closed(): void {
    this.ui = null;
  }
  private choose(i: number): void {
    this.way = i;
    this.going = false;
    this.z = Z0;
    this.res?.set('', '');
  }
  private sail(): void {
    this.z = Z0;
    this.going = true;
    this.res?.set('info', X.moving);
  }
  private arrive(): void {
    this.going = false;
    this.did[this.way] = true;
    const text = [X.many, X.one, X.cable][this.way]!;
    if ((this.easy || this.showing) && this.did.every(Boolean)) this.finish(`${text} ${X.ok}`);
    else this.res?.set(this.way === 2 ? 'info' : 'bad', text);
    this.sync();
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (this.asks.over) this.finish(`${r.why} ${X.okAsk}`);
    else this.res?.set(r.ok ? 'info' : 'bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.way.set(this.way);
    show(u.todo.root, this.easy);
    u.todo.set(this.did);
    blinkOnly([u.go], this.easy && !this.showing && !this.done && !this.going && !this.did[this.way] ? u.go : null);
    this.asks.view(!this.easy && !this.showing);
  }
  protected demoSteps(): [number, () => void][] {
    const list: [number, () => void][] = [];
    [0, 1, 2].forEach((i) => list.push([0.4 + i * 7, () => this.choose(i)], [1.4 + i * 7, () => this.sail()]));
    return list;
  }
  tick(dt: number, t: number): void {
    const free = !this.open;
    if (free) this.way = 2;
    this.k = ease(this.k, K[this.way]!, dt, 5);
    if (this.going) {
      const stop = this.way === 0 ? ZS : Z1;
      this.z = Math.max(stop, this.z - dt * 0.3);
      if (this.z <= stop) this.arrive();
    }
    const lx = 0.3 * Math.sin(t * 0.3);
    const top = this.span.draw({ shape: this.way === 2 ? SUSP : GIRDER, L, y: Y, ground: 0.045, w: 0.8, lx, k: this.k, piers: PIERS[this.way]!, side: 0.52, d: 0.24 }, t);
    this.loads.set(1, lx, top(lx), 0);
    this.ship.position.set(LANE[this.way]!, SEA + 0.012 + 0.004 * Math.sin(t * 1.3), this.z);
  }
}

export function buildWhy(f: Frame): Part {
  const lab = new WhyLab(f);
  photoStand(f.c, f.slot, f.top, { lx: -1.3, lz: -0.6, y: 1.12, width: 0.42 });
  lab.mount({ dist: 2.95, h: 1.1, look: 0.42, legend: UI.load });
  return { update: (dt, t) => lab.update(dt, t) };
}
