// city-quake-three 내진·면진·제진을 뜯어 봐요 — 같은 뼈대 셋. 부품 카드를 알맞은 방법에 넣으면 건물에 달린다. 무게가 땅까지 가는 길도 켜 볼 수 있다.
// 세 건물은 같은 땅 흔들림을 force.ts Chain 으로 받는다(부품이 달리기 전에는 모두 맨 뼈대).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, photoStand, type Part } from '../common';
import { THREE_ST } from '../data';
import { Chain, FLOORS, quake } from '../force';
import { AskRun, DEV, Lab, Sorter, addRow, setText, show, type Frame, type Step } from '../kit';
import { X_THREE as X } from '../labs';
import { Beads, COL, box, join, paint, type V3 } from '../mech';
import { ISO_H, Tower } from './tower';

const CX = [-1.28, 0, 1.28];
const W = 0.72;
const H = 0.24;
const BASE = 0.12;
const LOOP = 14;

class ThreeLab extends Lab {
  private put = X.cards.map(() => false);
  private sel = -1;
  private path = false;
  private towers: Tower[];
  private chains: Chain[] = [];
  private t = 0;
  private beads: Beads;
  private tags: THREE.Mesh[];
  private grounds: THREE.Mesh;
  private pit: THREE.Mesh;
  private sorter: Sorter | null = null;
  private asks = new AskRun([X.ask]);
  private pathBtn: HTMLButtonElement | null = null;

  constructor(f: Frame) {
    super(f, THREE_ST, X);
    f.still(paint(box(3.9, 0.04, 1.2, 0, 0.02, 0), COL.concreteDark));
    this.grounds = f.solid(join(CX.map((x) => paint(box(1.08, 0.08, 0.8, x, 0.08, 0), COL.soil))));
    this.pit = f.solid(join([paint(box(0.03, 0.06, 0.6, CX[1]! - 0.5, 0.15, 0), COL.concrete), paint(box(0.03, 0.06, 0.6, CX[1]! + 0.5, 0.15, 0), COL.concrete)]));
    this.towers = CX.map((x) => new Tower(f.g, f.c.M.bar, f.c.M.bar, { floors: FLOORS, w: W, d: 0.46, h: H, at: [x, BASE, 0], r: 0.02 }));
    this.beads = new Beads(150, f.c.M.rod, [0, 0.6, 0.3], 2.4, 0.016);
    f.g.add(this.beads.mesh);
    X.names.forEach((s, i) => f.label(s, CX[i]!, 0.085, 0.56));
    // 부품 이름표(카드 차례) — 달린 것만 보인다
    const at: V3[] = [[CX[0]!, 1.02, 0.28], [CX[1]! + 0.46, 0.27, 0.34], [CX[2]!, 0.53, 0.3], [CX[0]! + 0.46, 0.3, 0.3], [CX[2]!, 1.34, 0.2], [CX[0]!, 0.6, 0.3]];
    this.tags = at.map((p, i) => f.tags(f.g, [[X.tags[i]!, p[0], p[1], p[2]]]));
    photoStand(f.c, f.slot, f.top, { lx: 0, lz: -0.56, y: 1.6, width: 0.86 });
    DEV.report[THREE_ST.id] = () => ({ put: this.put, sel: this.sel, path: this.path, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, _p: ExpPanel): void {
    this.sorter = new Sorter(b, X.cards, X.bins, (i) => this.act(() => this.choose(i)), (k) => this.act(() => this.drop(k)), true);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.pathBtn = btn(X.path[0]!, 'path', () => this.act(() => this.setPath(!this.path), true));
    addRow(b, this.pathBtn);
  }
  protected closed(): void {
    this.sorter = null;
    this.pathBtn = null;
  }
  protected reset(): void {
    this.put = X.cards.map(() => !this.open);
    this.sel = -1;
    this.path = false;
    this.asks.reset();
    this.rebuild();
  }
  /** 달린 부품대로 건물의 성질을 다시 정한다 */
  private rebuild(): void {
    const [wall, iso, damper, , mass, brace] = this.put;
    const plain = { stiff: 1, damp: 0.05, iso: false, gap: true, tmd: false };
    this.chains = [
      new Chain({ ...plain, stiff: 1 + (wall ? 1.6 : 0) + (brace ? 1.2 : 0) }),
      new Chain({ ...plain, iso: !!iso }),
      new Chain({ ...plain, damp: damper ? 0.24 : 0.05, tmd: !!mass })
    ];
    this.t = 0;
  }
  private choose(i: number): void {
    this.sel = i;
    this.res?.set('info', X.picked);
  }
  private drop(k: number): void {
    if (this.sel < 0) return void this.res?.set('info', X.pick);
    const i = this.sel;
    if (X.cards[i]!.bin !== k) return void this.res?.set('bad', `${X.wrong[i]![k]!} ${X.again}`);
    this.put[i] = true;
    this.sel = -1;
    this.rebuild();
    this.res?.set('info', this.put.every(Boolean) ? `${X.tell[i]!} ${X.askGo}` : X.tell[i]!);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (r.ok) this.finish(`${r.why} ${X.done}`);
    else this.res?.set('bad', r.why);
  }
  private setPath(on: boolean): void {
    this.path = on;
    if (on) this.res?.set(this.done ? 'ok' : 'info', X.pathTell);
    else if (this.done) this.res?.set('ok', X.done);
    else this.res?.set('', '');
  }
  protected sync(): void {
    if (!this.sorter) return;
    const all = this.put.every(Boolean);
    this.sorter.update(this.easy, this.sel, this.put, !this.showing);
    show(this.sorter.root, !all || this.showing);
    this.asks.view(all && !this.done);
    setText(this.pathBtn, X.path[this.path ? 1 : 0]!);
  }
  protected demoSteps(): Step[] {
    const s: Step[] = [];
    X.cards.forEach((q, i) => s.push([0.6 + i * 3.4, () => this.choose(i)], [1.8 + i * 3.4, () => this.drop(q.bin)]));
    s.push([22.2, () => this.answer(X.ask.ok)]);
    return s;
  }
  tick(dt: number, t: number): void {
    this.t += dt;
    const k = 5.2; // 그림의 흔들림 곱
    const at = this.t % LOOP;
    const n = 5;
    for (let q = 0; q < n; q++) {
      const [g, gv] = quake(at - ((n - 1 - q) * dt) / n, 0.0085, 1.0, 9);
      for (const c of this.chains) c.step(dt / n, g, gv);
    }
    const gx = quake(at, 0.0085, 1.0, 9)[0] * k;
    const [wall, iso, damper, rebar, mass, brace] = this.put;
    this.grounds.position.x = this.pit.position.x = gx;
    this.pit.visible = !!iso;
    const xs = this.chains.map((c) => Array.from(c.x.slice(0, FLOORS + 1), (v) => v * k));
    this.towers[0]!.draw({ x: xs[0]!, ground: gx, walls: wall, brace: brace ? 1 : 0, rebar });
    this.towers[1]!.draw({ x: xs[1]!, ground: gx, iso });
    this.towers[2]!.draw({ x: xs[2]!, ground: gx, brace: damper ? 2 : 0, mass: mass ? this.chains[2]!.x[5]! * k : undefined });
    this.tags.forEach((m, i) => (m.visible = this.put[i]!));
    this.beads.begin();
    if (this.path)
      CX.forEach((cx, i) => {
        const up = i === 1 && iso ? ISO_H : 0;
        const x = xs[i]!;
        const z = 0.24;
        for (const e of [-1, 1]) {
          const p: V3[] = [];
          for (let q = FLOORS; q >= 0; q--) {
            const y = this.towers[i]!.y(q) + up;
            if (q === FLOORS) p.push([cx + x[q]! + e * 0.05, y, z]);
            p.push([cx + x[q]! + e * (W / 2 - 0.035), y, z]);
          }
          p.push([cx + gx + e * (W / 2 - 0.035), 0.08, z], [cx + gx + e * (W / 2 + 0.08), 0.045, z + 0.18]);
          this.beads.flow(p, t, 0.11, 0.24);
        }
      });
    this.beads.end();
  }
}

export function buildThree(f: Frame): Part {
  const lab = new ThreeLab(f);
  lab.mount({ dist: 3.95, h: 1.15, look: 0.66, notes: ['simple', 'size', '흔들림은 실제보다 크게 그렸어요'], legend: X.legend });
  return { update: (dt, t) => lab.update(dt, t) };
}
