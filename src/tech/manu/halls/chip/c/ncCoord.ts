// chip-nc-coord 좌표로 깎기 — 창의 좌표 칸에 점을 차례로 찍으면 공구는 옆으로, 받침대는 앞뒤로 움직여 점들을 이어 홈을 판다.
// 위치 재기를 켜면 실제 위치를 재어 어긋난 만큼 고치고, 끄면 어긋남이 쌓인다(어긋나는 정도는 체험용).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Board, type Part, btn, ease, el, lerp } from '../common';
import { NCO, X_NCO as X, fill } from '../data';
import { DEV, Lab, addRow, bar, flip, setText, type Bar, type Flip, type Frame } from '../kit';
import { COL, box, cylX, cylY, paint } from '../mech';

type P = [number, number];
const GW = 8; // 마지막 세로줄은 받침대 밖
const GH = 6;
const SHAPES: P[][] = [
  [[1, 1], [5, 1], [5, 3], [3, 5], [1, 3]],
  [[1, 1], [5, 1], [5, 2], [3, 2], [3, 4], [1, 4]]
];
const CELL = 0.13;
const PLX = 0.1;
const toX = (x: number): number => PLX + (x - 3) * CELL;
const toZ = (y: number): number => (2.5 - y) * CELL;
const PX = 80;

class NcoLab extends Lab {
  private pts: P[] = [];
  private sense = false;
  private run = -1;
  private seg = 0;
  private trail: P[] = [];
  private err = 0;
  private time = 0;
  private bed: THREE.Group;
  private tool: THREE.Group;
  private spin: THREE.Mesh;
  private board: Board;
  private ui: { cells: HTMLButtonElement[]; list: HTMLElement; sense: Flip; err: Bar } | null = null;

  constructor(f: Frame) {
    super(f, NCO);
    f.still([
      paint(box(1.5, 0.12, 1.1, PLX, 0.06, 0), COL.navy),
      ...[-0.3, 0.3].map((x) => paint(box(0.06, 0.04, 1.06, PLX + x, 0.14, 0), COL.steel)),
      ...[-0.68, 0.68].map((x) => paint(box(0.12, 0.72, 0.12, PLX + x, 0.48, -0.1), COL.teal)),
      paint(box(1.48, 0.12, 0.12, PLX, 0.86, -0.1), COL.teal),
      // 위치를 재는 자(가로대 앞 · 받침대 옆)
      paint(box(1.24, 0.03, 0.012, PLX, 0.82, -0.034), COL.gold),
      ...Array.from({ length: 25 }, (_, i) => paint(box(0.005, i % 5 ? 0.012 : 0.022, 0.004, PLX - 0.6 + i * 0.05, 0.822, -0.027), COL.black)),
      // 제어 상자
      paint(box(0.34, 0.5, 0.26, -1.12, 0.25, -0.1), COL.dark),
      paint(box(0.26, 0.18, 0.012, -1.12, 0.36, 0.036), 0x2a4a80),
      paint(box(0.05, 0.05, 0.02, -1.2, 0.16, 0.036), COL.red),
      paint(box(0.05, 0.05, 0.02, -1.12, 0.16, 0.036), COL.green)
    ]);
    this.bed = new THREE.Group();
    this.bed.position.set(0, 0.16, 0);
    f.g.add(this.bed);
    f.solid([paint(box(0.96, 0.05, 0.86, PLX, 0.025, 0), COL.steel), paint(box(0.86, 0.1, 0.76, PLX, 0.1, 0), 0xaeb9c6), paint(box(0.012, 0.02, 0.8, PLX + 0.486, 0.03, 0), COL.gold)], 0, 0, 0, this.bed);
    this.board = new Board(6.6 * PX, 5.84 * PX, 0.858, 0.7592, (g, w, h) => this.paintTop(g, w, h));
    this.board.mesh.rotation.x = -Math.PI / 2;
    this.board.mesh.position.set(PLX, 0.1515, 0);
    this.bed.add(this.board.mesh);
    this.tool = new THREE.Group();
    f.g.add(this.tool);
    f.solid([paint(box(0.16, 0.24, 0.14, 0, 0.49, -0.0), COL.steel), paint(cylY(0.045, 0.1, 0, 0.34, 0, 24), COL.dark), paint(cylX(0.012, 0.1, 0, 0.6, 0.075, 10), COL.red)], 0, 0, 0, this.tool);
    this.spin = f.solid([paint(cylY(0.016, 0.24, 0, 0.18, 0, 16), COL.brass), paint(box(0.036, 0.12, 0.006, 0, 0.12, 0), COL.dark), paint(new THREE.ConeGeometry(0.016, 0.06, 16).rotateX(Math.PI).translate(0, 0.03, 0), COL.brass)], 0, 0, 0, this.tool);
    const L = X.labels;
    f.tags(this.tool, [[L.tool, 0, 0.67, 0.04]]);
    f.label(L.scale, PLX + 0.95, 0.83, -0.03); // 공구가 오른쪽 끝에 가도 가리지 않게 기둥 바깥
    f.tags(this.bed, [[L.bed, PLX, 0.02, 0.46]]);
    DEV.report[NCO.id] = () => ({ easy: this.easy, pts: this.pts, target: SHAPES[this.easy ? 0 : 1], sense: this.sense, run: this.run, err: this.err, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  private shape(): P[] {
    return SHAPES[this.easy ? 0 : 1]!;
  }
  /** 재료 윗면: 목표 모양(점선)과 파인 홈 */
  private paintTop(g: CanvasRenderingContext2D, w: number, h: number): void {
    const q = (p: P): P => [w / 2 + ((p[0] - 3) * CELL * w) / 0.858, h / 2 + ((2.5 - p[1]) * CELL * h) / 0.7592];
    g.fillStyle = '#c3ccd8';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,105,125,0.45)';
    g.lineWidth = 1.5;
    for (let x = 0; x < GW - 1; x++) this.line(g, [q([x, 0]), q([x, GH - 1])], false);
    for (let y = 0; y < GH; y++) this.line(g, [q([0, y]), q([GW - 2, y])], false);
    g.strokeStyle = '#1f9a50';
    g.lineWidth = 7;
    g.setLineDash([16, 11]);
    if (this.trail) this.line(g, this.shape().map(q), true);
    g.setLineDash([]);
    if (this.trail?.length) {
      g.lineCap = g.lineJoin = 'round';
      g.strokeStyle = '#5d6b7e';
      g.lineWidth = 20;
      this.line(g, this.trail.map(q), false);
      g.strokeStyle = '#2c3644';
      g.lineWidth = 11;
      this.line(g, this.trail.map(q), false);
    }
  }
  private line(g: CanvasRenderingContext2D, p: P[], close: boolean): void {
    g.beginPath();
    p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (close) g.closePath();
    g.stroke();
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const flow = el('div', 'chp-plan');
    X.flow.forEach((t, i) => {
      if (i) flow.append('→');
      flow.appendChild(el('span', i === 2 ? 'on' : '', t));
    });
    b.append(flow, el('p', 'chp-sec', X.grid));
    const grid = el('div', 'chp-grid');
    grid.style.gridTemplateColumns = `repeat(${GW}, 1fr)`;
    const cells: HTMLButtonElement[] = [];
    for (let y = GH - 1; y >= 0; y--)
      for (let x = 0; x < GW; x++) {
        const c = btn('', `pt${x}-${y}`, () => this.act(() => this.put([x, y])), '');
        c.title = fill(X.line, { 가로: x, 세로: y });
        c.setAttribute('aria-label', c.title);
        cells[y * GW + x] = c;
        grid.appendChild(c);
      }
    b.append(grid, el('p', 'chp-sec', X.cmd));
    const list = el('p', 'mk-exp-note');
    b.appendChild(list);
    const sense = flip('sense', X.sense[0]!, X.sense[1]!, () => this.act(() => this.setSense(!this.sense)));
    addRow(b, btn(X.undo, 'undo', () => this.act(() => this.undo())), sense.b);
    addRow(b, btn(X.go, 'go', () => this.act(() => this.go()), 'mk-btn mk-btn-primary'));
    this.ui = { cells, list, sense, err: bar(b, X.err) };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.pts = this.open ? [] : [...SHAPES[0]!, SHAPES[0]![0]!];
    this.sense = !this.open;
    this.run = -1;
    this.seg = 0;
    this.err = 0;
    this.trail = this.open ? [] : [...this.pts];
    if (!this.open) this.easy = true;
    this.board.redraw();
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    const t = this.shape();
    u.cells.forEach((c, i) => {
      const x = i % GW;
      const y = Math.floor(i / GW);
      const at = this.pts.map((p, k) => (p[0] === x && p[1] === y ? k + 1 : 0)).filter(Boolean);
      const goal = this.easy ? t.findIndex((p) => p[0] === x && p[1] === y) : -1;
      c.className = [x === GW - 1 ? 'out' : '', at.length ? 'on' : '', goal >= 0 ? 'dot' : ''].filter(Boolean).join(' ');
      setText(c, at.length ? at.join('·') : goal >= 0 ? `(${goal + 1})` : '');
    });
    setText(u.list, this.pts.length ? this.pts.map((p, i) => `${i + 1}) ${fill(X.line, { 가로: p[0], 세로: p[1] })}`).join('  ') : X.empty);
    u.sense.set(this.sense);
  }
  protected busy(): boolean {
    return this.run >= 0;
  }
  private wait(): boolean {
    if (this.run < 0) return false;
    this.res?.set('info', X.busy);
    return true;
  }
  private clean(): void {
    if (this.trail.length) {
      this.trail = [];
      this.board.redraw();
    }
    this.err = 0;
    this.res?.set('', '');
  }
  private put(p: P): void {
    if (this.wait()) return;
    this.clean();
    const last = this.pts[this.pts.length - 1];
    if (p[0] === GW - 1) this.res?.set('bad', X.out);
    else if (last && last[0] === p[0] && last[1] === p[1]) this.res?.set('info', X.same);
    else if (this.pts.length >= 12) this.res?.set('info', X.full);
    else this.pts.push(p);
    this.sync();
  }
  private undo(): void {
    if (this.wait()) return;
    this.clean();
    this.pts.pop();
    this.sync();
  }
  private setSense(v: boolean): void {
    if (this.wait()) return;
    this.clean();
    this.sense = v;
    this.sync();
  }
  private go(): void {
    if (this.wait()) return;
    this.clean();
    if (this.pts.length < 2) return void this.res?.set('bad', X.few);
    this.run = 0;
    this.seg = 0;
    this.trail = [[...this.pts[0]!]];
  }
  /** 찍은 점이 목표를 한 바퀴 도는가(어느 꼭짓점에서 시작해도, 어느 쪽으로 돌아도 된다) */
  private match(): '' | 'few' | 'order' {
    const t = this.shape();
    const n = t.length;
    const p = this.pts;
    const same = (a: P, b: P): boolean => a[0] === b[0] && a[1] === b[1];
    const s = t.findIndex((q) => same(q, p[0]!));
    if (s < 0) return 'order';
    for (const d of [1, -1]) {
      if (!p.every((q, i) => same(q, t[(((s + d * i) % n) + n) % n]!))) continue;
      return p.length === n + 1 ? '' : p.length <= n ? 'few' : 'order';
    }
    return 'order';
  }
  private ended(): void {
    this.run = -1;
    const m = this.match();
    if (m) this.res?.set('bad', X[m]);
    else if (!this.sense) this.res?.set('bad', X.noSense);
    else this.finish(X.ok);
  }
  protected demoSteps(): [number, () => void][] {
    const t = this.shape();
    const all = [...t, t[0]!];
    const s: [number, () => void][] = all.map((p, i) => [0.6 + i * 0.6, () => this.put(p)]);
    const e = 0.6 + all.length * 0.6;
    s.push([e + 0.4, () => this.go()], [e + 0.4 + all.length * 1.0, () => this.setSense(true)], [e + 1.4 + all.length * 1.0, () => this.go()]);
    return s;
  }
  tick(dt: number, _t: number): void {
    this.time += dt;
    let at: P = this.pts[0] ?? [3, 2.5];
    let down = false;
    if (this.run >= 0) {
      down = true;
      const n = this.pts.length - 1;
      const a = this.pts[this.seg]!;
      const b = this.pts[this.seg + 1]!;
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      this.run += (dt * 5) / (d + 1.2);
      const k = Math.min(1, this.run);
      const prog = (this.seg + k) / n;
      // 어긋남: 재지 않으면 갈수록 쌓이고, 재면 조금 어긋났다가 곧바로 고쳐진다
      const e = this.sense ? 0.16 * Math.exp(-k * 7) * Math.min(1, this.seg + k * 6) : 0.75 * prog;
      this.err = e;
      at = [lerp(a[0], b[0], k) + e * 0.8, lerp(a[1], b[1], k) - e * 0.6];
      this.trail.push(at);
      if (this.trail.length > 700) this.trail.splice(1, 1);
      this.board.redraw();
      if (this.run >= 1) {
        this.run = 0;
        this.seg++;
        if (this.seg >= n) this.ended();
      }
    } else if (this.trail.length) at = this.trail[this.trail.length - 1]!;
    // 공구는 옆으로만, 받침대는 앞뒤로만 움직인다
    const tx = toX(at[0]);
    const bz = -toZ(at[1]);
    this.tool.position.x = down || !dt ? tx : ease(this.tool.position.x, tx, dt, 8);
    this.bed.position.z = down || !dt ? bz : ease(this.bed.position.z, bz, dt, 8);
    const y = 0.16 + (down ? 0.142 : 0.21);
    this.tool.position.y = dt ? ease(this.tool.position.y, y, dt, 16) : y;
    if (down) this.spin.rotation.y += dt * 26;
    this.ui?.err.set(this.err / 0.8, this.run >= 0 || this.trail.length ? (this.err < 0.05 ? '거의 없어요' : this.err < 0.2 ? '조금 — 고치는 중' : '커요') : '', this.err < 0.2 ? 'rgba(80,180,110,.85)' : 'rgba(224,90,60,.85)');
  }
}

export function buildNcCoord(f: Frame): Part {
  const l = new NcoLab(f);
  l.mount({ dist: 2.15, h: 1.5, look: 0.35, lookX: -0.14, notes: X.notes, wide: 1.2 });
  return { update: (dt, t) => l.update(dt, t) };
}
