// now-maglev 자석으로 떠서 달려요 — 두 모형을 번갈아 보인다.
// ① 끌어당기는 방식(앞에서 본 단면): 열차 팔이 쇠 궤도 아래로 감싸고, 팔의 전자석이 위쪽 쇠 궤도로 끌려 올라가 뜬다. 끄는 힘 ∝ (전류/틈)².
//    자동 조절이 있으면 틈을 재어 전류를 바꾸고, 없으면 전류가 그대로라 조금만 건드려도 붙거나 내려앉는다(불안정).
// ② 밀어내는 방식(옆에서 봄): 강한 자석이 지나가며 궤도 코일에 전류를 일으켜 서로 밀어낸다. 뜨는 높이는 빠르기가 문턱을 넘어야 생긴다. 공기의 저항 ∝ 빠르기².

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Arrow3, btn, clamp, ease, photoStand, type Part } from '../common';
import { MAGLEV, X_MAG as X, fill } from '../data';
import { Asker, DEV, Lab, Todo, addRow, bar, picks, show, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, cylZ, join, paint, type V2 } from '../mech';
import { Road, extrude, roll, wheelG } from '../props';

/** 틈(모형 m). 가운데 값 G0, 붙음 0, 내려앉음 GMAX */
const G0 = 0.055;
const GMAX = 0.1;
const RAILY = 0.42;
const LIFTV = 0.45;
const WR = 0.055;

class MagLab extends Lab {
  private pullG = new THREE.Group();
  private pushG = new THREE.Group();
  private car = new THREE.Group();
  private pulls: Arrow3[];
  private glowM: THREE.MeshBasicMaterial;
  private train = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  private coils: THREE.InstancedMesh;
  private pushes: Arrow3[];
  private air: Arrow3;
  private airTag: THREE.Mesh;
  private pushTag: THREE.Mesh;
  private road: Road;
  private mode = 0;
  private auto = true;
  private gap = G0;
  private gv = 0;
  private cur = 1;
  private poked = 0;
  private wait = 0;
  private landed = false;
  private want = 0;
  private v = 0;
  private dist = 0;
  private h = 0;
  private got = [false, false, false];
  private asked = false;
  private ui: { mode: Picks; auto: Picks; slider: { el: HTMLElement; set(v: number): void }; pull: HTMLElement[]; push: HTMLElement[]; todo: Todo; gap: Bar; cur: Bar; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, MAGLEV, X);
    const { c } = f;
    f.g.add(this.pullG, this.pushG);
    const V = (list: THREE.BufferGeometry[], p: THREE.Object3D): THREE.Mesh => {
      const m = new THREE.Mesh(join(list), c.M.vc);
      p.add(m);
      return m;
    };
    // ── ① 단면(깊이 0.5) ──
    const D = 0.5;
    const guide: THREE.BufferGeometry[] = [paint(box(1.0, 0.04, D + 0.16, 0, 0.02, 0), COL.dark), paint(box(0.26, 0.4, D, 0, 0.22, 0), 0xb9c0c4), paint(box(0.86, 0.07, D, 0, RAILY + 0.045, 0), 0xb9c0c4)];
    for (const s of [-1, 1]) guide.push(paint(box(0.16, 0.022, D + 0.02, s * 0.34, RAILY, 0), COL.navy), paint(box(0.03, 0.05, D + 0.02, s * 0.405, RAILY - 0.014, 0), COL.navy), paint(box(0.03, 0.05, D + 0.02, s * 0.275, RAILY - 0.014, 0), COL.navy));
    V(guide, this.pullG);
    // 열차: 몸통은 궤도 위, 팔은 궤도 아래로 감싼다. 원점 = 전자석 윗면(틈 0 일 때 쇠 궤도 아랫면)
    const by = RAILY - 0.039;
    this.pullG.add(this.car);
    const car: THREE.BufferGeometry[] = [];
    const shape: V2[] = [[-0.52, 0], [0.52, 0], [0.55, 0.2], [0.46, 0.52], [0.3, 0.6], [-0.3, 0.6], [-0.46, 0.52], [-0.55, 0.2]];
    const y1 = 0.26;
    const outer = new THREE.Shape(shape.map(([x, y]) => new THREE.Vector2(x, y + y1)));
    outer.holes.push(new THREE.Path([[-0.47, 0.05], [-0.49, 0.2], [-0.42, 0.48], [-0.28, 0.55], [0.28, 0.55], [0.42, 0.48], [0.49, 0.2], [0.47, 0.05]].map(([x, y]) => new THREE.Vector2(x!, y! + y1))));
    car.push(paint(new THREE.ExtrudeGeometry(outer, { depth: D, bevelEnabled: false }).translate(0, 0, -D / 2), COL.white));
    for (const s of [-1, 1]) {
      car.push(paint(box(0.05, 0.45, D, s * 0.5, 0.055, 0), COL.teal), paint(box(0.26, 0.04, D, s * 0.395, -0.15, 0), COL.teal));
      // 전자석: 쇠심(두 다리)과 코일
      car.push(paint(box(0.16, 0.03, D - 0.04, s * 0.34, -0.115, 0), COL.steel), ...[-0.065, 0.065].map((d) => paint(box(0.03, 0.1, D - 0.04, s * 0.34 + d, -0.05, 0), COL.steel)), paint(box(0.03, 0.02, 0.06, s * 0.45, 0.02, D / 2 - 0.03), COL.gold));
      car.push(paint(box(0.18, 0.12, 0.16, s * 0.24, y1 + 0.11, 0), COL.blue), paint(box(0.18, 0.16, 0.04, s * 0.24, y1 + 0.2, -0.08), COL.blue));
    }
    V(car, this.car);
    this.car.position.y = by;
    this.glowM = new THREE.MeshBasicMaterial({ color: 0xe0914a, toneMapped: false });
    for (const s of [-1, 1]) this.car.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.066, D - 0.03).translate(s * 0.34, -0.062, 0), this.glowM));
    const blue = c.P.get('now:pull', () => new THREE.MeshStandardMaterial({ color: 0x3f86ff, emissive: 0x3f86ff, emissiveIntensity: c.bright ? 0.45 : 1, roughness: 0.5 }));
    const red = c.P.get('now:press', () => new THREE.MeshStandardMaterial({ color: 0xe8483c, emissive: 0xe8483c, emissiveIntensity: c.bright ? 0.45 : 1, roughness: 0.5 }));
    this.pulls = [-1, 1].map(() => new Arrow3(blue, 0.014));
    for (const a of this.pulls) this.pullG.add(a.group);
    const L = X.labels;
    f.tags(this.pullG, [[L.rail, -0.98, RAILY + 0.05, 0.2], [L.mag, -0.98, RAILY - 0.12, 0.2], [L.sense, 0.98, RAILY + 0.02, 0.2], [L.pull, 0.98, RAILY - 0.13, 0.2], [L.body, 0, 1.36, 0]], 0.05);

    // ── ② 옆모습(앞 = 오른쪽) ──
    this.road = new Road(this.pushG, 2.8, 0.7, 'grid');
    this.road.mesh.position.y = 0.024;
    V([paint(box(2.84, 0.022, 0.74, 0, 0.011, 0), COL.dark)], this.pushG);
    this.coils = new THREE.InstancedMesh(join([paint(new THREE.TorusGeometry(0.055, 0.013, 8, 20).rotateX(Math.PI / 2), COL.copper), paint(box(0.05, 0.03, 0.05, 0, -0.005, 0), COL.dark)]), c.M.vc, 30);
    this.coils.frustumCulled = false;
    this.pushG.add(this.coils);
    this.pushG.add(this.train);
    const nose: V2[] = [[-1.0, 0.1], [0.62, 0.1], [1.05, 0.2], [0.72, 0.42], [0.42, 0.5], [-1.0, 0.5]];
    V([
      paint(extrude(nose, 0.4), COL.white),
      paint(box(1.62, 0.05, 0.41, -0.19, 0.17, 0), COL.teal),
      ...Array.from({ length: 6 }, (_, i) => paint(box(0.14, 0.1, 0.41, -0.86 + i * 0.22, 0.37, 0), 0x35506a)),
      // 강한 자석(앞뒤 두 무리) — 몸통 아래
      ...[-0.6, -0.4, 0.2, 0.4].map((x, i) => paint(box(0.16, 0.06, 0.42, x, 0.07, 0), i % 2 ? COL.red : COL.blue)),
      ...[-0.82, 0.62].map((x) => paint(box(0.05, 0.06, 0.3, x, 0.075, 0), COL.steel))
    ], this.train);
    for (const x of [-0.82, 0.62]) {
      const w = V([...wheelG(WR, 0.05).map((g) => g.translate(0, 0, 0.17)), ...wheelG(WR, 0.05).map((g) => g.translate(0, 0, -0.17)), paint(cylZ(0.012, 0.34, 0, 0, 0, 10), COL.steel)], this.train);
      w.position.set(x, 0.045, 0);
      this.wheels.push(w);
    }
    this.pushes = [-0.5, 0.3].map(() => new Arrow3(red, 0.016));
    this.air = new Arrow3(c.M.push, 0.016);
    for (const a of [...this.pushes, this.air]) this.pushG.add(a.group);
    f.tags(this.pushG, [[L.coil, -1.0, 0.04, 0.48], [L.strong, -0.3, 0.04, 0.48], [L.wheel, 0.62, 0.04, 0.48]], 0.045);
    this.pushTag = f.tag(this.pushG, L.push, -0.1, 0.72, 0.26, 0.045);
    this.airTag = f.tag(this.pushG, L.air, 1.2, 0.5, 0.1, 0.045);
    DEV.report[MAGLEV.id] = () => ({ mode: this.mode, auto: this.auto, gap: this.gap, cur: this.cur, landed: this.landed, v: this.v, h: this.h, got: this.got, 구름오차: this.wheels[0]!.rotation.z, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const mode = picks(b, 'mode', X.modes, 0, (i) => this.act(() => this.setMode(i), true));
    const auto = picks(b, 'auto', X.auto, 0, (i) => this.act(() => this.setAuto(i === 0), true));
    const row = addRow(b, btn(X.poke[0]!, 'up', () => this.act(() => this.poke(-1), true)), btn(X.poke[1]!, 'down', () => this.act(() => this.poke(1), true)));
    const bars = document.createElement('div');
    b.appendChild(bars);
    const gap = bar(bars, X.gap, [0.45, 0.65]);
    const cur = bar(bars, X.cur);
    const s = p.slider({ label: X.speed, min: 0, max: 100, step: 5, value: 0, ends: X.ends as [string, string], format: (v) => fill(X.fmt, { 수: v }), onInput: (v) => this.act(() => this.setSpeed(v / 100), true) });
    s.input.dataset.k = 'speed';
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { mode, auto, slider: s, pull: [auto.row, row, bars], push: [s.el], todo, gap, cur, ask };
  }
  protected sync(): void {
    this.pullG.visible = this.mode === 0;
    this.pushG.visible = this.mode === 1;
    const u = this.ui;
    if (!u) return;
    u.mode.set(this.mode);
    u.auto.set(this.auto ? 0 : 1);
    u.slider.set(Math.round(this.want * 100));
    u.pull.forEach((e) => show(e, this.mode === 0));
    u.push.forEach((e) => show(e, this.mode === 1));
    this.got.forEach((g, i) => u.todo.set(i, g));
  }
  protected reset(): void {
    this.mode = 0;
    this.auto = true;
    this.gap = G0;
    this.gv = 0;
    this.cur = 1;
    this.poked = 0;
    this.wait = 0;
    this.landed = false;
    this.want = 0;
    this.v = 0;
    this.h = 0;
    this.got = [false, false, false];
    this.asked = false;
    this.ui?.ask.show(null);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private say(k: 'info' | 'bad', t: string): void {
    if (!this.done) this.res?.set(k, t);
  }
  private setMode(i: number): void {
    this.mode = i;
    if (!this.done) this.res?.set('', '');
    if (i === 1) this.say('info', this.v > 0.02 ? X.roll : X.rest);
    this.sync();
  }
  private setAuto(on: boolean): void {
    this.auto = on;
    this.poked = 0;
    if (on) this.landed = false;
    // 끄면 그 순간의 전류로 굳는다(떠 있던 자리에서는 무게와 꼭 맞는 값)
    else if (!this.landed) this.cur = this.gap / G0;
    if (!this.done) this.res?.set('', '');
    this.sync();
  }
  /** d = −1 위로(틈이 좁아짐), +1 아래로 */
  private poke(d: number): void {
    if (this.landed) return this.say('info', X.again);
    this.gv += d * 0.11;
    this.poked = d;
    this.wait = 0;
    if (!this.done) this.res?.set('', '');
  }
  private setSpeed(v: number): void {
    this.want = v;
    this.sync();
    if (!this.done) this.res?.set('', '');
  }
  private mark(i: number, text: string, kind: 'info' | 'bad' = 'info'): void {
    if (!this.got[i]) {
      this.got[i] = true;
      this.sync();
    }
    this.say(kind, text);
    if (this.done || !this.got.every(Boolean)) return;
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
    const out: [number, () => void][] = [
      [0.8, () => this.poke(1)],
      [4.5, () => this.setAuto(false)],
      [5.5, () => this.poke(-1)],
      [9.5, () => this.setMode(1)],
      [10.5, () => this.setSpeed(0.3)],
      [13.5, () => this.setSpeed(0.8)]
    ];
    if (!this.easy) out.push([20, () => this.answer(2)]);
    return out;
  }
  tick(dt: number, t: number): void {
    if (this.mode === 0) this.tickPull(dt, t);
    else this.tickPush(dt);
  }
  private tickPull(dt: number, t: number): void {
    if (this.auto) {
      // 틈과 틈이 바뀌는 빠르기를 재어 전류를 고친다
      const goal = clamp(1 + (this.gap - G0) * 32 + this.gv * 5, 0.2, 2.2);
      this.cur = ease(this.cur, goal, dt, 45);
    }
    // 멈춘 자리에서도 뜬다: 무게 1, 끄는 힘 (전류·G0/틈)²
    const lift = (this.cur * G0) / Math.max(0.012, this.gap);
    if (!this.landed) {
      this.gv += (1 - Math.min(6, lift * lift)) * 1.3 * dt - (this.auto ? this.gv * 3 * dt : 0);
      this.gap += this.gv * dt;
      if (!this.auto) {
        if (this.gap <= 0 || this.gap >= GMAX) {
          const up = this.gap <= 0;
          this.gap = up ? 0 : GMAX;
          this.gv = 0;
          this.landed = true;
          if (this.open) this.mark(1, up ? X.stuck : X.fell, 'bad');
        }
      } else this.gap = clamp(this.gap, 0.004, GMAX);
    }
    if (this.auto && this.open && this.poked) {
      this.wait += dt;
      if (this.wait > 1.6 && Math.abs(this.gap - G0) < 0.006) {
        this.poked = 0;
        this.mark(0, X.held);
      }
    }
    const by = RAILY - 0.039;
    this.car.position.y = by - this.gap;
    const f = Math.min(2, lift * lift);
    this.glowM.color.setHex(0x6b4a34).lerp(new THREE.Color(0xffa640), clamp(this.cur / 2, 0, 1));
    this.pulls.forEach((a, i) => {
      const x = (i ? 1 : -1) * 0.62;
      const y = by - this.gap - 0.12;
      a.set(new THREE.Vector3(x, y, 0.2), new THREE.Vector3(x, y + 0.13 * f, 0.2));
    });
    const u = this.ui;
    if (u) {
      u.gap.set(this.gap / GMAX, '');
      u.cur.set(this.cur / 2.2, '', 'rgba(230,150,60,.85)');
    }
    void t;
  }
  private tickPush(dt: number): void {
    this.v = ease(this.v, this.want, dt, 1.1);
    const lift = clamp((this.v - LIFTV) / 0.2, 0, 1);
    const h0 = this.h;
    this.h = ease(this.h, lift * 0.05, dt, 4);
    this.dist += this.v * 1.9 * dt;
    this.train.position.y = 0.024 + 0.01 + this.h;
    // 닿아 있을 때만 구른다(뜨면 서서히 멈춘다)
    if (this.h < 0.003) for (const w of this.wheels) roll(w, this.dist, WR);
    else this.wheels.forEach((w) => (w.rotation.z -= this.v * 0.4 * dt));
    this.road.go(this.dist);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 30; i++) {
      const row = i % 2 ? 0.29 : -0.29;
      const x = ((((Math.floor(i / 2) * 0.18 - this.dist) % 2.7) + 2.7) % 2.7) - 1.35;
      this.coils.setMatrixAt(i, m.makeTranslation(x, 0.042, row));
    }
    this.coils.instanceMatrix.needsUpdate = true;
    const k = this.v * this.v;
    this.pushes.forEach((a, i) => {
      const x = i ? 0.3 : -0.5;
      const y = 0.09 + this.h;
      const len = Math.min(1, k / (LIFTV * LIFTV)) * 0.3;
      a.set(new THREE.Vector3(x, y, 0.27), new THREE.Vector3(x, y + (this.v > 0.03 ? len : 0), 0.27));
    });
    this.pushTag.visible = this.v > 0.1;
    const nose = 1.12;
    this.air.set(new THREE.Vector3(nose + k * 0.42, 0.3 + this.h, 0), new THREE.Vector3(nose, 0.3 + this.h, 0));
    this.airTag.visible = k > 0.03;
    if (!this.open) return;
    if (h0 <= 0.008 && this.h > 0.008) this.mark(2, X.fly);
    else if (this.res?.kind() === '' && Math.abs(this.v - this.want) < 0.03 && this.h < 0.004) this.say('info', this.want > 0.02 ? X.roll : X.rest);
    else if (this.res?.kind() === '' && this.h > 0.008) this.say('info', X.fly);
  }
}

export function buildMaglev(f: Frame): Part {
  const l = new MagLab(f);
  l.mount({ dist: 2.95, h: 0.65, look: 0.58, notes: X.notes });
  photoStand(f.c, f.slot, 0, { lx: 2.3, lz: -0.2, y: 1.35, width: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
