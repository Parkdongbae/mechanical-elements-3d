// bridge-susp-cable 케이블 감기 · 처짐과 당기는 힘 · 다리 짓는 차례 — 두 주탑과 앵커리지, 강선을 끄는 바퀴, 케이블 단면.
// 옆으로 당기는 힘은 force.ts 의 sideForce(H = wL²/8d): 처짐을 반으로 줄이면 두 배.

import * as THREE from 'three';
import { btn, clamp01, ease, el, lerp, type Part } from '../common';
import { SUSP_CABLE, fill } from '../data';
import { parab, sideForce } from '../force';
import { DEV, Lab, Todo, addRow, bar, blinkOnly, picks, setText, show, type Bar, type Frame, type Picks } from '../kit';
import { X_CABLE as X } from '../labs';
import { Arrows, C_IDLE, COL, Rods, TAU, box, forceColor, join, paint, type V3 } from '../mech';

const T = 0.62;
const A = 1.3;
const AY = 0.2;
const TOP = 0.98;
const DECK = 0.42;
const FULL = 27572;
const SAG0 = 0.4;
const STEEL = new THREE.Color(COL.steel);
const WIRE = new THREE.Color(0xd9b45a);
const STONE = new THREE.Color(COL.stone);
const TEMP = new THREE.Color(COL.wood);
/** 옆으로 당기는 힘(가장 처졌을 때 = 1) */
const pullOf = (sag: number): number => sideForce(1, 1, sag) / sideForce(1, 1, SAG0);

class CableLab extends Lab {
  private part = 0;
  // 감기
  private wires = 0;
  private run = -1;
  private fast = false;
  private count = 0;
  private bundled = false;
  private pressed = false;
  // 처짐
  private sag = SAG0;
  private view = SAG0;
  private anchor = 0;
  private slip = 0;
  private did = [false, false];
  // 짓는 차례
  private step = 0;
  private grow = 0;
  private squeeze = [0, 0];
  private rods: Rods;
  private cut: Rods;
  private arrows: Arrows;
  private wheel: THREE.Mesh;
  private blocks: THREE.Mesh[];
  private ui: { part: Picks; how: HTMLElement; box: HTMLElement[]; wind: HTMLButtonElement[]; count: Bar; sag: { input: HTMLInputElement; set(v: number): void }; anchor: Picks; pull: Bar; todo: Todo; steps: HTMLButtonElement[] } | null = null;

  constructor(f: Frame) {
    super(f, SUSP_CABLE, X);
    f.still(join([paint(box(3.3, 0.06, 0.8, 0, 0.03, -0.1), COL.sand), paint(box(1.75, 0.004, 0.8, 0, 0.062, -0.1), COL.water), paint(box(0.05, 0.3, 0.05, 1.42, 0.15, 0.42), COL.dark)]));
    this.rods = new Rods(130, f.c.M.bar, [0, 0.5, 0], 1.7, 8, true);
    this.cut = new Rods(50, f.c.M.bar, [1.42, 0.42, 0.45], 0.3, 10);
    this.arrows = new Arrows(20, f.c.M.rod, [0, 0.5, 0], 1.7);
    f.g.add(this.rods.mesh, this.cut.mesh, this.arrows.group);
    this.wheel = f.solid(join([paint(new THREE.TorusGeometry(0.05, 0.009, 8, 24), COL.dark), ...[0, 1, 2].map((i) => paint(box(0.09, 0.008, 0.008).rotateZ((i * TAU) / 6), COL.dark))]));
    this.blocks = [-1, 1].map(() => f.solid(paint(box(0.26, 0.26, 0.4, 0, 0.13, 0), COL.concrete)));
    f.label(X.labels.anchor, -A - 0.02, 0.1, 0.36);
    f.label(X.labels.tower, -T, TOP + 0.09, 0);
    f.label(X.labels.cut, 1.38, 0.64, 0.47);
    DEV.report[SUSP_CABLE.id] = () => ({ part: this.part, wires: this.wires, count: this.count, run: this.run, bundled: this.bundled, pressed: this.pressed, sag: this.sag, pull: pullOf(this.sag), slip: this.slip, anchor: this.anchor, step: this.step, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: import('../../../../../musk/kit/ui').ExpPanel): void {
    const part = picks(b, 'part', X.parts, 0, (i) => {
      this.part = i;
      this.restart();
    });
    const how = el('p', 'brg-tip', X.hows[0]!);
    b.appendChild(how);
    const box = [0, 1, 2].map(() => {
      const d = el('div');
      b.appendChild(d);
      return d;
    });
    const wind = X.wind.map((t, i) => btn(t, `w${i}`, () => this.act(() => this.wind(i))));
    addRow(box[0]!, ...wind);
    const count = bar(box[0]!, X.count);
    const sag = p.slider({ label: X.sag, min: 20, max: 40, step: 5, value: 40, ends: X.sagEnds as [string, string], format: (v) => X.sagFmt[v <= 20 ? 0 : v < 40 ? 1 : 2]!, onInput: (v) => this.act(() => this.setSag(v / 100)) });
    sag.input.dataset.k = 'sag';
    const todo = new Todo(box[1]!, X.sagTodo);
    box[1]!.append(sag.el);
    const anchor = picks(box[1]!, 'anc', X.anchors, 0, (i) => this.act(() => this.setAnchor(i)), X.anchorHead);
    const pull = bar(box[1]!, X.pull);
    const steps: HTMLButtonElement[] = [];
    addRow(
      box[2]!,
      ...X.stepOrder.map((i) => (steps[i] = btn(X.steps[i]!, `st${i}`, () => this.act(() => this.build4(i)))))
    );
    this.ui = { part, how, box, wind, count, sag, anchor, pull, todo, steps };
  }
  protected reset(): void {
    this.wires = 0;
    this.run = -1;
    this.fast = false;
    this.count = 0;
    this.bundled = this.pressed = false;
    this.sag = SAG0;
    this.anchor = 0;
    this.did = [false, false];
    this.step = 0;
  }
  protected closed(): void {
    this.ui = null;
    this.part = 0;
  }

  // ── 감기 ──
  private wind(i: number): void {
    const say = (k: 'info' | 'bad', t: string): void => this.res?.set(k, t);
    if (i === 0) return say('bad', X.rope);
    if (this.run >= 0) return say('info', this.fast ? X.fast : X.moving);
    const full = this.count >= FULL;
    if (i === 1) {
      if (full) return say('info', X.enough);
      this.run = 0;
      this.fast = false;
      return say('info', X.moving);
    }
    if (i === 2) {
      if (full) return say('info', X.enough);
      if (this.wires < 2) return say('bad', X.fastFirst);
      this.run = 0;
      this.fast = true;
      return say('info', X.fast);
    }
    if (!full) return say('bad', this.wires < 2 ? X.notYet : X.notYetFast);
    if (i === 3) {
      if (this.bundled) return say('info', X.bundled);
      this.bundled = true;
      return say('info', X.bundle);
    }
    if (!this.bundled) return say('bad', X.pressFirst);
    this.pressed = true;
    this.finish(X.windOk);
  }
  /** 바퀴가 반대쪽에 닿았다 */
  private arrive(): void {
    this.run = -1;
    if (this.fast) {
      this.count = FULL;
      this.fast = false;
      this.res?.set('info', X.full);
    } else {
      this.wires++;
      this.count = this.wires;
      this.res?.set('info', this.wires < 2 ? X.one : X.two);
    }
    this.sync();
  }

  // ── 처짐 ──
  private setSag(v: number): void {
    this.sag = v;
    if (v <= SAG0 / 2 + 0.001) this.did[0] = true;
    this.judge();
  }
  private setAnchor(i: number): void {
    this.anchor = i;
    this.judge();
  }
  private judge(): void {
    const tight = this.sag <= SAG0 / 2 + 0.001;
    if (this.anchor === 1 && tight) this.did[1] = true;
    if (this.did.every(Boolean) && tight && this.anchor === 1) this.finish(`${X.half} ${X.sagOk}`);
    else if (this.anchor === 0 && pullOf(this.sag) > 1.4) this.res?.set('bad', tight ? `${X.half} ${X.slip}` : X.slip);
    else if (this.anchor) this.res?.set('info', X.held);
    else this.res?.set('', '');
  }

  // ── 짓는 차례 ──
  private build4(i: number): void {
    if (i < this.step) return void this.res?.set('info', X.stepAlready);
    if (i > this.step) return void this.res?.set('bad', X.stepWhy[this.step]!);
    this.step++;
    if (this.step === 4) this.finish(`${X.stepTell[i]!} ${X.stepOk}`);
    else this.res?.set('info', X.stepTell[i]!);
  }

  private next(): number {
    if (this.count < FULL) return this.wires < 2 ? 1 : 2;
    return this.bundled ? 4 : 3;
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.part.set(this.part);
    setText(u.how, X.hows[this.part]!);
    u.box.forEach((d, i) => show(d, i === this.part));
    const hint = this.easy && !this.showing && !this.done;
    blinkOnly(u.wind, hint && this.run < 0 ? u.wind[this.next()] : null);
    blinkOnly(u.steps, hint ? u.steps[this.step] : null);
    if (Number(u.sag.input.value) !== Math.round(this.sag * 100)) u.sag.set(Math.round(this.sag * 100));
    u.anchor.set(this.anchor);
    show(u.todo.root, this.easy);
    u.todo.set(this.did);
  }
  protected demoSteps(): [number, () => void][] {
    if (this.part === 0) return [[0.6, () => this.wind(1)], [5.6, () => this.wind(1)], [10.6, () => this.wind(2)], [17.4, () => this.wind(3)], [20.4, () => this.wind(4)]];
    if (this.part === 1)
      return [
        [0.8, () => this.setSag(0.35)],
        [2.2, () => this.setSag(0.3)],
        [3.6, () => this.setSag(0.25)],
        [5.0, () => this.setSag(0.2)],
        [9.0, () => this.setAnchor(1)]
      ];
    return [0, 1, 2, 3].map((i) => [0.8 + i * 2.6, () => this.build4(i)]);
  }

  /** 케이블 길 위의 점(u 0~1: 왼쪽 앵커리지 → 오른쪽 앵커리지) */
  private at(u: number, sag: number, ax: number): V3 {
    const q = u * 4;
    if (q < 1) return [lerp(-ax, -T, q), lerp(AY, TOP, q), 0];
    if (q > 3) return [lerp(T, ax, q - 3), lerp(TOP, AY, q - 3), 0];
    const x = lerp(-T, T, (q - 1) / 2);
    return [x, TOP - parab(2 * T, sag, x + T), 0];
  }
  tick(dt: number): void {
    const free = !this.open;
    if (this.run >= 0) {
      this.run += dt / (this.fast ? 5.6 : 4.2);
      if (this.fast) this.count = Math.max(this.count, Math.round(2 + (FULL - 2) * clamp01(this.run)));
      if (this.run >= 1) this.arrive();
    }
    const part = this.part;
    this.view = ease(this.view, part === 1 ? this.sag : 0.36, dt, 6);
    const pull = pullOf(this.view);
    this.slip = ease(this.slip, part === 1 && this.anchor === 0 && !free ? clamp01((pull - 1.25) / 0.75) : 0, dt, 3);
    this.grow = ease(this.grow, part === 2 ? this.step : 4, dt, 3.5);
    this.squeeze = [ease(this.squeeze[0]!, this.bundled || part !== 0 || free ? 1 : 0, dt, 3), ease(this.squeeze[1]!, this.pressed || part !== 0 || free ? 1 : 0, dt, 3)];
    const ax = A - this.slip * 0.07;
    const G = (i: number): number => clamp01(this.grow - i);
    let n = 0;
    const put = (a: V3, b: V3, r: number, c: THREE.Color, rz = r): void => this.rods.set(n++, a, b, r, c, rz);
    // 임시 시설(나무 발판)은 상판을 놓고 나면 걷는다
    const temp = part === 2 ? G(0) * (1 - G(3)) : 0;
    if (temp > 0.02) for (const s of [-1, 1]) {
      put([s * 0.8, 0.06, 0.2], [s * 0.8, 0.06 + 0.12 * temp, 0.2], 0.012, TEMP);
      put([s * 0.45, 0.02, 0.2], [s * 0.45, 0.02 + 0.16 * temp, 0.2], 0.012, TEMP);
      put([s * 0.38, 0.06 + 0.12 * temp, 0.2], [s * 0.95, 0.06 + 0.12 * temp, 0.2], 0.012, TEMP, 0.06);
    }
    const base = G(1);
    const up = G(2);
    const deck = part === 2 ? G(3) : part === 0 ? 0 : 1;
    const cable = part === 2 ? up > 0.95 : true;
    const force = part === 1 ? 0.25 + 0.3 * pull : part === 2 ? (deck > 0.9 ? 0.6 : 0) : 0;
    for (const s of [-1, 1]) {
      if (base > 0.02) put([s * T, 0.0, 0], [s * T, 0.02 + 0.1 * base, 0], 0.085, STONE, 0.17);
      if (up > 0.02) for (const z of [-0.13, 0.13]) put([s * T, 0.1, z], [s * T, 0.1 + (TOP - 0.1) * up, z], 0.024, force ? forceColor(-force) : STONE);
      if (up > 0.95) put([s * T, TOP - 0.02, -0.13], [s * T, TOP - 0.02, 0.13], 0.02, STONE);
    }
    const thick = part === 0 ? (this.count <= 0 ? 0 : 0.0028 + 0.0085 * Math.sqrt(this.count / FULL)) : 0.0095;
    const col = force ? forceColor(force) : part === 0 && this.count < FULL ? WIRE : STEEL;
    if (cable && thick > 0) for (let i = 0; i < 32; i++) put(this.at(i / 32, this.view, ax), this.at((i + 1) / 32, this.view, ax), thick, col);
    // 바퀴가 끌고 가는 강선 한 올
    const going = this.run >= 0;
    this.wheel.visible = part === 0;
    const w = going ? (this.fast ? 1 - Math.abs(((this.run * 4) % 2) - 1) : this.wires % 2 ? 1 - this.run : this.run) : this.wires % 2 && this.count < 2 ? 1 : 0;
    const wp = this.at(clamp01(w), this.view, A);
    this.wheel.position.set(wp[0], wp[1] + 0.055, 0.03);
    this.wheel.rotation.z = -w * 40;
    if (going && !this.fast) {
      const back = this.wires % 2 === 1;
      for (let i = 0; i < 24; i++) {
        const [u0, u1] = [(i / 24) * (back ? 1 - w : w), ((i + 1) / 24) * (back ? 1 - w : w)];
        const lift = (p: V3): V3 => [p[0], p[1] + 0.012, 0.012];
        put(lift(this.at(back ? 1 - u0 : u0, this.view, A)), lift(this.at(back ? 1 - u1 : u1, this.view, A)), 0.0028, WIRE);
      }
    }
    if (deck > 0.02) {
      const h = lerp(DECK - 0.2, DECK, deck);
      for (let i = 0; i < 10; i++) {
        const x = -T + ((i + 0.5) * 2 * T) / 10;
        put([x - T / 10, h, 0], [x + T / 10, h, 0], 0.014, C_IDLE, 0.13);
        if (i) put([x - T / 10, h, 0.0], [x - T / 10, TOP - parab(2 * T, this.view, x - T / 10 + T), 0], 0.004, forceColor(force * 0.8));
      }
      for (const s of [-1, 1]) put([s * T, h, 0], [s * 1.25, h, 0], 0.014, C_IDLE, 0.13);
    }
    this.rods.hideFrom(n);
    this.blocks.forEach((m, i) => {
      const k = part === 1 && this.anchor === 0 ? 0.62 : 1;
      m.scale.set(k, k, k);
      m.visible = part !== 2 || base > 0.02;
      m.position.set((i ? 1 : -1) * (ax + 0.06), 0.06, 0);
    });
    // 힘: 케이블은 늘 당겨지고 주탑은 늘 눌린다
    this.arrows.begin();
    if (part === 1) {
      const k = 0.7 + 0.35 * pull;
      for (const s of [-1, 1]) {
        this.arrows.pair([s * T, TOP, 0], [s * ax, AY, 0], 1, 0.06, k);
        this.arrows.pair([s * T, 0.14, 0.13], [s * T, TOP - 0.03, 0.13], -1, 0.07, 1);
      }
      this.arrows.pair(this.at(0.34, this.view, ax), this.at(0.66, this.view, ax), 1, 0.06, k);
    }
    this.arrows.end();
    // 케이블 단면: 흩어진 강선 → 다발 일곱 → 다져서 둥글게
    const shown = part === 0 && !free ? Math.min(49, this.count <= 2 ? this.count : Math.round(2 + 47 * (this.count / FULL))) : 49;
    const [b1, b2] = this.squeeze as [number, number];
    for (let i = 0; i < 49; i++) {
      if (i >= shown) {
        this.cut.hide(i);
        continue;
      }
      const j = (i * 5) % 7;
      const m = Math.floor(i / 7);
      const ring = (q: number, r: number): [number, number] => (q === 0 ? [0, 0] : [Math.cos((q / 6) * TAU) * r, Math.sin((q / 6) * TAU) * r]);
      const [gx, gy] = ring(j, lerp(0.092, 0.062, b2));
      const [mx, my] = ring(m, lerp(0.026, 0.0215, b2));
      const a = i * 2.39996;
      const R = 0.021 * Math.sqrt(i + 0.6);
      const x = 1.42 + lerp(Math.cos(a) * R, gx + mx, b1);
      const y = 0.44 + lerp(Math.sin(a) * R, gy + my, b1);
      this.cut.set(i, [x, y, 0.42], [x, y, 0.47], 0.0108, part === 0 && !free && this.count < FULL ? WIRE : STEEL);
    }
    this.cut.hide(49);
    this.ui?.count.set(this.count / FULL, fill(X.countFmt, { 수: this.count.toLocaleString('ko-KR') }));
    this.ui?.pull.set(pull / 2.05, '', 'rgba(60,125,215,.85)');
  }
}

export function buildCable(f: Frame): Part {
  const lab = new CableLab(f);
  lab.mount({ dist: 3.1, h: 0.95, look: 0.45, legend: '', notes: ['exp', 'simple', 'faster'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
