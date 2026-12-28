// stone-quarry 바위에서 돌을 떼요 — 결 방향을 고르고 홈 → 마른 나무 → 물. 나무가 부풀면 결을 따라 갈라지고, 결을 거스르면 갈라지지 않는다.
// 바위 결은 x = 일정한 면(앞면과 윗면의 줄무늬). 결을 따르는 홈은 앞뒤(z)로, 거스르는 홈은 옆(x)으로 줄짓는다.

import * as THREE from 'three';
import { clamp01, ease, photoStand, smooth, type Part } from '../common';
import { QUARRY } from '../data';
import { DEV, Lab, picks, type Frame, type Hint, type Picks, type Step } from '../kit';
import { X_QUARRY as X } from '../labs';
import { Blocks, COL, box, cylY, join, paint, rock, unitRod, type V3 } from '../mech';

const [H, D] = [0.5, 0.78];
const Y0 = 0.06;
const Z0 = 0.02;
/** 왼쪽 끝·갈라지는 면·오른쪽 끝 */
const [XL, XS, XR] = [-0.98, 0.12, 0.72];
const TOP = Y0 + H;
const N = 5;
const DRY = new THREE.Color(0xd2a869);
const WETW = new THREE.Color(0x8a5d33);
const [WATER, DIG, PEG] = [0, 1, 2];

/** 줄지은 홈의 자리(윗면) */
const hole = (dir: number, i: number): V3 => (dir === 1 ? [XS, TOP, Z0 + D / 2 - 0.05 - (i * (D - 0.1)) / (N - 1)] : [-0.72 + i * 0.32, TOP, Z0 + 0.12]);

class QuarryLab extends Lab {
  private dir = -1;
  /** 한 일 수(0 → 홈 1 → 나무 2 → 물 3) */
  private step = 0;
  private t = 0;
  private swell = 0;
  private gap = 0;
  private judged = false;
  private piece: THREE.Mesh;
  private holes: Blocks;
  private pegs: Blocks;
  private pot: THREE.Mesh;
  private stream: THREE.Mesh;
  private cur = new THREE.Color();
  private ui: { dir: Picks; jobs: HTMLButtonElement[] } | null = null;

  constructor(f: Frame) {
    super(f, QUARRY, X);
    const part = (x0: number, x1: number, seed: number): THREE.BufferGeometry[] => {
      const w = x1 - x0;
      const out = [paint(box(w, H, D, x0 + w / 2, Y0 + H / 2, Z0), COL.stone)];
      const n = Math.round(w / 0.09);
      // 결: 앞면과 윗면을 잇는 줄무늬
      for (let i = 1; i < n; i++) {
        const x = x0 + (w * i) / n + Math.sin(i * 7.3 + seed) * 0.012;
        const c = i % 3 ? COL.stoneDark : COL.stoneLight;
        out.push(paint(box(0.011, H, 0.006, x, Y0 + H / 2, Z0 + D / 2), c), paint(box(0.011, 0.006, D, x, TOP, Z0), c));
      }
      return out;
    };
    f.still(join([paint(box(2.7, Y0, 1.24, 0, Y0 / 2, 0), COL.soil), ...part(XL, XS, 1), ...[0, 1, 2, 3, 4].map((i) => paint(rock(0.22 + (i % 2) * 0.1, 0.15 + (i % 3) * 0.05, 0.2, 70 + i, 0.16).translate([-1.18, -1.1, 1.2, 1.12, 1.22][i]!, Y0 + 0.07 + (i % 3) * 0.025, [0.3, -0.25, -0.4, 0.42, 0.12][i]!), i % 2 ? COL.stoneDark : COL.stoneLight))]));
    this.piece = f.solid(join(part(XS, XR, 5)));
    this.holes = new Blocks(N + 1, new THREE.BoxGeometry(1, 1, 1), f.c.M.many, [0, 0.5, 0], 1.6);
    this.pegs = new Blocks(N + 1, new THREE.BoxGeometry(1, 1, 1), f.c.M.many, [0, 0.5, 0], 1.6);
    const black = new THREE.Color(COL.black);
    for (let i = 0; i <= N; i++) this.holes.color(i, black);
    f.g.add(this.holes.mesh, this.pegs.mesh);
    this.pot = f.solid(join([paint(new THREE.CylinderGeometry(0.075, 0.05, 0.13, 16), COL.clay), paint(cylY(0.066, 0.004, 0, 0.066, 0), COL.water)]));
    this.stream = new THREE.Mesh(unitRod(8), f.c.M.water);
    f.g.add(this.stream);
    f.label(X.labels.rock, -0.55, Y0 + 0.12, Z0 + D / 2 + 0.02);
    f.label(X.labels.grain, -0.55, Y0 + 0.3, Z0 + D / 2 + 0.02);
    photoStand(f.c, f.slot, f.top, { lx: 0.1, lz: -0.55, y: 1.12, width: 0.62 });
    DEV.report[QUARRY.id] = () => ({ dir: this.dir, step: this.step, swell: this.swell, gap: this.gap, judged: this.judged });
  }
  protected build(b: HTMLElement): void {
    const dir = picks(b, 'dir', X.dir, (i) => this.act(() => this.setDir(i)), X.dirHead);
    const jobs = picks(b, 'job', X.jobs, (i) => this.act(() => this.job(i)), X.jobHead);
    this.ui = { dir, jobs: jobs.buttons };
  }
  protected reset(): void {
    this.dir = this.open ? -1 : 1;
    this.step = this.open ? 0 : 3;
    this.t = 0;
    this.judged = !this.open;
    this.swell = this.open ? 0 : 1;
    if (this.open) this.gap = 0;
  }
  protected closed(): void {
    this.ui = null;
  }
  private setDir(i: number): void {
    if (i === this.dir) return;
    const used = this.step > 0;
    this.dir = i;
    this.step = 0;
    this.swell = 0;
    this.judged = false;
    this.res?.set(used ? 'info' : '', used ? X.fresh : '');
  }
  private job(i: number): void {
    if (this.dir < 0) return this.info(X.dirFirst);
    // 물을 부은 뒤에는 더 할 일이 없다: 부풀기를 기다리거나, 결을 거슬렀으면 방향을 바꾼다
    if (this.step > 2) return !this.judged ? this.info(X.soaking) : this.dir === 1 ? undefined : this.bad(X.against);
    if (i === DIG) {
      if (this.step > 0) return this.info(X.already);
      this.step = 1;
      return this.info(X.dug);
    }
    if (i === PEG) {
      if (this.step < 1) return this.bad(X.noGroove);
      if (this.step > 1) return this.info(X.already);
      this.step = 2;
      return this.info(X.peg);
    }
    if (this.step < 1) return this.bad(X.noGrooveWater);
    if (this.step < 2) return this.bad(X.noWood);
    this.step = 3;
    this.t = 0;
    this.judged = false;
    this.info(X.soaking);
  }
  protected sync(): void {
    this.ui!.dir.set(this.dir);
    [WATER, DIG, PEG].forEach((k) => this.ui!.jobs[k]!.classList.toggle('done', this.step >= [3, 1, 2][k]!));
  }
  protected hint(): Hint | null {
    const u = this.ui!;
    if (this.dir !== 1) return [X.tips[0]!, u.dir.buttons[1]];
    if (this.step > 2) return null;
    return [X.tips[this.step + 1]!, u.jobs[[DIG, PEG, WATER][this.step]!]];
  }
  protected demoSteps(): Step[] {
    return [
      [0.8, () => this.setDir(1)],
      [2.4, () => this.job(DIG)],
      [4.6, () => this.job(PEG)],
      [6.8, () => this.job(WATER)]
    ];
  }
  tick(dt: number): void {
    this.t += dt;
    if (this.step === 3 && this.open && !this.judged) {
      this.swell = smooth(0.6, 2.6, this.t);
      if (this.t > 2.8) {
        this.judged = true;
        if (this.dir === 1) this.complete(X.ok);
        else this.bad(X.against);
        this.refresh();
      }
    }
    const split = this.step === 3 && this.judged && this.dir === 1;
    this.gap = split ? ease(this.gap, 0.2, dt || 1, 2.2) : 0;
    this.piece.position.x = this.gap;
    this.cur.copy(DRY).lerp(WETW, this.swell);
    for (let i = 0; i < N; i++) {
      const p = hole(this.dir, i);
      const x = p[0] + (this.dir === 1 ? this.gap * 0.15 : 0);
      const long = this.dir === 1;
      if (this.step >= 1 && !split) this.holes.set(i, [p[0], TOP + 0.002, p[2]], long ? [0.05, 0.012, 0.1] : [0.1, 0.012, 0.05]);
      else this.holes.hide(i);
      if (this.step >= 2) {
        const s = 1 + 0.42 * this.swell;
        // 갈라진 뒤에는 나무가 왼쪽 바위에 기대어 홈 바닥에 남는다
        this.pegs.set(i, [split ? XS + 0.02 + this.gap * 0.1 : x, TOP + (split ? -0.05 : 0.02), p[2]], long ? [0.034 * s, 0.12, 0.08] : [0.08, 0.12, 0.034 * s]);
        this.pegs.color(i, this.cur);
      } else this.pegs.hide(i);
    }
    // 앞면에 드러난 첫 홈(결을 따를 때만 앞면과 만난다)
    if (this.dir === 1 && this.step >= 1 && !split) this.holes.set(N, [XS, TOP - 0.09, Z0 + D / 2 + 0.002], [0.05, 0.18, 0.012]);
    else this.holes.hide(N);
    if (this.dir === 1 && this.step >= 2 && !split) {
      this.pegs.set(N, [XS, TOP - 0.07, Z0 + D / 2 + 0.006], [0.034 * (1 + 0.42 * this.swell), 0.15, 0.014]);
      this.pegs.color(N, this.cur);
    } else this.pegs.hide(N);
    // 물 붓기: 토기가 줄을 따라 지나가며 붓는다
    const u = clamp01(this.t / 2.2);
    const on = this.step === 3 && this.open && !this.judged && this.t < 2.4;
    this.pot.visible = this.stream.visible = on;
    if (on) {
      const [a, b] = [hole(this.dir, 0), hole(this.dir, N - 1)];
      const [x, z] = [a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u];
      this.pot.position.set(x + 0.11, TOP + 0.24, z);
      this.pot.rotation.z = 1.15;
      this.stream.position.set(x + 0.03, TOP + 0.11, z);
      this.stream.scale.set(0.011, 0.2, 0.011);
    }
  }
}

export function buildQuarry(f: Frame): Part {
  const lab = new QuarryLab(f);
  lab.mount({ dist: 2.75, h: 1.25, look: 0.45, side: 0.35 });
  return { update: (dt, t) => lab.update(dt, t) };
}
