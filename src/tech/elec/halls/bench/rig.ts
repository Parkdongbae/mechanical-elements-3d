// 회로 틀 — 부품을 자리에 놓고 단자를 이으면 net.ts 로 셈해 불빛·숫자·빛 알갱이를 매 프레임 맞춘다. 전시대와 ★ 이 모두 이것을 쓴다.
//   const r = new Rig(c, host, { pool, frame, cap });  r.cells('bat', 2, x, z); r.knife('sw', x, z); r.res('res', x, z, 100); r.led('led', x, z);
//   r.setWires([{ a: 'bat.b', b: 'sw.a', path: […] }, { a: 'sw.b', b: 'res.a' }]);   // path 가 없으면 활처럼 뜬 점퍼선
//   매 프레임 r.update(dt). 단자 이름은 「부품.a」「부품.b」(전지는 a = −, b = +, 발광 다이오드는 a = 긴 다리).
// 알갱이: 가지마다 전류의 방향으로, 빠르기는 전류의 크기만큼. 같은 전류가 흐르는 가지끼리는 걸음이 같아 이음매에서 끊겨 보이지 않는다.
//   전류가 0 인 가지에는 그 프레임부터 하나도 없다.
// plan(): 지금 이어진 그대로를 회로 기호로 그린다(자리도 모형과 같다).

import * as THREE from 'three';
import { type BeadPool, type Ctx, type P3, type Readout, cylG, mergeGeos, wireG } from './common';
import { type Bits, type Host, CELL_L, Bulb, KNIFE_H, Knife, Led, RES_PATH, WY, arc, digitalMeter, fixed, fixedCells, moved, resistorParts } from './gear';
import { type El, type Sol, I_LED, solve } from './net';
import { HOT, INK, type SymItem, arrowHead, dot, line, symAt } from './sym';

export interface Wire {
  a: string;
  b: string;
  /** 지나는 점들(양 끝 포함). 없으면 활처럼 뜬 점퍼선 */
  path?: P3[];
  lift?: number;
}

interface Item {
  el: El;
  pts: THREE.Vector3[];
  acc: number[];
  len: number;
  sym?: SymItem;
  wire?: Wire;
  phase: number;
}

const lay = (path: P3[]): Pick<Item, 'pts' | 'acc' | 'len'> => {
  const pts = path.map((p) => new THREE.Vector3(...p));
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1]! + pts[i]!.distanceTo(pts[i - 1]!));
  return { pts, acc, len: acc[acc.length - 1]! };
};

export interface RigOpts {
  pool: BeadPool;
  /** 알갱이 묶음의 좌표로 옮기는 행렬(없으면 그대로) */
  frame?: THREE.Matrix4 | null;
  /** 알갱이 수 한도 */
  cap: number;
  /** 알갱이 반지름 · 사이 */
  r?: number;
  gap?: number;
  /** 이 전류(A)일 때 빠르기 speed(m/s) */
  iRef?: number;
  speed?: number;
  /** 바닥판 두께 */
  y?: number;
}

export class Rig {
  readonly terms: Record<string, P3> = {};
  readonly knives: Record<string, Knife> = {};
  readonly leds: Record<string, Led> = {};
  readonly bulbs: Record<string, Bulb> = {};
  sol: Sol = { i: {}, v: {}, fault: '' };
  /** 이번 프레임에 보인 알갱이 수 */
  shown = 0;
  /** 알갱이 한도에 닿았는가 */
  full = false;
  /** 회로가 바뀐 횟수(그림판을 다시 그릴 때) */
  version = 0;
  wires: Wire[] = [];
  readonly y: number;
  private items: Item[] = [];
  private links: Item[] = [];
  private mesh: THREE.Mesh;
  private dirty = true;
  private seen = '';
  private at: number;
  private p = new THREE.Vector3();
  private o: Required<RigOpts>;
  constructor(
    private c: Ctx,
    private h: Host,
    o: RigOpts
  ) {
    this.o = { frame: null, r: 0.0145, gap: 0.075, iRef: 0.01, speed: 0.2, y: 0.02, ...o };
    this.y = this.o.y;
    this.at = o.pool.take(o.cap);
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), c.M.wire);
    this.mesh.visible = false;
    h.dyn.add(this.mesh);
  }

  // ───────── 부품 ─────────

  node(name: string, p: P3): void {
    this.terms[name] = p;
  }
  /** 부품 하나를 회로에 넣는다. path 는 a → b */
  add(el: El, path: P3[], sym?: SymItem): void {
    this.terms[el.a] ??= path[0]!;
    this.terms[el.b] ??= path[path.length - 1]!;
    this.items.push({ el, ...lay(path), sym, phase: 0 });
    this.dirty = true;
  }
  /** 넣은 가지를 모두 뺀다(브레드보드처럼 자리가 바뀌는 판에서 다시 넣을 때. 모형은 부르는 쪽이 짓는다) */
  empty(): void {
    this.items = [];
    this.dirty = true;
  }
  /** 건전지 n 개(+ 가 오른쪽). 단자는 x ± (n·0.12 + 0.09) */
  cells(id: string, n: number, x: number, z: number, name = '', v = n * 1.5): void {
    const { y } = this;
    const L = (n * CELL_L) / 2;
    const H = L + 0.09;
    fixedCells(this.c, this.h.put, n, x, z, 0.09 + y);
    this.h.put(mergeGeos([-1, 1].map((d) => cylG(0.018, 0.022, WY + 0.012, x + d * H, y, z, 12))), this.c.M.brass);
    this.h.put(mergeGeos([-1, 1].map((d) => wireG([[x + d * H, WY + y, z], [x + d * L, 0.09 + y, z]], 0.009))), this.c.M.lead);
    this.add(
      { id, k: 'bat', a: `${id}.a`, b: `${id}.b`, v },
      [[x - H, WY + y, z], [x - L, 0.09 + y, z], [x - L + 0.02, 0.147 + y, z], [x + L - 0.02, 0.147 + y, z], [x + L, 0.09 + y, z], [x + H, WY + y, z]],
      { k: 'battery', n, name }
    );
  }
  knife(id: string, x: number, z: number, name = ''): Knife {
    const k = new Knife(this.c, this.h, x, z, this.y);
    this.knives[id] = k;
    const yy = this.y + 0.055;
    this.add({ id, k: 'link', a: `${id}.a`, b: `${id}.b`, off: true }, [[x - KNIFE_H, yy, z], [x - KNIFE_H, 0.08 + this.y, z], [x + KNIFE_H, 0.08 + this.y, z], [x + KNIFE_H, yy, z]], { k: 'swOpen', name });
    return k;
  }
  /** 조각들로 된 두 단자 부품 */
  piece(el: El, bits: Bits, path: P3[], x: number, z: number, o: { rot?: number; k?: number; sym?: SymItem } = {}): void {
    fixed(this.h.put, bits, x, this.y, z, o.k ?? 1, o.rot ?? 0);
    this.add(el, moved(path, x, z, o.rot ?? 0, this.y, o.k ?? 1), o.sym);
  }
  res(id: string, x: number, z: number, r: number, name = '', rot = 0): void {
    this.piece({ id, k: 'res', a: `${id}.a`, b: `${id}.b`, r }, resistorParts(this.c.M), RES_PATH, x, z, { rot, sym: { k: 'res', name } });
  }
  /** 긴 다리(a)가 오른쪽. rot = π 면 왼쪽 */
  led(id: string, x: number, z: number, name = '', o: { rot?: number; color?: number } = {}): Led {
    const l = new Led(this.c, this.h.dyn, x, z, { color: o.color });
    l.g.position.y = this.y;
    l.g.rotation.y = o.rot ?? 0;
    this.leds[id] = l;
    this.add({ id, k: 'led', a: `${id}.a`, b: `${id}.b` }, moved(Led.path(), x, z, o.rot ?? 0, this.y), { k: 'led', name });
    return l;
  }
  bulb(id: string, x: number, z: number, r: number, name = ''): Bulb {
    const b = new Bulb(this.c, this.h.dyn, x, z);
    b.g.position.y = this.y;
    this.bulbs[id] = b;
    this.add({ id, k: 'res', a: `${id}.a`, b: `${id}.b`, r }, moved(Bulb.path(), x, z, 0, this.y), { k: 'box', name });
    return b;
  }
  /** 전류계(길 가운데에 끼운다 — 직렬) */
  meter(id: string, x: number, z: number, name = ''): Readout {
    const m = digitalMeter(this.c, this.h, x, z, this.y);
    const yy = WY + this.y;
    this.add({ id, k: 'link', a: `${id}.a`, b: `${id}.b` }, [[x - 0.14, yy, z], [x + 0.14, yy, z]], { k: 'box', name });
    return m;
  }
  /** 전압계: 두 점에 나란히(병렬) 댄다. 회로의 가지가 아니라 재기만 한다(흐르는 전류가 아주 작아 셈에서 뺀다) */
  volt(x: number, z: number, a: P3, b: P3): Readout {
    const m = this.c.M;
    const { y } = this;
    this.h.put(mergeGeos([wireG(arc([x - 0.12, 0.05 + y, z], a, 0.09), 0.006)]), m.black);
    this.h.put(mergeGeos([wireG(arc([x + 0.12, 0.05 + y, z], b, 0.09), 0.006)]), m.red);
    const r = digitalMeter(this.c, this.h, x, z, y);
    return r;
  }

  // ───────── 잇기 ─────────

  setWires(ws: Wire[]): void {
    this.wires = ws;
    this.links = ws.map((w, i) => {
      const path = w.path ?? arc(this.terms[w.a]!, this.terms[w.b]!, w.lift ?? 0.11);
      return { el: { id: `w${i}`, k: 'link', a: w.a, b: w.b }, ...lay(path), wire: w, phase: 0 };
    });
    this.mesh.geometry.dispose();
    this.mesh.visible = ws.length > 0;
    if (ws.length) this.mesh.geometry = mergeGeos(this.links.map((q) => wireG(q.pts.map((p) => p.toArray() as P3), 0.011)));
    this.dirty = true;
  }
  el(id: string): El {
    return this.items.find((q) => q.el.id === id)!.el;
  }
  setOff(id: string, off: boolean): void {
    const e = this.el(id);
    if (!!e.off === off) return;
    e.off = off;
    this.dirty = true;
  }
  setR(id: string, r: number): void {
    const e = this.el(id);
    if (e.r === r) return;
    e.r = r;
    this.dirty = true;
  }
  all(): El[] {
    return [...this.items.map((q) => q.el), ...this.links.map((q) => q.el)];
  }
  /** 스위치가 모두 이 꼴이라면 어떻게 되는가(모형은 그대로) */
  probe(closed: boolean, extra: El[] = []): Sol {
    return solve([...this.all().map((e) => (this.knives[e.id] ? { ...e, off: !closed } : e)), ...extra]);
  }

  // ───────── 매 프레임 ─────────

  I(id: string): number {
    return this.sol.i[id] ?? 0;
  }
  /** a 에서 본 b 까지의 전압(둘이 이어진 덩어리일 때만 뜻이 있다) */
  V(a: string, b: string): number {
    return (this.sol.v[a] ?? 0) - (this.sol.v[b] ?? 0);
  }
  /** 전구가 쓰는 전력 ÷ 0.9 W */
  glow(id: string): number {
    const i = this.I(id);
    return (i * i * (this.el(id).r ?? 0)) / 0.9;
  }
  get live(): boolean {
    return this.shown > 0;
  }
  update(dt: number): void {
    let key = '';
    for (const [id, k] of Object.entries(this.knives)) {
      k.update(dt);
      key += k.closed ? 1 : 0;
      this.el(id).off = !k.closed;
    }
    if (this.dirty || key !== this.seen) {
      this.dirty = false;
      this.seen = key;
      this.sol = solve(this.all());
      this.version++;
      for (const q of this.items) q.phase = 0;
      for (const q of this.links) q.phase = 0;
    }
    for (const id in this.leds) this.leds[id]!.set(Math.min(1, Math.max(0, this.I(id)) / I_LED));
    for (const id in this.bulbs) this.bulbs[id]!.set(Math.min(1, this.glow(id)));
    this.beads(dt);
  }
  private beads(dt: number): void {
    const { pool, cap, gap, iRef, speed, r, frame } = this.o;
    let n = 0;
    const run = (q: Item): void => {
      const i = this.sol.i[q.el.id] ?? 0;
      if (!i || this.sol.fault) return;
      const v = Math.min(0.55, Math.max(0.035, (Math.abs(i) / iRef) * speed));
      q.phase = (q.phase + (v * dt) / gap) % 1;
      const m = Math.max(1, Math.round(q.len / gap));
      for (let k = 0; k < m && n < cap; k++) {
        let s = ((k + q.phase) / m) * q.len;
        if (i < 0) s = q.len - s;
        let h = 1;
        while (h < q.acc.length - 1 && q.acc[h]! < s) h++;
        const span = q.acc[h]! - q.acc[h - 1]!;
        this.p.copy(q.pts[h - 1]!).lerp(q.pts[h]!, span > 1e-6 ? (s - q.acc[h - 1]!) / span : 0);
        if (frame) this.p.applyMatrix4(frame);
        pool.put(this.at + n++, this.p, r);
      }
    };
    this.items.forEach(run);
    this.links.forEach(run);
    // 한도가 모자라면 뒤쪽 가지에 전류가 안 흐르는 것처럼 보인다(검증 때 이 값을 본다)
    this.full = n >= cap;
    for (let k = n; k < this.shown; k++) pool.put(this.at + k, this.p, 0);
    this.shown = n;
  }
  /** 보이지 않게 될 때 알갱이를 거둔다 */
  hide(): void {
    for (let k = 0; k < this.shown; k++) this.o.pool.put(this.at + k, this.p, 0);
    this.shown = 0;
  }

  // ───────── 회로도 ─────────

  /**
   * 지금 이어진 그대로의 회로도. at = 모형의 [x, z] 를 그림의 자리로. a = 기호 반 너비.
   * name = 이름 자리(부품마다 [dx, dy, 맞춤]).
   */
  plan(g: CanvasRenderingContext2D, at: (x: number, z: number) => [number, number], o: { a?: number; fs?: number; lw?: number; name?: Record<string, [number, number, CanvasTextAlign?]>; hot?: string[]; bare?: boolean; wires?: Wire[] } = {}): void {
    const a = o.a ?? 46;
    const lw = o.lw ?? 7;
    g.lineWidth = lw;
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = g.fillStyle = INK;
    const count = new Map<string, number>();
    const arrows: [number, number, number][] = [];
    // wires 를 주면 모형에 아직 잇지 않은 선까지 그린다(전류 화살표는 정말 흐를 때만)
    const list = o.wires?.map((w, i) => ({ wire: w, el: { id: `w${i}` } })) ?? this.links;
    for (const q of list) {
      const w = q.wire!;
      const pts = (w.path ?? [this.terms[w.a]!, this.terms[w.b]!]).map((p) => at(p[0], p[2]));
      line(g, ...pts.flat());
      for (const n of [w.a, w.b]) count.set(n, (count.get(n) ?? 0) + 1);
      const i = this.sol.fault ? 0 : (this.sol.i[q.el.id] ?? 0);
      if (!i) continue;
      let best = 0;
      let bl = 0;
      pts.forEach((p, k) => {
        const d = k ? Math.hypot(p[0] - pts[k - 1]![0], p[1] - pts[k - 1]![1]) : 0;
        if (d > bl) [bl, best] = [d, k];
      });
      // 활처럼 굽은 선(점이 많은 길)은 끝의 토막이 아니라 흘러 들어온 쪽에서 3분의 1쯤 되는 곳에 그린다
      if (pts.length > 6) best = Math.round((pts.length - 1) * (i < 0 ? 0.64 : 0.36));
      else if (bl < 34) continue;
      const [p, u] = [pts[best - 1]!, pts[best]!];
      arrows.push([(p[0] + u[0]) / 2, (p[1] + u[1]) / 2, Math.atan2(u[1] - p[1], u[0] - p[0]) + (i < 0 ? Math.PI : 0)]);
    }
    for (const q of this.items) {
      if (!q.sym) continue;
      const p = at(this.terms[q.el.a]![0], this.terms[q.el.a]![2]);
      const u = at(this.terms[q.el.b]![0], this.terms[q.el.b]![2]);
      const ang = Math.atan2(u[1] - p[1], u[0] - p[0]);
      const cx = (p[0] + u[0]) / 2;
      const cy = (p[1] + u[1]) / 2;
      const L = Math.hypot(u[0] - p[0], u[1] - p[1]) / 2;
      const sa = Math.min(a, L);
      line(g, p[0], p[1], cx - Math.cos(ang) * sa, cy - Math.sin(ang) * sa);
      line(g, u[0], u[1], cx + Math.cos(ang) * sa, cy + Math.sin(ang) * sa);
      const it: SymItem = { ...q.sym, hot: o.hot?.includes(q.el.id) };
      if (o.bare) it.name = '';
      if (this.knives[q.el.id]) it.k = this.knives[q.el.id]!.want ? 'swClosed' : 'swOpen';
      if (q.el.k === 'led') it.lit = Math.min(1, this.I(q.el.id) / I_LED);
      if (this.bulbs[q.el.id]) it.lit = this.glow(q.el.id);
      if (this.bulbs[q.el.id] && q.el.off) {
        // 뺀 전구: 두 단자만 남는다
        dot(g, cx - Math.cos(ang) * sa, cy - Math.sin(ang) * sa, 8);
        dot(g, cx + Math.cos(ang) * sa, cy + Math.sin(ang) * sa, 8);
        continue;
      }
      const nm = o.name?.[q.el.id];
      symAt(g, it, cx, cy, { rot: ang, a: sa, fs: o.fs ?? 28, dx: nm?.[0], dy: nm?.[1], align: nm?.[2] });
    }
    g.fillStyle = INK;
    for (const [n, k] of count)
      if (k > 1 || /^J/.test(n)) {
        const p = at(this.terms[n]![0], this.terms[n]![2]);
        if (k > 2 || (k > 1 && !/^J/.test(n))) dot(g, p[0], p[1], lw * 1.25);
      }
    g.fillStyle = HOT;
    for (const [x, y, r] of arrows) arrowHead(g, x, y, r, 15);
    g.fillStyle = INK;
  }
}

/** 틀 하나를 통째로 켜고 끌 때 쓰는 자리: 움직이지 않는 것을 따로 모아 한 번에 합친다 */
export function groupHost(parent: THREE.Object3D, join: (st: THREE.Group) => void): Host & { g: THREE.Group; close(): void } {
  const g = new THREE.Group();
  const st = new THREE.Group();
  g.add(st);
  parent.add(g);
  return { g, dyn: g, put: (geo, mat) => void st.add(new THREE.Mesh(geo, mat)), close: () => join(st) };
}
