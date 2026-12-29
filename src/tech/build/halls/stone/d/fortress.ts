// stone-fortress 성 쌓기의 구조 — 왼쪽: 터(평평·비탈)와 쌓기(편축·협축)를 고르는 성벽 단면. 오른쪽: 판자 틀 안에 흙을 넣고 다지는 판축 세 층.
// 단면이라 앞쪽은 잘라 냈다. 왼쪽이 성 바깥, 오른쪽이 안쪽이다.

import * as THREE from 'three';
import { btn, clamp01, ease, el, rng, type Part } from '../common';
import { FORT, fill } from '../data';
import { DEV, Lab, Todo, addRow, picks, type Frame, type Hint, type Picks, type Step } from '../kit';
import { X_FORT as X } from '../labs';
import { Blocks, COL, box, cylY, join, paint, rock, slab, type V2 } from '../mech';

/** 단면 모형: 가운데 x·두께(앞뒤)·바닥 높이·벽 높이 */
const CX = -0.86;
const [Z0, Z1] = [-0.36, 0.26];
const G = 0.14;
const HW = 0.6;
/** 바깥 면·안쪽 면의 자리(CX 기준)와 돌 두께 */
const OUT = -0.32;
const INN = 0.32;
const ST = 0.16;
/** 판축 틀 */
const PX = 0.92;
const [LOOSE, HARD] = [0.2, 0.125];

class FortLab extends Lab {
  private site = -1;
  private way = -1;
  /** 지금 서 있는 벽(터·쌓기). 없으면 −1 */
  private built = -1;
  private ok = [false, false];
  private rise = 0;
  private layers = 0;
  private loose = false;
  private soft = 0;
  private hit = 0;
  private flat: THREE.Mesh;
  private slope: THREE.Mesh;
  private outer: THREE.Mesh;
  private inner: THREE.Mesh;
  private fillBoth: THREE.Mesh;
  private fillSlope: THREE.Mesh;
  private heapFlat: THREE.Mesh;
  private earth: Blocks;
  private ram: THREE.Mesh;
  private tag: THREE.Mesh;
  private tagEarth: THREE.Mesh;
  private ui: { site: Picks; way: Picks; build: HTMLButtonElement; put: HTMLButtonElement; tamp: HTMLButtonElement; todo: Todo } | null = null;

  constructor(f: Frame) {
    super(f, FORT, X);
    const d = Z1 - Z0;
    const zc = (Z0 + Z1) / 2;
    f.still(
      join([
        paint(box(1.7, G, d, CX, G / 2, zc), COL.soil),
        paint(box(1.5, 0.05, d + 0.2, PX, 0.025, zc), COL.soilDark),
        // 판자 틀(앞판은 떼어 낸 모습)
        ...[-1, 1].flatMap((s) => [
          ...[0, 1, 2].map((i) => paint(box(0.035, 0.155, d, PX + s * 0.5, 0.13 + i * 0.16, zc), i % 2 ? COL.wood : 0xc79a63)),
          ...[Z0 + 0.06, Z1 - 0.06].map((z) => paint(box(0.045, 0.68, 0.045, PX + s * 0.54, 0.34, z), COL.woodDark))
        ]),
        ...[0, 1, 2].map((i) => paint(box(1.0, 0.155, 0.03, PX, 0.13 + i * 0.16, Z0 - 0.015), i % 2 ? COL.wood : 0xc79a63))
      ])
    );
    const pts = (list: V2[]): V2[] => list.map(([x, y]) => [CX + x, y]);
    const E = 0.85;
    this.flat = f.solid(paint(box(1.7, 0.02, d, CX, G + 0.01, zc), COL.grass));
    // 비탈: 안쪽(오른쪽)으로 오르는 땅
    this.slope = f.solid(join([paint(slab(pts([[OUT + ST + 0.12, G], [E, G], [E, G + 0.62], [OUT + ST + 0.62, G + 0.52]]), Z0, Z1), COL.soil), paint(box(OUT + E, 0.02, d, CX + (OUT - E) / 2, G + 0.01, zc), COL.grass)]));
    const r = rng(5);
    const face = (x: number, seed: number): THREE.BufferGeometry => {
      const out: THREE.BufferGeometry[] = [];
      const n = 5;
      const h = HW / n;
      for (let i = 0; i < n; i++)
        for (let k = 0; k < 3; k++) {
          const w = d / 2.5;
          const z = Z0 + (k + (i % 2 ? 0 : 0.5)) * w;
          const a = Math.max(Z0, z);
          const b = Math.min(Z1, z + w);
          if (b - a < 0.03) continue;
          out.push(paint(rock(ST, h - 0.004, b - a - 0.006, seed + i * 5 + k, 0.06).translate(x, h * (i + 0.5), (a + b) / 2), r() > 0.5 ? COL.stone : COL.stoneLight));
        }
      return join(out);
    };
    const place = (g: THREE.BufferGeometry): THREE.Mesh => f.solid(g, 0, G, 0);
    this.outer = place(face(CX + OUT + ST / 2, 11));
    this.inner = place(face(CX + INN - ST / 2, 41));
    const up = (list: V2[]): V2[] => pts(list).map(([x, y]) => [x, y - G]);
    const rubble = (x0: number, x1: number, y1: (x: number) => number, y0: (x: number) => number, n: number, seed: number): THREE.BufferGeometry[] => {
      const q = rng(seed);
      return Array.from({ length: n }, (_, i) => {
        const x = x0 + (x1 - x0) * q();
        const y = y0(x) + (y1(x) - y0(x)) * (0.1 + 0.8 * q());
        return paint(rock(0.05, 0.04, 0.03, seed + i, 0.2).translate(CX + x, y, Z1 + 0.002), i % 2 ? COL.stoneDark : COL.stone);
      });
    };
    const [a, b] = [OUT + ST, INN - ST];
    this.fillBoth = place(join([paint(slab(up([[a, G], [b, G], [b, G + HW], [a, G + HW]]), Z0, Z1), COL.soilLight), ...rubble(a + 0.03, b - 0.03, () => HW, () => 0, 16, 300)]));
    const hill = (x: number): number => clamp01((x - a - 0.12) / 0.5) * 0.52;
    this.fillSlope = place(join([paint(slab(up([[a, G], [a + 0.12, G], [a + 0.62, G + 0.52], [a + 0.7, G + HW], [a, G + HW]]), Z0, Z1), COL.soilLight), ...rubble(a + 0.03, a + 0.45, () => HW - 0.02, hill, 18, 340)]));
    // 평평한 곳에 바깥 한 면만 쌓으면 안쪽 흙이 기댈 데가 없어 비스듬히 흘러내린 꼴
    this.heapFlat = place(paint(slab(up([[a, G], [a + 0.62, G], [a + 0.03, G + HW * 0.72], [a, G + HW * 0.72]]), Z0, Z1), COL.soilLight));
    this.earth = new Blocks(3, new THREE.BoxGeometry(1, 1, 1), f.c.M.many, [PX, 0.3, 0], 1);
    this.ram = f.solid(join([paint(cylY(0.018, 0.62, 0, 0.36, 0, 10), COL.wood), paint(cylY(0.075, 0.09, 0, 0.045, 0, 18), COL.stoneDark), paint(box(0.2, 0.025, 0.025, 0, 0.6, 0), COL.woodDark)]));
    f.g.add(this.earth.mesh);
    f.label(X.labels.out, CX - 0.68, 0.07, Z1 + 0.03);
    f.label(X.labels.inn, CX + 0.68, 0.07, Z1 + 0.03);
    // 벽이 선 다음에만 보인다
    this.tag = f.tags(f.g, [[X.labels.stone, CX + OUT + ST / 2, G + HW + 0.08, Z1 + 0.02], [X.labels.fill, CX + 0.12, G + HW + 0.08, Z1 + 0.02]]);
    f.label(X.labels.board, PX - 0.54, 0.75, Z1);
    this.tagEarth = f.tags(f.g, [[X.labels.earth, PX, 0.025, Z1 + 0.13]], 0.046);
    DEV.report[FORT.id] = () => ({ site: this.site, way: this.way, built: this.built, ok: this.ok, layers: this.layers, loose: this.loose });
  }
  protected build(b: HTMLElement): void {
    const site = picks(b, 'site', X.sites, (i) => this.act(() => this.choose(() => (this.site = i))), X.siteHead);
    const way = picks(b, 'way', X.ways, (i) => this.act(() => this.choose(() => (this.way = i))), X.wayHead);
    const build = btn(X.build, 'build', () => this.act(() => this.raise()), 'mk-btn mk-btn-primary');
    b.append(build, el('p', 'stn-sec', X.earthHead));
    const put = btn(X.earth[0]!, 'put', () => this.act(() => this.put()));
    const tamp = btn(X.earth[1]!, 'tamp', () => this.act(() => this.tamp()));
    addRow(b, put, tamp);
    this.ui = { site, way, build, put, tamp, todo: new Todo(b, X.todo) };
  }
  protected reset(): void {
    this.site = this.open ? -1 : 0;
    this.way = this.open ? -1 : 1;
    this.built = this.open ? -1 : 0;
    this.rise = this.open ? 0 : 1;
    this.ok = [false, false];
    this.layers = this.open ? 0 : 3;
    this.loose = false;
    this.soft = this.hit = 0;
  }
  protected closed(): void {
    this.ui = null;
  }
  private choose(f: () => void): void {
    const was = `${this.site}${this.way}`;
    f();
    if (was === `${this.site}${this.way}`) return;
    this.built = -1;
    this.rise = 0;
    this.res?.set('', '');
  }
  private raise(): void {
    if (this.site < 0 || this.way < 0) return this.info(X.pick);
    this.built = this.site;
    this.rise = 0;
    // 평평한 곳 = 협축(1), 비탈진 곳 = 편축(0)
    if (this.way !== 1 - this.site) return this.bad(X.bad[this.site]!);
    this.ok[this.site] = true;
    this.after(X.good[this.site]!);
  }
  private put(): void {
    if (this.loose) return this.bad(X.loose);
    if (this.layers >= 3) return this.info(X.full);
    this.loose = true;
    this.soft = 0;
    this.info(X.put);
  }
  private tamp(): void {
    if (!this.loose) return this.layers >= 3 ? this.info(X.full) : this.bad(X.empty);
    this.loose = false;
    this.layers++;
    this.hit = 1;
    this.after(this.layers === 3 ? X.full : fill(X.tamp, { 수: this.layers }));
  }
  private after(text: string): void {
    if (this.ok.every(Boolean) && this.layers >= 3) this.complete(`${text} ${X.ok}`);
    else this.info(text);
  }
  protected sync(): void {
    const u = this.ui!;
    u.site.set(this.site);
    u.way.set(this.way);
    u.site.buttons.forEach((q, i) => q.classList.toggle('done', this.ok[i]!));
    u.build.disabled = this.site < 0 || this.way < 0;
    u.todo.set([this.ok[0]!, this.ok[1]!, this.layers >= 3]);
  }
  protected hint(): Hint | null {
    const u = this.ui!;
    for (const i of [0, 1])
      if (!this.ok[i]) return [X.tips[i]!, this.site !== i ? u.site.buttons[i] : this.way !== 1 - i ? u.way.buttons[1 - i] : u.build];
    return this.loose ? [X.tips[3]!, u.tamp] : [X.tips[2]!, u.put];
  }
  protected demoSteps(): Step[] {
    const list: Step[] = [
      [0.6, () => this.choose(() => (this.site = 0))],
      [1.4, () => this.choose(() => (this.way = 1))],
      [2.4, () => this.raise()],
      [6.0, () => this.choose(() => (this.site = 1))],
      [7.0, () => this.choose(() => (this.way = 0))],
      [8.0, () => this.raise()]
    ];
    for (let i = 0; i < 3; i++) list.push([11.6 + i * 3, () => this.put()], [13 + i * 3, () => this.tamp()]);
    return list;
  }
  tick(dt: number): void {
    const up = this.built >= 0;
    this.rise = dt ? clamp01(this.rise + (up ? dt / 1.2 : 0)) : Number(up);
    const slope = this.site === 1;
    this.flat.visible = !slope;
    this.slope.visible = slope;
    const s = Math.max(0.001, this.rise);
    const two = this.way === 1;
    for (const m of [this.outer, this.inner, this.fillBoth, this.fillSlope, this.heapFlat]) m.scale.y = s;
    this.outer.visible = up;
    this.tag.visible = up && this.rise > 0.9;
    this.tagEarth.visible = this.layers > 0;
    this.inner.visible = up && two;
    this.fillBoth.visible = up && two;
    this.fillSlope.visible = up && !two && slope;
    this.heapFlat.visible = up && !two && !slope;
    this.soft = dt ? ease(this.soft, this.loose ? 1 : 0, dt, 6) : 0;
    this.hit = Math.max(0, this.hit - dt / 1.1);
    const w = 0.965;
    const d = Z1 - Z0 - 0.02;
    let y = 0.05;
    for (let i = 0; i < 3; i++) {
      const on = i < this.layers + Number(this.loose);
      if (!on) {
        this.earth.hide(i);
        continue;
      }
      const fresh = i === this.layers && this.loose;
      // 막 다진 층은 눌리며 얇아진다
      const h = fresh ? LOOSE * Math.max(0.05, this.soft) : i === this.layers - 1 ? HARD + (LOOSE - HARD) * this.hit : HARD;
      this.earth.set(i, [PX, y + h / 2, (Z0 + Z1) / 2], [w, h, d]);
      this.earth.color(i, fresh ? this.light : i % 2 ? this.dark : this.mid);
      y += h;
    }
    const beat = this.hit > 0 ? Math.abs(Math.sin(this.hit * Math.PI * 3)) * 0.12 : 0;
    const x = PX + (this.hit > 0 ? Math.sin(this.hit * 5) * 0.28 : 0.34);
    this.ram.position.set(x, y + beat, 0.06);
  }
  private light = new THREE.Color(0xd2ae7d);
  private mid = new THREE.Color(COL.soil);
  private dark = new THREE.Color(0x8c6540);
}

export function buildFort(f: Frame): Part {
  const lab = new FortLab(f);
  lab.mount({ dist: 3.8, h: 1.15, look: 0.4 });
  return { update: (dt, t) => lab.update(dt, t) };
}
