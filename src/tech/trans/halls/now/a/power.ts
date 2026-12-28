// now-powertrain 동력 발생 장치 고르기 — 왼쪽에 힘을 채우는 곳, 가운데에 속이 비쳐 보이는 차(앞 = 오른쪽). 고른 장치의 부품만 보인다.
// 맞춤표 can(곳, 차): 내연 기관·하이브리드 = 주유소, 전기 자동차 = 콘센트, 플러그인 하이브리드 = 둘 중 하나, 수소 연료 전지 = 수소 충전소.
// 값·좋고 나쁨은 견주지 않는다. 배기관으로 나오는 것: 배기가스(회색) / 없음 / 물과 따뜻한 공기(옅은 하늘색).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, el, type Part } from '../common';
import { POWER, X_POW as X, fill } from '../data';
import { DEV, Lab, addRow, picks, setText, show, type Frame, type Picks } from '../kit';
import { COL, box, cylX, cylY, cylZ, join, paint, type V3 } from '../mech';
import { Dots, Path, Road, carShape, clear, extrude, pairG, roll, wheelG } from '../props';

const CX = 0.3;
const R = 0.15;
const FILL = 2.2;
const RUN = 3.6;
/** 0 콘센트 · 1 휘발유 · 2 수소 */
const TAKES: readonly (readonly number[])[] = [[1], [0], [1], [0, 1], [2]];
const GIVES: readonly (readonly number[])[] = [[0], [1], [2], [0, 1]];
/** 그 곳에서 채우는 것(없으면 −1). 둘 다 되면 콘센트부터 */
const takeAt = (place: number, car: number): number => TAKES[car]!.find((k) => GIVES[place]!.includes(k)) ?? -1;
const DAYS: readonly (readonly [number, number])[] = [[0, 1], [1, 3]];

const PORT: V3 = [-0.72, 0.42, 0.29];
const P = {
  fuel: new Path([[-0.5, 0.3, 0.1], [-0.2, 0.36, 0.1], [0.3, 0.36, 0.1], [0.46, 0.38, 0.05]]),
  elec: new Path([[0.2, 0.24, 0], [0.38, 0.24, 0], [0.38, 0.19, 0], [0.5, 0.19, 0]]),
  gas: new Path([[-0.5, 0.36, -0.06], [-0.3, 0.44, -0.06], [-0.12, 0.44, -0.06]]),
  cell: new Path([[0.12, 0.4, 0], [0.38, 0.4, 0], [0.38, 0.19, 0], [0.5, 0.19, 0]]),
  exh: new Path([[0.5, 0.24, -0.16], [0.2, 0.13, -0.2], [-0.95, 0.13, -0.2]]),
  /** 수소 연료 전지에서 만들어진 물이 나가는 관(엔진 자리가 아니라 연료 전지에서 시작한다) */
  water: new Path([[0, 0.33, -0.13], [0, 0.13, -0.2], [-0.95, 0.13, -0.2]])
};

class PowerLab extends Lab {
  private car = new THREE.Group();
  private sets: Record<'motor' | 'cell' | 'tank' | 'engine' | 'h2' | 'port' | 'cap' | 'pipe', THREE.Group>;
  private posts: THREE.Group[] = [];
  private hoses: THREE.Mesh[];
  private wheels: THREE.Mesh[] = [];
  private rotor: THREE.Mesh;
  private piston: THREE.Mesh;
  private dots: Dots;
  private puff: Dots;
  private road: Road;
  private place = 0;
  private kind = 0;
  private phase: '' | 'fill' | 'drive' = '';
  private src = 0;
  private day = 0;
  private quest = 0;
  private t = 0;
  private flow = 0;
  private v = 0;
  private dist = 0;
  private gotPlace = -1;
  private ui: { placeBox: HTMLElement; place: Picks; car: Picks; day: HTMLElement; go: HTMLButtonElement } | null = null;

  constructor(f: Frame) {
    super(f, POWER, X);
    const { c } = f;
    this.car.position.set(CX, 0.02, 0.05);
    f.g.add(this.car);
    this.road = new Road(f.g, 3.3, 1.0, 'road');
    this.road.mesh.position.set(0, 0.02, 0.05);
    f.solid(paint(box(3.34, 0.018, 1.04, 0, 0.009, 0.05), COL.dark));
    const grp = (list: THREE.BufferGeometry[], p: THREE.Object3D = this.car): THREE.Group => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(join(list), c.M.vc));
      p.add(g);
      return g;
    };
    const mesh = (list: THREE.BufferGeometry[]): THREE.Mesh => {
      const m = new THREE.Mesh(join(list), c.M.vc);
      this.car.add(m);
      return m;
    };
    mesh([paint(box(1.7, 0.03, 0.5, 0, 0.15, 0), COL.steel), paint(cylZ(0.016, 0.62, -0.58, R, 0, 14), COL.steel)]);
    this.sets = {
      motor: grp([paint(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 28, 1, true, -0.4, Math.PI + 0.8).rotateX(Math.PI / 2).translate(0.58, R, 0.02), COL.steel)]),
      cell: grp([paint(box(0.62, 0.1, 0.42, -0.12, 0.215, 0), 0x3b6ea8), ...Array.from({ length: 5 }, (_, i) => paint(box(0.09, 0.012, 0.36, -0.36 + i * 0.12, 0.271, 0), 0x8fc0ee)), ...pairG(P.elec.pts, 0.06, 0.009, COL.red, COL.navy)]),
      tank: grp([paint(box(0.26, 0.15, 0.36, -0.58, 0.36, 0), COL.fuel), ...pairG(P.fuel.pts, 0, 0.012, 0xb5622c, 0xb5622c)]),
      engine: grp([paint(box(0.2, 0.2, 0.26, 0.58, 0.38, 0.02), COL.dark), paint(box(0.22, 0.04, 0.28, 0.58, 0.49, 0.02), COL.red), ...[-0.08, 0.02, 0.12].map((z) => paint(cylY(0.024, 0.04, 0.58, 0.53, z, 14), COL.steel)), paint(box(0.05, 0.14, 0.05, 0.58, 0.23, 0.14), COL.steel)]),
      h2: grp([paint(cylZ(0.1, 0.36, -0.56, 0.36, 0, 28), COL.oxid), paint(cylZ(0.05, 0.42, -0.56, 0.36, 0, 20), COL.steel), paint(box(0.26, 0.16, 0.3, 0, 0.4, 0), 0x5b7fb5), ...Array.from({ length: 6 }, (_, i) => paint(box(0.014, 0.17, 0.31, -0.1 + i * 0.04, 0.4, 0), COL.white)), ...pairG(P.gas.pts, 0, 0.012, 0x3f8fbf, 0x3f8fbf), ...pairG(P.water.pts, 0, 0.018, COL.steel, COL.steel),...pairG(P.cell.pts, 0.06, 0.009, COL.red, COL.navy)]),
      port: grp([paint(cylZ(0.04, 0.03, PORT[0], PORT[1] - 0.06, PORT[2] + 0.02), COL.teal), paint(cylZ(0.025, 0.034, PORT[0], PORT[1] - 0.06, PORT[2] + 0.02), COL.black)]),
      cap: grp([paint(cylZ(0.04, 0.03, PORT[0] + 0.14, PORT[1] - 0.06, PORT[2] + 0.02), COL.gold), paint(cylZ(0.02, 0.036, PORT[0] + 0.14, PORT[1] - 0.06, PORT[2] + 0.02), COL.dark)]),
      pipe: grp(pairG(P.exh.pts, 0, 0.018, COL.steel, COL.steel))
    };
    this.rotor = mesh([paint(cylZ(0.016, 0.62, 0, 0, 0, 14), COL.steel), paint(cylZ(0.076, 0.17, 0, 0, 0.02, 26), COL.copper), ...[0, 1, 2].map((i) => paint(box(0.156, 0.02, 0.174, 0, 0, 0.02).rotateZ((i * Math.PI) / 3), 0x8c4f2c))]);
    this.rotor.position.set(0.58, R, 0);
    this.piston = mesh([paint(cylX(0.05, 0.03, 0, 0, 0), COL.gold), paint(box(0.034, 0.02, 0.09, 0, 0, 0), COL.dark)]);
    this.piston.position.set(0.695, 0.38, 0.02);
    for (const x of [-0.58, 0.58]) {
      const w = mesh([...wheelG(R, 0.09).map((g) => g.translate(0, 0, 0.31)), ...wheelG(R, 0.09).map((g) => g.translate(0, 0, -0.31))]);
      w.position.set(x, R, 0);
      this.wheels.push(w);
    }
    const shell = new THREE.Mesh(extrude(carShape(2.0), 0.6).translate(0, 0.14, 0), clear(c));
    shell.renderOrder = 2;
    this.car.add(shell);
    // 채우는 곳 셋
    const post = (x: number, z: number, list: THREE.BufferGeometry[]): void => {
      const g = grp(list, f.g);
      g.position.set(x, 0.02, z);
      this.posts.push(g);
    };
    post(-1.42, 0.28, [paint(box(0.12, 0.62, 0.1, 0, 0.31, 0), COL.steel), paint(box(0.18, 0.2, 0.05, 0, 0.6, 0.05), COL.white), ...[-0.035, 0.035].map((x) => paint(cylZ(0.014, 0.012, x, 0.6, 0.078, 12), COL.black)), paint(box(0.22, 0.03, 0.2, 0, 0.015, 0), COL.dark)]);
    post(-1.42, -0.2, [paint(box(0.26, 0.72, 0.2, 0, 0.36, 0), COL.red), paint(box(0.18, 0.14, 0.012, 0, 0.56, 0.104), COL.black), paint(box(0.3, 0.05, 0.24, 0, 0.74, 0), COL.white), paint(box(0.32, 0.03, 0.28, 0, 0.015, 0), COL.dark)]);
    post(-1.42, -0.2, [paint(box(0.26, 0.72, 0.2, 0, 0.36, 0), COL.blue), paint(box(0.18, 0.14, 0.012, 0, 0.56, 0.104), COL.black), paint(cylY(0.07, 0.5, -0.02, 0.28, -0.17, 20), COL.white), paint(box(0.3, 0.05, 0.24, 0, 0.74, 0), COL.white), paint(box(0.32, 0.03, 0.4, 0, 0.015, -0.06), COL.dark)]);
    const at = (dx: number): V3 => [CX + PORT[0] + dx, PORT[1] - 0.04, 0.05 + PORT[2] + 0.04];
    const hose = (a: V3, b: V3, col: number): THREE.Mesh => {
      const mid: V3 = [(a[0] + b[0]) / 2, 0.24, Math.max(a[2], b[2]) + 0.1];
      return f.solid(join([...pairG([a, mid, b], 0, 0.013, col, col), paint(cylZ(0.03, 0.09, b[0], b[1], b[2] + 0.03), col)]));
    };
    this.hoses = [hose([-1.42, 0.6, 0.36], at(0), COL.black), hose([-1.29, 0.5, -0.1], at(0.14), COL.dark), hose([-1.29, 0.5, -0.1], at(0.14), 0x3f6fa0)];
    this.dots = new Dots(this.car, 60, 0.015, 0xffe26a);
    this.puff = new Dots(this.car, 26, 0.04, 0xffffff, 0.5);
    const L = X.labels;
    const T = (s: THREE.Group, t: string, x: number, y: number, z: number): void => void f.tag(s, t, x, y, z, 0.045);
    T(this.sets.motor, L.motor, 0.6, 0.07, 0.5);
    T(this.sets.cell, L.cell, -0.1, 0.07, 0.5);
    T(this.sets.tank, L.tank, -0.62, 0.62, 0.32);
    T(this.sets.engine, L.engine, 0.62, 0.66, 0.32);
    T(this.sets.h2, L.h2, -0.66, 0.62, 0.32);
    T(this.sets.h2, L.fc, 0.02, 0.76, 0.32);
    this.posts.forEach((g, i) => f.tag(g, [L.socket, L.pump, L.hpump][i]!, 0, i ? 0.88 : 0.82, 0.08, 0.045));
    DEV.report[POWER.id] = () => ({ place: this.place, car: this.kind, phase: this.phase, day: this.day, quest: this.quest, v: this.v, 구름오차: this.wheels[0]!.rotation.z + this.dist / R, gotPlace: this.gotPlace, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const day = el('p', 'nwl-tip');
    b.appendChild(day);
    const placeBox = el('div');
    placeBox.appendChild(el('p', 'nwl-sec', X.placeHead));
    const place = picks(placeBox, 'place', X.places, 0, (i) => this.act(() => this.setPlace(i), true));
    b.appendChild(placeBox);
    b.appendChild(el('p', 'nwl-sec', X.carHead));
    const car = picks(b, 'car', X.cars, 0, (i) => this.act(() => this.setCar(i), true));
    const go = btn(X.go, 'go', () => this.act(() => this.go(), true), 'mk-btn mk-btn-primary');
    addRow(b, go);
    this.ui = { placeBox, place, car, day, go };
  }
  protected extra(p: ExpPanel): void {
    const T = X.table;
    const t = el('table', 'nwl-table');
    t.appendChild(el('caption', '', T.cap));
    const row = (cells: readonly string[], tag: 'th' | 'td'): void => {
      const r = el('tr');
      cells.forEach((s, i) => r.appendChild(el(i === 0 ? 'th' : tag, '', s)));
      t.appendChild(r);
    };
    row(T.head, 'th');
    for (const r of T.rows) row(r, 'td');
    p.body.appendChild(t);
  }
  protected sync(): void {
    const k = this.kind;
    const s = this.sets;
    s.motor.visible = k !== 0;
    this.rotor.scale.set(1, 1, 1);
    s.cell.visible = k >= 1 && k <= 3;
    s.tank.visible = s.engine.visible = k === 0 || k === 2 || k === 3;
    this.piston.visible = s.engine.visible;
    s.h2.visible = k === 4;
    s.port.visible = k === 1 || k === 3;
    s.cap.visible = k !== 1;
    s.pipe.visible = s.engine.visible;
    this.posts.forEach((g, i) => (g.visible = GIVES[this.place]!.includes(i)));
    this.hoses.forEach((h, i) => (h.visible = this.phase === 'fill' && this.src === i));
    const u = this.ui;
    if (!u) return;
    show(u.placeBox, this.easy);
    setText(u.day, this.easy ? '' : X.days[this.quest]!);
    u.place.set(this.place);
    u.car.set(k);
  }
  protected reset(): void {
    this.kind = this.open ? 0 : 1;
    this.quest = 0;
    this.day = 0;
    this.place = this.open && !this.easy ? DAYS[0]![0] : 0;
    this.phase = '';
    this.t = 0;
    this.v = 0;
    this.gotPlace = -1;
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private get busy(): boolean {
    if (!this.phase) return false;
    this.res?.set('info', X.busy);
    return true;
  }
  private setPlace(i: number): void {
    if (this.busy) return;
    this.place = i;
    if (!this.done) this.res?.set('', '');
    this.sync();
  }
  private setCar(i: number): void {
    if (this.busy) return;
    this.kind = i;
    if (!this.done) this.res?.set('', '');
    if (!this.easy) {
      this.day = 0;
      this.place = DAYS[this.quest]![0];
    }
    this.sync();
  }
  private go(): void {
    if (this.busy) return;
    if (!this.easy) {
      this.day = 0;
      this.place = DAYS[this.quest]![0];
    }
    this.start();
  }
  private start(): void {
    const k = takeAt(this.place, this.kind);
    if (k < 0) {
      const why = X.no[this.kind]!;
      this.phase = '';
      this.sync();
      this.res?.set('bad', this.easy ? why : fill(X.dayNo, { 날: X.day[this.day]!, 까닭: why }));
      return;
    }
    this.src = k;
    this.phase = 'fill';
    this.t = 0;
    this.res?.set('info', this.kind === 3 && k === 1 ? X.phevFuel : X.run[this.kind]!);
    this.sync();
  }
  private arrive(): void {
    this.phase = '';
    this.t = 0;
    this.sync();
    if (this.easy) {
      if (this.done) return;
      if (this.gotPlace < 0) {
        this.gotPlace = this.place;
        this.res?.set('info', `${this.src === 1 && this.kind === 3 ? X.phevFuel : X.run[this.kind]!} ${X.oneMore}`);
      } else if (this.gotPlace === this.place) this.res?.set('info', X.same);
      else this.finish(X.ok);
      return;
    }
    if (this.day === 0) {
      this.day = 1;
      this.place = DAYS[this.quest]![1];
      this.start();
      return;
    }
    if (this.done) return;
    if (this.quest === 0) {
      this.quest = 1;
      this.day = 0;
      this.place = DAYS[1]![0];
      this.sync();
      this.res?.set('info', X.ok1);
    } else this.finish(X.ok2);
  }
  protected demoSteps(): [number, () => void][] {
    const one = FILL + RUN + 0.6;
    if (this.easy)
      return [
        [0.4, () => this.setPlace(0)],
        [1, () => this.setCar(1)],
        [1.6, () => this.go()],
        [1.6 + one + 1.5, () => this.setPlace(2)],
        [1.6 + one + 2.2, () => this.setCar(4)],
        [1.6 + one + 2.8, () => this.go()]
      ];
    return [
      [0.6, () => this.setCar(3)],
      [1.4, () => this.go()],
      [1.4 + 2 * one + 2, () => this.setCar(2)],
      [1.4 + 2 * one + 2.8, () => this.go()]
    ];
  }
  tick(dt: number): void {
    this.flow += dt;
    if (!this.open && !this.phase) {
      this.src = 0;
      this.phase = 'fill';
      this.t = 0;
      this.sync();
    }
    if (this.phase) this.t += dt;
    if (this.phase === 'fill' && this.t > FILL) {
      this.phase = 'drive';
      this.t = 0;
      this.sync();
    } else if (this.phase === 'drive' && this.t > RUN) this.arrive();
    const drive = this.phase === 'drive' && this.t < RUN - 0.9;
    this.v += ((drive ? 0.8 : 0) - this.v) * (1 - Math.exp(-dt * 3.5));
    if (this.v < 0.004) this.v = 0;
    this.dist += this.v * dt;
    for (const w of this.wheels) roll(w, this.dist, R);
    roll(this.rotor, this.dist, R);
    this.road.go(this.dist);
    const k = this.kind;
    const elec = this.src === 0;
    const engine = this.phase === 'drive' && (k === 0 || k === 2 || (k === 3 && !elec));
    this.piston.rotation.x = engine ? this.flow * 14 : this.piston.rotation.x;
    let n = 0;
    const line = (p: Path, m: number, color: number, pair = 0): void => {
      for (const s of pair ? [1, -1] : [1])
        for (let i = 0; i < m; i++) {
          const a = (((i / m + (s * this.flow * 0.3) / p.len) % 1) + 1) % 1;
          const [x, y, z] = p.get(a);
          this.dots.put(n++, x, y + 0.012, z + (s * pair) / 2, 1, color);
        }
    };
    let exh = 0;
    if (this.phase === 'drive' && this.v > 0.05) {
      if (engine) {
        line(P.fuel, 8, 0xffa24a);
        exh = 0x9aa0a6;
      }
      if (k === 1 || k === 2 || k === 3) line(P.elec, 4, 0xffe26a, 0.06);
      if (k === 4) {
        line(P.gas, 6, 0x9fe4ff);
        line(P.cell, 5, 0xffe26a, 0.06);
        exh = 0xcdeeff;
      }
    }
    this.dots.show(n);
    let q = 0;
    if (exh)
      for (let i = 0; i < 14; i++) {
        const a = (i / 14 + this.flow * 0.55) % 1;
        this.puff.put(q++, -0.98 - a * 0.42, 0.13 + a * 0.16 + 0.02 * Math.sin(i * 5), -0.2 + 0.05 * Math.sin(i * 3.1) * a, 0.35 + a * 0.9, exh);
      }
    this.puff.show(q);
  }
}

export function buildPower(f: Frame): Part {
  const l = new PowerLab(f);
  l.mount({ dist: 3.25, h: 0.95, look: 0.42, notes: X.notes, wide: 1.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
