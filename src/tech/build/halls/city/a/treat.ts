// city-water-treat 정수 차례와 느린 모래 거름 — 일곱 칸을 차례대로 잇기(고도 정수는 다 이은 뒤 켜 본다) · 느린 모래 거름 단면(미생물 층을 켜고 끄기).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, type Part } from '../common';
import { TREAT } from '../data';
import { AskRun, DEV, Lab, Order, addRow, blinkOnly, picks, setText, show, type Frame, type Picks, type Step } from '../kit';
import { X_TREAT as X } from '../labs';
import { Beads, Boxes, COL, box, cylY, join, paint, pipeG } from '../mech';
import { TankRow, type Kind } from './tanks';

const KINDS: Kind[] = ['sand', 'mix', 'floc', 'settle', 'filter', 'dose', 'clear'];
const CLEANNESS = [0, 0.08, 0.2, 0.55, 0.85, 0.95, 1];
const GERM = new THREE.Color(0xb7e04a);
const GERM_ON = new THREE.Color(0x6f8f2a);
/** 단면 모형: 느린 거름의 왼쪽 끝·너비, 층의 높이 */
const SX = -0.75;
const SW = 1.1;
const GRAVEL_T = 0.2;
const SAND_T = 0.56;
const TOP_W = 0.86;

class TreatLab extends Lab {
  private row: TankRow;
  private mode = 0;
  private rowG = new THREE.Group();
  private slowG = new THREE.Group();
  private plus: THREE.Mesh;
  private plusTag: THREE.Mesh;
  private plusOn = false;
  private layer = false;
  private layerM: THREE.Mesh;
  /** 미생물의 자리(위에서 0 → 아래 1)와 붙잡혔나 */
  private germs: { x: number; d: number; stuck: boolean }[] = [];
  private bits: Beads;
  private marks: Boxes;
  private pour = 0;
  /** 0 아직 · 1 내려가는 중 · 2 층 없이 끝 · 3 층으로 끝 */
  private slow = 0;
  private order: Order | null = null;
  private asks = new AskRun([X.ask]);
  private ui: { modes: Picks; plus: HTMLButtonElement; layer: HTMLButtonElement; run: HTMLButtonElement; rows: HTMLElement[] } | null = null;

  constructor(f: Frame) {
    super(f, TREAT, X);
    f.g.add(this.rowG, this.slowG);
    this.row = new TankRow(f, this.rowG, X.tanks.map((name, i) => ({ name, kind: KINDS[i]!, clean: CLEANNESS[i]! })), COL.raw, COL.clean);
    // 고도 정수: 여과지와 소독 사이에 덧붙는 통 둘(뒤쪽에 서서 관으로 이어진다)
    const x = (this.row.cx(4) + this.row.cx(5)) / 2;
    this.plus = new THREE.Mesh(
      join([paint(cylY(0.13, 0.62, x - 0.16, 0.36, -0.42, 22), 0xb9c7cc), paint(cylY(0.13, 0.62, x + 0.16, 0.36, -0.42, 22), 0x4c5257), ...pipeG([[this.row.cx(4), 0.5, -0.2], [this.row.cx(4), 0.72, -0.42], [x + 0.16, 0.72, -0.42], [this.row.cx(5) + 0.1, 0.72, -0.42], [this.row.cx(5) + 0.1, 0.48, -0.2]], 0.018, COL.clean)]),
      f.c.M.vc
    );
    this.rowG.add(this.plus);
    this.plusTag = f.tags(this.rowG, [[X.plusTag, x, 0.87, -0.3]]);
    // 느린 모래 거름 단면(왼쪽)과 빠른 거름(오른쪽)
    const s: THREE.BufferGeometry[] = [];
    const bed = (x0: number, w: number): void => {
      s.push(paint(box(w + 0.06, 0.05, 0.56, x0 + w / 2, 0.025, 0), COL.concrete), paint(box(0.03, 1.0, 0.56, x0 - 0.015, 0.5, 0), COL.concrete), paint(box(0.03, 1.0, 0.56, x0 + w + 0.015, 0.5, 0), COL.concrete), paint(box(w, 1.0, 0.03, x0 + w / 2, 0.5, -0.265), COL.concrete));
      s.push(paint(box(w, GRAVEL_T - 0.05, 0.5, x0 + w / 2, (GRAVEL_T + 0.05) / 2, 0), COL.gravel), paint(box(w, SAND_T - GRAVEL_T, 0.5, x0 + w / 2, (SAND_T + GRAVEL_T) / 2, 0), COL.sand), paint(box(w, TOP_W - SAND_T, 0.49, x0 + w / 2, (TOP_W + SAND_T) / 2, -0.004), 0x9fb58a));
      s.push(...pipeG([[x0 + w, 0.1, 0.1], [x0 + w + 0.16, 0.1, 0.1], [x0 + w + 0.16, 0.05, 0.1]], 0.02, COL.steel), paint(cylY(0.07, 0.05, x0 + w + 0.16, 0.025, 0.1, 18), COL.glass));
    };
    bed(SX, SW);
    bed(0.95, 0.4);
    this.slowG.add(new THREE.Mesh(join(s), f.c.M.vc));
    this.layerM = new THREE.Mesh(join([paint(box(SW, 0.035, 0.505, SX + SW / 2, SAND_T + 0.012, 0.002), 0x5f6b2e)]), f.c.M.vc);
    this.slowG.add(this.layerM);
    this.bits = new Beads(40, f.c.M.rod, [0, 0.5, 0.25], 2, 0.016);
    this.marks = new Boxes(2, f.c.M.rod, [0, 0.5, 0.25], 2);
    this.slowG.add(this.bits.mesh, this.marks.mesh);
    const T = X.slow.tags;
    f.tags(this.slowG, [[T.slow, SX + SW / 2, 1.08, 0.28], [T.fast, 1.15, 1.08, 0.28], [T.sand, SX - 0.2, 0.4, 0.28], [T.gravel, SX - 0.22, 0.13, 0.28], [T.out, SX + SW + 0.16, 0.24, 0.28]]);
    f.tags(this.layerM, [[T.layer, SX - 0.28, SAND_T + 0.02, 0.28]]);
    DEV.report[TREAT.id] = () => ({ mode: this.mode, n: this.order?.n, slow: this.slow, layer: this.layer, plus: this.plusOn, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, _p: ExpPanel): void {
    const modes = picks(b, 'mode', X.modes, 0, (i) => this.act(() => this.setMode(i), true));
    this.order = new Order(b, 'tank', X.tanks, X.mix, (i) => this.act(() => this.put(i)), X.head);
    const plus = btn(X.plus[0]!, 'plus', () => this.act(() => this.togglePlus(), true));
    const r1 = addRow(b, plus);
    const layer = btn(X.slow.layer[0]!, 'layer', () => this.act(() => this.setLayer(!this.layer)));
    const run = btn(X.slow.run, 'pour', () => this.act(() => this.start()), 'mk-btn mk-btn-primary');
    const r2 = addRow(b, layer, run);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { modes, plus, layer, run, rows: [r1, r2] };
  }
  protected closed(): void {
    this.ui = null;
    this.order = null;
  }
  protected reset(): void {
    this.order?.reset();
    this.asks.reset();
    this.plusOn = false;
    this.layer = false;
    this.slow = 0;
    this.pour = 0;
    this.seed();
    if (!this.open) this.mode = 0;
  }
  private seed(): void {
    this.germs = Array.from({ length: 24 }, (_, i) => ({ x: SX + 0.06 + ((i * 0.618) % 1) * (SW - 0.12), d: -((i * 0.37) % 1) * 0.5, stuck: false }));
  }
  /** 두 가지를 오가면 하던 일은 처음부터, 끝낸 뒤에는 「처음부터」 */
  private setMode(i: number): void {
    if (i === this.mode) return;
    this.mode = i;
    this.restart();
  }
  private put(i: number): void {
    const o = this.order!;
    if (!o.pick(i)) return void this.res?.set('bad', this.why(o.n, i));
    if (o.over) this.finish(`${X.tell[i]!} ${X.done}`);
    else this.res?.set('info', X.tell[i]!);
  }
  private why(n: number, i: number): string {
    const w = X.wrong;
    if (n === 0) return i === 5 ? w.dose : w.mix;
    if (i === 5) return w.dose;
    if (i === 6) return w.store;
    if (i === 4) return w.filter;
    if (i === 3) return w.settle;
    return w.floc;
  }
  private togglePlus(): void {
    if (!this.order?.over) return void this.res?.set('info', X.plusLocked);
    this.plusOn = !this.plusOn;
    if (this.plusOn) this.res?.set('ok', X.plusTell);
    else this.res?.set('ok', X.done);
  }
  private setLayer(on: boolean): void {
    this.layer = on;
    this.slow = 0;
    this.pour = 0;
    this.seed();
    this.asks.reset();
    this.res?.set('info', X.slow.tell[on ? 1 : 0]!);
  }
  private start(): void {
    this.seed();
    this.asks.reset();
    this.slow = 1;
    this.pour = 0;
    this.res?.set('info', X.slow.running);
  }
  private poured(): void {
    if (this.layer) {
      this.slow = 3;
      this.res?.set('info', X.slow.good);
    } else {
      this.slow = 2;
      this.res?.set('bad', `${X.slow.pass} ${X.slow.need}`);
    }
    this.sync();
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (r.ok) this.finish(`${r.why} ${X.slowDone}`);
    else this.res?.set('bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    const hint = this.easy && !this.showing && !this.done;
    u.modes.set(this.mode);
    show(this.order!.root, this.mode === 0);
    show(u.rows[0]!, this.mode === 0);
    show(u.rows[1]!, this.mode === 1);
    this.order!.update(hint && this.mode === 0, !this.showing);
    u.plus.disabled = !this.order!.over && !this.showing;
    setText(u.plus, X.plus[this.plusOn ? 1 : 0]!);
    setText(u.layer, X.slow.layer[this.layer ? 1 : 0]!);
    blinkOnly([u.layer, u.run], !hint || this.mode === 0 || this.slow === 1 || this.slow === 3 ? null : this.layer ? u.run : u.layer);
    this.asks.view(this.mode === 1 && this.slow === 3 && !this.done);
  }
  protected demoSteps(): Step[] {
    if (this.mode === 0) return X.tanks.map((_, i): Step => [0.6 + i * 2.6, () => this.put(i)]);
    return [
      [0.8, () => this.start()],
      [9.5, () => this.setLayer(true)],
      [12.0, () => this.start()],
      [20.5, () => this.answer(X.ask.ok)]
    ];
  }
  tick(dt: number, t: number): void {
    this.rowG.visible = this.mode === 0;
    this.slowG.visible = this.mode === 1;
    if (this.mode === 0) {
      const n = this.open ? (this.order?.n ?? 0) : 7;
      this.plus.visible = this.plusTag.visible = this.plusOn;
      this.row.draw(dt, t, { n, run: 1 });
      return;
    }
    this.layerM.visible = this.layer;
    const run = this.slow === 1;
    if (run) this.pour += dt;
    this.bits.begin();
    let busy = false;
    for (const [i, q] of this.germs.entries()) {
      if (run && !q.stuck) q.d += dt * 0.19;
      const y = TOP_W - 0.04 - Math.max(0, q.d) * (TOP_W - 0.12);
      // 층이 있으면 대부분 층과 위쪽 모래에서 붙잡힌다(몇은 지나간다)
      if (this.layer && i % 8 !== 0 && y < SAND_T + 0.03 - (i % 3) * 0.03) q.stuck = true;
      if (q.d < 1 && !q.stuck) busy = true;
      if (q.d >= 0 && q.d < 1) this.bits.put([q.x, y, 0.262], q.stuck ? GERM_ON : GERM, q.stuck ? 0.75 : 1);
      if (q.d >= 1) this.bits.put([SX + SW + 0.16 + 0.04 * Math.cos(i * 2.4), 0.062, 0.1 + 0.04 * Math.sin(i * 2.4)], GERM, 0.7);
      if (q.d < 0) this.bits.put([q.x, TOP_W - 0.05 - (i % 4) * 0.05, 0.262], GERM, 1);
    }
    this.bits.end();
    // 물이 내려가는 빠르기 견주기(흰 줄 하나씩): 느린 거름과 빠른 거름
    this.marks.begin();
    if (run || !this.open) {
      const p = this.pour;
      const y = (v: number): number => TOP_W - ((p * v) % 1) * (TOP_W - 0.08);
      this.marks.put([SX + SW / 2, y(0.12), 0.256], [SW, 0.012, 0.004], WHITE);
      this.marks.put([1.15, y(0.9), 0.256], [0.4, 0.012, 0.004], WHITE);
    }
    this.marks.end();
    if (run && !busy) this.poured();
  }
}
const WHITE = new THREE.Color(0xffffff);

export function buildTreat(f: Frame): Part {
  const lab = new TreatLab(f);
  lab.mount({ dist: 4.0, h: 1.4, look: 0.45, notes: ['simple', 'size', '물 색은 맑은 정도를 나타낸 그림 표현이에요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
