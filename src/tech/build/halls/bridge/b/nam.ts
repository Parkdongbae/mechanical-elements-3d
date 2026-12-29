// bridge-susp-nam 남해대교(작은 모형과 유선형 상자 보 단면)와 물속 기초 — 공기 케이슨을 단단한 층까지 내린다.
// 단면: 물 · 무른 땅 · 단단한 층. 통 아래 흙은 파낸 만큼만 사라지고 통이 그만큼 내려간다(뜨거나 박히지 않게 높이를 함께 셈한다).

import * as THREE from 'three';
import { btn, clamp01, ease, lerp, photoStand, type Part } from '../common';
import { SUSP_NAM } from '../data';
import { SUSP } from '../force';
import { DEV, Lab, addRow, bar, blinkOnly, type Bar, type Frame } from '../kit';
import { X_NAM as X } from '../labs';
import { Arrows, C_IDLE, COL, box, join, paint, slab } from '../mech';
import { Span } from '../spans';

const CX = 0.62;
const HW = 0.26;
const HARD = 0.16;
const BED = 0.46;
const SEA = 0.72;
/** 흙을 파는 번 수 */
const DIGS = 3;
const NX = -0.85;

class NamLab extends Lab {
  private placed = false;
  private aired = false;
  private digs = 0;
  private filled = false;
  private y = 0.98;
  private air = 0;
  private fill = 0;
  private caisson: THREE.Group;
  private mud: THREE.Mesh;
  private under: THREE.Mesh;
  private core: THREE.Mesh;
  private pier: THREE.Mesh;
  private mid: THREE.Mesh;
  private tag: THREE.Mesh;
  private span: Span;
  private wind: Arrows;
  private ui: { acts: HTMLButtonElement[]; bar: Bar } | null = null;

  constructor(f: Frame) {
    super(f, SUSP_NAM, X);
    const D = 0.5;
    const side = (y0: number, y1: number, color: number): THREE.BufferGeometry[] => [-1, 1].map((s) => paint(box(0.42, y1 - y0, D, CX + s * (HW + 0.21), (y0 + y1) / 2, 0), color));
    f.still(
      join([
        paint(box(1.36, HARD, D, CX, HARD / 2, 0), COL.rock),
        ...side(HARD, BED, COL.soil),
        paint(box(HW * 2, BED - HARD, 0.03, CX, (HARD + BED) / 2, -D / 2 + 0.015), COL.soilDark),
        // 남해대교 쪽 바다
        paint(box(1.45, 0.03, 1.0, NX, 0.015, 0), COL.water),
        // 케이블 두 끝을 묶는 앵커리지
        ...[-1, 1].map((s) => paint(box(0.12, 0.3, 0.2, NX + s * 0.6, 0.18, -0.25), COL.concrete)),
        // 상자 보 단면과 받침 둘
        paint(slab([[-0.25, 0.0], [-0.13, -0.045], [0.13, -0.045], [0.25, 0.0], [0.19, 0.03], [-0.19, 0.03]], 0.16, 0, [[[-0.17, 0.0], [-0.11, -0.03], [0.11, -0.03], [0.17, 0.0], [0.14, 0.016], [-0.14, 0.016]]]).translate(NX, 0.22, 0.38), COL.white),
        ...[-0.09, 0.09].map((x) => paint(box(0.02, 0.15, 0.06, NX + x, 0.1, 0.38), COL.dark))
      ])
    );
    const sea = new THREE.Mesh(join([box(0.42, SEA - BED, D - 0.02, CX - HW - 0.21, (SEA + BED) / 2, 0), box(0.42, SEA - BED, D - 0.02, CX + HW + 0.21, (SEA + BED) / 2, 0)].map((g) => paint(g, 0xffffff))), f.c.M.water);
    sea.renderOrder = 1;
    f.g.add(sea);
    // 통이 놓이는 가운데의 물(통과 돌기둥 자리만큼 비킨다)
    this.mid = new THREE.Mesh(box(HW * 2, 1, D - 0.02, 0, 0.5, 0), f.c.M.water);
    this.mid.renderOrder = 1;
    f.g.add(this.mid);
    // 통: 위가 막히고 바닥이 뚫림. 앞을 잘라 속이 보인다
    const w = 0.03;
    this.caisson = new THREE.Group();
    this.caisson.position.set(CX, 0, 0);
    f.g.add(this.caisson);
    const wall = slab([[-HW, 0.17], [-HW, 0.03], [-HW + 0.008, 0], [-HW + w, 0.05], [-HW + w, 0.12], [HW - w, 0.12], [HW - w, 0.05], [HW - 0.008, 0], [HW, 0.03], [HW, 0.17]], D - 0.04);
    const add = (g: THREE.BufferGeometry, m: THREE.Material = f.c.M.vc): THREE.Mesh => {
      const o = new THREE.Mesh(g, m);
      this.caisson.add(o);
      return o;
    };
    add(join([paint(wall, COL.woodDark)]));
    this.mud = add(paint(box((HW - w) * 2, 0.115, D - 0.07, 0, 0.06, -0.01), COL.clay));
    this.core = add(paint(box((HW - w) * 2, 0.119, D - 0.06, 0, 0.0595, 0), COL.concrete));
    this.pier = add(paint(box(0.34, 1, D - 0.12, 0, 0.5, 0), COL.stone));
    this.under = new THREE.Mesh(paint(box(HW * 2 - 0.004, 1, D - 0.03, 0, 0.5, 0), COL.soil), f.c.M.vc);
    this.under.position.set(CX, HARD, 0);
    f.g.add(this.under);
    this.span = new Span(f.c.M, f.g, [NX, 0.4, -0.25], 0.9);
    this.wind = new Arrows(10, f.c.M.rod, [NX, 0.25, 0.45], 0.8, 0.007);
    f.g.add(this.wind.group);
    const T = X.labels;
    f.label(T.bridge, NX, 0.8, -0.12);
    f.label(T.deck, NX, 0.055, 0.5);
    f.label(T.wind, NX - 0.52, 0.31, 0.48);
    f.label(T.hard, CX - 0.42, 0.07, D / 2 + 0.02);
    f.label(T.soft, CX - 0.45, 0.3, D / 2 + 0.02);
    this.tag = f.tags(f.g, [[T.caisson, CX + 0.42, 0.6, D / 2 + 0.04]]);
    DEV.report[SUSP_NAM.id] = () => ({ placed: this.placed, aired: this.aired, digs: this.digs, filled: this.filled, y: this.y, done: this.done, res: this.res?.kind() });
  }
  private get goal(): number {
    return this.placed ? lerp(BED, HARD, this.digs / DIGS) : 0.98;
  }
  private get still(): boolean {
    return Math.abs(this.y - this.goal) < 0.006;
  }
  protected build(b: HTMLElement): void {
    const acts = X.acts.map((t, i) => btn(t, `a${i}`, () => this.act(() => this.work(i))));
    addRow(b, ...acts);
    this.ui = { acts, bar: bar(b, X.bar) };
  }
  protected reset(): void {
    this.placed = this.aired = this.filled = false;
    this.digs = 0;
    this.y = 0.98;
  }
  protected closed(): void {
    this.ui = null;
  }
  private work(i: number): void {
    const say = (k: 'info' | 'bad', t: string): void => this.res?.set(k, t);
    if (i === 0) {
      if (this.placed) return say('info', X.already);
      this.placed = true;
      return say('info', X.placed);
    }
    if (!this.placed) return say('bad', X.noCaisson);
    if (!this.still) return say('info', X.busy);
    if (i === 1) {
      if (this.aired) return say('info', X.already);
      this.aired = true;
      return say('info', X.aired);
    }
    if (i === 2) {
      if (!this.aired) return say('bad', X.noAir);
      if (this.digs >= DIGS) return say('info', X.digMore);
      this.digs++;
      return say('info', this.digs >= DIGS ? X.hard : X.dug);
    }
    if (this.digs < DIGS) return say('bad', X.early);
    this.filled = true;
    this.finish(X.ok);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    const next = !this.placed ? 0 : !this.aired ? 1 : this.digs < DIGS ? 2 : 3;
    blinkOnly(u.acts, this.easy && !this.showing && !this.done ? u.acts[next] : null);
  }
  protected demoSteps(): [number, () => void][] {
    return [[0.6, () => this.work(0)], [4.2, () => this.work(1)], [6.8, () => this.work(2)], [9.4, () => this.work(2)], [12.0, () => this.work(2)], [15.0, () => this.work(3)]];
  }
  tick(dt: number, t: number): void {
    const free = !this.open;
    const y = free ? HARD : this.goal;
    const v = this.y > BED + 0.02 ? 0.22 : 0.07;
    this.y += Math.max(-v * dt, Math.min(v * dt, y - this.y));
    if (free) this.y = HARD;
    this.air = ease(this.air, this.aired || free ? 1 : 0, dt, 3);
    this.fill = ease(this.fill, this.filled ? 1 : 0, dt, 2);
    this.caisson.visible = this.placed || free;
    this.tag.visible = this.caisson.visible;
    this.caisson.position.y = this.y + 0.001;
    const below = !this.caisson.visible || this.y > BED + 0.01;
    const [w0, w1] = below ? [BED, this.caisson.visible ? Math.min(SEA, this.y) : SEA] : [this.y + 0.17, SEA];
    this.mid.position.set(CX, w0, 0);
    this.mid.scale.y = Math.max(0.001, w1 - w0);
    // 진흙과 물은 공기에 밀려 바닥으로 내려간다
    const m = 1 - this.air;
    this.mud.visible = m > 0.02 && this.y < BED + 0.02;
    this.mud.scale.y = Math.max(0.02, m);
    this.mud.position.y = 0.0;
    this.core.visible = this.fill > 0.02;
    this.core.scale.y = Math.max(0.02, this.fill);
    // 통 위의 돌기둥은 물 밖까지 이어 쌓는다
    this.pier.position.y = 0.17;
    this.pier.scale.y = Math.max(0.02, SEA + 0.12 + 0.12 * this.fill - this.y - 0.17);
    const left = Math.min(this.y, BED) - HARD;
    this.under.visible = left > 0.004;
    this.under.scale.y = Math.max(0.001, left);
    this.span.draw({ shape: SUSP, L: 0.72, y: 0.34, ground: 0.03, ox: NX, oz: -0.25, d: 0.13, side: 0.27, w: 0, lx: 0, k: 0.4, pairs: false, beads: false }, t);
    // 바람: 상자 보의 위아래로 갈라져 흐른다
    this.wind.begin();
    const s = (t * 0.35) % 0.16;
    for (const u of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const x = -0.42 + i * 0.2 + s;
        const h = (q: number): number => u * (0.028 + 0.045 * Math.max(0, 1 - Math.abs(q) / 0.3));
        this.wind.add([NX + x, 0.215 + h(x), 0.475], [NX + x + 0.12, 0.215 + h(x + 0.12), 0.475], C_IDLE, 1);
      }
    this.wind.end();
    const p = clamp01((0.98 - this.y) / (0.98 - HARD));
    this.ui?.bar.set(this.placed ? p : 0, X.barText[!this.placed || this.y > BED + 0.02 ? 0 : this.y < HARD + 0.006 ? 3 : this.digs ? 2 : 1]!, 'rgba(170,140,90,.75)');
  }
}

export function buildNam(f: Frame): Part {
  const lab = new NamLab(f);
  photoStand(f.c, f.slot, f.top, { lx: -0.85, lz: -0.56, y: 1.08, width: 0.62 });
  lab.mount({ dist: 3.1, h: 0.9, look: 0.42, lookX: -0.16, notes: ['simple', 'size', 'faster'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
