// city-water-why 물을 깨끗하게 만들어 보내요 — 강 → 정수장 → 정수지 → 펌프 → 배수지 → 집. 세 곳을 고르고 물을 보내 어디까지 닿는지 본다.
// 배수지가 낮으면 집의 세로 관에서 물이 배수지 높이까지만 오른다(force.ts waterReaches).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, el, photoStand, type Part } from '../common';
import { WATER } from '../data';
import { waterReaches } from '../force';
import { DEV, Lab, blinkOnly, picks, setText, show, type Frame, type Picks, type Step } from '../kit';
import { X_WATER as X } from '../labs';
import { Beads, COL, box, cylX, cylY, houseG, join, paint, pathLen, pipeG, slab, type V3 } from '../mech';

const Z = 0.42;
const Y = 0.075;
const TAP = 0.5;
const HIGH = 0.78;
const LOW = 0.16;
const RISE = 1.32;
const RAW = new THREE.Color(COL.raw);
const CLEAN = new THREE.Color(0x7ff0e2);
const TO_PLANT: V3[] = [[-1.45, Y, Z], [-0.95, Y, Z], [-0.95, 0.2, 0.2]];
const TO_PUMP: V3[] = [[-0.95, 0.2, 0.2], [-0.72, Y, Z], [-0.12, Y, Z]];
const UP: V3[] = [[-0.12, Y, Z], [0.14, Y, Z], [0.42, HIGH + 0.02, 0.2]];
const DOWN: V3[] = [[0.42, HIGH + 0.02, 0.2], [0.72, 0.62, Z], [0.98, Y, Z], [RISE, Y, Z]];
const ALONG: V3[] = [[-0.12, Y, Z], [0.98, Y, Z], [RISE, Y, Z]];
const DIRECT: V3[] = [[-1.45, Y, 0.62], [RISE, Y, 0.62], [RISE, Y, Z]];

class WaterLab extends Lab {
  private pick: number[] = [];
  /** 0 가만히 · 1 흐르는 중 · 2 다 갔음 */
  private phase = 0;
  private t = 0;
  private beads: Beads;
  private hi: THREE.Group;
  private lo: THREE.Group;
  private pipes: THREE.Mesh[];
  private direct: THREE.Mesh;
  private ui: { tip: HTMLElement; picks: Picks[]; run: HTMLButtonElement } | null = null;

  constructor(f: Frame) {
    super(f, WATER, X);
    const g: THREE.BufferGeometry[] = [paint(box(3.7, 0.04, 1.4, 0, 0.02, 0), COL.grass)];
    // 강과 댐
    g.push(paint(box(0.42, 0.012, 1.4, -1.64, 0.045, 0), COL.raw), paint(slab([[-1.45, 0.04], [-1.38, 0.04], [-1.42, 0.34], [-1.45, 0.34]], 0.7, -0.25), COL.concrete), paint(box(0.4, 0.24, 0.66, -1.65, 0.16, -0.26), COL.raw));
    // 정수장(뚜껑 없는 못 둘과 건물)
    g.push(paint(box(0.5, 0.1, 0.42, -0.95, 0.09, 0.02), COL.concrete), paint(box(0.2, 0.012, 0.34, -1.07, 0.142, 0.02), 0x7fae8a), paint(box(0.2, 0.012, 0.34, -0.83, 0.142, 0.02), COL.clean), paint(box(0.4, 0.24, 0.24, -0.95, 0.16, -0.4), COL.plaster), paint(box(0.44, 0.03, 0.28, -0.95, 0.295, -0.4), COL.roof));
    // 정수지(반쯤 묻힌 통)와 펌프집
    g.push(paint(box(0.32, 0.12, 0.3, -0.45, 0.1, 0.05), COL.concrete), paint(box(0.26, 0.012, 0.24, -0.45, 0.162, 0.05), COL.clean));
    g.push(paint(cylX(0.055, 0.16, -0.12, 0.11, Z, 16), 0x4d8a7e), paint(box(0.2, 0.04, 0.14, -0.12, 0.06, Z), COL.iron));
    // 언덕(앞면이 비탈인 도톰한 땅)
    g.push(paint(slab([[0.0, 0.04], [0.98, 0.04], [0.66, HIGH - 0.06], [0.24, HIGH - 0.06]], 0.8, -0.1), 0x8fb27a), paint(slab([[0.0, 0.04], [0.98, 0.04], [0.8, 0.44], [0.12, 0.34]], 0.86, -0.1), COL.soil));
    // 집(두 층)과 세로 관, 수도꼭지
    g.push(...houseG(1.55, 0.04, 0, 0.5, 0.6, 0.6), ...pipeG([[RISE, Y, Z], [RISE, TAP, Z], [RISE + 0.06, TAP, Z]], 0.018, COL.steel), paint(box(0.05, 0.03, 0.14, RISE + 0.06, TAP - 0.01, 0.36), COL.steel));
    f.still(join(g));
    // 늘 있는 관: 강 → 정수장 → 정수지 → 펌프
    f.still(join([...pipeG([[-0.72, Y - 0.02, Z], [-0.12, Y - 0.02, Z]], 0.024, COL.clean)]));
    const routeIn = f.solid(join(pipeG([[-1.45, Y - 0.02, Z], [-0.95, Y - 0.02, Z]], 0.024, COL.raw)));
    this.direct = f.solid(join(pipeG([[-1.45, Y - 0.02, 0.62], [RISE, Y - 0.02, 0.62], [RISE, Y - 0.02, Z]], 0.024, COL.raw)));
    const tank = (y: number, x: number, z: number): THREE.BufferGeometry[] => [paint(cylY(0.16, 0.2, x, y + 0.1 - 0.06, z, 28), COL.concrete), paint(cylY(0.14, 0.012, x, y + 0.146, z, 28), COL.clean)];
    this.hi = new THREE.Group();
    this.hi.add(new THREE.Mesh(join([...tank(HIGH, 0.45, -0.05), ...pipeG([[-0.12, Y - 0.02, Z], [0.14, Y - 0.02, Z], [0.42, HIGH, 0.2], [0.44, HIGH, 0.0]], 0.022, COL.clean)]), f.c.M.vc));
    this.lo = new THREE.Group();
    this.lo.add(new THREE.Mesh(join([...tank(0.1, 1.12, 0.12), ...pipeG([[-0.12, Y - 0.02, Z], [0.98, Y - 0.02, Z]], 0.022, COL.clean)]), f.c.M.vc));
    f.g.add(this.hi, this.lo);
    f.tags(this.hi, [[X.labels.high, 0.45, HIGH + 0.27, 0.1]]);
    f.tags(this.lo, [[X.labels.low, 1.0, 0.36, 0.3]]);
    // 집으로 잇는 관: [배수지 높낮이][하수관·수도관]
    const leg = (r: number, col: number, high: boolean): THREE.Mesh =>
      f.solid(join(high ? pipeG([[0.44, HIGH, 0.0], [0.72, 0.6, Z], [0.98, Y - 0.02, Z], [RISE, Y - 0.02, Z]], r, col) : pipeG([[0.98, Y - 0.02, Z], [RISE, Y - 0.02, Z]], r, col)));
    this.pipes = [leg(0.04, COL.sewage, true), leg(0.022, COL.clean, true), leg(0.04, COL.sewage, false), leg(0.022, COL.clean, false)];
    this.routeIn = routeIn;
    this.beads = new Beads(150, f.c.M.rod, [0, 0.4, 0.3], 2.2, 0.02);
    f.g.add(this.beads.mesh);
    const L = X.labels;
    for (const [s, x, y, z] of [[L.river, -1.62, 0.44, 0.1], [L.plant, -0.95, 0.42, -0.2], [L.clear, -0.45, 0.27, 0.2], [L.pump, -0.12, 0.27, Z], [L.house, 1.6, 1.02, 0.1], [L.tap, 1.5, 0.6, 0.45]] as const) f.label(s, x, y, z);
    photoStand(f.c, f.slot, f.top, { lx: -0.75, lz: -0.66, y: 1.28, width: 0.86 });
    DEV.report[WATER.id] = () => ({ pick: this.pick, phase: this.phase, done: this.done, res: this.res?.kind() });
  }
  private routeIn: THREE.Mesh;

  protected build(b: HTMLElement, _p: ExpPanel): void {
    const tip = el('p', 'cty-tip');
    b.appendChild(tip);
    const list = X.opts.map((o, i) => picks(b, `q${i}-`, o, -1, (v) => this.act(() => this.choose(i, v)), X.heads[i]!));
    const run = btn(X.run, 'run', () => this.act(() => this.go()), 'mk-btn mk-btn-primary');
    b.appendChild(run);
    this.ui = { tip, picks: list, run };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.pick = this.open ? [-1, -1, -1] : [...X.ok];
    this.phase = this.open ? 0 : 2;
    this.t = this.open ? 0 : 99;
  }
  private choose(i: number, v: number): void {
    this.pick[i] = v;
    this.phase = 0;
    this.res?.set('info', `${X.chose} 「${X.opts[i]![v]!}」`);
  }
  private go(): void {
    if (this.pick.includes(-1)) return void this.res?.set('info', X.pick);
    this.phase = 1;
    this.t = 0;
    this.res?.set('info', X.flowing);
  }
  /** 물이 가는 길과 그 색(차례대로) */
  private legs(): { p: V3[]; c: THREE.Color }[] {
    const [route, place] = this.pick;
    if (route === 0) return [{ p: DIRECT, c: RAW }, { p: [[RISE, Y, Z], [RISE, TAP, Z]], c: RAW }];
    const tank = place === 0 ? HIGH + 0.08 : LOW;
    const col = waterReaches(tank, TAP) ? TAP : tank;
    return [{ p: TO_PLANT, c: RAW }, { p: TO_PUMP, c: CLEAN }, ...(place === 0 ? [{ p: UP, c: CLEAN }, { p: DOWN, c: CLEAN }] : [{ p: ALONG, c: CLEAN }]), { p: [[RISE, Y, Z], [RISE, col, Z]], c: this.pick[2] === 0 ? new THREE.Color(COL.sewage) : CLEAN }];
  }
  private arrive(): void {
    this.phase = 2;
    const bad = this.pick.findIndex((v, i) => v !== X.ok[i]);
    if (bad < 0) this.finish(X.done);
    else this.res?.set('bad', X.bad[bad]!);
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.picks.forEach((q, i) => q.set(this.pick[i]!));
    const next = this.pick.indexOf(-1);
    const hint = this.easy && !this.showing && !this.done;
    show(u.tip, hint);
    setText(u.tip, X.tips[next < 0 ? 3 : next]!);
    blinkOnly([u.run], hint && next < 0 && this.phase === 0 ? u.run : null);
  }
  protected demoSteps(): Step[] {
    // 낮은 곳에 두면 닿지 않고, 언덕 위에 두면 닿는다
    return [
      [0.6, () => this.choose(0, 1)],
      [1.8, () => this.choose(2, 1)],
      [3.0, () => this.choose(1, 1)],
      [4.2, () => this.go()],
      [13.5, () => this.choose(1, 0)],
      [15.0, () => this.go()]
    ];
  }
  tick(dt: number, t: number): void {
    const [route, place, pipe] = this.pick;
    this.routeIn.visible = route !== 0;
    this.direct.visible = route === 0;
    this.hi.visible = place === 0 && route !== 0;
    this.lo.visible = place === 1 && route !== 0;
    this.pipes.forEach((m, i) => (m.visible = route !== 0 && place === (i < 2 ? 0 : 1) && pipe === i % 2));
    this.beads.begin();
    if (this.phase > 0) {
      this.t += dt;
      let left = this.t * 0.72;
      const legs = this.legs();
      for (const l of legs) {
        if (left <= 0) break;
        this.beads.flow(l.p, t, 0.1, 0.34, l.c, left);
        left -= pathLen(l.p);
      }
      if (this.phase === 1 && left > 0.2) this.arrive();
    }
    this.beads.end();
  }
}

export function buildWater(f: Frame): Part {
  const lab = new WaterLab(f);
  lab.mount({ dist: 4.15, h: 1.4, look: 0.55, notes: ['simple', 'size', '물 색은 맑은 정도를 나타낸 그림 표현이에요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
