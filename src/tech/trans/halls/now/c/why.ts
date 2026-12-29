// now-container-why 컨테이너는 왜 — 왼쪽 배, 오른쪽 부두, 같은 기중기 하나. 같은 짐 열두 개를 하나씩 열두 번 싣거나, 여섯 개씩 담은 상자 둘을 두 번에 싣는다.
// 짐이 걸쇠 틀에 매달려 있을 때만 기중기와 함께 움직인다. 배에 실은 것은 갑판 위에, 남은 것은 부두 위에 놓여 있다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { el, type Part } from '../common';
import { WHY, X_WHY as X, fill } from '../data';
import { Asker, DEV, Lab, Todo, bar, picks, setText, show, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, join, paint, type V2 } from '../mech';
import { Crane, containerG, hullG, liftPath } from '../props';

const SEA = 0.13;
const DECK = 0.26;
const DOCK = 0.22;
const SX = -0.78;
const PK = 0.105;
const CL = 0.42;
const CH = 0.2;
const CW = 0.24;
const HIGH = 0.86;
/** 짐 열두 개의 자리 [x, z] */
const GRID: V2[] = Array.from({ length: 12 }, (_, i) => [(i % 6) * 0.15 - 0.375, i < 6 ? 0.07 : -0.07] as V2);
const LOAD_X = 0.78;
const COLORS = [0xb98650, 0xa9743f, 0xc79a62];

class WhyLab extends Lab {
  private packs: THREE.Mesh[] = [];
  private boxes: THREE.Mesh[] = [];
  private crane: Crane;
  private mode = 0;
  private i = 0;
  private t = 0;
  private run = false;
  private rest = 0;
  private got = [false, false];
  private asked = false;
  private ui: { mode: Picks; count: Bar; lifts: HTMLElement; price: HTMLElement; bars: Bar[]; todo: Todo; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, WHY, X);
    const { c } = f;
    f.solid(
      join([
        paint(box(3.1, 0.03, 1.1, 0, 0.015, 0), COL.dark),
        paint(box(1.5, DOCK - 0.03, 1.0, 0.8, (DOCK + 0.03) / 2, 0), 0xb9b3a4),
        paint(box(1.5, 0.012, 0.05, 0.8, DOCK + 0.002, 0.42), COL.gold),
        paint(box(0.05, 0.05, 0.9, 0.06, DOCK - 0.03, 0), COL.black),
        ...hullG(1.16, 0.42, 0.09, DECK - SEA, COL.navy, COL.red).map((g) => g.translate(SX, SEA, 0)),
        paint(box(0.14, 0.3, 0.34, SX - 0.52, DECK + 0.15, 0), COL.white),
        paint(box(0.1, 0.05, 0.35, SX - 0.49, DECK + 0.24, 0), 0x35506a),
        paint(box(0.07, 0.12, 0.09, SX - 0.55, DECK + 0.36, 0), COL.orange)
      ])
    );
    const wm = c.P.get('now:water', () => new THREE.MeshStandardMaterial({ color: 0x3f9fd6, transparent: true, opacity: 0.5, roughness: 0.15, metalness: 0.1, depthWrite: false }));
    const water = new THREE.Mesh(box(1.56, SEA - 0.03, 1.0, -0.76, (SEA + 0.03) / 2, 0), wm);
    water.renderOrder = 1;
    f.g.add(water);
    this.packs = GRID.map((_, i) => f.solid(join([paint(box(PK, PK, PK, 0, PK / 2, 0), COLORS[i % 3]!), paint(box(PK * 1.02, PK * 0.14, PK * 1.02, 0, PK / 2, 0), COL.woodDark)])));
    this.boxes = [COL.orange, COL.teal].map((k) => f.solid(join(containerG(CL, CH, CW, k))));
    this.crane = new Crane(c, f.g, { x0: -1.3, x1: 1.42, y0: DOCK, h: 1.08, d: 0.84, w: 0.13, lens: [0.1, CL], legs: [0.2, 1.36] });
    const L = X.labels;
    f.tags(f.g, [[L.ship, -1.1, 0.045, 0.62], [L.dock, 1.1, 0.045, 0.62], [L.crane, 0.8, 1.2, 0.46]]);
    DEV.report[WHY.id] = () => ({ mode: this.mode, i: this.i, run: this.run, got: this.got, 짐: this.packs.map((p) => [+p.position.x.toFixed(2), +p.position.y.toFixed(3)]), result: this.res?.kind() });
  }
  private get total(): number {
    return this.mode ? 2 : 12;
  }
  private from(i: number): V2 {
    return this.mode ? [LOAD_X + (i ? 0.26 : -0.24), DOCK + CH] : [LOAD_X + GRID[i]![0], DOCK + PK];
  }
  private to(i: number): V2 {
    return this.mode ? [SX + 0.05 + (i ? 0.24 : -0.21) + 0.05, DECK + CH] : [SX + 0.09 + GRID[i]![0], DECK + PK];
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const mode = picks(b, 'mode', X.modes, -1, (i) => this.act(() => this.load(i), true));
    const count = bar(b, X.count);
    const lifts = el('p', 'nwl-count');
    b.appendChild(lifts);
    const price = el('div');
    price.appendChild(el('p', 'nwl-sec', X.price));
    const bars = X.prices.map((t, i) => {
      const q = bar(price, t);
      q.set(i ? 0.16 / 5.8 : 1, '', i ? 'rgba(43,179,154,.85)' : 'rgba(224,138,60,.8)');
      return q;
    });
    b.appendChild(price);
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { mode, count, lifts, price, bars, todo, ask };
  }
  protected sync(): void {
    this.packs.forEach((m) => (m.visible = this.mode === 0));
    this.boxes.forEach((m) => (m.visible = this.mode === 1));
    this.crane.use(this.mode);
    const u = this.ui;
    if (!u) return;
    u.mode.set(this.run || this.i > 0 ? this.mode : -1);
    show(u.price, this.got[0]! && this.got[1]!);
    this.got.forEach((g, i) => u.todo.set(i, g));
    const n = this.i * (this.mode ? 6 : 1);
    u.count.set(n / 12, `${n} / 12`, 'rgba(226,116,58,.8)');
    setText(u.lifts, fill(X.lifts, { 수: this.i, 짐: n }));
  }
  protected reset(): void {
    this.mode = this.open ? 0 : 1;
    this.i = 0;
    this.t = 0;
    this.run = !this.open;
    this.rest = 0;
    this.got = [false, false];
    this.asked = false;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private load(i: number): void {
    if (this.run) {
      if (!this.done) this.res?.set('info', X.busy);
      return;
    }
    this.mode = i;
    this.i = 0;
    this.t = 0;
    this.run = true;
    if (!this.done) this.res?.set('', '');
    this.sync();
  }
  private over(): void {
    this.run = false;
    this.got[this.mode] = true;
    this.sync();
    if (this.done) return;
    const text = this.mode ? X.two : X.one;
    this.res?.set('info', text);
    if (!this.got.every(Boolean)) return;
    if (this.easy) this.finish(`${text} ${X.ok}`);
    else if (!this.asked) {
      this.asked = true;
      this.ui?.ask.show(X.ask);
    }
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) this.finish(X.ask.why[i]!);
    else this.res?.set('bad', X.ask.why[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [
      [0.5, () => this.load(0)],
      [16.5, () => this.load(1)]
    ];
    if (!this.easy) out.push([25, () => this.answer(1)]);
    return out;
  }
  tick(dt: number): void {
    if (this.run) {
      this.t += dt / (this.mode ? 2.6 : 1.1);
      if (this.t >= 1) {
        this.t = 0;
        this.i++;
        if (this.i >= this.total) {
          if (this.open) this.over();
          else this.run = false;
        }
        this.sync();
      }
    } else if (!this.open && (this.rest += dt) > 2.5) {
      // 진열일 때는 두 방법을 번갈아 되풀이한다
      this.rest = 0;
      this.mode = 1 - this.mode;
      this.i = 0;
      this.run = true;
      this.sync();
    }
    const list = this.mode ? this.boxes : this.packs;
    const h = this.mode ? CH : PK;
    const gz = (k: number): number => (this.mode ? 0 : GRID[k]![1]);
    list.forEach((m, k) => {
      const [x, y] = k < this.i ? this.to(k) : this.from(k);
      m.position.set(x, y - h, gz(k));
    });
    if (this.run) {
      const q = liftPath(this.t, this.from(this.i), this.to(this.i), HIGH);
      this.crane.set(q.x, q.y);
      const m = list[this.i]!;
      if (q.held) m.position.set(q.x, q.y - h, gz(this.i));
      else if (q.put) {
        const [x, y] = this.to(this.i);
        m.position.set(x, y - h, gz(this.i));
      }
      this.crane.group.position.z = 0;
    } else this.crane.set(0.5, HIGH);
  }
}

export function buildWhy(f: Frame): Part {
  const l = new WhyLab(f);
  l.mount({ dist: 3.35, h: 0.85, look: 0.52, notes: X.notes, wide: 1.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
