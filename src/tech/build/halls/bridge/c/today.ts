// bridge-tunnel-today 바다 밑 굴 셋 — 앞에서 본 단면에 기차 굴 둘과 가운데 작은 관리용 굴을 놓는다. 오른쪽은 산을 지나는 도로 터널(진열).

import * as THREE from 'three';
import { type Part } from '../common';
import { TUNNEL_TODAY } from '../data';
import { AskRun, DEV, Lab, Sorter, show, type Frame, type SortCard } from '../kit';
import { X_TODAY as X } from '../labs';
import { COL, box, cylX, cylZ, join, paint, ringPts, slab, type V2 } from '../mech';

const AT: V2[] = [[-1.02, 0.27], [-0.5, 0.23], [0.02, 0.27]];
const RR = [0.2, 0.115, 0.2];
const D = 0.7;
const CX = -0.5;

/** 앞을 보고 선 기차 앞모습(z 로 길게) */
function trainG(): THREE.BufferGeometry {
  return join([
    paint(box(0.19, 0.17, 0.5, 0, 0.0, 0), COL.white),
    paint(box(0.192, 0.03, 0.502, 0, -0.045, 0), COL.train),
    paint(box(0.13, 0.055, 0.01, 0, 0.035, 0.251), 0x2f3a4a),
    ...[-0.065, 0.065].map((x) => paint(cylZ(0.012, 0.01, x, -0.05, 0.254, 12), COL.gold)),
    ...[-0.06, 0.06].map((x) => paint(box(0.012, 0.02, 0.6, x, -0.125, 0), COL.dark)),
    paint(box(0.24, 0.02, 0.6, 0, -0.145, 0), COL.stoneDark)
  ]);
}
const vanG = (): THREE.BufferGeometry =>
  join([paint(box(0.085, 0.075, 0.2, 0, -0.01, 0.05), COL.gold), paint(box(0.07, 0.026, 0.01, 0, 0.008, 0.151), 0x2f3a4a), ...[-0.03, 0.03].map((x) => paint(cylX(0.014, 0.012, x, -0.05, 0.12, 12), COL.black)), paint(box(0.15, 0.012, 0.6, 0, -0.07, 0), COL.stoneDark)]);

class TodayLab extends Lab {
  private put = [false, false, false];
  private at = [-1, -1, -1];
  private sel = -1;
  private t0 = [0, 0, 0];
  private plugs: THREE.Mesh[];
  private bores: THREE.Group[];
  private cardsIn: SortCard[] = X.cards.map((name, i) => ({ name, hint: X.cardHints[i]!, bin: 0 }));
  private sorter: Sorter | null = null;
  private asks = new AskRun(X.asks);

  constructor(f: Frame) {
    super(f, TUNNEL_TODAY, X);
    const hole = AT.map(([x, y], i) => ringPts(RR[i]! + 0.02, x, y));
    const block = slab([[CX - 0.82, 0], [CX + 0.82, 0], [CX + 0.82, 0.6], [CX - 0.82, 0.55]], D, 0, hole);
    // 산과 도로 터널
    const hx = 0.86;
    const hill: V2[] = [[hx - 0.46, 0]];
    for (let i = 0; i <= 16; i++) hill.push([hx - 0.46 + (i / 16) * 0.92, 0.12 + 0.62 * Math.sin((i / 16) * Math.PI)]);
    hill.push([hx + 0.46, 0]);
    const road: V2[] = [[hx - 0.17, 0.02]];
    for (let i = 0; i <= 14; i++) road.push([hx - Math.cos((i / 14) * Math.PI) * 0.17, 0.12 + Math.sin((i / 14) * Math.PI) * 0.17]);
    road.push([hx + 0.17, 0.02]);
    const rim: V2[] = road.map(([x, y]) => [hx + (x - hx) * 1.16, y <= 0.03 ? 0.001 : 0.12 + (y - 0.12) * 1.16]);
    f.still(
      join([
        paint(block, COL.clay),
        paint(box(1.64, 0.6, 0.02, CX, 0.3, -D / 2 - 0.012), COL.soilDark),
        paint(slab(hill, 0.6, -0.02, [road]), COL.green),
        paint(slab(rim, 0.05, 0.3, [road]), COL.concrete),
        paint(box(0.4, 0.3, 0.02, hx, 0.15, -0.31), COL.black),
        paint(box(0.34, 0.02, 0.98, hx, 0.012, 0.12), COL.dark),
        paint(box(0.01, 0.002, 0.9, hx, 0.023, 0.14), COL.gold),
        // 자동차 둘
        ...[[-0.08, 0.36], [0.08, 0.1]].flatMap(([dx, z]) => [paint(box(0.075, 0.035, 0.13, hx + dx!, 0.045, z!), dx! < 0 ? COL.car : COL.person), paint(box(0.065, 0.03, 0.07, hx + dx!, 0.075, z!), COL.white)])
      ])
    );
    const sea = new THREE.Mesh(slab([[CX - 0.82, 0.55], [CX + 0.82, 0.6], [CX + 0.82, 0.8], [CX - 0.82, 0.8]], D), f.c.M.water);
    sea.renderOrder = 1;
    f.g.add(sea);
    this.plugs = AT.map(([x, y], i) => f.solid(paint(cylZ(RR[i]! + 0.021, D - 0.02, 0, 0, 0, 40), i === 1 ? COL.soil : COL.soilDark), x, y, 0));
    this.bores = AT.map(([x, y], i) => {
      const g = new THREE.Group();
      g.position.set(x, y, 0);
      const lining = paint(slab(ringPts(RR[i]! + 0.019, 0, 0), D + 0.02, 0, [ringPts(RR[i]! - 0.004, 0, 0)]), COL.concrete);
      g.add(new THREE.Mesh(join([lining, i === 1 ? vanG() : trainG()]), f.c.M.vc));
      f.g.add(g);
      return g;
    });
    const T = X.labels;
    f.label(T.sea, CX - 0.68, 0.72, D / 2 + 0.01);
    f.label(T.ground, CX + 0.55, 0.52, D / 2 + 0.01);
    f.label(T.road, hx, 0.82, 0.3);
    DEV.report[TUNNEL_TODAY.id] = () => ({ put: this.put, at: this.at, sel: this.sel, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  private get full(): boolean {
    return this.put.every(Boolean);
  }
  protected build(b: HTMLElement): void {
    const bins = X.bins.map((t, i) => [t, X.binHints[i]!] as [string, string]);
    this.sorter = new Sorter(b, this.cardsIn, bins, (i) => this.act(() => ((this.sel = i), this.res?.set('', ''))), (k) => this.act(() => this.drop(k)), true);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
  }
  protected reset(): void {
    this.put = [false, false, false];
    this.at = [-1, -1, -1];
    this.sel = -1;
    this.asks.reset();
  }
  protected closed(): void {
    this.sorter = null;
  }
  private drop(k: number): void {
    if (this.sel < 0) return void this.res?.set('info', X.pick);
    const small = this.sel === 2;
    if (small !== (k === 1)) return void this.res?.set('bad', small ? X.small : X.big);
    if (this.at[k]! >= 0) return void this.res?.set('info', X.used);
    this.at[k] = this.sel;
    this.t0[k] = 0;
    this.cardsIn[this.sel]!.bin = k;
    this.put[this.sel] = true;
    this.sel = -1;
    const tell = X.tell[small ? 1 : 0]!;
    if (!this.full) this.res?.set('info', tell);
    else if (this.easy || this.showing) this.finish(`${tell} ${X.ok}`);
    else this.res?.set('info', X.next);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (r.ok) this.finish(`${r.why} ${X.ok}`);
    else this.res?.set('bad', r.why);
  }
  protected sync(): void {
    if (!this.sorter) return;
    this.sorter.update(this.easy, this.sel, this.put, !this.showing);
    // 쉬움에서만 자리의 크기 실마리를 보인다
    this.sorter.root.querySelectorAll<HTMLElement>('.brg-bins button small:first-of-type').forEach((e) => show(e, this.easy));
    this.asks.view(!this.easy && !this.showing && this.full && !this.done);
  }
  protected demoSteps(): [number, () => void][] {
    const list: [number, () => void][] = [];
    [[0, 0], [2, 1], [1, 2]].forEach(([c, k], i) => list.push([0.6 + i * 2.2, () => (this.sel = c!)], [1.4 + i * 2.2, () => this.drop(k!)]));
    return list;
  }
  tick(dt: number): void {
    const free = !this.open;
    this.bores.forEach((g, i) => {
      const on = free || this.at[i]! >= 0;
      this.t0[i] = on ? Math.min(1, this.t0[i]! + dt * 1.2) : 0;
      g.visible = on;
      this.plugs[i]!.visible = !on;
      // 뒤에서 앞으로 나와 제자리에 선다
      g.position.z = free ? 0 : -(1 - this.t0[i]!) * 0.25;
    });
  }
}

export function buildToday(f: Frame): Part {
  const lab = new TodayLab(f);
  lab.mount({ dist: 2.95, h: 0.8, look: 0.36, lookX: -0.08, notes: ['simple', 'size'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
