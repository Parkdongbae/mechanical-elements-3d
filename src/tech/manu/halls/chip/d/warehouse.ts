// chip-warehouse 자동 창고와 운반 차량 — 창의 바닥 칸을 눌러 선을 잇고 「나르기」. 차는 선만 따라가고, 선이 끊기거나 갈라지면 길을 잃는다.
// 장애물 센서가 켜져 있으면 그 앞에서 멈추고, 선반 앞에 닿으면 넣고 꺼내는 기계가 짐을 고른 칸에 넣는다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, el, lerp, smooth } from '../common';
import { WARE, X_WARE as X } from '../data';
import { DEV, Lab, Todo, addRow, flip, picks, setText, type Flip, type Frame, type Picks } from '../kit';
import { COL, box, cylX, cylZ, paint, type V3 } from '../mech';
import { Boxes } from '../props';

const NX = 6;
const NZ = 4;
const C = 0.23;
const FX = -0.86;
const FY = 0.03;
const START = 6; // 둘째 줄 왼쪽 끝
const END = 17; // 셋째 줄 오른쪽 끝
/** 쉬움에서 표시하는 길(셋째 줄까지 내려가 곧게) */
const HINT = [6, 7, 8, 14, 15, 16, 17];
const cx = (i: number): number => FX + ((i % NX) - (NX - 1) / 2) * C;
const cz = (i: number): number => (Math.floor(i / NX) - (NZ - 1) / 2) * C + 0.08;
const BOX = 0.13;
const DECK = 0.1;
/** 선반 */
const SX = 0.95;
const SZ = -0.02;
const LEVEL = [0.12, 0.42, 0.72];
/** 기둥이 다니는 앞뒤 자리 · 받침판이 물러난 자리 */
const MZ = -0.66;
const BACK = -0.5;
type Stage = 'ready' | 'drive' | 'blocked' | 'lost' | 'store' | 'stored';

class WareLab extends Lab {
  private on: boolean[] = [];
  private shelf = 1;
  private sensor = false;
  private block = -1;
  private stage: Stage = 'ready';
  private path: number[] = [];
  private end: 'end' | 'cut' | 'fork' = 'end';
  private d = 0;
  private sk = 0;
  private did = [false, false];
  private car: THREE.Mesh;
  private load: THREE.Mesh;
  private rock: THREE.Mesh;
  private mast: THREE.Mesh;
  private fork: THREE.Mesh;
  private arm: THREE.Mesh;
  private lines: Boxes;
  private eye: Boxes;
  private time = 0;
  private ui: { cells: HTMLButtonElement[]; shelf: Picks; sensor: Flip; block: Flip; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, WARE);
    const w = NX * C;
    const grid: THREE.BufferGeometry[] = [];
    for (let i = 1; i < NX; i++) grid.push(paint(box(0.004, 0.002, NZ * C, FX - w / 2 + i * C, FY - 0.001, 0.08), 0xb4bfcc));
    for (let i = 1; i < NZ; i++) grid.push(paint(box(w, 0.002, 0.004, FX, FY - 0.001, 0.08 + (i - NZ / 2) * C), 0xb4bfcc));
    f.still([
      paint(box(w + 0.04, FY - 0.002, NZ * C + 0.04, FX, (FY - 0.002) / 2, 0.08), COL.cream),
      ...grid,
      // 선반: 기둥 여섯, 판 셋
      ...[-0.42, 0, 0.42].flatMap((x) => [-0.14, 0.14].map((z) => paint(box(0.03, 1.02, 0.03, SX + x, 0.51, SZ + z), COL.navy))),
      ...LEVEL.map((y) => paint(box(0.86, 0.02, 0.3, SX, y - 0.01, SZ), COL.orange)),
      paint(box(0.86, 0.02, 0.3, SX, 1.02, SZ), COL.navy),
      // 오른쪽 칸에 미리 놓인 상자들
      ...LEVEL.map((y, i) => paint(box(BOX, BOX, BOX, SX + 0.2, y + BOX / 2, SZ), i === 1 ? COL.teal : COL.wood)),
      // 넣고 꺼내는 기계가 다니는 길
      paint(box(1.95, 0.03, 0.05, 0.4, 0.015, MZ), COL.dark)
    ]);
    this.lines = new Boxes(f.g, NX * NZ * 3, COL.black, { basic: true });
    this.eye = new Boxes(f.g, 1, 0xff5a4a, { opacity: 0.65, basic: true });
    this.car = f.solid([paint(box(0.17, 0.045, 0.14, 0, 0.055, 0), COL.gold), paint(box(0.15, 0.02, 0.13, 0, 0.09, 0), COL.dark), paint(box(0.012, 0.02, 0.1, 0.088, 0.055, 0), COL.red), ...[-0.055, 0.055].map((x) => paint(cylZ(0.024, 0.15, x, 0.024, 0, 18), COL.black))]);
    this.load = f.solid([paint(box(BOX, BOX, BOX, 0, BOX / 2, 0), COL.red), paint(box(BOX + 0.002, BOX + 0.002, 0.025, 0, BOX / 2, 0), COL.cream)]);
    this.rock = f.solid([paint(box(0.12, 0.13, 0.12, 0, 0.065, 0), COL.violet), paint(box(0.122, 0.03, 0.122, 0, 0.09, 0), COL.white)]);
    this.mast = f.solid([paint(box(0.05, 1.05, 0.05, -0.08, 0.555, 0), COL.green), paint(box(0.05, 1.05, 0.05, 0.08, 0.555, 0), COL.green), paint(box(0.24, 0.05, 0.1, 0, 0.055, 0), COL.green), paint(box(0.21, 0.04, 0.05, 0, 1.06, 0), COL.green), paint(cylX(0.022, 0.2, 0, 0.98, 0, 14), COL.steel)], 0, 0, MZ);
    // 받침판(앞뒤로 내미는 판)과 그것을 기둥에 잇는 막대
    this.fork = f.solid([paint(box(0.05, 0.012, 0.16, -0.035, -0.006, 0), COL.steel), paint(box(0.05, 0.012, 0.16, 0.035, -0.006, 0), COL.steel), paint(box(0.12, 0.05, 0.014, 0, 0.012, -0.085), COL.steel)]);
    this.arm = f.solid([paint(box(0.05, 0.02, 1, 0, 0, 0.5), COL.steel)]);
    const L = X.labels;
    f.label(L.shelf, SX, 1.12, SZ + 0.1);
    f.tags(this.mast, [[L.crane, 0, 1.16, 0.05]]);
    f.label(L.line, FX, 0.06, 0.66);
    this.carTag = f.tags(f.g, [[L.car, 0, 0, 0]]);
    f.tags(this.rock, [[L.block, 0, 0.05, 0.11]]);
    DEV.report[WARE.id] = () => ({ stage: this.stage, on: this.on.map((v, i) => (v ? i : -1)).filter((v) => v >= 0), hint: HINT, path: this.path, end: this.end, block: this.block, sensor: this.sensor, shelf: this.shelf, did: this.did, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  private carTag: THREE.Mesh;
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    b.appendChild(el('p', 'chp-sec', X.grid));
    const grid = el('div', 'chp-grid');
    grid.style.gridTemplateColumns = `repeat(${NX}, 1fr)`;
    const cells = Array.from({ length: NX * NZ }, (_, i) => {
      const c = btn(i === START ? X.start : i === END ? X.end : '', `cell${i}`, () => this.act(() => this.toggle(i)), '');
      grid.appendChild(c);
      return c;
    });
    b.append(grid, el('p', 'chp-sec', X.shelf));
    const shelf = picks(b, 'shelf', X.shelves, 1, (i) => this.act(() => this.setShelf(i)));
    const sensor = flip('sensor', X.sensor[0]!, X.sensor[1]!, () => this.act(() => this.setSensor(!this.sensor)));
    const block = flip('block', X.block[0]!, X.block[1]!, () => this.act(() => this.setBlock()));
    addRow(b, sensor.b, block.b);
    addRow(b, btn(X.go, 'go', () => this.act(() => this.go()), 'mk-btn mk-btn-primary'));
    this.ui = { cells, shelf, sensor, block, todo: new Todo(b, X.todo) };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.on = Array.from({ length: NX * NZ }, (_, i) => i === START || i === END || (!this.open && HINT.includes(i)));
    this.shelf = 1;
    this.sensor = !this.open || this.easy;
    this.block = -1;
    this.did = [false, false];
    this.home();
    this.sync();
  }
  private home(): void {
    this.stage = 'ready';
    this.d = 0;
    this.sk = 0;
    this.trace();
  }
  /** 차에서 선을 따라간 길. 끊기면 cut, 갈라지면 fork */
  private trace(): void {
    const path = [START];
    this.end = 'end';
    while (path[path.length - 1] !== END) {
      const i = path[path.length - 1]!;
      const x = i % NX;
      const next = [x > 0 ? i - 1 : -1, x < NX - 1 ? i + 1 : -1, i - NX, i + NX].filter((k) => k >= 0 && k < NX * NZ && this.on[k] && !path.includes(k));
      if (next.length !== 1) {
        this.end = next.length ? 'fork' : 'cut';
        break;
      }
      path.push(next[0]!);
    }
    this.path = path;
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.cells.forEach((c, i) => {
      const goal = this.easy && HINT.includes(i) && !this.on[i];
      c.className = i === START || i === END ? 'end' : this.on[i] ? 'on' : goal ? 'dot' : '';
      c.setAttribute('aria-pressed', String(!!this.on[i]));
      if (i !== START && i !== END) {
        setText(c, i === this.block ? '■' : '');
        c.title = i === this.block ? X.labels.block : '';
      }
    });
    u.shelf.set(this.shelf);
    u.sensor.set(this.sensor);
    u.block.set(this.block >= 0);
    u.todo.set(this.did[0]!, this.did[1]!);
  }
  protected busy(): boolean {
    return this.stage === 'drive' || this.stage === 'store';
  }
  private hold(): boolean {
    if (!this.busy()) return false;
    this.res?.set('info', X.busy);
    this.sync();
    return true;
  }
  private toggle(i: number): void {
    if (this.hold()) return;
    if (i !== START && i !== END) {
      this.on[i] = !this.on[i];
      this.block = -1;
      this.home();
      this.res?.set('', '');
    }
    this.sync();
  }
  private setShelf(i: number): void {
    if (this.hold()) return;
    this.shelf = i;
    if (this.stage === 'stored') this.home();
    this.sync();
  }
  private setSensor(v: boolean): void {
    if (this.hold()) return;
    this.sensor = v;
    if (this.stage === 'blocked') this.home();
    this.res?.set('', '');
    this.sync();
  }
  private setBlock(): void {
    if (this.hold()) return;
    if (this.block >= 0) {
      this.block = -1;
      this.res?.set('', '');
      // 멈춰 기다리던 차는 길이 열리면 다시 간다
      if (this.stage === 'blocked') this.stage = 'drive';
      else this.home();
    } else {
      this.home();
      if (this.end !== 'end') this.res?.set('bad', X.blockNo);
      else {
        this.block = this.path[Math.floor(this.path.length / 2)]!;
        this.res?.set('', '');
      }
    }
    this.sync();
  }
  private go(): void {
    if (this.hold()) return;
    this.home();
    this.res?.set('', '');
    // 앞을 보지 못하는 차는 장애물이 놓인 길로 떠나지 않는다(부딪히는 장면을 만들지 않는다)
    if (this.block >= 0 && !this.sensor) return void this.res?.set('bad', X.blind);
    if (this.path.length < 2) return void this.res?.set('bad', this.end === 'fork' ? X.fork : X.noLine);
    this.stage = 'drive';
  }
  private both(text: string, left: string): void {
    if (this.did[0] && this.did[1]) this.finish(`${text} ${X.ok}`);
    else this.res?.set('info', `${text} ${left}`);
    this.sync();
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [];
    let t = 0.6;
    for (const i of HINT) {
      if (i === START || i === END) continue;
      s.push([t, () => this.toggle(i)]);
      t += 0.5;
    }
    if (!this.sensor) s.push([t, () => this.setSensor(true)]), (t += 0.7);
    s.push([t + 0.3, () => this.setBlock()], [t + 1.4, () => this.go()], [t + 6, () => this.setBlock()]);
    return s;
  }
  private drive(dt: number): void {
    const last = this.path.length - 1;
    const b = this.block >= 0 ? this.path.indexOf(this.block) : -1;
    // 센서가 장애물을 알아내면 한 칸 앞에서 멈춘다
    const stop = b < 0 ? last : b - 1;
    this.d = Math.min(stop, this.d + dt * 1.7);
    if (this.d < stop) return;
    if (b >= 0) {
      this.stage = 'blocked';
      this.did[1] = true;
      if (this.did[0]) this.both(X.stopped, '');
      else this.res?.set('info', X.stopped);
      this.sync();
    } else if (this.end !== 'end') {
      this.stage = 'lost';
      this.res?.set('bad', X[this.end === 'fork' ? 'fork' : 'lost']);
    } else {
      this.stage = 'store';
      this.sk = 0;
    }
  }
  tick(dt: number, _t: number): void {
    this.time += dt;
    if (this.stage === 'drive') this.drive(dt);
    // 차
    const i = Math.min(Math.floor(this.d), this.path.length - 1);
    const a = this.path[i]!;
    const b = this.path[Math.min(i + 1, this.path.length - 1)]!;
    const k = this.d - i;
    const x = lerp(cx(a), cx(b), k);
    const z = lerp(cz(a), cz(b), k);
    const from = a === b && i > 0 ? this.path[i - 1]! : a;
    const to = a === b ? a : b;
    if (from !== to) this.car.rotation.y = Math.atan2(-(cz(to) - cz(from)), cx(to) - cx(from));
    else this.car.rotation.y = 0;
    this.car.position.set(x, FY, z);
    this.carTag.position.set(x, FY + 0.3, z + 0.1);
    this.rock.visible = this.block >= 0;
    if (this.block >= 0) this.rock.position.set(cx(this.block), FY, cz(this.block));
    // 앞을 보는 센서 빛
    const r = this.car.rotation.y;
    const see = this.sensor && (this.stage === 'drive' || this.stage === 'blocked');
    const [ex, ez] = [Math.cos(r), -Math.sin(r)]; // 차가 보는 쪽(네 방향 가운데 하나)
    const along = Math.abs(ex) > 0.5;
    this.eye.put(0, x + ex * 0.13, FY + 0.055, z + ez * 0.13, along ? 0.07 : 0.05, see ? 0.006 : 0, along ? 0.05 : 0.07);
    this.eye.show(1);
    // 넣고 꺼내는 기계: 차 뒤로 와 받침판을 내밀고 → 들어 올려 물러나 → 선반 뒤로 가 → 높이를 맞춰 → 넣고 물러난다
    const T: [number, V3][] = [
      [0, [cx(END), FY + DECK + 0.004, BACK]],
      [0.7, [cx(END), FY + DECK + 0.004, cz(END)]],
      [1.1, [cx(END), FY + DECK + 0.05, cz(END)]],
      [1.8, [cx(END), FY + DECK + 0.05, BACK]],
      [3.0, [SX - 0.2, LEVEL[this.shelf]! + 0.05, BACK]],
      [3.7, [SX - 0.2, LEVEL[this.shelf]! + 0.05, SZ]],
      [4.0, [SX - 0.2, LEVEL[this.shelf]! + 0.014, SZ]],
      [4.7, [SX - 0.2, LEVEL[this.shelf]! + 0.014, BACK]]
    ];
    if (this.stage === 'store') {
      this.sk += dt;
      if (this.sk >= 4.7) {
        this.stage = 'stored';
        this.did[0] = true;
        this.both(X.stored, X.leftBlock);
      }
    }
    const at = this.stage === 'store' || this.stage === 'stored' ? Math.min(this.sk, 4.7) : 0;
    let q = 0;
    while (q < T.length - 2 && at > T[q + 1]![0]) q++;
    const e = smooth(T[q]![0], T[q + 1]![0], at);
    const p = [0, 1, 2].map((n) => lerp(T[q]![1][n]!, T[q + 1]![1][n]!, e)) as V3;
    this.mast.position.x = p[0];
    this.fork.position.set(...p);
    this.arm.position.set(p[0], p[1] - 0.02, MZ);
    this.arm.scale.z = Math.max(0.05, p[2] - 0.08 - MZ);
    // 짐: 차 위 → 받침판 위 → 선반 위
    if (at < 0.9) this.load.position.set(x, FY + DECK, z);
    else if (at < 4.0) this.load.position.set(p[0], Math.max(p[1], FY + DECK), p[2]);
    else this.load.position.set(SX - 0.2, LEVEL[this.shelf]! + 0.014, SZ);
    // 진열: 닫혀 있을 때는 천천히 되풀이
    if (!this.open) {
      if (this.stage === 'ready' && this.time > 2) this.stage = 'drive';
      else if (this.stage === 'stored' && (this.sk += dt) > 8) {
        this.home();
        this.time = 0;
      }
    }
    // 바닥 선: 칸 가운데 네모 + 이웃 칸으로 잇는 막대
    let n = 0;
    for (let c = 0; c < NX * NZ; c++) {
      if (!this.on[c]) continue;
      this.lines.put(n++, cx(c), FY, cz(c), 0.03, 0.002, 0.03);
      if (c % NX < NX - 1 && this.on[c + 1]) this.lines.put(n++, cx(c) + C / 2, FY, cz(c), C, 0.002, 0.03);
      if (c + NX < NX * NZ && this.on[c + NX]) this.lines.put(n++, cx(c), FY, cz(c) + C / 2, 0.03, 0.002, C);
    }
    this.lines.show(n);
  }
}

export function buildWarehouse(f: Frame): Part {
  const l = new WareLab(f);
  l.mount({ dist: 2.6, h: 1.5, look: 0.35, lookX: -0.12, notes: X.notes, wide: 1.2 });
  return { update: (dt, t) => l.update(dt, t) };
}
