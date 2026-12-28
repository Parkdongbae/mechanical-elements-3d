// stone-brick 흙벽돌 말리기 — 흙·짚·철을 골라 틀에 눌러 말린다. 앞쪽을 잘라 낸 큰 벽돌에서 겉과 속이 마르는 빠르기(색)와 줄어듦, 금을 본다.

import * as THREE from 'three';
import { noteEl } from '../../../../shared/note';
import { btn, clamp01, ease, photoStand, smooth, type Part } from '../common';
import { BRICK } from '../data';
import { DEV, Lab, bar, picks, type Bar, type Frame, type Hint, type Picks, type Step } from '../kit';
import { X_BRICK as X } from '../labs';
import { COL, ball, box, join, paint, rock, rodG, slab, type V2 } from '../mech';

/** 벽돌 크기(모형) */
const [W, HT, D] = [0.86, 0.36, 0.42];
const Y0 = 0.09;
const RIM = 0.075;
const WET = new THREE.Color(COL.clay);
const DRY = new THREE.Color(COL.clayDry);

class BrickLab extends Lab {
  private pick = [-1, -1, -1];
  /** 0 고르는 중 · 1 틀에 누르는 중 · 2 말리는 중 · 3 다 됨 */
  private stage = 0;
  private t = 0;
  private skin = 1;
  private core = 1;
  private block = new THREE.Group();
  private shellM: THREE.MeshStandardMaterial;
  private heartM: THREE.MeshStandardMaterial;
  private straw: THREE.Mesh;
  private grit: THREE.Mesh;
  private crack: THREE.Mesh;
  private crumbs: THREE.Mesh;
  private mold: THREE.Mesh;
  private sun: THREE.Mesh;
  private ui: { soil: Picks; straw: Picks; season: Picks; go: HTMLButtonElement; bars: Bar[] } | null = null;

  constructor(f: Frame) {
    super(f, BRICK, X);
    const g = f.g;
    // 말리는 자리: 판 위에 다 마른 작은 벽돌들
    const still: THREE.BufferGeometry[] = [paint(box(3.0, 0.05, 1.1, 0, 0.025, 0), COL.sand), paint(box(1.3, 0.04, 0.66, 0, 0.07, 0.1), COL.woodDark)];
    for (let i = 0; i < 6; i++) still.push(paint(rock(0.27, 0.12, 0.13, 31 + i, 0.04).translate(-1.22 + (i % 2) * 0.33, 0.11, -0.3 + Math.floor(i / 2) * 0.27), i % 2 ? COL.clayDry : 0xbf8f60));
    f.still(join(still));
    this.block.position.set(0, Y0, 0.1);
    g.add(this.block);
    this.shellM = f.c.P.get('st:brickShell', () => new THREE.MeshStandardMaterial({ color: COL.clay, roughness: 0.9 }));
    this.heartM = f.c.P.get('st:brickHeart', () => new THREE.MeshStandardMaterial({ color: COL.clay, roughness: 0.9 }));
    const mk = (geo: THREE.BufferGeometry, m: THREE.Material, z = 0): THREE.Mesh => {
      const q = new THREE.Mesh(geo, m);
      q.position.z = z;
      this.block.add(q);
      return q;
    };
    mk(new THREE.BoxGeometry(W, HT, D).translate(0, HT / 2, 0), this.shellM);
    // 잘라 낸 앞면에서 보이는 속
    mk(new THREE.BoxGeometry(W - RIM * 2, HT - RIM * 2, 0.01).translate(0, HT / 2, 0), this.heartM, D / 2);
    const front = D / 2 + 0.004;
    const st: THREE.BufferGeometry[] = [];
    const gr: THREE.BufferGeometry[] = [];
    const rnd = (i: number, k: number): number => {
      const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5;
      return v - Math.floor(v);
    };
    for (let i = 0; i < 26; i++) {
      const [x, y, a] = [(rnd(i, 1) - 0.5) * (W - 0.12), 0.04 + rnd(i, 2) * (HT - 0.08), (rnd(i, 3) - 0.5) * 1.6];
      const l = 0.03 + rnd(i, 4) * 0.025;
      st.push(paint(rodG([x - Math.cos(a) * l, y - Math.sin(a) * l * 0.6, front], [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.6, front + 0.012], 0.006, 6), COL.straw));
      gr.push(paint(ball(0.014 + rnd(i, 5) * 0.014, (rnd(i, 6) - 0.5) * (W - 0.1), 0.04 + rnd(i, 7) * (HT - 0.08), front - 0.006, 8), i % 2 ? COL.stone : COL.stoneDark));
    }
    this.straw = mk(join(st), f.c.M.vc);
    this.grit = mk(join(gr), f.c.M.vc);
    const zig = (x: number, y0: number, y1: number, w: number): THREE.BufferGeometry => {
      const up: V2[] = [];
      const dn: V2[] = [];
      for (let i = 0; i <= 5; i++) {
        const u = i / 5;
        const cx = x + (i % 2 ? 0.018 : -0.012);
        const hw = (w * (1 - u) + 0.002) / 2;
        up.push([cx - hw, y0 + (y1 - y0) * u]);
        dn.unshift([cx + hw, y0 + (y1 - y0) * u]);
      }
      return paint(slab([...up, ...dn], front + 0.004, front + 0.01), 0x4a2f1f);
    };
    this.crack = mk(join([zig(-0.24, HT, 0.13, 0.026), zig(0.06, HT, 0.18, 0.02), zig(0.3, HT, 0.1, 0.024), zig(-0.08, 0, 0.17, 0.02)]), f.c.M.vc);
    this.crumbs = f.solid(join(Array.from({ length: 16 }, (_, i) => paint(rock(0.05, 0.035, 0.045, 60 + i, 0.2).translate((i % 2 ? 1 : -1) * (0.47 + rnd(i, 8) * 0.12), 0.11, 0.28 - rnd(i, 9) * 0.36), COL.clayDry))));
    // 벽돌 틀(위로 들어 뺀다)
    const e = 0.035;
    this.mold = f.solid(
      join([
        paint(box(W + e * 2, HT * 0.9, e, 0, HT * 0.45, D / 2 + e / 2), COL.wood),
        paint(box(W + e * 2, HT * 0.9, e, 0, HT * 0.45, -D / 2 - e / 2), COL.wood),
        ...[-1, 1].flatMap((s) => [paint(box(e, HT * 0.9, D, s * (W / 2 + e / 2), HT * 0.45, 0), COL.woodDark), paint(box(0.16, 0.05, 0.05, s * (W / 2 + 0.1), HT * 0.7, 0), COL.woodDark)])
      ]),
      0,
      Y0,
      0.1
    );
    this.sun = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16), f.c.P.get('st:sun', () => new THREE.MeshBasicMaterial({ color: 0xffcf4a, toneMapped: false })));
    this.sun.position.set(0.98, 1.0, -0.2);
    g.add(this.sun);
    f.still(paint(rodG([0.98, 0, -0.24], [0.98, 0.95, -0.24], 0.012), COL.woodDark));
    f.label(X.labels.sun, 0.98, 1.2, -0.2);
    f.label(X.labels.brick, 0, 0.05, 0.62);
    f.label(X.labels.board, -1.05, 0.34, -0.2);
    f.label(X.labels.mold, 1.12, 0.28, 0.2);
    // 옆에 세워 둔 빈 틀
    f.still(join([paint(box(0.42, 0.13, 0.025, 1.12, 0.115, 0.17), COL.wood), paint(box(0.42, 0.13, 0.025, 1.12, 0.115, -0.05), COL.wood), ...[-1, 1].map((s) => paint(box(0.025, 0.13, 0.2, 1.12 + s * 0.2, 0.115, 0.06), COL.woodDark))]));
    photoStand(f.c, f.slot, f.top, { lx: -0.45, lz: -0.48, y: 0.92, width: 0.66 });
    DEV.report[BRICK.id] = () => ({ pick: this.pick, stage: this.stage, skin: this.skin, core: this.core });
  }
  protected build(b: HTMLElement): void {
    const set = (k: number) => (i: number) =>
      this.act(() => {
        if (this.stage === 1 || this.stage === 2) return this.info(X.busy);
        // 이미 고른 것을 다시 누르면 그대로 둔다(까닭 글과 마른 벽돌이 사라지지 않게)
        if (this.pick[k] === i) return;
        this.pick[k] = i;
        this.stage = 0;
        this.res?.set('', '');
      });
    this.ui = {
      soil: picks(b, 'soil', X.soil, set(0), X.soilHead),
      straw: picks(b, 'straw', X.straw, set(1), X.strawHead),
      season: picks(b, 'season', X.season, set(2), X.seasonHead),
      go: btn(X.go, 'go', () => this.act(() => this.go()), 'mk-btn mk-btn-primary'),
      bars: []
    };
    b.appendChild(this.ui.go);
    this.ui.bars = X.bars.map((t) => bar(b, t));
    b.appendChild(noteEl('exp'));
  }
  protected reset(): void {
    this.pick = this.open ? [-1, -1, -1] : [1, 0, 1];
    this.stage = this.open ? 0 : 3;
    this.t = 0;
    this.skin = this.core = 1;
  }
  protected closed(): void {
    this.ui = null;
  }
  private go(): void {
    if (this.stage === 1 || this.stage === 2) return this.info(X.busy);
    if (this.pick.some((v) => v < 0)) return this.info(X.need);
    this.stage = 1;
    this.t = 0;
    this.skin = this.core = 0;
    this.info(X.drying);
  }
  private judge(): void {
    const why = [this.pick[0] === 0 && X.sandy, this.pick[1] === 1 && X.noStraw, this.pick[2] === 0 && X.summer].filter(Boolean);
    if (why.length) this.bad(`${why.join(' ')} ${X.retry}`);
    else this.complete(X.ok);
  }
  protected sync(): void {
    const u = this.ui!;
    u.soil.set(this.pick[0]!);
    u.straw.set(this.pick[1]!);
    u.season.set(this.pick[2]!);
    u.go.disabled = this.pick.some((v) => v < 0) && !this.showing;
  }
  protected hint(): Hint | null {
    const u = this.ui!;
    if (this.stage === 1 || this.stage === 2) return null;
    if (this.pick[0] !== 1) return [X.tips[0]!, u.soil.buttons[1]];
    if (this.pick[1] !== 0) return [X.tips[1]!, u.straw.buttons[0]];
    if (this.pick[2] !== 1) return [X.tips[2]!, u.season.buttons[1]];
    return [X.tips[3]!, u.go];
  }
  protected demoSteps(): Step[] {
    return [
      [0.6, () => (this.pick = [1, 0, 0])],
      [1.8, () => this.go()],
      [10.0, () => ((this.pick = [1, 0, 1]), (this.stage = 0), this.res?.set('', ''))],
      [11.4, () => this.go()]
    ];
  }
  tick(dt: number): void {
    this.t += dt;
    const hot = this.pick[2] === 0;
    if (this.stage === 1 && this.t > 1.8) {
      this.stage = 2;
      this.t = 0;
    } else if (this.stage === 2) {
      // 땡볕: 겉은 빨리, 속은 더디게. 봄·가을: 겉과 속이 함께
      this.skin = clamp01(this.t / (hot ? 1.4 : 3.6));
      this.core = clamp01(this.t / (hot ? 12 : 4));
      if (this.t > 4.2) {
        this.stage = 3;
        this.judge();
        this.refresh();
      }
    } else if (this.stage === 0) {
      this.skin = ease(this.skin, 0, dt, 6);
      this.core = ease(this.core, 0, dt, 6);
    }
    this.shellM.color.copy(WET).lerp(DRY, this.skin);
    this.heartM.color.copy(WET).lerp(DRY, this.core);
    const s = 1 - 0.05 * this.skin;
    this.block.scale.set(s, s, s);
    this.straw.visible = this.pick[1] !== 1;
    this.grit.visible = this.pick[0] === 0;
    const open = this.stage >= 2 ? this.skin - this.core : 0;
    this.crack.visible = open > 0.35;
    this.crumbs.visible = this.stage === 3 && (this.pick[1] === 1 || this.pick[0] === 0);
    // 틀은 눌러 담은 뒤 위로 빠져 사라진다
    const up = this.stage === 1 ? smooth(0.9, 1.8, this.t) : 0;
    this.mold.visible = this.stage === 0 || (this.stage === 1 && up < 1);
    this.mold.position.y = Y0 + up * 0.5;
    this.sun.scale.setScalar(ease(this.sun.scale.x, hot ? 1.5 : 1, dt, 4));
    this.ui?.bars[0]!.set(this.skin, `${Math.round(this.skin * 10) * 10}%`, 'rgba(214,160,90,.85)');
    this.ui?.bars[1]!.set(this.core, `${Math.round(this.core * 10) * 10}%`, 'rgba(176,114,74,.85)');
  }
}

export function buildBrick(f: Frame): Part {
  const lab = new BrickLab(f);
  lab.mount({ dist: 3.0, h: 0.9, look: 0.42 });
  return { update: (dt, t) => lab.update(dt, t) };
}
