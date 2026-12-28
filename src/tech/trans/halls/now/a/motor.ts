// now-motor 전동기와 회생 제동 — 두 모형을 가운데서 번갈아 보인다.
// ① 전동기 속: 축 = z(보는 사람 쪽), 자기장 +x(왼쪽 N → 오른쪽 S). 코일 A 변의 각 θ, 전류가 +z 로 흐르는 변은 위로 힘을 받는다(z × x = y).
//    돌리는 힘 ∝ 전류 방향 s · cosθ. 정류자가 있으면 cosθ 의 부호가 바뀔 때 s 도 바뀌어 늘 한쪽으로 돌고, 갈라지지 않은 고리면 s 가 그대로라 자기장과 나란해지는 데서 멈춘다.
// ② 차: 가속 = 전지 → 전동기 → 바퀴, 브레이크 = 바퀴 → 전동기(발전기) → 전지. 되찾는 몫은 쓴 것의 0.6(체험용).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Arrow3, type Part, btn } from '../common';
import { MOTOR, X_MOTOR as X, fill } from '../data';
import { Asker, DEV, Lab, Todo, addRow, bar, picks, show, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, cylX, cylZ, join, paint, rodG, type V3 } from '../mech';
import { Dots, Path, Road, carShape, clear, extrude, pairG, roll, wheelG } from '../props';

const Y = 0.56;
const RC = 0.25;
const ZB = -0.32;
const ZF = 0.16;
const ZC = 0.3;
const RK = 0.075;
const S0 = -1.05;
const LEFT: V3[] = [[-0.226, 0.1, 0.62], [-0.32, 0.05, 0.62], [-0.32, 0.05, ZC], [-RK - 0.014, 0.05, ZC], [-RK - 0.014, Y, ZC]];
const RIGHT: V3[] = LEFT.map(([x, y, z]) => [-x, y, z] as V3);
const COIL: V3[] = [[RK, 0, ZC - 0.06], [RC, 0, ZF], [RC, 0, ZB], [-RC, 0, ZB], [-RC, 0, ZF], [-RK, 0, ZC - 0.06]];
const REGEN = 0.6;
const COST = 0.3;
const CR = 0.15;

class MotorLab extends Lab {
  private bench = new THREE.Group();
  private car = new THREE.Group();
  private rotor = new THREE.Group();
  private comm: THREE.Mesh;
  private rings: THREE.Mesh;
  private brushes: THREE.Mesh[];
  private cell = new THREE.Group();
  private lever: THREE.Mesh;
  private dots: Dots;
  private carDots: Dots;
  private forces: Arrow3[];
  private paths = { left: new Path(LEFT), right: new Path(RIGHT), coil: new Path(COIL), wire: new Path([[-0.06, 0.26, 0], [0.2, 0.26, 0], [0.2, 0.24, 0], [0.5, 0.24, 0]]) };
  private benchTags: THREE.Mesh[];
  private carTags: THREE.Mesh[];
  private wheels: THREE.Mesh[] = [];
  private carRotor: THREE.Mesh;
  private charge: THREE.Mesh;
  private road: Road;
  // 상태
  private mode = 0;
  private power = false;
  private split = true;
  private dir = 1;
  private th = S0;
  private om = 0;
  private run = 0;
  private still = 0;
  /** 바꾼 뒤 아직 어떻게 되었는지 말하지 않았나(결과 줄에 다른 글이 떠 있어도 해낸 일은 표시한다) */
  private fresh = true;
  private flow = 0;
  private v = 0;
  private dist = 0;
  private energy = 1;
  private pedal: 'go' | 'brake' | '' = '';
  private used = 0;
  private back = 0;
  private got = [false, false, false];
  private asked = false;
  private ui: { mode: Picks; bench: HTMLElement[]; car: HTMLElement[]; power: Picks; comm: Picks; dir: Picks; todo: Todo; cell: Bar; speed: Bar; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, MOTOR, X);
    const { c } = f;
    f.g.add(this.bench, this.car);
    const V = (list: THREE.BufferGeometry[], p: THREE.Object3D = this.bench): THREE.Mesh => {
      const m = new THREE.Mesh(join(list), c.M.vc);
      p.add(m);
      return m;
    };
    // ── 전동기 속 ──
    const wires: THREE.BufferGeometry[] = [];
    for (const [path, col] of [[LEFT, COL.red], [RIGHT, COL.navy]] as const)
      for (let i = 1; i < path.length - 1; i++) wires.push(paint(rodG(path[i - 1]!, path[i]!, 0.011, 10), col), paint(cylZ(0.012, 0.012, ...path[i]!, 10), col));
    V([
      paint(box(1.5, 0.03, 1.2, 0, 0.015, 0.1), COL.wood),
      // 자석 둘과 쇠 받침
      paint(box(0.2, 0.46, 0.46, -0.42, Y, -0.08), COL.red),
      paint(box(0.2, 0.46, 0.46, 0.42, Y, -0.08), COL.blue),
      ...[-1, 1].map((s) => paint(box(0.08, 0.76, 0.46, s * 0.56, 0.41, -0.08), COL.steel)),
      ...[-1, 1].map((s) => paint(box(0.16, 0.3, 0.3, s * 0.44, 0.18, -0.08), COL.steel)),
      // 축받침 둘
      ...[ZB - 0.1, ZC + 0.14].map((z) => paint(box(0.05, Y + 0.02, 0.04, 0, Y / 2 + 0.01, z), COL.dark)),
      ...[ZB - 0.1, ZC + 0.14].map((z) => paint(cylZ(0.035, 0.044, 0, Y, z, 18), COL.brass)),
      // 전지를 잡아 전선에 잇는 쇠판 둘(전지를 거꾸로 끼워도 양 끝이 닿는다)
      ...[-1, 1].map((s) => paint(box(0.012, 0.13, 0.08, s * 0.226, 0.095, 0.62), COL.brass)),
      ...wires
    ]);
    this.rotor.position.y = Y;
    this.bench.add(this.rotor);
    const cu: THREE.BufferGeometry[] = [paint(cylZ(0.012, ZC + 0.18 - ZB + 0.1, 0, 0, (ZC + 0.18 + ZB - 0.1) / 2, 12), COL.steel)];
    for (let i = 1; i < COIL.length; i++) cu.push(paint(rodG(COIL[i - 1]!, COIL[i]!, 0.017, 12), i <= 2 ? COL.copper : i === 3 ? 0xb06a3e : 0x9a5a34));
    V(cu, this.rotor);
    // 정류자(두 조각, 사이가 벌어짐): A 쪽 조각은 +x 반, B 쪽 조각은 −x 반
    const half = (a: number, col: number): THREE.BufferGeometry => paint(new THREE.CylinderGeometry(RK, RK, 0.13, 20, 1, false, a + 0.12, Math.PI - 0.24).rotateX(Math.PI / 2).translate(0, 0, ZC), col);
    this.comm = V([half(0, COL.brass), half(Math.PI, COL.gold), paint(cylZ(RK * 0.62, 0.134, 0, 0, ZC, 20), COL.black)], this.rotor);
    this.rings = V([paint(cylZ(RK, 0.045, 0, 0, ZC - 0.042, 28), COL.brass), paint(cylZ(RK, 0.045, 0, 0, ZC + 0.042, 28), COL.gold), paint(cylZ(RK * 0.62, 0.134, 0, 0, ZC, 20), COL.black)], this.rotor);
    this.brushes = [-1, 1].map((s) => V([paint(box(0.012, Y + 0.02 - 0.03, 0.04, s * (RK + 0.008), (Y + 0.05) / 2, 0), s < 0 ? COL.red : COL.navy), paint(box(0.02, 0.05, 0.045, s * (RK + 0.011), Y, 0), COL.dark), paint(box(0.05, 0.03, 0.14, s * (RK + 0.02), 0.045, 0), COL.black)]));
    this.cell.position.set(0, 0.1, 0.62);
    this.bench.add(this.cell);
    V([paint(cylX(0.066, 0.26, 0.04), COL.black), paint(cylX(0.067, 0.14, -0.1), COL.gold), paint(cylX(0.026, 0.05, -0.195), COL.steel), paint(cylX(0.05, 0.05, 0.195), COL.steel), paint(box(0.05, 0.012, 0.004, -0.1, 0, 0.067), COL.black), paint(box(0.012, 0.05, 0.004, -0.1, 0, 0.067), COL.black), paint(box(0.05, 0.012, 0.004, 0.08, 0, 0.067), COL.white)], this.cell);
    // 스위치: 왼쪽 전선 위의 여닫는 막대
    V([paint(box(0.06, 0.04, 0.05, -0.32, 0.05, 0.54), COL.dark), paint(box(0.06, 0.04, 0.05, -0.32, 0.05, 0.4), COL.dark)]);
    this.lever = V([paint(box(0.024, 0.02, 0.16, 0, 0, -0.07), COL.gold), paint(box(0.03, 0.05, 0.03, 0, 0.03, -0.14), COL.red)]);
    this.lever.position.set(-0.32, 0.08, 0.54);
    this.dots = new Dots(this.bench, 90, 0.013, 0xffe26a);
    this.forces = [0, 1].map(() => new Arrow3(c.M.push, 0.014));
    for (const a of this.forces) this.bench.add(a.group);
    const L = X.labels;
    this.benchTags = [f.tags(this.bench, [[L.n, -0.42, Y + 0.3, 0.16], [L.s, 0.42, Y + 0.3, 0.16], [L.cell, 0.42, 0.1, 0.62], [L.brush, 0.2, 0.45, ZC + 0.06]]), f.tag(this.bench, L.comm, 0.0, Y - 0.17, ZC + 0.18), f.tag(this.bench, L.ring, 0.0, Y - 0.17, ZC + 0.18)];

    // ── 차 ──
    this.road = new Road(this.car, 2.7, 0.9, 'road');
    this.road.mesh.position.y = 0.02;
    V([paint(box(2.74, 0.018, 0.94, 0, 0.009, 0), COL.dark)], this.car);
    const body = new THREE.Group();
    body.position.y = 0.02;
    this.car.add(body);
    V([
      paint(box(1.7, 0.03, 0.5, 0, 0.16, 0), COL.steel),
      paint(box(0.6, 0.15, 0.44, -0.36, 0.255, 0), 0x3b6ea8),
      paint(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 28, 1, true, -0.4, Math.PI + 0.8).rotateX(Math.PI / 2).translate(0.58, CR, 0), COL.steel),
      paint(cylZ(0.016, 0.62, -0.58, CR, 0, 14), COL.steel),
      ...pairG([[-0.06, 0.26, 0], [0.2, 0.26, 0], [0.2, 0.24, 0], [0.5, 0.24, 0]], 0.07, 0.01, COL.red, COL.navy)
    ], body);
    this.carRotor = V([paint(cylZ(0.016, 0.62, 0, 0, 0, 14), COL.steel), paint(cylZ(0.086, 0.2, 0, 0, 0, 26), COL.copper), ...[0, 1, 2].map((i) => paint(box(0.176, 0.02, 0.204).rotateZ((i * Math.PI) / 3), 0x8c4f2c))], body);
    this.carRotor.position.set(0.58, CR, 0);
    for (const x of [-0.58, 0.58]) {
      const w = V([...wheelG(CR, 0.09).map((g) => g.translate(0, 0, 0.31)), ...wheelG(CR, 0.09).map((g) => g.translate(0, 0, -0.31))], body);
      w.position.set(x, CR, 0);
      this.wheels.push(w);
    }
    // 전지 앞면의 남은 양(왼쪽 끝이 원점)
    this.charge = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.01).translate(0.26, 0, 0), new THREE.MeshBasicMaterial({ color: 0x67e08a, toneMapped: false }));
    this.charge.position.set(-0.62, 0.255, 0.226);
    body.add(this.charge);
    const shell = new THREE.Mesh(extrude(carShape(2.0), 0.6).translate(0, 0.14, 0), clear(c));
    shell.renderOrder = 2;
    body.add(shell);
    this.carDots = new Dots(body, 40, 0.017, 0xffe26a);
    this.carTags = [f.tag(this.car, L.motor, 0.58, 0.56, 0.4), f.tag(this.car, L.gen, 0.58, 0.56, 0.4), f.tags(this.car, [[L.cell, -0.36, 0.08, 0.5], [L.wheel, 0.9, 0.08, 0.5]])];
    this.forces.forEach((a) => (a.group.visible = false));
    DEV.report[MOTOR.id] = () => ({ mode: this.mode, power: this.power, split: this.split, dir: this.dir, th: this.th, om: this.om, v: this.v, energy: this.energy, used: this.used, back: this.back, got: this.got, 구름오차: this.wheels[0]!.rotation.z + this.dist / CR, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const mode = picks(b, 'mode', X.modes, 0, (i) => this.act(() => this.setMode(i), true));
    const power = picks(b, 'power', X.power, 0, (i) => this.act(() => this.setPower(i === 1), true));
    const comm = picks(b, 'comm', X.comm, 0, (i) => this.act(() => this.setComm(i === 0), true));
    const dir = picks(b, 'dir', X.dir, 0, (i) => this.act(() => this.setDir(i === 0 ? 1 : -1), true));
    const row = addRow(b, btn(X.go, 'go', () => this.act(() => this.press('go'), true)), btn(X.brake, 'brake', () => this.act(() => this.press('brake'), true)));
    const box1 = document.createElement('div');
    b.appendChild(box1);
    const cell = bar(box1, X.cell);
    const speed = bar(box1, X.speed);
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { mode, bench: [power.row, comm.row, dir.row], car: [row, box1], power, comm, dir, todo, cell, speed, ask };
  }
  protected sync(): void {
    this.bench.visible = this.mode === 0;
    this.car.visible = this.mode === 1;
    this.comm.visible = this.split;
    this.rings.visible = !this.split;
    this.benchTags[1]!.visible = this.split;
    this.benchTags[2]!.visible = !this.split;
    this.brushes.forEach((m, i) => (m.position.z = ZC + (this.split ? 0 : i ? 0.042 : -0.042)));
    this.cell.rotation.y = this.dir > 0 ? 0 : Math.PI;
    this.lever.rotation.x = this.power ? 0 : 0.75;
    const u = this.ui;
    if (!u) return;
    u.mode.set(this.mode);
    u.power.set(this.power ? 1 : 0);
    u.comm.set(this.split ? 0 : 1);
    u.dir.set(this.dir > 0 ? 0 : 1);
    u.bench.forEach((e) => show(e, this.mode === 0));
    u.car.forEach((e) => show(e, this.mode === 1));
    this.got.forEach((g, i) => u.todo.set(i, g));
  }
  protected reset(): void {
    this.mode = 0;
    this.fresh = true;
    this.power = !this.open;
    this.split = true;
    this.dir = 1;
    this.th = S0;
    this.om = 0;
    this.run = 0;
    this.still = 0;
    this.v = 0;
    this.energy = 1;
    this.pedal = '';
    this.used = 0;
    this.back = 0;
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
    this.fresh = true;
    if (!this.done) this.res?.set('', '');
    this.sync();
  }
  private setPower(on: boolean): void {
    this.power = on;
    this.fresh = true;
    this.run = 0;
    this.still = 0;
    // 코일이 자기장과 나란한 자리에 멈춰 있으면 살짝 비켜 놓는다(손으로 톡 민 셈)
    if (on && Math.abs(Math.cos(this.th)) < 0.15) this.th += 0.25;
    if (!this.done) this.res?.set('', '');
    this.sync();
  }
  private setComm(split: boolean): void {
    this.split = split;
    this.fresh = true;
    this.th = S0 * (split ? 1 : this.dir);
    this.om = 0;
    this.run = 0;
    this.still = 0;
    if (!this.done) this.res?.set('', '');
    this.sync();
  }
  private setDir(d: number): void {
    this.dir = d;
    this.fresh = true;
    this.run = 0;
    this.still = 0;
    if (Math.abs(Math.cos(this.th)) < 0.15) this.th += 0.2 * d;
    if (!this.done) this.res?.set('', '');
    this.sync();
  }
  private press(k: 'go' | 'brake'): void {
    if (k === 'go') {
      if (this.energy < COST * 0.6) return this.say('info', X.low);
      if (this.v > 0.98) return this.say('info', X.top);
      this.pedal = 'go';
      this.say('info', X.accel);
      return;
    }
    if (this.v < 0.05) {
      this.pedal = '';
      this.say('info', X.still);
      return;
    }
    this.pedal = 'brake';
    this.say('info', X.regen);
  }
  private mark(i: number, text: string): void {
    this.fresh = false;
    if (!this.got[i]) {
      this.got[i] = true;
      this.sync();
    }
    this.say('info', text);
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
      [0.6, () => this.setPower(true)],
      [6.5, () => this.setComm(false)],
      [13.5, () => this.setMode(1)],
      [14.3, () => this.press('go')],
      [17.8, () => this.press('brake')]
    ];
    if (!this.easy) out.push([25, () => this.answer(0)]);
    return out;
  }
  tick(dt: number): void {
    this.flow += dt;
    if (this.mode === 0) this.tickBench(dt);
    else this.tickCar(dt);
  }
  private tickBench(dt: number): void {
    const cos = Math.cos(this.th);
    // A 변의 전류 방향(+1 = 보는 사람 쪽)
    const s = this.power ? (this.split ? Math.sign(cos) || 1 : 1) * this.dir : 0;
    const drag = this.split ? 1.1 : 2.6;
    this.om += (s * cos * 11 - drag * this.om) * dt;
    if (!this.power) this.om *= Math.exp(-dt * 0.8);
    this.th += this.om * dt;
    this.rotor.rotation.z = this.th;
    if (this.power && this.open) {
      if (this.split) {
        this.run += Math.abs(this.om) * dt;
        if (this.run > 9 && this.fresh) this.mark(0, this.dir > 0 ? X.turning : X.turningBack);
      } else {
        this.still = Math.abs(this.om) < 0.05 && Math.abs(cos) < 0.05 ? this.still + dt : 0;
        if (this.still > 0.4 && this.fresh) this.mark(1, X.stuck);
      }
    }
    // 힘 화살표: 전류가 +z 인 변은 위로, −z 인 변은 아래로
    const ax = Math.cos(this.th) * RC;
    const ay = Y + Math.sin(this.th) * RC;
    const zz = -0.08;
    this.forces.forEach((a, i) => {
      const k = (i ? -1 : 1) * s;
      const [x, y] = i ? [-ax, 2 * Y - ay] : [ax, ay];
      a.set(new THREE.Vector3(x, y + k * 0.025, zz), new THREE.Vector3(x, y + k * (s ? 0.2 : 0.025), zz));
    });
    // 전류: 전지 + → 솔 → 코일 → 다른 솔 → 전지 −
    let n = 0;
    if (this.power) {
      const u = this.flow * 0.35;
      const line = (p: Path, m: number, back: boolean, f: (v: V3) => V3): void => {
        for (let i = 0; i < m; i++) {
          const a = (i / m + u / p.len) % 1;
          this.dots.put(n++, ...f(p.get(back ? 1 - a : a)));
        }
      };
      const dz = this.split ? 0 : 0.042;
      const lift = (d: number) => ([x, y, z]: V3): V3 => [x, y + 0.012, z + (Math.abs(z - ZC) < 0.01 ? d : 0)];
      line(this.paths.left, 10, this.dir < 0, lift(-dz));
      line(this.paths.right, 10, this.dir > 0, lift(dz));
      const [cs, sn] = [Math.cos(this.th), Math.sin(this.th)];
      // 길은 A 앞 → A 뒤(−z) → B 뒤 → B 앞. s = +1 이면 거꾸로
      line(this.paths.coil, 16, s > 0, ([x, , z]) => [x * cs, Y + x * sn, z]);
    }
    this.dots.show(n);
  }
  private tickCar(dt: number): void {
    const v0 = this.v;
    if (this.pedal === 'go') {
      this.v = Math.min(1, this.v + dt * 0.42);
      const cost = COST * (this.v * this.v - v0 * v0);
      this.energy -= cost;
      this.used += cost;
      if (this.v >= 1 || this.energy <= 0.02) {
        this.pedal = '';
        if (this.open) this.say('info', this.v >= 1 ? X.top : X.low);
      }
    } else if (this.pedal === 'brake') {
      this.v = Math.max(0, this.v - dt * 0.36);
      const got = COST * REGEN * (v0 * v0 - this.v * this.v);
      this.energy += got;
      this.back += got;
      if (this.v <= 0) {
        this.pedal = '';
        if (this.open) this.mark(2, fill(X.back, { 쓴: Math.round(this.used * 100), 찾은: Math.floor(this.back * 100) }));
      }
    }
    this.dist += this.v * 0.9 * dt;
    for (const w of this.wheels) roll(w, this.dist, CR);
    roll(this.carRotor, this.dist, CR);
    this.road.go(this.dist);
    this.charge.scale.x = Math.max(0.02, this.energy);
    this.carTags[0]!.visible = this.pedal !== 'brake';
    this.carTags[1]!.visible = this.pedal === 'brake';
    let n = 0;
    if (this.pedal) {
      const p = this.paths.wire;
      const d = this.pedal === 'go' ? 1 : -1;
      for (const s of [1, -1])
        for (let i = 0; i < 7; i++) {
          const a = (((i / 7 + (s * d * this.flow * 0.3) / p.len) % 1) + 1) % 1;
          const [x, y, z] = p.get(a);
          this.carDots.put(n++, x, y + 0.004, z + s * 0.035, 1, d > 0 ? 0xffe26a : 0x7dff9a);
        }
    }
    this.carDots.show(n);
    const u = this.ui;
    if (!u) return;
    u.cell.set(this.energy, `${Math.round(this.energy * 100)}`, 'rgba(60,170,100,.85)');
    u.speed.set(this.v, '');
  }
}

export function buildMotor(f: Frame): Part {
  const l = new MotorLab(f);
  l.mount({ dist: 2.35, h: 1.05, look: 0.42, side: 0.55, notes: X.notes });
  return { update: (dt, t) => l.update(dt, t) };
}
