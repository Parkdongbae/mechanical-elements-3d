// wood-hwaseong 수원 화성의 연장들 — 녹로: 비스듬히 세운 긴 기둥 꼭대기의 도르래로 줄의 방향을 바꾸고, 틀 뒤의 얼레로 줄을 감아 돌을 올린다.
// 얼레는 보는 사람 쪽에 있고, 얼레의 좌우에 사람을 세운다. 여덟 사람이 넷씩 나뉘어야 돌이 오른다(기록의 사람 수).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, ease, photoStand, type Part } from '../common';
import { HWASEONG, fill } from '../data';
import { AskRun, DEV, Lab, bar, show, slide, type Bar, type Frame, type Slide, type Step } from '../kit';
import { X_HWA as X } from '../labs';
import { Beads, C_ROPE, COL, Rods, TAU, box, cylX, join, many, paint, pathAt, pathLen, personG, rodG, type V3 } from '../mech';
import { wheelX } from './crane';

const FULL = 4;
const r = 0.055;
const WY = 1.36;
const WZ = -0.3;
/** 얼레의 자리 */
const RY = 0.3;
const RZ = 0.3;
const Y0 = 0.32;
const RISE = 0.6;
const KNOT = new THREE.Color(0x6b4a2c);

class NongnoLab extends Lab {
  private n = [0, 0];
  private turning = false;
  private up = false;
  private h = 0;
  private stone: THREE.Mesh;
  private reel: THREE.Mesh;
  private wheel: THREE.Mesh;
  private men: THREE.InstancedMesh;
  private rope: Rods;
  private knots: Beads;
  private tag: THREE.Mesh;
  private asks = new AskRun(X.asks);
  private ui: { s: Slide[]; bars: Bar[]; turn: HTMLButtonElement } | null = null;
  private m = new THREE.Matrix4();

  constructor(f: Frame) {
    super(f, HWASEONG, X);
    const g: THREE.BufferGeometry[] = [paint(box(1.7, 0.03, 1.3, 0, 0.015, 0), COL.soil)];
    // 바닥 틀과 비스듬한 두 기둥, 뒤에서 버티는 나무
    for (const s of [-1, 1]) {
      g.push(paint(box(0.05, 0.05, 0.72, s * 0.24, 0.055, 0.16), COL.woodDark));
      g.push(paint(rodG([s * 0.24, 0.08, 0.02], [s * 0.05, WY + 0.05, WZ - 0.012], 0.024, 12), COL.wood));
      g.push(paint(rodG([s * 0.24, 0.08, 0.48], [s * 0.153, 0.72, -0.142], 0.016, 10), COL.wood));
      g.push(paint(box(0.03, RY - 0.08, 0.06, s * 0.17, 0.08 + (RY - 0.08) / 2, RZ), COL.woodLight));
    }
    for (const z of [-0.17, 0.12, 0.49]) g.push(paint(box(0.43, 0.04, 0.05, 0, 0.055, z), COL.woodDark));
    g.push(paint(box(0.39, 0.03, 0.04, 0, 0.095, RZ), COL.woodDark));
    for (const y of [0.45, 0.95]) {
      const u = (y - 0.08) / (WY - 0.03);
      g.push(paint(box(2 * (0.24 - 0.19 * u), 0.025, 0.025, 0, y, 0.02 - 0.332 * u), COL.woodDark));
    }
    g.push(paint(cylX(0.012, 0.13, 0, WY, WZ, 10), COL.iron));
    f.still(join(g));
    this.wheel = f.solid(wheelX(r), 0, WY, WZ);
    // 얼레(축 = x): 통과 손잡이 살
    const e: THREE.BufferGeometry[] = [paint(cylX(r - 0.0085, 0.24, 0, 0, 0, 18), COL.woodDark), paint(cylX(0.018, 0.6, 0, 0, 0, 12), COL.iron)];
    for (const s of [-1, 1]) {
      e.push(paint(cylX(r + 0.03, 0.012, s * 0.11, 0, 0, 24), COL.woodLight));
      for (let i = 0; i < 2; i++) e.push(paint(box(0.018, 0.34, 0.022, s * (0.25 + i * 0.018), 0, 0).rotateX((i * Math.PI) / 2), COL.wood));
    }
    this.reel = f.solid(join(e), 0, RY, RZ);
    // 돌(원점 = 줄을 맨 곳)
    const st: THREE.BufferGeometry[] = [paint(box(0.24, 0.17, 0.17, 0, -0.16, 0), COL.stone), paint(box(0.018, 0.012, 0.194, 0, -0.069, 0), COL.rope), paint(box(0.018, 0.012, 0.194, 0, -0.251, 0), COL.rope)];
    for (const s of [-1, 1]) st.push(paint(box(0.018, 0.17, 0.012, 0, -0.16, s * 0.091), COL.rope));
    st.push(paint(rodG([0, -0.064, 0], [0, 0, 0], 0.012, 8), COL.rope));
    this.stone = f.solid(join(st));
    this.men = many(join(personG(0.42, COL.person)), f.c.M.vc, Array.from({ length: 8 }, () => new THREE.Matrix4()));
    this.men.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0.2), 1.1);
    f.g.add(this.men);
    this.rope = new Rods(40, f.c.M.bar, [0, 0.8, 0], 1.4);
    this.knots = new Beads(30, f.c.M.bar, [0, 0.8, 0], 1.4, 0.012);
    f.g.add(this.rope.mesh, this.knots.mesh);
    const L = X.labels;
    f.label(L.wheel, 0.3, WY + 0.02, WZ + 0.06);
    f.label(L.post, -0.42, 0.98, -0.1);
    f.label(L.reel, 0, 0.12, 0.6);
    this.tag = f.tags(f.g, [[L.stone, 0, 0, WZ + 0.045]]);
    photoStand(f.c, f.slot, f.top, { lx: -1.28, lz: -0.2, y: 0.3, width: 0.62, index: 0 });
    photoStand(f.c, f.slot, f.top, { lx: 1.28, lz: -0.2, y: 0.24, width: 0.46, index: 1 });
    DEV.report[HWASEONG.id] = () => ({ n: this.n, turning: this.turning, up: this.up, h: this.h, ask: this.asks.i, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const s = [X.left, X.right].map((label, i) => slide(p, i ? 'right' : 'left', { label, min: 0, max: FULL, value: 0, format: (v) => fill(X.fmt, { 수: v }), onInput: (v) => this.act(() => this.stand(i, v)) }));
    const bars = X.bars.map((t) => bar(b, t));
    const turn = btn(X.turn, 'turn', () => this.act(() => this.turn()), 'mk-btn mk-btn-primary');
    b.appendChild(turn);
    this.asks.mount(b, (i) => this.stay(() => this.answer(i)));
    this.ui = { s, bars, turn };
  }
  protected reset(): void {
    this.n = this.open ? [0, 0] : [FULL, FULL];
    this.turning = this.up = false;
    this.h = 0;
    this.asks.reset();
  }
  protected closed(): void {
    this.ui = null;
  }
  private stand(i: number, v: number): void {
    if (this.turning) return void this.res?.set('info', X.busy);
    if (this.up) return void this.res?.set('info', X.up); // 돌이 올라간 뒤에는 물음에 답한다(손잡이는 제자리로)
    this.n[i] = v;
    this.res?.set('', '');
  }
  private turn(): void {
    if (this.turning) return void this.res?.set('info', X.busy);
    if (this.up) return void this.res?.set('info', X.up);
    const [a, b] = this.n as [number, number];
    if (!a && !b) return void this.res?.set('bad', X.none);
    if (!a || !b) return void this.res?.set('bad', X.one);
    if (a !== b) return void this.res?.set('bad', X.uneven);
    if (a < FULL) return void this.res?.set('bad', X.few);
    this.turning = true;
    this.res?.set('info', X.turning);
  }
  private answer(i: number): void {
    const q = this.asks.pick(i);
    if (this.asks.over) this.finish(`${q.why} ${X.okAsk}`);
    else this.res?.set(q.ok ? 'info' : 'bad', q.why);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.s.forEach((q, i) => q.set(this.n[i]!));
    u.bars.forEach((q, i) => {
      show(q.root, this.easy);
      q.set(this.n[i]! / FULL, fill(X.fmt, { 수: this.n[i]! }), this.n[i] === FULL ? 'rgba(80,170,110,.75)' : 'rgba(224,150,60,.8)');
    });
    u.turn.classList.toggle('wdh-blink', this.easy && !this.showing && !this.done && !this.turning && this.n.every((v) => v === FULL));
    this.asks.view(!this.easy && !this.showing && this.up);
  }
  protected demoSteps(): Step[] {
    const s: Step[] = [];
    for (let v = 1; v <= FULL; v++) s.push([0.4 + v * 0.6, () => this.stand(0, v)], [0.7 + v * 0.6, () => this.stand(1, v)]);
    s.push([4.2, () => this.turn()], [9.4, () => undefined]);
    return s;
  }
  tick(dt: number, t: number): void {
    if (!this.open) this.h = RISE * (0.5 - 0.5 * Math.cos(t * 0.4));
    else if (this.turning) {
      this.h = Math.min(RISE, this.h + dt * 0.16);
      if (this.h >= RISE) {
        this.turning = false;
        this.up = true;
        if (this.easy || this.showing) this.finish(`${X.up} ${X.ok}`);
        else this.res?.set('info', X.up);
        this.sync();
      }
    } else if (!this.up) this.h = ease(this.h, 0, dt, 6);
    const y = Y0 + this.h;
    this.stone.position.set(0, y, WZ - r);
    this.tag.position.y = y - 0.16;
    this.wheel.rotation.x = this.h / r;
    this.reel.rotation.x = this.h / r;
    // 사람: 얼레 좌우에 둘씩 두 줄
    const go = this.turning || !this.open;
    for (let i = 0; i < 8; i++) {
      const s = i < 4 ? -1 : 1;
      const k = i % 4;
      if (k >= this.n[i < 4 ? 0 : 1]!) this.m.makeScale(0, 0, 0);
      else this.m.makeRotationX(go ? 0.1 * Math.sin(t * 5 + (k % 2) * Math.PI) : 0).setPosition(s * (0.4 + (k >> 1) * 0.2), 0.03, RZ + (k % 2 ? 0.2 : -0.16));
      this.men.setMatrixAt(i, this.m);
    }
    this.men.instanceMatrix.needsUpdate = true;
    // 줄: 돌 → 도르래 뒤쪽 → 위로 넘어 → 얼레
    const d = Math.hypot(RZ - WZ, RY - WY);
    const [dz, dy] = [(RZ - WZ) / d, (RY - WY) / d];
    const [nz, ny] = [-dy, dz]; // 도르래와 얼레의 앞·위쪽에 닿는 바깥 접선
    const end = Math.atan2(ny, nz);
    const p: V3[] = [[0, y, WZ - r]];
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI + ((end - Math.PI) * i) / 10;
      p.push([0, WY + Math.sin(a) * r, WZ + Math.cos(a) * r]);
    }
    for (let i = 0; i <= 10; i++) {
      const a = end - (i / 10) * TAU * 0.55;
      p.push([0.012 * (i / 10), RY + Math.sin(a) * r, RZ + Math.cos(a) * r]);
    }
    this.rope.begin();
    this.rope.line(p, 0.0085, C_ROPE);
    this.rope.end();
    this.knots.begin();
    const L = pathLen(p);
    for (let q = 0.07; q < L; q += 0.12) this.knots.put(pathAt(p, q), KNOT);
    this.knots.end();
  }
}

export function buildNongno(f: Frame): Part {
  const lab = new NongnoLab(f);
  lab.mount({ dist: 2.95, h: 1.2, look: 0.68, side: 0.75, notes: X.notes });
  return { update: (dt, t) => lab.update(dt, t) };
}
