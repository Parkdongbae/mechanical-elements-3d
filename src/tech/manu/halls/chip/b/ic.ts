// chip-ic-who 한 조각 안에 소자를 모아요 — 두 체험.
// ① 이음 방법: 왼쪽 게르마늄 조각은 금선을 이음 자리마다 하나씩, 오른쪽 실리콘 조각은 산화막 위에 알루미늄 선을 한꺼번에.
// ② 산화막 벗기기·남기기: 겉이 드러난 조각은 전류가 많이 새고, 산화막이 덮인 조각은 적게 샌다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, clamp01, ease, btn } from '../common';
import { IC, X_IC as X, fill } from '../data';
import { DEV, Lab, addRow, bar, picks, show, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, cylY, paint } from '../mech';
import { Boxes, Dots } from '../props';

const NX = 10;
const MAX = 60;
const PITCH = 0.1;
/** 소자 i 의 자리(지그재그로 이어지게) */
function spot(i: number): [number, number] {
  const row = Math.floor(i / NX);
  const k = i % NX;
  return [((row % 2 ? NX - 1 - k : k) - (NX - 1) / 2) * PITCH, (row - 2.5) * PITCH];
}
const LX = -0.7;
const RX = 0.7;
const TOP = 0.2;

class IcLab extends Lab {
  private mode = 0;
  private count = 8;
  private way = -1;
  private film = -1;
  /** 만든 것: 이음 수(0~1), 만든 때의 소자 수 */
  private gold = 0;
  private alu = 0;
  private goldN = 0;
  private aluN = 0;
  private run = -1;
  private many = [false, false];
  private strip = 0;
  private keep = 0;
  private made = [false, false];
  private time = 0;
  private A = new THREE.Group();
  private B = new THREE.Group();
  private arches: THREE.InstancedMesh;
  private lines: Boxes;
  private parts: Boxes;
  private films: Boxes;
  private leaks: Dots;
  private ui: { mode: Picks; a: HTMLElement; b: HTMLElement; count: { set(v: number): void }; way: Picks; film: Picks; tg: Bar; ta: Bar; ls: Bar; lk: Bar } | null = null;

  constructor(f: Frame) {
    super(f, IC);
    f.g.add(this.A, this.B);
    const L = X.labels;
    const feet = (x: number): THREE.BufferGeometry => paint(box(1.2, 0.08, 0.8, x, 0.04, 0.05), COL.dark);
    f.still([feet(LX), feet(RX)]);
    // ① 게르마늄 조각 / 실리콘 조각 + 산화막
    f.solid([paint(box(1.1, 0.12, 0.7, LX, 0.14, 0.05), COL.ge), paint(box(1.1, 0.1, 0.7, RX, 0.13, 0.05), COL.si), paint(box(1.1, 0.02, 0.7, RX, 0.19, 0.05), COL.oxide)], 0, 0, 0, this.A);
    this.parts = new Boxes(this.A, MAX * 2, COL.teal);
    this.lines = new Boxes(this.A, MAX, COL.alu);
    const arch = new THREE.TorusGeometry(PITCH / 2, 0.006, 6, 12, Math.PI);
    this.arches = new THREE.InstancedMesh(arch, f.c.P.get('chip:gold', () => new THREE.MeshStandardMaterial({ color: 0xf2c23a, metalness: 0.6, roughness: 0.35 })), MAX);
    this.arches.frustumCulled = false;
    const M = new THREE.Matrix4();
    const R = new THREE.Matrix4().makeRotationY(Math.PI / 2);
    for (let i = 0; i < MAX - 1; i++) {
      const [ax, az] = spot(i);
      const [bx, bz] = spot(i + 1);
      M.makeTranslation(LX + (ax + bx) / 2, TOP + 0.025, 0.05 + (az + bz) / 2);
      if (az !== bz) M.multiply(R);
      this.arches.setMatrixAt(i, M);
    }
    this.arches.count = 0;
    this.A.add(this.arches);
    f.tags(this.A, [
      [L.ge, LX - 0.3, 0.12, 0.47],
      [L.gold, LX + 0.25, 0.42, 0.0],
      [L.si, RX - 0.36, 0.1, 0.47],
      [L.oxide, RX + 0.02, 0.1, 0.47],
      [L.alu, RX + 0.1, 0.42, 0.0]
    ]);
    // ② 단면 조각 둘: 실리콘 안의 엔형 자리 둘, 겉의 산화막
    const sil: THREE.BufferGeometry[] = [];
    for (const x of [LX, RX]) {
      sil.push(paint(box(1.0, 0.3, 0.5, x, 0.23, 0.05), COL.p));
      for (const s of [-1, 1]) sil.push(paint(box(0.26, 0.12, 0.51, x + s * 0.27, 0.325, 0.05), COL.n), paint(cylY(0.018, 0.2, x + s * 0.27, 0.5, 0.05, 12), COL.steel));
    }
    f.solid(sil, 0, 0, 0, this.B);
    this.films = new Boxes(this.B, 2, COL.oxide, { opacity: 0.75 });
    this.leaks = new Dots(this.B, 48, 0.014, 0xff6a3a);
    f.tags(this.B, [
      [X.film[0]!, LX, 0.04, 0.47],
      [X.film[1]!, RX, 0.04, 0.47],
      [L.leak, LX, 0.74, 0.05],
      [L.oxide, RX, 0.74, 0.05]
    ]);
    DEV.report[IC.id] = () => ({ mode: this.mode, count: this.count, way: this.way, film: this.film, gold: this.gold, alu: this.alu, run: this.run, many: this.many, made: this.made, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level[this.mode]!;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    this.mode = 0;
    const mode = picks(b, 'mode', X.modes, 0, (i) => this.turn(() => (this.mode = i)));
    const a = document.createElement('div');
    const d = document.createElement('div');
    b.append(a, d);
    const count = p.slider({ label: X.count, min: 4, max: MAX, step: 4, value: 8, ends: X.ends, format: (v) => fill(X.unit, { 수: v }), onInput: (v) => this.act(() => this.setCount(v)) });
    count.input.dataset.k = 'count';
    a.appendChild(count.el);
    const way = picks(a, 'way', X.way, -1, (i) => this.act(() => this.setWay(i)));
    const film = picks(d, 'film', X.film, -1, (i) => this.act(() => this.setFilm(i)));
    addRow(b, btn(X.make, 'make', () => this.act(() => this.make()), 'mk-btn mk-btn-primary'));
    const bars = document.createElement('div');
    const bars2 = document.createElement('div');
    b.append(bars, bars2);
    this.ui = { mode, a, b: d, count, way, film, tg: bar(bars, X.labels.gold), ta: bar(bars, X.labels.alu), ls: bar(bars2, X.film[0]!), lk: bar(bars2, X.film[1]!) };
  }
  protected closed(): void {
    this.ui = null;
    this.mode = 0;
  }
  protected reset(): void {
    this.count = 8;
    this.way = this.film = -1;
    this.gold = this.alu = this.open ? 0 : 1;
    this.goldN = this.aluN = this.open ? 0 : 40;
    this.run = -1;
    this.many = [false, false];
    this.strip = this.keep = 0;
    this.made = [false, false];
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.mode.set(this.mode);
    for (const e of [u.a, u.tg.root, u.ta.root]) show(e, this.mode === 0);
    for (const e of [u.b, u.ls.root, u.lk.root]) show(e, this.mode === 1);
    u.count.set(this.count);
    u.way.set(this.way);
    u.film.set(this.film);
  }
  protected busy(): boolean {
    return this.run >= 0;
  }
  private setCount(v: number): void {
    if (this.busy()) return void this.res?.set('info', X.busy), this.sync();
    this.count = v;
    // 소자 수가 달라지면 이은 것은 걷는다
    this.gold = this.alu = 0;
    this.goldN = this.aluN = 0;
    this.res?.set('', '');
    this.sync();
  }
  private setWay(i: number): void {
    if (this.busy()) return void this.res?.set('info', X.busy);
    this.way = i;
    this.res?.set('', '');
    this.sync();
  }
  private setFilm(i: number): void {
    if (this.busy()) return void this.res?.set('info', X.busy);
    this.film = i;
    this.res?.set('', '');
    this.sync();
  }
  private make(): void {
    if (this.busy()) return void this.res?.set('info', X.busy);
    const w = this.mode ? this.film : this.way;
    if (w < 0) return void this.res?.set('info', X.choose);
    this.res?.set('', '');
    this.run = 0;
    if (this.mode === 0) {
      if (w === 0) (this.gold = 0), (this.goldN = this.count);
      else (this.alu = 0), (this.aluN = this.count);
    } else if (w === 0) this.strip = 0;
    else this.keep = 0;
  }
  /** 만들기가 끝났을 때 */
  private made1(): void {
    this.run = -1;
    if (this.mode === 0) {
      const big = this.count >= 40;
      if (big) this.many[this.way] = true;
      if (!big) this.res?.set('info', X.few);
      else if (this.way === 0) {
        if (this.many[1] && this.easy) this.finish(`${X.gold} ${X.okWay}`);
        else this.res?.set('bad', X.gold);
      } else if (this.easy && !this.many[0]) this.res?.set('info', `${X.alu} ${X.leftGold}`);
      else this.finish(X.okWay);
      return;
    }
    this.made[this.film] = true;
    if (this.film === 0) {
      if (this.made[1] && this.easy) this.finish(`${X.strip} ${X.okFilm}`);
      else this.res?.set('bad', X.strip);
    } else if (this.easy && !this.made[0]) this.res?.set('info', `${X.keep} ${X.leftStrip}`);
    else this.finish(`${X.keep} ${X.okFilm}`);
  }
  protected demoSteps(): [number, () => void][] {
    if (this.mode === 0)
      return [
        [0.6, () => this.setCount(48)],
        [1.4, () => this.setWay(0)],
        [2.0, () => this.make()],
        [8.6, () => this.setWay(1)],
        [9.2, () => this.make()]
      ];
    return [
      [0.6, () => this.setFilm(0)],
      [1.2, () => this.make()],
      [4.8, () => this.setFilm(1)],
      [5.4, () => this.make()]
    ];
  }
  tick(dt: number, _t: number): void {
    this.time += dt;
    const m = this.open ? this.mode : 0;
    this.A.visible = m === 0;
    this.B.visible = m === 1;
    if (this.run >= 0) {
      // 금선은 이음 자리마다 하나씩(소자가 많을수록 오래), 알루미늄 선은 한꺼번에
      const sec = this.mode ? 1.5 : this.way === 0 ? 0.6 + this.count * 0.11 : 1.4;
      this.run = Math.min(1, this.run + dt / sec);
      if (this.mode === 0) this.way === 0 ? (this.gold = this.run) : (this.alu = this.run);
      else this.film === 0 ? (this.strip = this.run) : (this.keep = this.run);
      if (this.run >= 1) this.made1();
    }
    if (m === 0) this.drawA();
    else this.drawB(dt);
  }
  private drawA(): void {
    const n = this.open ? this.count : 40;
    for (let i = 0; i < MAX; i++) {
      const [x, z] = spot(i);
      const h = i < n ? 0.02 : 0;
      this.parts.put(i, LX + x, TOP, 0.05 + z, 0.045, h, 0.045, 0x2f9a8a);
      this.parts.put(MAX + i, RX + x, TOP, 0.05 + z, 0.045, h, 0.045, 0x2f9a8a);
      if (i === MAX - 1) break;
      // 알루미늄 선: 산화막 위에 납작하게, 모두 함께 자라난다
      const [bx, bz] = spot(i + 1);
      const on = i < Math.min(n, this.aluN) - 1 ? this.alu : 0;
      const flat = z === bz;
      this.lines.put(i, RX + (x + bx) / 2, TOP + 0.018, 0.05 + (z + bz) / 2, flat ? PITCH : 0.026, on * 0.012, flat ? 0.026 : PITCH);
    }
    this.parts.show(MAX * 2);
    this.lines.show(MAX - 1);
    this.arches.count = Math.max(0, Math.floor(this.gold * (Math.min(n, this.goldN) - 1) + 1e-6));
    const u = this.ui;
    if (!u) return;
    const tg = this.gold * (this.goldN / MAX);
    u.tg.set(tg, this.goldN ? X.time : '', 'rgba(242,194,48,.9)');
    u.ta.set(this.alu * 0.08, this.aluN ? X.time : '', 'rgba(150,170,195,.95)');
  }
  private drawB(dt: number): void {
    const oxide = 0.045;
    // 벗기는 쪽은 산화막이 사라지고, 남기는 쪽은 그대로
    this.films.put(0, LX, 0.386, 0.05, 1.0, oxide * (1 - this.strip), 0.5);
    this.films.put(1, RX, 0.386, 0.05, 1.0, oxide, 0.5);
    this.films.show(2);
    const flow = (k: number, base: number, x0: number, n: number, on: boolean): void => {
      for (let i = 0; i < 24; i++) {
        const q = (i / 24 + this.time * 0.35) % 1;
        this.leaks.put(base + i, x0 - 0.17 + 0.34 * q, 0.4 + (k ? oxide : 0), 0.05 - 0.2 + ((i * 7) % 24) * 0.017, on && i < n ? 1 : 0);
      }
    };
    flow(0, 0, LX, 24, this.strip >= 1);
    flow(0, 24, RX, 2, this.keep >= 1);
    this.leaks.show(48);
    const u = this.ui;
    if (!u) return;
    this.leakK = [ease(this.leakK[0]!, this.strip >= 1 ? 0.85 : 0, dt, 4), ease(this.leakK[1]!, this.keep >= 1 ? 0.07 : 0, dt, 4)];
    u.ls.set(clamp01(this.leakK[0]!), this.strip >= 1 ? X.leak : '', 'rgba(220,90,60,.85)');
    u.lk.set(clamp01(this.leakK[1]!), this.keep >= 1 ? X.leak : '', 'rgba(80,180,110,.85)');
  }
  private leakK = [0, 0];
}

export function buildIc(f: Frame): Part {
  const l = new IcLab(f);
  l.mount({ dist: 2.4, h: 1.35, look: 0.25, notes: X.notes, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
