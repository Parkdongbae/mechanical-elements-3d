// stone-pit-house 움집은 어떤 집일까 — 두 지방의 집터(앞쪽을 잘라 낸 움집 둘)를 알맞은 깊이로 판다. 깊이는 값 표의 약 1 m · 50 cm 안팎.

import * as THREE from 'three';
import { btn, ease, photoStand, type Part } from '../common';
import { PIT } from '../data';
import { DEV, Lab, picks, type Frame, type Hint, type Picks, type Step } from '../kit';
import { X_PIT as X } from '../labs';
import { join } from '../mech';
import { DEEP, H, hutGeo } from './hut';

const S = 0.205;
/** 두 집의 가운데 x, 땅 높이(받침에서) */
const AT = [-0.86, 0.82];
const Y = (DEEP + 0.35) * S;
const Z = 0.3;
/** 고를 수 있는 깊이(m) */
const DEPTH = [0.5, 1.0];
/** 지방마다 알맞은 깊이 번호 */
const RIGHT = [1, 0];

class PitLab extends Lab {
  private site = -1;
  private depth = -1;
  private dug = [false, false];
  private now = [DEPTH[1]!, DEPTH[0]!];
  private want = [DEPTH[1]!, DEPTH[0]!];
  private fills: THREE.Mesh[] = [];
  private fires: THREE.Mesh[] = [];
  private tags: THREE.Mesh[] = [];
  private roofs: THREE.Mesh[] = [];
  private ui: { site: Picks; depth: Picks; dig: HTMLButtonElement } | null = null;

  constructor(f: Frame) {
    super(f, PIT, X);
    AT.forEach((x, i) => {
      const g = hutGeo(S);
      f.still(g.ground.translate(x, Y, Z));
      g.door.dispose();
      // 집은 알맞은 깊이로 판 다음에 선다
      this.roofs.push(f.solid(join([g.posts, g.ridge, g.rafters, g.short, g.laths, g.thatch]), x, Y, Z));
      this.fills.push(f.solid(g.fill, x, Y - DEEP * S, Z));
      this.fires.push(f.solid(g.hearth, x, Y, Z));
      const L = X.labels;
      const z = Z + 0.05;
      const names: [string, number, number, number][] = i
        ? [[L.rafter, x + 0.02, Y + 0.3, z], [L.thatch, x + 0.5, Y + 0.28, z], [L.floor, x, Y - DEPTH[0]! * S - 0.06, z]]
        : [[L.post, x - 0.31, Y + 0.14, z], [L.ridge, x + 0.02, Y + H * S - 0.03, z], [L.hearth, x, Y - DEPTH[1]! * S + 0.13, z]];
      this.tags.push(f.tags(f.g, [[L.deep[i]!, x + 0.44, Y - DEPTH[1 - i]! * S * 0.5, z], ...names], 0.045));
      f.label(L.site[i]!, x, Y + H * S + 0.16, Z);
    });
    photoStand(f.c, f.slot, f.top, { lx: 0, lz: -0.55, y: 1.12, width: 0.62 });
    DEV.report[PIT.id] = () => ({ site: this.site, depth: this.depth, dug: this.dug, now: this.now });
  }
  protected build(b: HTMLElement): void {
    this.ui = {
      site: picks(b, 'site', X.sites, (i) => this.act(() => { if (i !== this.site) (this.site = i), (this.depth = -1), this.res?.set('', ''); }), X.siteHead),
      depth: picks(b, 'depth', X.depths, (i) => this.act(() => { if (i !== this.depth) (this.depth = i), this.res?.set('', ''); }), X.depthHead),
      dig: btn(X.dig, 'dig', () => this.act(() => this.dig()), 'mk-btn mk-btn-primary')
    };
    b.appendChild(this.ui.dig);
  }
  protected reset(): void {
    this.site = this.depth = -1;
    this.dug = [false, false];
    // 창이 닫혀 있으면 다 판 모습을 보인다
    this.want = this.open ? [0, 0] : [DEPTH[1]!, DEPTH[0]!];
  }
  protected closed(): void {
    this.ui = null;
  }
  private dig(): void {
    if (this.site < 0 || this.depth < 0) return this.info(this.site < 0 ? X.tips[0]! : `${X.sites[this.site]!}이에요. ${X.depthHead}를 골라요.`);
    this.want[this.site] = DEPTH[this.depth]!;
    if (this.depth !== RIGHT[this.site]) {
      this.dug[this.site] = false;
      return this.bad(X.bad[this.site]!);
    }
    this.dug[this.site] = true;
    if (this.dug.every(Boolean)) this.complete(X.ok);
    else this.info(X.good[this.site]!);
  }
  protected sync(): void {
    const u = this.ui!;
    u.site.set(this.site);
    u.depth.set(this.depth);
    u.site.buttons.forEach((q, i) => q.classList.toggle('done', this.dug[i]!));
    u.dig.disabled = this.site < 0 || this.depth < 0;
  }
  protected hint(): Hint | null {
    const u = this.ui!;
    const i = this.dug[0] ? 1 : 0;
    if (this.site !== i) return [X.tips[i * 2]!, u.site.buttons[i]];
    return [X.tips[i * 2 + 1]!, this.depth === RIGHT[i] ? u.dig : u.depth.buttons[RIGHT[i]!]];
  }
  protected demoSteps(): Step[] {
    return [
      [0.8, () => (this.site = 0)],
      [2.0, () => (this.depth = 1)],
      [3.0, () => this.dig()],
      [6.2, () => ((this.site = 1), (this.depth = -1))],
      [7.4, () => (this.depth = 0)],
      [8.4, () => this.dig()]
    ];
  }
  tick(dt: number): void {
    this.fills.forEach((m, i) => {
      this.now[i] = ease(this.now[i]!, this.want[i]!, dt, 2.6);
      const d = dt ? this.now[i]! : (this.now[i] = this.want[i]!);
      m.scale.y = Math.max(0.001, DEEP - d);
      this.fires[i]!.position.y = Y - d * S;
      this.fires[i]!.visible = d > 0.35;
      const up = !this.open || (this.dug[i]! && Math.abs(d - this.want[i]!) < 0.04);
      this.tags[i]!.visible = this.roofs[i]!.visible = up;
    });
  }
}

export function buildHouse(f: Frame): Part {
  const lab = new PitLab(f);
  lab.mount({ dist: 3.9, h: 1.15, look: 0.42 });
  return { update: (dt, t) => lab.update(dt, t) };
}
