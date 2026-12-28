// wood-geojung-why 돛과 도르래 — 돛대 꼭대기의 도르래(활차)에 줄을 걸고 아래로 당기면 돛이 위로 오른다. 도르래는 힘의 방향만 바꾼다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, ease, photoStand, type Part } from '../common';
import { GWHY, fill } from '../data';
import { AskRun, DEV, Lab, addRow, blinkOnly, setText, slide, type Frame, type Slide, type Step } from '../kit';
import { X_GWHY as X } from '../labs';
import { Arrows, Beads, C_LOAD, C_ROPE, COL, Rods, box, cylX, cylZ, join, paint, pathAt, pathLen, personG, rodG, slab, type V3 } from '../mech';
import { wheelG } from './crane';

const MAX = 8;
const BX = -0.38;
const r = 0.06;
/** 도르래 가운데(돛대 앞) */
const WX = BX + r;
const WY = 1.34;
const DECK = 0.24;
const Y0 = 0.42;
const Y1 = 1.16;
const HAND: V3 = [0.24, DECK + 0.27, 0];
const KNOT = new THREE.Color(0x6b4a2c);

class SailLab extends Lab {
  private hung = false;
  private pull = 0;
  /** 끝까지 올려 봤나(보통의 물음) */
  private topped = false;
  private h = 0;
  private yard: THREE.Mesh;
  private sail: THREE.Mesh;
  private wheel: THREE.Mesh;
  private rope: Rods;
  private knots: Beads;
  private arrows: Arrows;
  private tag: THREE.Mesh;
  private ropeTag: THREE.Mesh;
  private asks = new AskRun(X.asks);
  private ui: { hang: HTMLButtonElement; pull: Slide } | null = null;

  constructor(f: Frame) {
    super(f, GWHY, X);
    const g: THREE.BufferGeometry[] = [paint(box(1.95, 0.05, 1.1, -0.42, 0.025, 0), COL.water)];
    // 배: 배의 몸(옆에서 본 꼴)과 갑판
    g.push(paint(slab([[-0.62, 0.05], [0.52, 0.05], [0.78, 0.3], [0.74, 0.32], [-0.86, 0.32], [-0.9, 0.3]], 0.03).translate(BX, 0, -0.24), COL.wood), paint(slab([[-0.62, 0.05], [0.52, 0.05], [0.7, DECK], [-0.82, DECK]], 0.46).translate(BX, 0, 0), COL.woodDark), paint(slab([[-0.62, 0.05], [0.52, 0.05], [0.7, DECK - 0.01], [-0.82, DECK - 0.01]], 0.02).translate(BX, 0, 0.24), COL.wood));
    // 돛대와 도르래를 단 팔
    g.push(paint(rodG([BX, DECK, -0.09], [BX, 1.46, -0.09], 0.026, 14), COL.woodLight), paint(cylZ(0.012, 0.13, WX, WY, -0.035, 10), COL.iron), paint(box(0.09, 0.022, 0.03, BX + 0.03, WY, -0.075), COL.iron));
    g.push(...personG(0.4, COL.person, HAND[0] + 0.075, 0).map((q) => q.translate(0, DECK, 0)));
    f.still(join(g));
    this.wheel = f.solid(wheelG(r), WX, WY, 0);
    this.yard = f.solid(paint(cylX(0.018, 0.86, BX, 0, 0, 12), COL.woodDark));
    // 돛(원점 = 가로대, 아래로 1 만큼 늘어진다)
    this.sail = f.solid(paint(slab([[-0.4, 0], [0.4, 0], [0.4, -1], [-0.4, -1]], 0.012).translate(BX, 0, 0), COL.white), 0, 0, 0);
    this.rope = new Rods(40, f.c.M.bar, [0, 0.8, 0], 1.6);
    this.knots = new Beads(40, f.c.M.bar, [0, 0.8, 0], 1.6, 0.012);
    this.arrows = new Arrows(2, f.c.M.rod, [0, 0.8, 0], 1.6, 0.016);
    f.g.add(this.rope.mesh, this.knots.mesh, this.arrows.group);
    const L = X.labels;
    f.label(L.wheel, WX + 0.27, WY + 0.04, 0.03);
    this.ropeTag = f.tags(f.g, [[L.rope, 0, 0, 0.05]]);
    this.tag = f.tags(f.g, [[L.sail, BX - 0.28, 0, 0.04]]);
    photoStand(f.c, f.slot, f.top, { lx: 1.0, lz: -0.2, y: 0.3, width: 0.62 });
    DEV.report[GWHY.id] = () => ({ hung: this.hung, pull: this.pull, topped: this.topped, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const hang = btn(X.hang[0]!, 'hang', () => this.act(() => this.setHung(!this.hung)));
    addRow(b, hang);
    const pull = slide(p, 'pull', { label: X.pull, min: 0, max: MAX, value: 0, format: (v) => fill(X.pullFmt, { 수: v }), ends: X.pullEnds, onInput: (v) => this.act(() => this.setPull(v)) });
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { hang, pull };
  }
  protected reset(): void {
    this.hung = !this.open;
    this.pull = 0;
    this.topped = false;
    this.asks.reset();
  }
  protected closed(): void {
    this.ui = null;
  }
  private setHung(on: boolean): void {
    this.hung = on;
    this.pull = 0;
    this.res?.set('info', on ? X.hung : X.unhung);
  }
  private setPull(v: number): void {
    if (!this.hung) return void (v > 0 && this.res?.set('bad', X.noHang));
    const down = v < this.pull;
    this.pull = v;
    if (down) return void this.res?.set('info', X.easing);
    if (v < MAX) return void this.res?.set('info', v ? X.going : X.hung);
    this.topped = true;
    if (this.easy || this.showing) this.finish(X.ok);
    else this.res?.set('info', X.going);
  }
  private answer(i: number): void {
    const q = this.asks.pick(i);
    if (this.asks.over) this.finish(`${q.why} ${X.okAsk}`);
    else this.res?.set(q.ok ? 'info' : 'bad', q.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    setText(u.hang, X.hang[this.hung ? 1 : 0]!);
    u.pull.set(this.pull);
    blinkOnly([u.hang, u.pull.el], !this.easy || this.showing || this.done ? null : this.hung ? u.pull.el : u.hang);
    this.asks.view(!this.easy && !this.showing && this.topped);
  }
  protected demoSteps(): Step[] {
    const s: Step[] = [[0.6, () => this.setPull(1)], [3.4, () => this.setHung(true)]];
    for (let v = 1; v <= MAX; v++) s.push([5.4 + v * 0.45, () => this.setPull(v)]);
    return s;
  }
  tick(dt: number, t: number): void {
    const goal = this.open ? this.pull / MAX : 0.5 - 0.5 * Math.cos(t * 0.5);
    this.h = ease(this.h, goal, dt, 6);
    const y = Y0 + (Y1 - Y0) * this.h;
    this.yard.position.y = y;
    this.sail.position.y = y;
    this.sail.scale.y = y - DECK - 0.05;
    this.tag.position.y = y - 0.1;
    this.ropeTag.position.set(this.hung ? 0.13 : 0.14, this.hung ? 0.98 : DECK + 0.32, 0);
    this.wheel.rotation.z = -(y - Y0) / r;
    // 줄: 가로대 → 도르래 왼쪽 → 위로 넘어 → 손 → 갑판
    const R = this.rope;
    R.begin();
    this.knots.begin();
    let path: V3[];
    const tail: V3[] = [[HAND[0] + 0.03, DECK + 0.012, 0.09], [HAND[0] + 0.03 - 0.22 * this.h, DECK + 0.012, 0.15]];
    if (this.hung) {
      const [dx, dy] = [HAND[0] - WX, HAND[1] - WY];
      const th = Math.atan2(dy, dx) + Math.acos(r / Math.hypot(dx, dy));
      path = [[BX, y + 0.018, 0]];
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI + ((th - Math.PI) * i) / 10;
        path.push([WX + Math.cos(a) * r, WY + Math.sin(a) * r, 0]);
      }
      path.push(HAND, ...tail);
    } else path = [[BX, y + 0.018, 0], [BX + 0.1, y + 0.03, 0.05], [BX + 0.3, DECK + 0.05, 0.1], HAND, ...tail];
    R.line(path, 0.0085, C_ROPE);
    R.end();
    // 매듭은 가로대에서 잰 길이가 늘 같다 — 돛이 오르면 매듭도 함께 넘어온다
    const L = pathLen(path);
    for (let s = 0.08; s < L; s += 0.12) this.knots.put(pathAt(path, s), KNOT);
    this.knots.end();
    this.arrows.begin();
    if (this.hung) {
      this.arrows.add([HAND[0] - 0.08, HAND[1] + 0.34, 0.05], [HAND[0] - 0.02, HAND[1] + 0.1, 0.05], C_LOAD);
      this.arrows.add([BX - 0.14, y - 0.06, 0.05], [BX - 0.14, y + 0.17, 0.05], C_LOAD);
    }
    this.arrows.end();
  }
}

export function buildSail(f: Frame): Part {
  const lab = new SailLab(f);
  lab.mount({ dist: 2.6, h: 0.95, look: 0.7, notes: ['simple', 'size', '노란 화살표는 줄을 당기는 쪽과 돛이 가는 쪽이에요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
