// city-future-build 공장에서 만들어 조립하기와 건설용 3차원 프린터 — ① 기초·방 모듈·트럭·크레인을 앞뒤가 맞게 ② 재료의 굳기를 맞춰 벽을 층층이 쌓기.
// 두 방법을 모두 해내면 끝. 위의 단추로 오가도 해낸 것은 남는다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, clamp01, lerp, smooth, type Part } from '../common';
import { FUTURE, FUTURE_CARDS } from '../data';
import { AskRun, DEV, Lab, bar, blinkOnly, cards, picks, show, slide, type Bar, type Frame, type Picks, type Slide, type Step } from '../kit';
import { X_FUTURE as X } from '../labs';
import { Beads, Boxes, COL, Rods, box, cylX, cylY, cylZ, join, paint, rodG, type V3 } from '../mech';

const MOD: V3 = [0.4, 0.25, 0.34];
const SITE: V3 = [1.0, 0.13, -0.16];
const ROAD = 0.36;
const MAST: V3 = [1.62, 1.42, -0.4];
const WALLC = new THREE.Color(0xe9dcc2);
const MODC = [0xd9c8f0, 0xf0dcb8, 0xc6e4d6].map((c) => new THREE.Color(c));
const GLASS = new THREE.Color(COL.glass);
const DOOR = new THREE.Color(COL.woodDark);
const TRUCK = new THREE.Color(0x4d8a7e);
const TYRE = new THREE.Color(COL.dark);
const GOLD = new THREE.Color(COL.gold);
const STEEL = new THREE.Color(COL.steel);
const GREY = new THREE.Color(COL.concreteDark);
const CLAY = new THREE.Color(0xb8aca0);
const CLAY2 = new THREE.Color(0xa99c8f);
/** 프린터: 벽의 가운데와 크기, 층 */
const PX = 0.45;
const PW = 1.1;
const PD = 0.62;
const TH = 0.09;
const LAYERS = 9;
const LH = 0.052;
const PRINT = 8;

class FutureLab extends Lab {
  private mode = 0;
  private did = [false, false];
  private on = [false, false, false, false];
  /** 트럭이 간 정도(0~1)와 크레인이 올린 정도(0~3) */
  private drive = 0;
  private lift = 0;
  private hard = 1;
  /** 0 아직 · 1 쌓는 중 · 2 처짐 · 3 막힘 · 4 잘 쌓음 */
  private print = 0;
  private p = 0;
  private modG = new THREE.Group();
  private priG = new THREE.Group();
  private base: THREE.Mesh;
  private boxes: Boxes;
  private rods: Rods;
  private drops: Beads;
  private truckTag: THREE.Mesh;
  private modTag: THREE.Mesh;
  private nozTag: THREE.Mesh;
  private layTag: THREE.Mesh;
  private asks = new AskRun([X.ask]);
  private ui: { modes: Picks; acts: HTMLButtonElement[]; row: HTMLElement; hard: Slide; band: Bar; run: HTMLButtonElement } | null = null;

  constructor(f: Frame) {
    super(f, FUTURE, X);
    f.g.add(this.modG, this.priG);
    f.still(paint(box(3.7, 0.04, 1.3, 0, 0.02, 0), COL.concreteDark));
    const L = X.labels;
    // ① 공장 · 길 · 현장 · 크레인 기둥
    const m: THREE.BufferGeometry[] = [paint(box(3.6, 0.012, 0.4, 0, 0.046, ROAD), COL.asphalt), paint(box(1.3, 0.05, 0.72, 1.12, 0.065, -0.24), COL.soil)];
    m.push(paint(box(1.36, 0.03, 0.66, -1.1, 0.055, -0.28), COL.concrete), paint(box(1.36, 0.8, 0.03, -1.1, 0.46, -0.6), COL.plaster), paint(box(0.03, 0.8, 0.66, -1.78, 0.46, -0.28), COL.plaster), paint(box(1.42, 0.035, 0.74, -1.1, 0.88, -0.28), COL.roof));
    for (const x of [-1.75, -0.45]) m.push(paint(cylY(0.018, 0.8, x, 0.46, 0.03, 10), COL.iron));
    m.push(paint(box(0.24, 0.06, 0.24, MAST[0], 0.09, MAST[2]), COL.concrete), paint(box(0.05, 1.36, 0.05, MAST[0], 0.74, MAST[2]), COL.gold));
    this.modG.add(new THREE.Mesh(join(m), f.c.M.vc));
    this.base = new THREE.Mesh(join([paint(box(0.5, 0.05, 0.44, SITE[0], 0.105, SITE[2]), COL.concrete)]), f.c.M.vc);
    this.modG.add(this.base);
    f.tags(this.base, [[L.base, SITE[0] - 0.36, 0.17, SITE[2] + 0.24]]);
    f.tags(this.modG, [[L.factory, -1.1, 0.98, 0.1], [L.site, 1.56, 0.12, 0.14], [L.crane, MAST[0] - 0.02, 1.58, MAST[2]]]);
    this.truckTag = f.tags(this.modG, [[L.truck, 0, 0, 0]]);
    this.modTag = f.tags(this.modG, [[L.module, -1.1, 0.46, 0.0]]);
    // ② 펌프와 바탕
    const q: THREE.BufferGeometry[] = [paint(box(1.7, 0.05, 1.0, PX, 0.065, -0.05), COL.concrete), paint(box(0.42, 0.3, 0.34, -1.45, 0.21, -0.1), 0x4d8a7e), paint(new THREE.CylinderGeometry(0.2, 0.08, 0.2, 18).translate(-1.45, 0.46, -0.1), COL.steel), paint(cylX(0.045, 0.2, -1.15, 0.2, -0.1), COL.iron)];
    for (const x of [-1.6, -1.3]) q.push(paint(cylZ(0.05, 0.38, x, 0.09, -0.1), COL.dark));
    // 다리 넷과 위의 레일 둘(노즐 틀)
    for (const x of [PX - 0.8, PX + 0.8]) for (const z of [-0.5, 0.44]) q.push(paint(box(0.035, 1.12, 0.035, x, 0.6, z), COL.iron));
    for (const z of [-0.5, 0.44]) q.push(paint(rodG([PX - 0.8, 1.16, z], [PX + 0.8, 1.16, z], 0.017), COL.iron));
    this.priG.add(new THREE.Mesh(join(q), f.c.M.vc));
    f.tags(this.priG, [[L.pump, -1.45, 0.66, 0.05], [L.hose, -0.72, 0.98, -0.02]]);
    this.nozTag = f.tags(this.priG, [[L.nozzle, 0, 0, 0]]);
    this.layTag = f.tags(this.priG, [[L.layer, PX, 0.075, 0.5]]);
    this.boxes = new Boxes(64, f.c.M.bar, [0, 0.5, 0], 2.2);
    this.rods = new Rods(16, f.c.M.bar, [0, 0.8, 0], 2.2, 10);
    this.drops = new Beads(26, f.c.M.rod, [0, 0.6, 0], 2.2, 0.017);
    f.g.add(this.boxes.mesh, this.rods.mesh, this.drops.mesh);
    DEV.report[FUTURE.id] = () => ({ mode: this.mode, did: this.did, on: this.on, drive: this.drive, lift: this.lift, hard: this.hard, print: this.print, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const modes = picks(b, 'mode', X.modes, 0, (i) => this.act(() => this.setMode(i), true));
    const row = document.createElement('div');
    row.className = 'cty-pick';
    const acts = X.acts.map((s, i) => btn(s, `act${i}`, () => this.act(() => this.run(i)), ''));
    acts.forEach((q) => (q.style.flex = '1 1 45%'));
    row.append(...acts);
    b.appendChild(row);
    const hard = slide(p, 'hard', { label: X.hard, min: 1, max: 5, value: 1, format: (v) => (this.easy ? X.hardText : X.hardNormal)[v - 1]!, ends: X.ends, onInput: (v) => this.act(() => this.setHard(v)) });
    const band = bar(b, X.hard, [0.4, 0.6]);
    const run = btn(X.print, 'print', () => this.act(() => this.start()), 'mk-btn mk-btn-primary');
    b.appendChild(run);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { modes, acts, row, hard, band, run };
  }
  protected extra(b: HTMLElement): void {
    cards(b, FUTURE_CARDS);
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    if (!this.open) this.mode = 0;
    this.did = [false, false];
    this.on = [false, false, false, false];
    this.drive = this.lift = 0;
    this.hard = 1;
    this.blank();
    if (!this.open) {
      this.on = [true, true, true, true];
      this.drive = 1;
      this.lift = 3;
    }
  }
  private blank(): void {
    this.print = 0;
    this.p = 0;
    this.asks.reset();
  }
  private setMode(i: number): void {
    if (i === this.mode) return;
    this.mode = i;
    if (!this.done) this.res?.set('', '');
  }
  private run(i: number): void {
    const w = X.wrong;
    const [base, made, moved] = this.on;
    if (this.on[i]) return;
    if (i >= 2 && !made) return void this.res?.set('bad', w.noModule);
    if (i === 3 && !moved) return void this.res?.set('bad', w.noTruck);
    if (i === 3 && !base) return void this.res?.set('bad', w.noBase);
    this.on[i] = true;
    this.res?.set('info', X.tell[i]!);
  }
  private over(i: number, text: string): void {
    this.did[i] = true;
    if (this.did.every(Boolean)) this.finish(`${text} ${X.done}`);
    else if (this.showing) this.finish(text);
    else this.res?.set('info', `${text} ${X.other[i]!}`);
  }
  private setHard(v: number): void {
    this.hard = v;
    if (!this.did[1]) this.blank();
    this.res?.set('', '');
  }
  private start(): void {
    this.blank();
    this.print = 1;
    this.res?.set('info', X.printing);
  }
  private answer(i: number): void {
    const r = this.asks.pick(i);
    if (r.ok) this.over(1, r.why);
    else this.res?.set('bad', r.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    const hint = this.easy && !this.showing && !this.done;
    const m0 = this.mode === 0;
    u.modes.set(this.mode);
    show(u.row, m0);
    u.acts.forEach((b, i) => {
      b.className = this.on[i] ? 'done' : '';
      b.disabled = this.on[i]! && !this.showing;
    });
    show(u.hard.el, !m0 && !this.did[1]);
    show(u.band.root, !m0 && this.easy && !this.did[1]);
    show(u.run, !m0 && !this.did[1]);
    u.hard.set(this.hard);
    u.band.set((this.hard - 0.5) / 5, (this.easy ? X.hardText : X.hardNormal)[this.hard - 1]!, 'rgba(201,138,53,.75)');
    const next = this.on.indexOf(false);
    const other = this.did[this.mode] && !this.did[1 - this.mode] ? u.modes.buttons[1 - this.mode]! : null;
    const step = m0 ? (next >= 0 ? u.acts[next]! : null) : this.print === 1 || this.print === 4 ? null : this.hard === 3 ? u.run : u.hard.input;
    blinkOnly([...u.modes.buttons, ...u.acts, u.run, u.hard.input], hint ? (other ?? step) : null);
    this.asks.view(!m0 && this.print === 4 && !this.did[1]);
  }
  protected demoSteps(): Step[] {
    if (this.mode === 0) return X.acts.map((_, i): Step => [[0.6, 2.6, 5.2, 9.0][i]!, () => this.run(i)]);
    return [
      [0.6, () => this.start()],
      [6.6, () => this.setHard(5)],
      [7.8, () => this.start()],
      [11.6, () => this.setHard(3)],
      [12.8, () => this.start()],
      [23.6, () => this.answer(X.ask.ok)]
    ];
  }
  tick(dt: number, t: number): void {
    const m0 = this.mode === 0;
    this.modG.visible = m0;
    this.priG.visible = !m0;
    this.boxes.begin();
    this.rods.begin();
    this.drops.begin();
    if (m0) this.module(dt);
    else this.printer(dt, t);
    this.boxes.end();
    this.rods.end();
    this.drops.end();
  }
  private module(dt: number): void {
    const [base, made, moved, up] = this.on;
    this.base.visible = !!base;
    if (moved) this.drive = Math.min(1, this.drive + dt / 2.8);
    if (up && this.drive >= 1 && this.lift < 3) {
      this.lift = Math.min(3, this.lift + dt / 2.2);
      if (this.lift >= 3) {
        this.over(0, X.modDone);
        this.sync();
      }
    }
    const e = smooth(0, 1, this.drive);
    const tx = lerp(-1.1, 0.02, e);
    // 트럭(짐칸 · 앞칸 · 바퀴)
    const b = this.boxes;
    b.put([tx, 0.15, ROAD], [1.32, 0.035, 0.32], GREY);
    b.put([tx + 0.8, 0.21, ROAD], [0.24, 0.24, 0.3], TRUCK);
    b.put([tx + 0.905, 0.26, ROAD], [0.04, 0.1, 0.26], GLASS);
    for (const x of [-0.5, -0.34, 0.42, 0.8]) this.rods.line([[tx + x, 0.1, ROAD - 0.16], [tx + x, 0.1, ROAD + 0.16]], 0.05, TYRE);
    this.truckTag.position.set(tx + 0.8, 0.42, ROAD + 0.1);
    const at = (i: number): V3 => {
      const x = (i - 1) * 0.43;
      const shop: V3 = [-1.1 + x, 0.07 + MOD[1] / 2, -0.28];
      if (!moved) return shop;
      const deck: V3 = [tx + x, 0.1675 + MOD[1] / 2, ROAD];
      const k = i; // 0 번부터 올린다
      const u = clamp01(this.lift - k);
      // 공장 안에서 짐칸으로 옮겨 실린 다음 떠난다
      if (this.drive < 0.12) {
        const q = this.drive / 0.12;
        return [lerp(shop[0], deck[0], q), lerp(shop[1], deck[1], q) + 0.05 * Math.sin(q * Math.PI), lerp(shop[2], deck[2], q)];
      }
      if (u <= 0) return deck;
      const goal: V3 = [SITE[0], SITE[1] + MOD[1] * (k + 0.5) + 0.002 * k, SITE[2]];
      const hi = 1.02;
      const a = smooth(0, 0.3, u);
      const c = smooth(0.25, 0.72, u);
      const d = smooth(0.7, 1, u);
      return [lerp(deck[0], goal[0], c), lerp(lerp(deck[1], hi, a), goal[1], d), lerp(deck[2], goal[2], c)];
    };
    let hook: V3 | null = null;
    if (made)
      for (let i = 0; i < 3; i++) {
        const [x, y, z] = at(i);
        b.put([x, y, z], [MOD[0], MOD[1], MOD[2]], MODC[i]!);
        b.put([x + 0.07, y + 0.02, z + MOD[2] / 2], [0.16, 0.12, 0.012], GLASS);
        b.put([x - 0.11, y - 0.03, z + MOD[2] / 2], [0.08, 0.18, 0.012], DOOR);
        const u = this.lift - i;
        if (up && u > 0 && u < 1) hook = [x, y + MOD[1] / 2, z];
      }
    this.modTag.visible = !!made && !moved;
    // 크레인 팔: 매단 것 쪽으로 돈다
    const to = hook ?? [SITE[0] - 0.4, 1.1, SITE[2] + 0.25];
    const a = Math.atan2(to[2] - MAST[2], to[0] - MAST[0]);
    const arm = (r: number, y = MAST[1]): V3 => [MAST[0] + Math.cos(a) * r, y, MAST[2] + Math.sin(a) * r];
    const r = Math.hypot(to[0] - MAST[0], to[2] - MAST[2]);
    this.rods.line([arm(-0.3), arm(1.95)], 0.02, GOLD);
    this.rods.line([arm(-0.3), [MAST[0], MAST[1] + 0.14, MAST[2]], arm(1.3)], 0.006, STEEL);
    this.rods.line([arm(-0.3), arm(-0.18)], 0.055, GREY);
    this.rods.line([arm(r), [to[0], to[1] + 0.05, to[2]]], 0.006, TYRE);
    if (hook) for (const s of [-1, 1]) this.rods.line([[to[0], to[1] + 0.05, to[2]], [to[0] + s * 0.15, to[1], to[2]]], 0.005, TYRE);
  }
  private printer(dt: number, t: number): void {
    const run = this.print === 1;
    // 굳기에 따른 끝: 묽으면 세 층쯤에서 처지고, 되직하면 노즐에서 막힌다
    const stop = this.hard < 3 ? 0.42 : this.hard > 3 ? 0.07 : 1;
    if (run) {
      this.p = Math.min(stop, this.p + dt / PRINT);
      if (this.p >= stop) {
        this.print = this.hard < 3 ? 2 : this.hard > 3 ? 3 : 4;
        if (this.print === 4) this.res?.set('info', X.printOk);
        else this.res?.set('bad', this.print === 2 ? X.runny : X.stuck);
        this.sync();
      }
    }
    const top = 0.09;
    // 처지는 정도: 묽을수록, 오래될수록
    const sag = this.hard < 3 && this.print > 0 ? smooth(0.06, 0.42, this.p) * (this.hard === 1 ? 1 : 0.7) : 0;
    const h = LH * (1 - 0.55 * sag);
    const w = TH * (1 + 1.1 * sag);
    const x0 = PX - PW / 2;
    const z0 = -0.05 - PD / 2;
    const per = 2 * (PW + PD);
    const k = this.p * LAYERS;
    let head: V3 = [x0, top + LH, z0];
    const sides: [V3, V3][] = [[[x0, 0, z0], [x0 + PW, 0, z0]], [[x0 + PW, 0, z0], [x0 + PW, 0, z0 + PD]], [[x0 + PW, 0, z0 + PD], [x0, 0, z0 + PD]], [[x0, 0, z0 + PD], [x0, 0, z0]]];
    for (let i = 0; i < Math.ceil(k); i++) {
      let left = clamp01(k - i) * per;
      const y = top + (i + 0.5) * h;
      sides.forEach(([a, b], q) => {
        const len = q % 2 ? PD : PW;
        const u = clamp01(left / len);
        left -= len;
        if (u <= 0) return;
        const e: V3 = [lerp(a[0], b[0], u), y, lerp(a[2], b[2], u)];
        head = [e[0], top + (i + 1) * h, e[2]];
        const wob = sag * 0.02 * Math.sin(i * 2.3 + q);
        const sx = Math.abs(e[0] - a[0]);
        const sz = Math.abs(e[2] - a[2]);
        this.boxes.put([(a[0] + e[0]) / 2 + wob, y, (a[2] + e[2]) / 2 + wob], q % 2 ? [w * 0.998, h * 0.92, sz + w] : [sx + w, h * 0.92, w], i % 2 ? CLAY : CLAY2);
      });
    }
    this.layTag.visible = k > 1.2;
    // 노즐과 틀의 움직이는 보
    const n: V3 = [head[0], head[1] + 0.05, head[2]];
    this.rods.line([[n[0], 1.18, -0.5], [n[0], 1.18, 0.44]], 0.02, GOLD);
    this.rods.line([[n[0], 1.18, n[2]], [n[0], n[1] + 0.12, n[2]]], 0.022, STEEL);
    this.rods.line([[n[0], n[1] + 0.12, n[2]], [n[0], n[1], n[2]]], 0.034, this.print === 3 ? GREY : TRUCK);
    const hose: V3[] = [[-1.05, 0.2, -0.1], [-0.95, 0.4, -0.1], [-0.7, 0.9, -0.1], [-0.35, 1.26, -0.1], [n[0], 1.3, n[2]], [n[0], 1.16, n[2]]];
    this.rods.line(hose, 0.02, TYRE);
    this.nozTag.position.set(n[0] + 0.17, n[1] + 0.1, n[2] + 0.06);
    // 관 속을 지나는 재료: 흐를 때만 움직인다(밖에서 보이게 관보다 굵은 알갱이)
    if (this.print === 1) this.drops.flow(hose, t, 0.16, 0.5, WALLC);
    else if (this.print === 3) this.drops.flow(hose, 0, 0.16, 0.5, WALLC);
  }
}

export function buildFuture(f: Frame): Part {
  const lab = new FutureLab(f);
  lab.mount({ dist: 4.1, h: 1.3, look: 0.6, notes: ['exp', 'simple', 'size'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
