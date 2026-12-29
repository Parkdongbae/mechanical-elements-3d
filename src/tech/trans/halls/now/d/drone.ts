// now-drone 드론의 네 날개 — 날개마다 빠르기 1~5. 앞 = 화면 안쪽(−z). 드론은 제자리 위에 있고, 나아가면 바닥 눈금이 뒤로 흐른다.
// 미는 힘 ∝ 빠르기². 네 날개가 모두 3 일 때 무게와 같다. 기울기 ∝ 앞뒤·좌우 힘의 차(낮은 쪽으로 나아감).
// 몸체 돌기 = 시계 방향 날개들의 반작용(반대로 돎) − 반시계 방향 날개들의 반작용: 위에서 보아 반시계 방향이 +(rotation.y).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Arrow3, btn, clamp, ease, el, photoStand, type Part } from '../common';
import { DRONE, X_DRONE as X, fill } from '../data';
import { Asker, DEV, Lab, Todo, bar, picks, setText, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, cylX, cylY, join, paint, rodG, TAU, type V2 } from '../mech';
import { Road } from '../props';

const A = 0.27;
/** 앞 왼쪽 · 앞 오른쪽 · 뒤 왼쪽 · 뒤 오른쪽 */
const POS: V2[] = [[-A, -A], [A, -A], [-A, A], [A, A]];
/** 시계 방향으로 도는가(이웃끼리 반대) */
const CW = [true, false, false, true];
const HOVER = 36;
const GROUND = 0.13;
const TOP = 0.62;

class DroneLab extends Lab {
  private body = new THREE.Group();
  private rotors: THREE.Mesh[];
  private rings: THREE.Mesh[][];
  private arrows: Arrow3[];
  private road: Road;
  private blob: THREE.Mesh;
  private u = [3, 3, 3, 3];
  private alt = true;
  private y = 0;
  private vy = 0;
  private pitch = 0;
  private rollA = 0;
  private yaw = 0;
  private wy = 0;
  private gx = 0;
  private gz = 0;
  private hold = [0, 0, 0];
  private got = [false, false, false];
  private asked = false;
  private ui: { all: HTMLElement; vals: HTMLElement[]; spin: Picks; lift: Bar; todo: Todo; tip: HTMLElement; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, DRONE, X);
    const { c } = f;
    this.road = new Road(f.g, 2.2, 1.8, 'grid');
    this.road.mesh.position.y = 0.022;
    f.solid(paint(box(2.26, 0.02, 1.86, 0, 0.01, 0), COL.dark));
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1c3a30, transparent: true, opacity: 0.35, depthWrite: false }));
    this.blob.position.y = 0.026;
    f.g.add(this.blob);
    f.g.add(this.body);
    const g: THREE.BufferGeometry[] = [paint(box(0.2, 0.07, 0.26, 0, 0, 0), COL.white), paint(box(0.13, 0.03, 0.17, 0, 0.05, 0), COL.violet), paint(box(0.08, 0.03, 0.02, 0, 0.01, -0.135), COL.red), paint(box(0.05, 0.045, 0.05, 0, -0.05, -0.09), COL.black)];
    POS.forEach(([x, z]) => g.push(paint(rodG([0, 0, 0], [x, 0, z], 0.016, 12), COL.dark), paint(cylY(0.034, 0.055, x, 0.02, z, 20), COL.steel), paint(cylY(0.01, 0.05, x, 0.06, z, 10), COL.steel)));
    // 다리: 바닥에 닿는 두 줄
    for (const s of [-1, 1]) g.push(paint(cylX(0.009, 0.3, 0, 0, 0, 10).rotateY(Math.PI / 2).translate(s * 0.12, -0.1, 0), COL.black), ...[-0.08, 0.08].map((z) => paint(rodG([s * 0.08, -0.02, z], [s * 0.12, -0.1, z], 0.007, 8), COL.black)));
    this.body.add(new THREE.Mesh(join(g), c.M.vc));
    const blade = (): THREE.BufferGeometry[] => [paint(box(0.32, 0.008, 0.03, 0, 0, 0).rotateX(0.0), COL.navy), paint(box(0.05, 0.009, 0.032, 0.135, 0, 0), COL.gold), paint(cylY(0.018, 0.02, 0, 0, 0, 14), COL.dark)];
    this.rotors = POS.map(([x, z]) => {
      const m = new THREE.Mesh(join(blade()), c.M.vc);
      m.position.set(x, 0.09, z);
      this.body.add(m);
      return m;
    });
    // 도는 방향 표시: 날개 둘레의 화살 고리(주황 = 시계 방향, 파랑 = 시계 반대 방향)
    const ring = (cw: boolean, col: number): THREE.BufferGeometry[] => {
      const out: THREE.BufferGeometry[] = [];
      for (const k of [0, 1]) {
        const a0 = k * Math.PI + 0.35;
        const len = 2.0;
        out.push(paint(new THREE.TorusGeometry(0.19, 0.007, 8, 26, len).rotateX(-Math.PI / 2).rotateY(a0), col));
        // 위에서 보아 반시계 방향(+y 돌림) 끝 = a0 + len, 시계 방향 끝 = a0
        const a = cw ? a0 : a0 + len;
        const tip = new THREE.ConeGeometry(0.02, 0.05, 12).rotateX(cw ? Math.PI / 2 : -Math.PI / 2);
        out.push(paint(tip.translate(0.19, 0, 0).rotateY(a), col));
      }
      return out;
    };
    this.rings = POS.map(([x, z]) =>
      [true, false].map((cw) => {
        const m = new THREE.Mesh(join(ring(cw, cw ? COL.orange : COL.blue)), c.M.vc);
        m.position.set(x, 0.09, z);
        this.body.add(m);
        return m;
      })
    );
    this.arrows = POS.map(() => new Arrow3(c.M.push, 0.012));
    for (const a of this.arrows) this.body.add(a.group);
    const L = X.labels;
    f.tag(this.body, L.front, 0, 0.13, -0.2, 0.045);
    f.tags(f.g, [[`↻ ${L.cw}`, -0.72, 0.045, 0.97], [`↺ ${L.ccw}`, 0.66, 0.045, 0.97]], 0.045);
    DEV.report[DRONE.id] = () => ({ u: this.u, lift: this.lift, y: this.y, pitch: this.pitch, roll: this.rollA, yaw: this.yaw, wy: this.wy, 바닥: [this.gx, this.gz], got: this.got, alt: this.alt, result: this.res?.kind() });
  }
  private get lift(): number {
    return this.u.reduce((a, v) => a + v * v, 0) / HOVER;
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const tip = el('p', 'nwl-tip');
    b.appendChild(tip);
    const grid = el('div', 'nwl-jobs');
    const row = (label: string, key: string, f: (d: number) => void): HTMLElement => {
      const s = el('span', '', label);
      grid.append(s, btn(X.slower, `${key}-`, () => this.act(() => f(-1), true), ''), btn(X.faster, `${key}+`, () => this.act(() => f(1), true), ''));
      return s;
    };
    const all = row(X.all, 'all', (d) => this.turnAll(d));
    const vals = X.wings.map((_, i) => row('', `w${i}`, (d) => this.turn(i, d)));
    b.appendChild(grid);
    const r = el('div', 'nwl-row');
    r.appendChild(btn(X.even, 'even', () => this.act(() => this.even(), true)));
    b.appendChild(r);
    const spin = picks(b, 'spin', X.spin, 0, (i) => this.act(() => this.setSpin(i === 0), true));
    const lift = bar(b, X.lift, [0.39, 0.41]);
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { all, vals, spin, lift, todo, tip, ask };
  }
  protected sync(): void {
    this.rings.forEach(([a, b], i) => {
      const cw = this.alt ? CW[i]! : true;
      a!.visible = cw;
      b!.visible = !cw;
    });
    const u = this.ui;
    if (!u) return;
    u.vals.forEach((e, i) => setText(e, `${X.wings[i]} · ${fill(X.unit, { 수: this.u[i]! })}`));
    u.spin.set(this.alt ? 0 : 1);
    u.lift.set(this.lift / 2.5, fill(X.liftText, { 수: this.lift.toFixed(1) }));
    const k = this.got.indexOf(false);
    setText(u.tip, this.easy && k >= 0 && !this.showing ? X.guide[k]! : '');
    this.got.forEach((g, i) => u.todo.set(i, g));
  }
  protected reset(): void {
    this.u = this.open ? [3, 3, 3, 3] : [4, 4, 4, 4];
    this.alt = true;
    this.y = 0;
    this.vy = 0;
    this.pitch = 0;
    this.rollA = 0;
    this.yaw = 0;
    this.wy = 0;
    this.hold = [0, 0, 0];
    this.got = [false, false, false];
    this.asked = false;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private changed(): void {
    this.hold = [0, 0, 0];
    if (!this.done) this.res?.set('', '');
    this.sync();
  }
  private turn(i: number, d: number): void {
    const v = this.u[i]! + d;
    if (v < 1 || v > 5) {
      if (!this.done) this.res?.set('info', X.max);
      return;
    }
    this.u[i] = v;
    this.changed();
  }
  private turnAll(d: number): void {
    if (this.u.some((v) => v + d < 1 || v + d > 5)) {
      if (!this.done) this.res?.set('info', X.max);
      return;
    }
    this.u = this.u.map((v) => v + d);
    this.changed();
  }
  private even(): void {
    this.u = [3, 3, 3, 3];
    this.changed();
  }
  private setSpin(alt: boolean): void {
    this.alt = alt;
    this.changed();
  }
  private mark(i: number, text: string): void {
    if (!this.got[i]) {
      this.got[i] = true;
      this.sync();
    }
    if (this.done) return;
    this.res?.set('info', text);
    if (!this.got.every(Boolean)) return;
    if (this.easy) this.finish(`${text} ${X.ok}`);
    else if (!this.asked) {
      this.asked = true;
      this.ui?.ask.show(X.ask);
    }
  }
  private answer(i: number): void {
    const good = X.ask.ok.includes(i);
    this.ui?.ask.show(X.ask, good ? [i] : [], good ? -1 : i);
    if (good) this.finish(X.ask.why[i]!);
    else this.res?.set('bad', X.ask.why[i]!);
  }
  protected demoSteps(): [number, () => void][] {
    const set = (a: number[]) => (): void => {
      this.u = [...a];
      this.changed();
    };
    const out: [number, () => void][] = [[0.8, set([4, 4, 4, 4])], [5, set([3, 3, 3, 3])], [6, set([2, 2, 4, 4])], [11, set([3, 3, 3, 3])], [12.5, set([4, 2, 2, 4])]];
    if (!this.easy) out.push([19, () => this.answer(0)]);
    return out;
  }
  tick(dt: number, t: number): void {
    const sq = this.u.map((v) => v * v);
    const L = this.lift;
    // 오르내림: 힘이 무게보다 크면 오르고, 보이는 높이 끝에서는 멈춘다
    const want = clamp((L - 1) * 0.32, -0.4, 0.4);
    this.vy = ease(this.vy, want, dt, 2.5);
    this.y += this.vy * dt;
    if (this.y <= 0) {
      this.y = 0;
      if (this.vy < 0) this.vy = 0;
    }
    if (this.y >= TOP) {
      this.y = TOP;
      if (this.vy > 0) this.vy = 0;
    }
    const air = this.y > 0.05;
    // 앞이 낮아지는 기울기 = 뒤쪽 힘 − 앞쪽 힘, 오른쪽이 낮아지는 기울기 = 왼쪽 − 오른쪽
    const p = air ? clamp((sq[2]! + sq[3]! - sq[0]! - sq[1]!) * 0.013, -0.42, 0.42) : 0;
    const r = air ? clamp((sq[0]! + sq[2]! - sq[1]! - sq[3]!) * 0.013, -0.42, 0.42) : 0;
    this.pitch = ease(this.pitch, p, dt, 3.5);
    this.rollA = ease(this.rollA, r, dt, 3.5);
    const cw = sq.reduce((a, v, i) => a + (this.alt && !CW[i] ? -v : v), 0);
    this.wy = ease(this.wy, air ? clamp(cw * 0.055, -1.8, 1.8) : 0, dt, 2);
    this.yaw = (this.yaw + this.wy * dt) % TAU;
    const [cs, sn] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    // 몸체 기준 앞(−z)·오른쪽(+x)으로 나아간다
    const fw = this.pitch * 1.6 * dt;
    const rt = this.rollA * 1.6 * dt;
    this.gx += rt * cs - fw * sn;
    this.gz += fw * cs + rt * sn;
    this.road.go(this.gx, this.gz);
    this.body.position.set(0, GROUND + this.y + (air ? 0.006 * Math.sin(t * 3) : 0), 0);
    this.body.rotation.set(-this.pitch, this.yaw, -this.rollA, 'YXZ');
    this.blob.scale.setScalar(1 - this.y * 0.45);
    this.rotors.forEach((m, i) => (m.rotation.y += (this.alt && !CW[i] ? 1 : -1) * this.u[i]! * 3.4 * dt));
    this.arrows.forEach((a, i) => {
      const [x, z] = POS[i]!;
      a.set(new THREE.Vector3(x, 0.11, z), new THREE.Vector3(x, 0.11 + sq[i]! * 0.012, z));
    });
    if (!this.open || !this.res) return;
    const tilt = Math.max(Math.abs(p), Math.abs(r));
    const k = this.res.kind();
    // 바닥에 닿은 채로는 기울지도 돌지도 않는다
    const step = (i: number, on: boolean, need: number): boolean => {
      this.hold[i] = on ? this.hold[i]! + dt : 0;
      // 다른 안내(더 바꿀 수 없어요 등)가 떠 있어도 처음 해낸 일은 표시한다
      return this.hold[i]! > need && (k === '' || !this.got[i]);
    };
    if (step(0, L > 1.01 && this.y > 0.2 && tilt < 0.05 && Math.abs(cw) < 3, 0.3)) this.mark(0, X.up);
    else if (step(1, air && tilt > 0.1 && this.alt && Math.abs(cw) < 20, 1.6)) this.mark(1, X.fwd);
    else if (step(2, air && tilt < 0.05 && Math.abs(this.wy) > 0.3 && this.alt, 1.8)) this.mark(2, X.yaw);
    else if (k === '' && !this.alt && air && Math.abs(this.wy) > 1) this.res.set('info', X.oneWay);
    else if (k === '' && L < 0.99 && this.y <= 0) this.res.set('info', X.down);
  }
}

export function buildDrone(f: Frame): Part {
  const l = new DroneLab(f);
  l.mount({ dist: 2.6, h: 1.2, look: 0.42, notes: X.notes, bubbleY: 2.5 });
  photoStand(f.c, f.slot, 0, { lx: 2.15, lz: -0.9, y: 1.35, width: 1.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
