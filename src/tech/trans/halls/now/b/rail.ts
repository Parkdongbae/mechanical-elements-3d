// now-rail 땅속과 땅 위의 전동차 — 두 칸 전동차(차축 여덟, 앞 = 오른쪽). 열차는 가운데 있고 침목과 전봇대가 뒤로 흐른다. 오르막에서는 길 전체가 기운다.
// 힘(체험용): 켠 전동기 n 개, 오르막에서 가속 = 0.22 × (n − 4.5). 다섯 개부터 오르고, 모자라면 느려지다 멈춘다.
// 전기는 위쪽 전선에서 들어와 전동기를 지나 레일로 돌아간다. 뒤쪽 그림판 = 서울~부산 시간 견주기(4시간 10분 · 2시간 40분).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { Board, ease, el, btn, photoStand, type Part } from '../common';
import { RAIL, X_RAIL as X, fill } from '../data';
import { Asker, DEV, Lab, Todo, addRow, bar, show, type Bar, type Frame } from '../kit';
import { COL, box, cylZ, join, paint, rodG } from '../mech';
import { Dots, Road, clear, railWheelG } from '../props';

const N = 8;
const R = 0.068;
const GAP = 0.3;
const CARS = [-0.72, 0.72];
const AX = CARS.flatMap((c) => [c - 0.5, c - 0.28, c + 0.28, c + 0.5]);
const WIRE = 0.78;
const NEED = 4.5;
const HILL = 5;
const TILT = 0.085;
/** 서울~부산 걸린 시간(분) */
const MIN = [250, 160];
const M4 = new THREE.Matrix4();

class RailLab extends Lab {
  private train = new THREE.Group();
  private axles: THREE.InstancedMesh;
  private lamps: Dots;
  private dots: Dots;
  private road: Road;
  private poles: THREE.Group;
  private legs: THREE.Mesh[];
  private board: Board;
  private on: boolean[] = [];
  private phase: '' | 'flat' | 'hill' | 'top' = '';
  /** 오르다 힘이 모자라 멈춘 채인가 */
  private stuck = false;
  private s = 0;
  private v = 0;
  private dist = 0;
  private tilt = 0;
  private flow = 0;
  private race = -1;
  private raceDrawn = -1;
  private got = [false, false];
  private asked = false;
  private ui: { axles: HTMLButtonElement[]; todo: Todo; barBox: HTMLElement; bar: Bar; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, RAIL, X);
    const { c } = f;
    f.g.add(this.train);
    const V = (list: THREE.BufferGeometry[], p: THREE.Object3D = this.train): THREE.Mesh => {
      const m = new THREE.Mesh(join(list), c.M.vc);
      p.add(m);
      return m;
    };
    // 길바닥 판(윗면이 y = 0), 레일. 바퀴 바닥 = 레일 윗면 y = 0.03
    V([paint(box(3.1, 0.05, 0.62, 0, -0.026, 0), COL.dark), ...[-1, 1].map((k) => paint(box(3.1, 0.026, 0.024, 0, 0.017, (k * GAP) / 2), COL.steel))]);
    this.road = new Road(this.train, 3.1, 0.6, 'rail', GAP);
    this.road.mesh.position.y = 0.002;
    const y0 = 0.03;
    const body: THREE.BufferGeometry[] = [];
    const glass: THREE.BufferGeometry[] = [];
    CARS.forEach((cx, k) => {
      body.push(
        paint(box(1.34, 0.05, 0.36, cx, y0 + 0.19, 0), COL.steel),
        paint(box(1.34, 0.3, 0.02, cx, y0 + 0.36, -0.18), COL.white),
        paint(box(1.34, 0.03, 0.38, cx, y0 + 0.52, 0), COL.white),
        paint(box(1.34, 0.05, 0.385, cx, y0 + 0.235, 0), COL.teal),
        ...[-0.66, 0.66].map((x) => paint(box(0.02, 0.3, 0.36, cx + x, y0 + 0.36, 0), COL.white)),
        ...[-0.4, 0, 0.4].map((x) => paint(box(0.16, 0.1, 0.12, cx + x, y0 + 0.26, -0.1), COL.blue)),
        ...[-0.39, 0.39].map((x) => paint(box(0.34, 0.03, 0.2, cx + x, y0 + 0.13, 0), COL.dark)),
        ...[-0.39, 0.39].map((x) => paint(box(0.1, 0.05, 0.1, cx + x, y0 + 0.155, 0), COL.dark))
      );
      glass.push(paint(box(1.3, 0.26, 0.012, cx, y0 + 0.38, 0.18), COL.white));
      if (k === 1) body.push(paint(box(0.012, 0.15, 0.28, cx + 0.672, y0 + 0.41, 0), 0x35506a), paint(box(0.012, 0.03, 0.05, cx + 0.673, y0 + 0.28, 0.12), COL.gold), paint(box(0.012, 0.03, 0.05, cx + 0.673, y0 + 0.28, -0.12), COL.gold));
    });
    body.push(paint(box(0.12, 0.05, 0.12, 0, y0 + 0.2, 0), COL.black));
    // 전기를 받는 팔(전선에 닿음)
    body.push(paint(rodG([0.5, y0 + 0.535, 0], [0.64, y0 + 0.62, 0], 0.01), COL.dark), paint(rodG([0.64, y0 + 0.62, 0], [0.54, WIRE - 0.014, 0], 0.01), COL.dark), paint(box(0.05, 0.014, 0.24, 0.54, WIRE - 0.012, 0), COL.copper));
    // 차축마다 전동기 통
    for (const x of AX) body.push(paint(cylZ(0.042, 0.13, x, y0 + R, 0.02, 18), 0x7b858f));
    V(body);
    const gm = new THREE.Mesh(join(glass), clear(c));
    gm.renderOrder = 2;
    this.train.add(gm);
    this.axles = new THREE.InstancedMesh(join([...railWheelG(R, 0.03, 0, GAP / 2, 1), ...railWheelG(R, 0.03, 0, -GAP / 2, -1), paint(cylZ(0.014, GAP + 0.06, 0, 0, 0, 12), COL.steel)]), c.M.vc, N);
    this.axles.frustumCulled = false;
    this.train.add(this.axles);
    this.lamps = new Dots(this.train, N, 0.024, 0x3a4048);
    this.dots = new Dots(this.train, 90, 0.011, 0xffe26a);
    V([paint(rodG([-1.55, WIRE, 0], [1.55, WIRE, 0], 0.006), COL.copper)]);
    this.poles = new THREE.Group();
    this.train.add(this.poles);
    V([-1.1, 0, 1.1].flatMap((x) => [paint(box(0.03, WIRE + 0.08, 0.03, x, (WIRE + 0.08) / 2, -0.27), COL.steel), paint(rodG([x, WIRE + 0.05, -0.27], [x, WIRE + 0.012, 0], 0.008), COL.steel)]), this.poles);
    this.legs = [-1.2, 1.2].map((x) => {
      const m = V([paint(box(0.12, 1, 0.4, 0, 0.5, 0), COL.steel)], f.g);
      m.position.set(x, 0, 0.06);
      return m;
    });
    const L = X.labels;
    f.tags(this.train, [[L.wire, -0.82, WIRE + 0.07, 0.05], [L.rail, 0.9, 0.0, 0.36], [L.motor, -0.72, 0.0, 0.36]], 0.045);
    this.board = new Board(1200, 300, 2.4, 0.6, (g, w, h) => this.draw(g, w, h));
    this.board.mesh.position.set(0, 1.32, -0.5);
    f.g.add(this.board.mesh);
    f.solid(join([paint(box(2.46, 0.66, 0.03, 0, 1.32, -0.522), COL.dark), ...[-1, 1].map((x) => paint(box(0.05, 1.0, 0.04, x, 0.5, -0.53), COL.steel))]));
    DEV.report[RAIL.id] = () => ({ on: this.on, n: this.count, phase: this.phase, s: this.s, v: this.v, dist: this.dist, race: this.race, got: this.got, result: this.res?.kind() });
  }
  private get count(): number {
    return this.on.filter(Boolean).length;
  }
  private draw(g: CanvasRenderingContext2D, w: number, h: number): void {
    const L = X.labels;
    g.fillStyle = '#eef4fb';
    g.fillRect(0, 0, w, h);
    const m = Math.max(0, this.race);
    const x0 = 250;
    const x1 = w - 330;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillStyle = '#1b2c44';
    g.font = `900 34px ${FONT}`;
    g.fillText(L.seoul, x0, 34);
    g.fillText(L.busan, x1, 34);
    X.trains.forEach((name, i) => {
      const y = 105 + i * 120;
      g.strokeStyle = '#9fb0c4';
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(x0, y + 26);
      g.lineTo(x1, y + 26);
      g.stroke();
      for (const x of [x0, x1]) {
        g.fillStyle = '#1b2c44';
        g.beginPath();
        g.arc(x, y + 26, 12, 0, 7);
        g.fill();
      }
      const k = Math.min(1, m / MIN[i]!);
      const x = x0 + (x1 - x0) * k;
      g.fillStyle = i ? '#3a86d8' : '#d8703c';
      roundRect(g, x - 42, y - 22, 84, 38, 12);
      g.fill();
      g.fillStyle = '#fff';
      for (let q = 0; q < 3; q++) g.fillRect(x - 30 + q * 22, y - 14, 14, 12);
      g.fillStyle = '#1b2c44';
      g.textAlign = 'left';
      g.font = `800 31px ${FONT}`;
      let fs = 31;
      while (g.measureText(name).width > x0 - 70) g.font = `800 ${--fs}px ${FONT}`;
      g.fillText(name, 18, y + 4);
      const t = Math.min(m, MIN[i]!);
      g.font = `900 38px ${FONT}`;
      g.fillStyle = k >= 1 ? '#1f7a4c' : '#1b2c44';
      g.fillText(fill(X.clock, { 시: Math.floor(t / 60), 분: Math.floor(t % 60) }), x1 + 62, y + 4);
      g.textAlign = 'center';
    });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    b.appendChild(el('p', 'nwl-sec', X.axles));
    const row = el('div', 'nwl-pick');
    const axles = AX.map((_, i) => {
      const q = btn(fill(X.axle, { 수: i + 1 }), `axle${i}`, () => this.act(() => this.flip(i), true), '');
      q.style.flex = '1 1 20%';
      row.appendChild(q);
      return q;
    });
    b.appendChild(row);
    addRow(b, btn(X.all, 'all', () => this.act(() => this.setAll(), true)), btn(X.climb, 'climb', () => this.act(() => this.climb(), true), 'mk-btn mk-btn-primary'));
    const barBox = el('div');
    b.appendChild(barBox);
    const br = bar(barBox, X.bar, [NEED / N, 1]);
    addRow(b, btn(X.race, 'race', () => this.act(() => this.startRace(), true)));
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { axles, todo, barBox, bar: br, ask };
  }
  protected sync(): void {
    AX.forEach((x, i) => this.lamps.put(i, x, 0.03 + R, 0.09, 1, this.on[i] ? 0x6dff9a : 0x3a4048));
    this.lamps.show(N);
    const u = this.ui;
    if (!u) return;
    u.axles.forEach((b, i) => {
      b.classList.toggle('sel', !!this.on[i]);
      b.setAttribute('aria-pressed', String(!!this.on[i]));
    });
    show(u.barBox, this.easy);
    u.bar.set(this.count / N, fill(X.force, { 수: this.count }));
    this.got.forEach((g, i) => u.todo.set(i, g));
  }
  protected reset(): void {
    this.on = AX.map((_, i) => (this.open ? i < 2 : true));
    this.phase = '';
    this.stuck = false;
    this.s = 0;
    this.v = 0;
    this.race = -1;
    this.got = [false, false];
    this.asked = false;
    this.ui?.ask.show(null);
    this.paintRace(true);
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private say(k: 'info' | 'bad', t: string): void {
    if (!this.done) this.res?.set(k, t);
  }
  private get busy(): boolean {
    if (!this.phase) return false;
    this.say('info', X.busy);
    return true;
  }
  private flip(i: number): void {
    if (this.busy) return;
    this.on[i] = !this.on[i];
    this.stuck = false;
    if (!this.done) this.res?.set('', '');
    this.sync();
  }
  private setAll(): void {
    if (this.busy) return;
    this.on = AX.map(() => true);
    this.stuck = false;
    if (!this.done) this.res?.set('', '');
    this.sync();
  }
  private climb(): void {
    if (this.busy) return;
    if (!this.count) return this.say('info', X.none);
    if (!this.done) this.res?.set('', '');
    this.phase = 'flat';
    this.stuck = false;
    this.s = 0;
  }
  private startRace(): void {
    this.race = 0;
    this.say('info', X.raceNow);
  }
  private paintRace(force = false): void {
    const k = Math.round(Math.max(0, this.race));
    if (!force && Math.abs(k - this.raceDrawn) < 3 && k < MIN[0]!) return;
    if (k === this.raceDrawn) return;
    this.raceDrawn = k;
    this.board.redraw();
  }
  private mark(i: number, text: string): void {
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
      [0.5, () => this.climb()],
      [8, () => this.setAll()],
      [9, () => this.climb()],
      [19, () => this.startRace()]
    ];
    if (!this.easy) out.push([29, () => this.answer(1)]);
    return out;
  }
  tick(dt: number): void {
    this.flow += dt;
    const n = this.count;
    let slope = 0;
    if (this.phase === 'flat') {
      this.v += (0.6 - this.v) * (1 - Math.exp(-dt * 3));
      this.s += this.v * dt;
      if (this.s > 0.9) {
        this.phase = 'hill';
        this.s = 0;
      }
    } else if (this.phase === 'hill') {
      slope = Math.min(1, this.s / 0.5);
      this.v = Math.min(1.1, this.v + dt * (0.22 * (n - NEED) * slope));
      this.s += Math.max(0, this.v) * dt;
      if (this.v <= 0) {
        this.v = 0;
        this.phase = '';
        this.stuck = true;
        this.say('bad', fill(X.slow, { 수: n }));
      } else if (this.s > HILL) {
        this.phase = 'top';
        this.s = 0;
      }
    } else if (this.phase === 'top') {
      this.v += ((this.s < 0.9 ? 0.7 : 0) - this.v) * (1 - Math.exp(-dt * 2.5));
      this.s += this.v * dt;
      if (this.v < 0.02) {
        this.v = 0;
        this.phase = '';
        this.mark(0, fill(X.up, { 수: n }));
      }
    } else if (!this.open) this.v = ease(this.v, 0.5, dt, 1);
    else {
      this.v = ease(this.v, 0, dt, 5);
      // 오르다 멈춘 뒤에는 기운 채로 있다가, 전동기를 바꾸거나 다시 오르면 평평한 데서 시작한다
      slope = this.stuck ? 1 : 0;
    }
    this.tilt = ease(this.tilt, slope * TILT, dt, 4);
    this.dist += this.v * dt;
    const base = 0.05;
    this.train.rotation.z = this.tilt;
    this.train.position.y = base + Math.sin(this.tilt) * 1.55;
    this.legs.forEach((m, i) => (m.scale.y = Math.max(0.01, this.train.position.y + Math.sin(this.tilt) * (i ? 1.2 : -1.2) - 0.05)));
    this.road.go(this.dist);
    this.poles.position.x = -(this.dist % 1.1) + 0.55;
    AX.forEach((x, i) => {
      M4.makeRotationZ(-this.dist / R).setPosition(x, 0.03 + R, 0);
      this.axles.setMatrixAt(i, M4);
    });
    this.axles.instanceMatrix.needsUpdate = true;
    // 전류: 전선 → 팔 → 켠 전동기 → 레일
    let k = 0;
    if (this.v > 0.03 && n && (this.phase || !this.open)) {
      const u = this.flow * 0.6;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12 + u / 2.05) % 1;
        this.dots.put(k++, -1.5 + a * 2.04, WIRE + 0.012, 0);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4 + u / 0.3) % 1;
        this.dots.put(k++, 0.54, WIRE - 0.02 - a * 0.22, 0.02);
      }
      for (let i = 0; i < 16; i++) {
        const a = (i / 16 + u / 3) % 1;
        this.dots.put(k++, 1.5 - a * 3, 0.036, GAP / 2);
      }
      AX.forEach((x, i) => {
        if (!this.on[i]) return;
        for (let q = 0; q < 2; q++) {
          const a = (q / 2 + u / 0.2) % 1;
          this.dots.put(k++, x, 0.24 - a * 0.2, 0.12);
        }
      });
    }
    this.dots.show(k);
    if (this.race >= 0 && this.race < MIN[0]!) {
      this.race = Math.min(MIN[0]!, this.race + dt * 38);
      if (this.race >= MIN[0]!) this.raceDrawn = -1; // 마지막 값은 꼭 다시 그린다(1분 모자란 채 남지 않게)
      this.paintRace();
      if (this.race >= MIN[0]!) this.mark(1, X.raceDone);
    }
  }
}

export function buildRail(f: Frame): Part {
  const l = new RailLab(f);
  l.mount({ dist: 3.2, h: 0.75, look: 0.72, notes: X.notes, wide: 1.12, bubbleY: 2.75 });
  photoStand(f.c, f.slot, 0, { lx: -2.35, lz: -0.2, y: 1.4, width: 1.05 });
  return { update: (dt, t) => l.update(dt, t) };
}
