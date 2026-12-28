// bridge-compare 그때 → 지금 — 편 1: 사람이 판 방패와 방패 굴착기의 같은 일 넷을 잇기. 편 2: 보와 줄로 매단 다리를 같은 거리에 놓고 휘는 정도 견주기.

import * as THREE from 'three';
import { ease, el, forceLegend, type Part } from '../common';
import { COMPARE, UI } from '../data';
import { GIRDER, SUSP } from '../force';
import { AskRun, DEV, Lab, Sorter, bar, picks, setText, show, type Bar, type Frame, type Picks } from '../kit';
import { X_COMPARE as X } from '../labs';
import { COL, TAU, ball, box, cylX, cylY, join, paint } from '../mech';
import { Span, sideL } from '../spans';
import { Loads } from '../a/beam';

const FAR = [0.6, 1.1, 1.7];
const K = [[0.2, 0.75, 1.3], [0.12, 0.25, 0.4]];

class CompareLab extends Lab {
  private part = 0;
  private put = X.cards.map(() => false);
  private sel = -1;
  private far = 0;
  private seen = [true, false, false];
  private L = FAR[0]!;
  private k = [0, 0];
  private spin = 0;
  private dig = new THREE.Group();
  private span = new THREE.Group();
  private head: THREE.Mesh;
  private links: THREE.Mesh[];
  private anchors: THREE.Mesh[];
  private beam: Span;
  private hang: Span;
  private loads: Loads[];
  private asks = new AskRun(X.asks);
  private sorter: Sorter | null = null;
  private ui: { part: Picks; how: HTMLElement; box: HTMLElement[]; far: Picks; bars: Bar[] } | null = null;

  constructor(f: Frame) {
    super(f, COMPARE, X);
    f.g.add(this.dig, this.span);
    const M = f.c.M;
    // ── 편 1 ── 왼쪽: 널판을 댄 틀과 일꾼, 벽돌 벽. 오른쪽: 커터헤드와 방패, 세그먼트. 둘 다 오른쪽(+x)으로 나아간다
    const g: THREE.BufferGeometry[] = [];
    const lx = -0.78;
    const rx = 0.8;
    const H = 0.42;
    for (const x of [lx, rx]) g.push(paint(box(1.36, 0.05, 0.62, x, 0.025, 0), COL.soilDark), paint(box(0.3, H + 0.12, 0.62, x + 0.53, (H + 0.12) / 2 + 0.05, 0), COL.soil));
    // 틀(3층)과 널판
    for (let j = 0; j <= 3; j++) g.push(paint(box(0.2, 0.012, 0.56, lx + 0.25, 0.056 + (j * H) / 3, 0), COL.iron));
    for (let i = 0; i <= 4; i++) g.push(paint(box(0.2, H, 0.012, lx + 0.25, 0.05 + H / 2, -0.274 + i * 0.137), COL.iron));
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4; i++) {
        const [y, z] = [0.06 + ((j + 0.5) * H) / 3, -0.205 + i * 0.137];
        g.push(paint(box(0.016, H / 3 - 0.02, 0.118, lx + 0.362, y, z), COL.wood));
        g.push(paint(cylY(0.014, 0.07, lx + 0.25, y - 0.022, z, 8), COL.person), paint(ball(0.014, lx + 0.25, y + 0.028, z, 8), 0xe3b48c));
      }
    // 벽돌 벽(뒤쪽 벽과 바닥, 앞은 잘라 냄)
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) g.push(paint(box(0.106, 0.054, 0.05, lx - 0.6 + i * 0.111 + (j % 2) * 0.03, 0.08 + j * 0.06, -0.25), (i + j) % 3 ? COL.brick : 0xa56a4c));
    // 방패 굴착기
    const cy = 0.05 + H / 2;
    g.push(paint(new THREE.CylinderGeometry(0.222, 0.222, 0.36, 32, 1, false).rotateZ(Math.PI / 2).translate(rx + 0.14, cy, 0), COL.iron));
    for (let i = 0; i < 4; i++) g.push(paint(cylX(0.206, 0.112, rx - 0.6 + i * 0.12, cy, 0, 32), i % 2 ? COL.concrete : COL.white));
    for (let i = 0; i < 8; i++) g.push(paint(cylX(0.012, 0.08, rx - 0.12, cy + Math.sin((i * TAU) / 8) * 0.18, Math.cos((i * TAU) / 8) * 0.18, 10), COL.gold));
    g.push(paint(cylX(0.221, 0.03, rx + 0.335, cy, 0, 32), COL.clay));
    this.dig.add(new THREE.Mesh(join(g), M.vc));
    const h: THREE.BufferGeometry[] = [paint(cylX(0.222, 0.02, 0, 0, 0, 36), COL.dark), paint(cylX(0.04, 0.05, 0, 0, 0, 16), COL.gold)];
    for (let i = 0; i < 6; i++) h.push(paint(box(0.034, 0.2, 0.03, 0, 0.11, 0).rotateX((i * TAU) / 6), COL.steel));
    this.head = new THREE.Mesh(join(h), M.vc);
    this.head.position.set(rx + 0.363, cy, 0);
    this.dig.add(this.head);
    // 이은 짝의 이름표(왼쪽 · 오른쪽)
    const T = X;
    const spotL: [number, number, number][] = [[lx + 0.42, 0.63, 0.32], [lx + 0.2, 0.52, 0.32], [lx - 0.42, 0.52, 0.1], [lx + 0.12, 0.09, 0.33]];
    const spotR: [number, number, number][] = [[rx + 0.36, 0.63, 0.32], [rx + 0.24, 0.52, 0.33], [rx - 0.45, 0.53, 0.2], [rx - 0.12, 0.09, 0.33]];
    this.links = X.cards.map((q) => f.tags(this.dig, [[T.bins[q.bin]![0], ...spotL[q.bin]!], [q.name, ...spotR[q.bin]!]]));
    f.tags(this.dig, [[X.labels.then, lx, 0.78, 0.2], [X.labels.now, rx, 0.78, 0.2]], 0.056);
    // ── 편 2 ──
    this.span.add(new THREE.Mesh(join([paint(box(3.1, 0.02, 1.2, 0, 0.01, 0), COL.water)]), M.vc));
    // 케이블 두 끝을 묶는 앵커리지(거리가 바뀌면 함께 움직인다)
    this.anchors = [-1, 1].map(() => {
      const m = new THREE.Mesh(paint(box(0.2, 0.53, 0.3, 0, 0.285, -0.22), COL.concrete), M.vc);
      this.span.add(m);
      return m;
    });
    this.beam = new Span(M, this.span, [0, 0.4, 0.36], 1.7);
    this.hang = new Span(M, this.span, [0, 0.5, -0.22], 1.7);
    this.loads = [0, 1].map(() => new Loads(M.vc, this.span, 0.75));
    f.tags(this.span, [[X.labels.beam, 0, 0.05, 0.6], [X.labels.hang, 0, 1.07, -0.2]], 0.056);
    DEV.report[COMPARE.id] = () => ({ part: this.part, put: this.put, sel: this.sel, far: this.far, seen: this.seen, k: this.k, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement): void {
    const part = picks(b, 'part', X.parts, 0, (i) => {
      this.part = i;
      this.restart();
    });
    const how = el('p', 'brg-tip', X.hows[0]!);
    b.appendChild(how);
    const box2 = [0, 1].map(() => {
      const d = el('div');
      b.appendChild(d);
      return d;
    });
    this.sorter = new Sorter(box2[0]!, X.cards, X.bins, (i) => this.act(() => ((this.sel = i), this.res?.set('', ''))), (k) => this.act(() => this.drop(k)));
    const far = picks(box2[1]!, 'far', X.far, 0, (i) => this.act(() => this.setFar(i)), X.farHead);
    const bars = X.bars.map((t) => bar(box2[1]!, t));
    this.asks.mount(box2[1]!, (i) => this.stay(() => this.answer(i)));
    forceLegend(box2[1]!, UI.load); // 힘의 색은 이 편의 다리에만 나온다
    this.ui = { part, how, box: box2, far, bars };
  }
  protected reset(): void {
    this.put = X.cards.map(() => false);
    this.sel = -1;
    this.far = 0;
    this.seen = [true, false, false];
    this.asks.reset();
    if (this.part === 1) this.res?.set('info', X.farNeed);
  }
  protected closed(): void {
    this.ui = null;
    this.sorter = null;
    this.part = 0;
  }
  private drop(k: number): void {
    if (this.sel < 0) return void this.res?.set('info', X.pick);
    const i = this.sel;
    if (X.cards[i]!.bin !== k) return void this.res?.set('bad', X.wrong[i]!);
    this.put[i] = true;
    this.sel = -1;
    if (this.put.every(Boolean)) this.finish(`${X.right[i]!} ${X.ok}`);
    else this.res?.set('info', X.right[i]!);
  }
  private setFar(i: number): void {
    this.far = i;
    this.seen[i] = true;
    this.res?.set('info', X.farTell[i]!);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (r.ok) this.finish(`${r.why} ${X.farOk}`);
    else this.res?.set('bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.part.set(this.part);
    setText(u.how, X.hows[this.part]!);
    u.box.forEach((d, i) => show(d, i === this.part));
    this.sorter?.update(this.easy, this.sel, this.put, !this.showing);
    u.far.set(this.far);
    this.asks.view(this.part === 1 && this.seen.every(Boolean) && !this.showing && !this.done);
  }
  protected demoSteps(): [number, () => void][] {
    if (this.part === 0)
      return X.cards.flatMap((q, i): [number, () => void][] => [
        [0.6 + i * 2.6, () => (this.sel = i)],
        [1.4 + i * 2.6, () => this.drop(q.bin)]
      ]);
    return [
      [0.6, () => this.setFar(0)],
      [3.6, () => this.setFar(1)],
      [6.8, () => this.setFar(2)],
      [10.4, () => this.finish(X.farOk)]
    ];
  }
  tick(dt: number, t: number): void {
    this.dig.visible = this.part === 0;
    this.span.visible = this.part === 1;
    if (this.part === 0) {
      this.spin += dt * 1.2;
      this.head.rotation.x = this.spin;
      this.links.forEach((m, i) => (m.visible = this.put[i]!));
      return;
    }
    this.L = ease(this.L, FAR[this.far]!, dt, 5);
    this.k = [0, 1].map((i) => ease(this.k[i]!, K[i]![this.far]!, dt, 4));
    const lx = 0.22 * this.L * Math.sin(t * 0.5);
    const a = this.beam.draw({ shape: GIRDER, L: this.L, y: 0.42, ground: 0.02, oz: 0.36, d: 0.2, w: 0.7, lx, k: this.k[0]! }, t);
    const b = this.hang.draw({ shape: SUSP, L: this.L, y: 0.56, ground: 0.02, oz: -0.22, d: 0.2, w: 0.7, lx, k: this.k[1]! }, t);
    this.anchors.forEach((m, i) => (m.position.x = (i ? 1 : -1) * (this.L / 2 + sideL(this.L) * 0.86 + 0.04)));
    this.loads[0]!.set(1, lx, a(lx), 0.36);
    this.loads[1]!.set(1, lx, b(lx), -0.22);
    this.ui?.bars[0]!.set(this.k[0]! / 1.3, '');
    this.ui?.bars[1]!.set(this.k[1]! / 1.3, '', 'rgba(90,170,160,.85)');
  }
}

export function buildCompare(f: Frame): Part {
  const lab = new CompareLab(f);
  lab.mount({ dist: 2.9, h: 0.85, look: 0.4, notes: ['exp', 'simple', 'size'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
