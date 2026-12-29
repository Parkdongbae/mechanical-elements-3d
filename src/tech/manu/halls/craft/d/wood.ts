// craft-wood 톱·대패·끌 — 가운데: 미는 대패(오른쪽으로 밀며 깎는다). 날은 아래 끝이 앞(미는 쪽)으로, 위는 뒤로 누워 있고 대팻밥은 날 앞의 대패아가리로 말려 올라온다.
// 나뭇결: 옆면의 결이 미는 쪽으로 올라가면 결을 따르는 것, 내려가면 거스르는 것이다. 오른쪽: 톱질, 왼쪽: 끌로 장부 구멍 파기.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Arrow3, type Part, btn, clamp01, lerp, smooth } from '../common';
import { WOOD, X_WOOD as X } from '../data';
import { DEV, Lab, Todo, addRow, bar, follow, picks, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, cylY, join, paint, slabG, type V2 } from '../mech';
import { Dots } from '../props';

/** 판자: 왼쪽 끝·오른쪽 끝·윗면 높이 */
const A = -0.82;
const B = 0.72;
const TOP = 0.42;
const D = 0.3;
const PL = 0.4;
const LO = 30;
const HI = 58;
const T = 2.0;
type Kind = '' | 'good' | 'rough' | 'deep' | 'shallow';

class WoodLab extends Lab {
  private plane: THREE.Mesh;
  private curl: THREE.Mesh[];
  private bumps: Dots;
  private grain: THREE.Mesh[];
  private arrow: Arrow3;
  private saw: THREE.Mesh;
  private kerf: THREE.Mesh;
  private off: THREE.Mesh;
  private chisel: THREE.Mesh;
  private mallet: THREE.Mesh;
  private pit: THREE.Mesh;
  private tags: THREE.Mesh[];
  private depth = 12;
  private against = 0;
  private flat = 0;
  private t = -1;
  private kind: Kind = '';
  private sawT = -1;
  private chT = -1;
  private got = [false, false, false];
  private idle = 0;
  private ui: { depth: { set(v: number): void }; band: Bar; flat: Bar; grain: Picks; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, WOOD, X);
    const { c } = f;
    const still: THREE.BufferGeometry[] = [paint(box(B - A, 0.09, D, (A + B) / 2, TOP - 0.045, 0), 0xd9b27a)];
    for (const x of [-0.6, 0.5]) still.push(paint(box(0.08, 0.06, 0.4, x, TOP - 0.12, 0), COL.woodDark), paint(box(0.08, TOP - 0.15, 0.07, x, (TOP - 0.15) / 2, 0.14), COL.woodDark), paint(box(0.08, TOP - 0.15, 0.07, x, (TOP - 0.15) / 2, -0.14), COL.woodDark));
    // 판자 끝의 걸림턱(밀어도 판자가 밀리지 않게)
    still.push(paint(box(0.04, 0.16, D + 0.04, B + 0.022, TOP - 0.1, 0), COL.woodDark));
    // 톱질할 나무와 받침, 끌로 팔 나무
    still.push(paint(box(0.34, 0.24, 0.3, 1.18, 0.12, 0.2), COL.woodDark), paint(box(0.2365, 0.1, 0.12, 1.078, 0.29, 0.2), 0xd9b27a));
    still.push(paint(box(0.42, 0.22, 0.34, -1.3, 0.11, 0.2), COL.woodDark));
    // 구멍 둘레의 네 조각(가운데 네모가 비어 있다)
    for (const s of [-1, 1]) still.push(paint(box(0.13, 0.1, 0.16, -1.3 + s * 0.115, 0.27, 0.2), 0xd9b27a), paint(box(0.1, 0.1, 0.045, -1.3, 0.27, 0.2 + s * 0.0575), 0xd9b27a));
    f.still(still);
    // 대패: 앞 토막 · 뒤 토막 · 양 옆(가운데가 뚫린 대패아가리), 뒤로 누운 날
    const side = (z: number): THREE.BufferGeometry => paint(box(PL, 0.11, 0.022, 0, 0.055, z), COL.woodDark);
    const front: V2[] = [[0.045, 0.002], [PL / 2, 0.002], [PL / 2, 0.11], [0.06, 0.11]];
    const back: V2[] = [[-PL / 2, 0.002], [0.012, 0.002], [-0.075, 0.11], [-PL / 2, 0.11]];
    this.plane = f.solid(join([side(0.078), side(-0.078), paint(slabG(front, 0.135), COL.wood), paint(slabG(back, 0.135), COL.wood), paint(slabG([[0.024, -0.001], [0.028, 0.004], [-0.098, 0.162], [-0.108, 0.155]], 0.12), COL.steel), paint(box(0.045, 0.035, 0.24, -0.13, 0.127, 0), COL.woodDark)]), A, TOP, 0);
    // 대팻밥: 말린 띠 셋(깎인 만큼 자란다)
    this.curl = [0.45, 0.8, 1.25].map((turns, i) => {
      const pts: V2[] = [];
      const n = 26 + i * 10;
      const r = (k: number): number => 0.052 - 0.018 * k;
      const ring = (k: number, o: number): V2 => {
        const a = -Math.PI / 2 + 0.6 + k * turns * Math.PI * 2;
        return [0.075 + Math.cos(a) * (r(k) + o), 0.168 + Math.sin(a) * (r(k) + o)];
      };
      pts.push([0.026, 0.006], [0.031, 0.006]);
      const outer = Array.from({ length: n }, (_, j) => ring(j / (n - 1), 0.0022));
      const inner = Array.from({ length: n }, (_, j) => ring(j / (n - 1), -0.0022)).reverse();
      const m = new THREE.Mesh(paint(slabG([[0.027, 0.005], [0.032, 0.005], ...outer, ...inner], 0.105), COL.shaving), c.M.vc);
      this.plane.add(m);
      return m;
    });
    this.bumps = new Dots(f.g, 90, 0.013, 0xb98650, { lit: true });
    // 옆면의 결: 오른쪽으로 올라감 / 내려감
    this.grain = [1, -1].map((s) => f.solid(join(Array.from({ length: 22 }, (_, i) => paint(box(0.11, 0.004, 0.002, 0, 0, 0).rotateZ(s * 0.42).translate(A + 0.05 + i * 0.0686, TOP - 0.045 + ((i % 3) - 1) * 0.018, D / 2 + 0.0015), 0x8a5c2c)))));
    this.arrow = new Arrow3(c.M.way, 0.01);
    f.g.add(this.arrow.group);
    // 톱: 날과 자루
    const teeth: V2[] = [[-0.26, 0.085], [-0.26, 0]];
    for (let i = 0; i < 26; i++) teeth.push([-0.26 + (i + 0.5) * 0.02, -0.012], [-0.26 + (i + 1) * 0.02, 0]);
    teeth.push([0.26, 0.05]);
    this.saw = f.solid(join([paint(slabG(teeth, 0.004), COL.steel), paint(cylY(0.018, 0.17, 0, 0, 0, 14).rotateZ(0.35).translate(-0.29, 0.075, 0), COL.wood)].map((g) => g.rotateY(Math.PI / 2))), 1.2, 0.36, 0.2);
    this.kerf = f.solid(paint(box(0.007, 1, 0.1225, 0, -0.5, 0), 0x4a3018), 1.2, 0.3405, 0.2);
    this.off = f.solid(paint(box(0.13, 0.1, 0.12, 0, 0, 0), 0xe0bb84), 1.39, 0.29, 0.2);
    // 끌과 메
    this.chisel = f.solid(join([paint(slabG([[-0.02, 0.14], [-0.02, 0.0], [-0.012, 0.0], [0.004, 0.03], [0.004, 0.14]], 0.05), COL.steel), paint(cylY(0.019, 0.13, -0.008, 0.2, 0, 16), COL.wood)]), -1.3, 0.32, 0.2);
    this.mallet = f.solid(join([paint(cylY(0.05, 0.13, 0, 0, 0, 24), COL.woodDark), paint(cylY(0.014, 0.3, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(0, 0, 0.17), COL.wood)]), -1.31, 0.68, 0.2);
    this.pit = f.solid(paint(box(0.1, 1, 0.07, 0, -0.5, 0), 0xd9b27a), -1.3, 0.32, 0.2);
    const L = X.labels;
    f.label(L.wood, B - 0.12, TOP - 0.17, D / 2 + 0.03);
    f.label(L.saw, 1.2, 0.6, 0.2);
    f.label(L.chisel, -1.0, 0.5, 0.24);
    this.tags = [f.tag(f.g, L.house, 0, 0, 0), f.tag(f.g, L.mouth, 0, 0, 0), f.tag(f.g, L.blade, 0, 0, 0), f.tag(f.g, L.shaving, 0, 0, 0)];
    DEV.report[WOOD.id] = () => ({ depth: this.depth, against: this.against, flat: this.flat, t: this.t, kind: this.kind, got: this.got, done: this.done, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const s = p.slider({ label: X.depth, min: 0, max: 100, value: 12, ends: X.depthEnds, format: () => '', onInput: (v) => this.act(() => this.set(() => (this.depth = v))) });
    s.input.dataset.k = 'depth';
    const band = bar(b, X.depthBar, [LO / 100, HI / 100]);
    const grain = picks(b, 'grain', X.grain, 0, (i) => this.act(() => this.set(() => (this.against = i))));
    addRow(b, btn(X.push, 'push', () => this.act(() => this.push()), 'mk-btn mk-btn-primary'));
    const flat = bar(b, X.smooth);
    addRow(b, btn(X.saw, 'saw', () => this.act(() => this.tool(1))), btn(X.chisel, 'chisel', () => this.act(() => this.tool(2))));
    this.ui = { depth: s, band, flat, grain, todo };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.depth = 12;
    this.against = 0;
    this.flat = 0;
    this.t = this.sawT = this.chT = -1;
    this.kind = '';
    this.got = [false, false, false];
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.depth.set(this.depth);
    u.band.set(this.depth / 100, '', 'rgba(74,122,192,.75)');
    u.band.band(this.easy);
    u.grain.set(this.against);
    u.flat.set(this.flat / 3, `${Math.round((this.flat / 3) * 100)} %`, 'rgba(63,154,132,.8)');
    this.got.forEach((g, i) => u.todo.set(i, g));
  }
  private set(f: () => void): void {
    if (this.t < 0) f();
    this.sync();
  }
  private push(): void {
    if (this.t >= 0) return;
    if (this.got[0]) {
      this.res?.set('info', X.planeDone);
      return;
    }
    this.t = 0;
    this.kind = this.depth > HI ? 'deep' : this.depth < LO ? 'shallow' : this.against ? 'rough' : 'good';
    this.res?.set('', '');
  }
  private pushed(): void {
    const k = this.kind;
    this.t = -1;
    this.kind = '';
    if (k === 'rough') {
      this.flat = Math.max(0, this.flat - 1);
      this.res?.set('bad', X.rough);
    } else if (k === 'deep' || k === 'shallow') this.res?.set('bad', X[k]);
    else {
      this.flat++;
      if (this.flat >= 3) return this.win(0, X.planeOk);
      this.res?.set('info', X.good);
    }
    this.sync();
  }
  private tool(i: 1 | 2): void {
    if (i === 1 ? this.sawT >= 0 : this.chT >= 0) return;
    if (i === 1) this.sawT = 0;
    else this.chT = 0;
    this.res?.set('', '');
  }
  private win(i: number, text: string): void {
    this.got[i] = true;
    this.sync();
    if (this.got.every(Boolean)) {
      if (!this.done) this.finish(`${text} ${X.ok}`);
    } else this.res?.set('info', text);
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [[0.5, () => this.set(() => (this.depth = 44))]];
    for (let i = 0; i < 3; i++) s.push([1.4 + i * 3.4, () => this.push()]);
    s.push([12, () => this.tool(1)], [16, () => this.tool(2)]);
    return s;
  }

  tick(dt: number, time: number): void {
    let t = this.t;
    let kind = this.kind;
    let flat = this.flat;
    let against = this.against;
    if (!this.open) {
      this.idle = (this.idle + dt) % 12;
      t = this.idle % 3;
      kind = 'good';
      flat = Math.floor(this.idle / 3);
      against = 0;
      if (t > T) t = -1;
    } else if (this.t >= 0) {
      this.t += dt;
      t = this.t;
      if (t >= T + 0.7) {
        this.pushed();
        t = -1;
        flat = this.flat;
        kind = '';
      }
    }
    const far = kind === 'deep' ? 0.16 : 1;
    const k = t < 0 ? 0 : smooth(0, T, t) * far;
    const x0 = A + PL / 2 - 0.02;
    const x1 = B - PL / 2 - 0.01;
    const x = lerp(x0, x1, k);
    // 날이 걸리면 대패가 제자리에서 떨기만 한다
    const shake = kind === 'deep' && t > 0.6 && t < T ? Math.sin(time * 60) * 0.003 : 0;
    this.plane.position.set(x + shake, TOP + (t < 0 ? 0.001 : 0), 0);
    const cutting = t >= 0 && (kind === 'good' || kind === 'rough');
    const grow = cutting ? k : 0;
    this.curl.forEach((m, i) => (m.visible = cutting && grow > [0.08, 0.35, 0.66][i]! && grow <= [0.35, 0.66, 2][i]!));
    // 겉의 거친 자리: 지나간 곳은 깎여 낮아진다
    const rough = kind === 'rough' ? 1 : 0;
    const edge = x + 0.026;
    let n = 0;
    for (let i = 0; i < 90; i++) {
      const bx = A + 0.02 + ((i * 0.6180339) % 1) * (B - A - 0.04);
      const bz = -D / 2 + 0.02 + ((i * 0.7548777) % 1) * (D - 0.04);
      const done = cutting && bx < edge && Math.abs(bz) < 0.15;
      const lvl = clamp01(1 - (flat + (done ? (rough ? -1 : 1) : 0)) / 3);
      if (lvl > 0.02) this.bumps.put(n++, bx, TOP, bz, 1.5, i % 3 ? 0xc79a5e : 0xa8743c, 0.42 * lvl + 0.05, 2.1);
    }
    this.bumps.show(n);
    this.grain[0]!.visible = against === 0;
    this.grain[1]!.visible = against === 1;
    this.arrow.group.visible = false;
    if (t < 0 && this.open && !this.got[0]) this.arrow.set(new THREE.Vector3(x + 0.26, TOP + 0.06, 0.02), new THREE.Vector3(x + 0.46, TOP + 0.06, 0.02));
    follow(this.tags[0]!, this.f.g, this.plane, -0.25, 0.2, 0.09);
    follow(this.tags[1]!, this.f.g, this.plane, 0.23, 0.15, 0.09);
    follow(this.tags[2]!, this.f.g, this.plane, -0.13, 0.27, 0.0);
    follow(this.tags[3]!, this.f.g, this.plane, 0.13, 0.3, 0.02);
    this.tags[3]!.visible = grow > 0.2;
    // ── 톱
    let s = this.got[1] ? 1 : 0;
    if (this.sawT >= 0) {
      this.sawT += dt;
      s = clamp01(this.sawT / 2.8);
      if (this.sawT >= 3.2) {
        this.sawT = -1;
        this.win(1, X.sawOk);
      }
    }
    const going = this.sawT >= 0 && s < 1;
    const dz = going ? Math.sin(this.sawT * 9) * 0.09 : 0;
    const deep = going ? s * 0.1 : 0;
    this.saw.position.set(1.2, going ? 0.353 - deep : 0.42, 0.2 + dz);
    this.kerf.scale.y = Math.max(0.001, going ? s * 0.1 : 0.001);
    this.kerf.visible = going;
    const fall = this.sawT >= 0 ? clamp01((this.sawT - 2.8) / 0.4) : s;
    this.off.position.set(1.269 + 0.17 * fall, 0.29 - 0.23 * fall * fall, 0.2);
    // ── 끌
    let h = this.got[2] ? 1 : 0;
    if (this.chT >= 0) {
      this.chT += dt;
      h = clamp01(this.chT / 3);
      if (this.chT >= 3.2) {
        this.chT = -1;
        this.win(2, X.chiselOk);
      }
    }
    const beat = this.chT >= 0 && h < 1 ? this.chT % 0.5 : 0.25;
    const hit = beat < 0.12 ? beat / 0.12 : 1 - (beat - 0.12) / 0.38;
    const bot = 0.32 - 0.085 * h;
    this.pit.scale.y = 0.1 - 0.085 * h;
    this.pit.position.y = bot;
    this.chisel.position.set(-1.3, bot + 0.001, 0.2);
    this.mallet.position.set(-1.308, bot + 0.265 + 0.066 + (this.chT >= 0 && h < 1 ? (1 - hit) * 0.12 : 0.0), 0.2);
  }
}

export function buildWood(f: Frame): Part {
  const l = new WoodLab(f);
  l.mount({ dist: 3.1, h: 0.75, look: 0.36, notes: X.notes, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
