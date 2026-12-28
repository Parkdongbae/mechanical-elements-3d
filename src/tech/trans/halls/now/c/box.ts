// now-container-box 크기를 맞춘 상자 — 배(왼쪽) → 기차(가운데) → 트럭(오른쪽). 길이가 늘어나는 걸쇠 틀 하나로 20피트·40피트 상자를 그대로 옮긴다.
// 상자의 너비 8피트 · 길이 20피트 / 40피트는 같은 비율(1피트 = K m)로 줄였다. 제각각인 상자는 모서리 걸쇠 자리가 틀과 어긋나 들 수 없다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, photoStand, type Part } from '../common';
import { BOX, X_BOX as X } from '../data';
import { Asker, DEV, Lab, Todo, addRow, picks, type Frame, type Picks } from '../kit';
import { COL, box, join, paint, type V2 } from '../mech';
import { Crane, containerG, hullG, liftPath, railWheelG, trackG, truckAxles, truckG, wheelG } from '../props';

const K = 0.0165;
const W = 8 * K;
const H = 8.5 * K;
const L20 = 20 * K;
const L40 = 40 * K;
const GROUND = 0.2;
const SEA = 0.12;
/** 배·기차·트럭의 자리: 상자 가운데 x, 받침 윗면 높이 */
const AT: V2[] = [
  [-1.02, 0.3],
  [0.05, GROUND + 0.13],
  [1.02, GROUND + 0.05 * 2.1]
];
const HIGH = 0.86;

class BoxLab extends Lab {
  private boxes: THREE.Mesh[];
  private crane: Crane;
  private kind = 0;
  private at = 0;
  private to = -1;
  private t = 0;
  private bump = -1;
  private got = [false, false, false];
  private q = -1;
  private ui: { kind: Picks; move: HTMLButtonElement[]; todo: Todo; ask: Asker; items: HTMLElement } | null = null;

  constructor(f: Frame) {
    super(f, BOX, X);
    const { c } = f;
    const [sx, sy] = AT[0]!;
    const [tx, ty] = AT[1]!;
    const [cx] = AT[2]!;
    const g: THREE.BufferGeometry[] = [
      paint(box(3.3, 0.03, 1.0, 0, 0.015, 0), COL.dark),
      paint(box(2.2, GROUND - 0.03, 0.96, 0.53, (GROUND + 0.03) / 2, 0), 0xb9b3a4),
      // 배(뱃머리가 왼쪽): 갑판과 다른 상자 더미
      ...hullG(0.98, 0.42, 0.08, sy - SEA, COL.navy, COL.red).map((q) => q.rotateY(Math.PI).translate(sx - 0.03, SEA, 0)),
      // 기차 짐칸
      ...trackG(1.0, 0.12, 14, 0).map((q) => q.translate(tx, GROUND + 0.03, 0)),
      paint(box(L40 + 0.08, 0.022, W * 0.86, tx, ty - 0.012, 0), COL.steel),
      paint(box(L40 + 0.1, 0.03, 0.04, tx, ty - 0.035, 0), COL.dark),
      ...[-0.25, 0.25].flatMap((x) => [paint(box(0.13, 0.024, 0.1, tx + x, ty - 0.05, 0), COL.dark), ...[-0.045, 0.045].flatMap((d) => [-1, 1].flatMap((s) => railWheelG(0.027, 0.014, 0, 0, s).map((q) => q.translate(tx + x + d, GROUND + 0.057, s * 0.06))))]),
      ...[-1, 1].map((s) => paint(box(0.03, 0.02, 0.02, tx + s * (L40 / 2 + 0.06), ty - 0.03, 0), COL.black)),
      // 트럭
      ...truckG(L40, W, 0.05, COL.teal).map((q) => q.translate(cx - 0.06, GROUND, 0)),
      ...truckAxles(L40, W).flatMap((x) => [-1, 1].flatMap((s) => wheelG(0.05, 0.03).map((q) => q.translate(cx - 0.06 + x, GROUND + 0.05, s * W * 0.4))))
    ];
    f.solid(join(g));
    const wm = c.P.get('now:water', () => new THREE.MeshStandardMaterial({ color: 0x3f9fd6, transparent: true, opacity: 0.5, roughness: 0.15, metalness: 0.1, depthWrite: false }));
    const water = new THREE.Mesh(box(1.0, SEA - 0.03, 0.96, -1.1, (SEA + 0.03) / 2, 0), wm);
    water.renderOrder = 1;
    f.g.add(water);
    // 상자 셋: 20피트, 40피트, 제각각(높이·너비가 다른 나무 상자를 묶은 더미)
    const odd: THREE.BufferGeometry[] = [];
    [[-0.17, 0.2, 0.1, 0.11], [0.0, 0.13, 0.15, 0.16], [0.15, 0.16, 0.08, 0.1]].forEach(([x, w, h, d], i) => {
      odd.push(paint(box(w!, h!, d!, x!, h! / 2, 0), [0xb98650, 0x9a6b3c, 0xc79a62][i]!), paint(box(w! * 1.02, 0.012, d! * 1.03, x!, h! * 0.7, 0), COL.woodDark));
    });
    this.boxes = [f.solid(join(containerG(L20, H, W, COL.orange))), f.solid(join(containerG(L40, H, W, 0x3a86d8))), f.solid(join(odd))];
    this.crane = new Crane(c, f.g, { x0: -1.5, x1: 1.5, y0: GROUND, h: 1.02, d: 0.74, w: W, lens: [L20, L40], legs: [-0.52, 1.5] });
    const L = X.labels;
    f.tags(f.g, [[L.ship, -1.1, 0.045, 0.55], [L.train, 0.05, 0.045, 0.55], [L.truck, 1.02, 0.045, 0.55]]);
    DEV.report[BOX.id] = () => ({ kind: this.kind, at: this.at, to: this.to, bump: this.bump, got: this.got, q: this.q, 틈: this.gap(), result: this.res?.kind() });
  }
  /** 상자 바닥과 받침 사이(검증용) */
  private gap(): number {
    return this.boxes[this.kind]!.position.y - AT[this.at]![1];
  }
  private get h(): number {
    return this.kind === 2 ? 0.15 : H;
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const items = document.createElement('div');
    b.appendChild(items);
    const todo = new Todo(items, X.todo);
    const kind = picks(b, 'kind', X.kinds, 0, (i) => this.act(() => this.setKind(i), true));
    const move = X.move.map((t, i) => btn(t, `move${i}`, () => this.act(() => this.go(i === 2 ? 0 : i + 1), true)));
    addRow(b, ...move);
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { kind, move, todo, ask, items };
  }
  protected sync(): void {
    this.boxes.forEach((m, i) => (m.visible = i === this.kind));
    this.crane.use(this.kind === 0 ? 0 : 1);
    const u = this.ui;
    if (!u) return;
    u.kind.set(this.kind);
    const row = u.items.querySelectorAll('li');
    if (row[2]) row[2].style.display = this.easy ? 'none' : '';
    this.got.forEach((g, i) => u.todo.set(i, g));
    // 지금 있는 곳에서 갈 수 있는 단추만 켠다(시범 중에는 눌러서 멈출 수 있게 모두 켠다)
    const free = this.showing || this.to >= 0 || this.bump >= 0;
    u.move.forEach((b, i) => (b.disabled = !free && (i === 2 ? this.at === 0 : this.at !== i)));
  }
  protected reset(): void {
    this.kind = 0;
    this.at = 0;
    this.to = -1;
    this.t = 0;
    this.bump = -1;
    this.got = [false, false, false];
    this.q = -1;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private say(k: 'info' | 'bad' | '', t: string): void {
    if (!this.done) this.res?.set(k, t);
  }
  private get busy(): boolean {
    if (this.to < 0 && this.bump < 0) return false;
    this.say('info', X.busy);
    return true;
  }
  private setKind(i: number): void {
    if (this.busy) return;
    this.kind = i;
    this.at = 0;
    this.say('', '');
    this.sync();
  }
  private go(to: number): void {
    if (this.busy || to === this.at) return;
    this.say('', '');
    this.t = 0;
    if (this.kind === 2) this.bump = 0;
    else this.to = to;
    this.sync();
  }
  private mark(i: number, kind: 'info' | 'bad', text: string): void {
    this.got[i] = true;
    this.sync();
    this.say(kind, text);
    if (this.done || !this.got[0] || !this.got[1]) return;
    if (this.easy) this.finish(`${text} ${X.ok}`);
    else if (this.q < 0) {
      this.q = 0;
      this.ui?.ask.show(X.asks[0]!);
    }
  }
  private answer(i: number): void {
    const a = X.asks[this.q];
    if (!a) return;
    const good = a.ok.includes(i);
    if (!good) {
      this.ui?.ask.show(a, [], i);
      this.res?.set('bad', a.why[i]!);
      return;
    }
    if (this.q === 0) {
      this.q = 1;
      this.ui?.ask.show(X.asks[1]!);
      this.res?.set('info', a.why[i]!);
      return;
    }
    this.ui?.ask.show(a, [i]);
    this.got[2] = true;
    this.sync();
    this.finish(`${a.why[i]!} ${X.ok}`);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [
      [0.4, () => this.setKind(1)],
      [1.2, () => this.go(1)],
      [6, () => this.go(2)],
      [11, () => this.setKind(2)],
      [12, () => this.go(1)]
    ];
    if (!this.easy) out.push([18, () => this.answer(1)], [22, () => this.answer(2)]);
    return out;
  }
  tick(dt: number): void {
    if (!this.open && this.to < 0) {
      // 진열일 때는 상자 하나가 배 → 기차 → 트럭 → 배로 돈다
      this.t += dt;
      if (this.t > 1.6) {
        this.t = 0;
        this.to = (this.at + 1) % 3;
        this.sync();
      }
    }
    const m = this.boxes[this.kind]!;
    const h = this.h;
    const top = (i: number): V2 => [AT[i]![0], AT[i]![1] + h];
    const [x0, y0] = AT[this.at]!;
    m.position.set(x0, y0, 0);
    if (this.to >= 0) {
      this.t += dt / 3.6;
      const q = liftPath(this.t, top(this.at), top(this.to), HIGH);
      this.crane.set(q.x, q.y);
      if (q.held) m.position.set(q.x, q.y - h, 0);
      else if (q.put) m.position.set(AT[this.to]![0], AT[this.to]![1], 0);
      if (this.t >= 1) {
        this.at = this.to;
        this.to = -1;
        this.t = 0;
        this.sync();
        if (this.open) {
          if (this.at === 1) this.say('info', X.onTrain);
          else if (this.at === 2) this.mark(0, 'info', X.onTruck);
          else this.say('info', X.back);
        }
      }
    } else if (this.bump >= 0) {
      // 내려가 보지만 걸쇠가 맞지 않아 빈손으로 올라온다
      this.bump += dt / 3.2;
      const k = Math.sin(Math.min(1, this.bump) * Math.PI);
      const [x, y] = top(this.at);
      this.crane.set(x + (this.bump > 0.35 && this.bump < 0.65 ? 0.02 * Math.sin(this.bump * 60) : 0), HIGH + (y + 0.004 - HIGH) * Math.min(1, k * 1.25));
      if (this.bump >= 1) {
        this.bump = -1;
        this.sync();
        this.mark(1, 'bad', X.odd);
      }
    } else this.crane.set(x0, HIGH);
  }
}

export function buildBox(f: Frame): Part {
  const l = new BoxLab(f);
  l.mount({ dist: 3.4, h: 0.8, look: 0.5, notes: X.notes, wide: 1.1 });
  photoStand(f.c, f.slot, 0, { lx: 2.35, lz: -0.2, y: 1.35, width: 1.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
