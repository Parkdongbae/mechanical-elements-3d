// bridge-force 보 다리와 트러스 다리 — 거리·짐·꼴을 바꾸면 휘는 정도와 부재의 힘(색)이 달라진다. 트러스의 빗대를 빼면 그 칸이 찌그러지려 한다.
// 부재의 힘은 force.ts 의 solveTruss(이음 점마다 힘이 0 이 되게 푼 값), 보의 힘은 beamMoment.

import * as THREE from 'three';
import { clamp01, ease, type Part } from '../common';
import { FORCE, FORCE_CARDS, UI } from '../data';
import { AskRun, DEV, Lab, Todo, bar, cards, picks, show, type Bar, type Frame, type Picks } from '../kit';
import { LOADS, X_FORCE as X } from '../labs';
import { COL, box, join, loadG, paint } from '../mech';
import { Span } from '../spans';
import { GIRDER, TRUSS } from '../force';

/** 체험용: 두 교각 사이(모형 m)와 짐의 무게 */
const FAR = [1.1, 1.75, 2.45];
const W = [0.3, 0.6, 1];
const Y = 0.44;
/** 막대에서 「더 버티지 못해요」가 시작하는 자리 */
const MARK = 0.8;
/** 휘는 정도(보): 무게 × 거리²(1 = 더 버티지 못함). 트러스는 보의 1/4 */
export const bend = (shape: number, far: number, load: number): number => (((0.5 + W[load]!) * FAR[far]! ** 2) / (1.5 * FAR[2]! ** 2)) * (shape === TRUSS ? 0.3 : 1.15);

/** 짐 모형 셋 가운데 하나만 보인다 */
export class Loads {
  readonly g = new THREE.Group();
  private m: THREE.Mesh[];
  constructor(mat: THREE.Material, parent: THREE.Object3D, s = 0.9) {
    this.m = [0, 1, 2].map((i) => new THREE.Mesh(loadG(i, s), mat));
    this.g.add(...this.m);
    parent.add(this.g);
  }
  set(kind: number, x: number, y: number, z: number, tilt = 0): void {
    this.m.forEach((m, i) => (m.visible = i === kind));
    this.g.position.set(x, y, z);
    this.g.rotation.z = tilt;
  }
}

class BeamLab extends Lab {
  private shape = GIRDER;
  private far = 0;
  private load = 0;
  private off = false;
  private L = FAR[0]!;
  private k = 0;
  private lx = 0;
  private gone = 0;
  private did = [false, false, false];
  private span: Span;
  private loads: Loads;
  private asks = new AskRun(X.asks);
  private ui: { shape: Picks; far: Picks; load: Picks; off: HTMLButtonElement; bar: Bar; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, FORCE, X);
    f.still(join([paint(box(3.1, 0.02, 1.05, 0, 0.01, 0), COL.grass), paint(box(3.1, 0.004, 0.5, 0, 0.022, 0.0), COL.water)]));
    this.span = new Span(f.c.M, f.g, [0, 0.4, 0], 1.7);
    this.loads = new Loads(f.c.M.vc, f.g);
    DEV.report[FORCE.id] = () => ({ shape: this.shape, far: this.far, load: this.load, off: this.off, k: this.k, did: this.did, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement): void {
    const set = (f: () => void) => (): void => this.act(f);
    this.ui = {
      todo: new Todo(b, X.todo),
      shape: picks(b, 'shape', X.shapes, 0, (i) => set(() => this.setShape(i))(), X.shapeHead),
      far: picks(b, 'far', X.far, 0, (i) => set(() => ((this.far = i), this.look()))(), X.farHead),
      load: picks(b, 'load', LOADS, 0, (i) => set(() => ((this.load = i), (this.lx = -this.L / 2), this.look()))(), X.loadHead),
      off: null as unknown as HTMLButtonElement,
      bar: bar(b, X.bar, MARK)
    };
    const o = document.createElement('button');
    o.type = 'button';
    o.className = 'mk-btn';
    o.dataset.k = 'off';
    o.addEventListener('click', set(() => this.toggle()));
    b.appendChild(o);
    this.ui.off = o;
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
  }
  protected reset(): void {
    this.shape = GIRDER;
    this.far = 0;
    this.load = 0;
    this.off = false;
    this.did = [false, false, false];
    this.asks.reset();
  }
  protected closed(): void {
    this.ui = null;
  }
  private setShape(i: number): void {
    this.shape = i;
    this.off = false;
    this.look();
  }
  private toggle(): void {
    if (this.shape !== TRUSS) return;
    this.off = !this.off;
    if (this.off) this.res?.set('bad', X.gone);
    else {
      this.res?.set('info', X.back);
      this.did[2] = true;
      this.check();
    }
  }
  /** 바꾼 뒤 보이는 것을 알린다 */
  private look(): void {
    const heavy = bend(this.shape, this.far, this.load) > MARK;
    if (this.off) return void this.res?.set('bad', X.gone);
    if (this.shape === GIRDER) {
      this.res?.set(heavy ? 'bad' : 'info', heavy ? X.beamFar : X.beam);
      if (this.far === 2 && this.load === 2) this.did[0] = true;
    } else {
      const same = this.did[0] && this.far === 2 && this.load === 2;
      this.res?.set('info', same ? X.truss : X.trussPlain);
      if (same) this.did[1] = true;
    }
    this.check();
  }
  private check(): void {
    if (this.easy && this.did.every(Boolean)) this.finish(X.ok);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (this.asks.over) this.finish(`${r.why} ${X.okAsk}`);
    else this.res?.set(r.ok ? 'info' : 'bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.shape.set(this.shape);
    u.far.set(this.far);
    u.load.set(this.load);
    u.off.textContent !== X.off[this.off ? 1 : 0] && (u.off.textContent = X.off[this.off ? 1 : 0]!);
    u.off.disabled = this.shape !== TRUSS;
    show(u.todo.root, this.easy);
    u.todo.set(this.did);
    this.asks.view(!this.easy && !this.showing);
  }
  protected demoSteps(): [number, () => void][] {
    const go = (f: () => void) => (): void => f();
    return [
      [0.6, go(() => ((this.load = 2), (this.lx = -this.L / 2), this.look()))],
      [3.0, go(() => ((this.far = 1), this.look()))],
      [5.4, go(() => ((this.far = 2), this.look()))],
      [8.6, go(() => this.setShape(TRUSS))],
      [12.0, go(() => this.toggle())],
      [
        15.0,
        go(() => {
          this.off = false;
          this.did[2] = true;
          this.finish(X.ok);
        })
      ]
    ];
  }
  tick(dt: number, t: number): void {
    this.L = ease(this.L, FAR[this.far]!, dt, 5);
    const to = bend(this.shape, this.far, this.load);
    this.k = ease(this.k, to, dt, 4);
    this.gone = ease(this.gone, this.off ? 1 : 0, dt, 4);
    // 짐은 왼쪽 끝에서 들어와 가운데에 선다
    this.lx += Math.max(-1, Math.min(1, (0 - this.lx) * 6)) * dt * 0.7;
    const top = this.span.draw({ shape: this.shape, L: this.L, y: Y, ground: 0.02, w: W[this.load]!, lx: this.lx, k: this.k, off: this.gone < 0.02 ? 0 : this.gone, d: 0.26 }, t);
    this.loads.set(this.load, this.lx, top(this.lx), 0, Math.atan2(top(this.lx + 0.05) - top(this.lx - 0.05), 0.1));
    const i = this.off || to > MARK ? 3 : to > 0.55 ? 2 : to > 0.3 ? 1 : 0;
    this.ui?.bar.set(clamp01(this.off ? 1 : this.k), X.barText[i]!, i === 3 ? 'rgba(214,120,50,.85)' : 'rgba(224,170,60,.8)');
  }
  protected extra(b: HTMLElement): void {
    cards(b, FORCE_CARDS);
  }
}

export function buildBeam(f: Frame): Part {
  const lab = new BeamLab(f);
  lab.mount({ dist: 2.85, h: 0.95, look: 0.34, legend: UI.load });
  return { update: (dt, t) => lab.update(dt, t) };
}
