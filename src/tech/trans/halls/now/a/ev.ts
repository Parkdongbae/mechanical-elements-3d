// now-ev-history 전기 자동차는 새것이 아니에요 — 속이 비쳐 보이는 전기 자동차(앞 = 오른쪽)와 충전 기둥, 뒤쪽의 「길 위의 자동차」 그림판.
// 왼쪽에서 오른쪽으로 충전구 → 충전기 → 전지 → 전동기 → 바퀴. 전선은 모두 두 가닥이고, 전기는 갔다가 돌아온다.
// 충전할 때는 서 있고(교류 구간의 점은 제자리에서 오감), 달릴 때는 선을 뽑는다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { Board, type Part, el } from '../common';
import { EV, X_EV as X } from '../data';
import { Asker, DEV, Lab, Lamp, Todo, picks, type Frame, type Picks } from '../kit';
import { COL, box, cylX, cylZ, join, paint, type V3 } from '../mech';
import { Dots, Path, Road, carShape, clear, extrude, pairG, roll, wheelG } from '../props';

const S = 2.0;
const CX = 0.16;
const R = 0.15;
const FY = 0.14;
/** 부품 자리(차 묶음 좌표) */
const PORT: V3 = [-0.93, 0.37, 0.1];
const CHG: V3 = [-0.62, 0.34, 0];
const BAT: V3 = [0.02, 0.24, 0];
const MOT: V3 = [0.58, R, 0];
const ORDER_SHOWN = [2, 4, 0, 3, 1];
const DZ = 0.05;
/** 전기 길(가운데 선): 기둥 → 충전구 → 충전기 / 충전기 → 전지 / 전지 → 전동기 */
const CABLE: V3[] = [[-1.42, 0.62, 0.1], [-1.24, 0.5, 0.12], [-1.12, 0.42, 0.1], PORT];
const W1: V3[] = [PORT, [-0.8, 0.37, 0.1], [-0.8, 0.36, 0], [CHG[0] - 0.09, 0.36, 0]];
const W2: V3[] = [[CHG[0] + 0.09, 0.36, 0], [-0.46, 0.36, 0], [-0.46, 0.25, 0], [-0.4, 0.25, 0]];
const W3: V3[] = [[0.44, 0.25, 0], [0.5, 0.25, 0], [0.5, 0.21, 0], [0.56, 0.21, 0]];

class EvLab extends Lab {
  private car = new THREE.Group();
  private lamps: Lamp[];
  private wires: THREE.Mesh[];
  private wheels: THREE.Mesh[] = [];
  private rotor: THREE.Mesh;
  private plug: THREE.Mesh;
  private hung: THREE.Mesh;
  private dots: Dots;
  private road: Road;
  private board: Board;
  private paths: { ac: Path; dc: Path; run: Path };
  private n = 0;
  private year = 0;
  private seen = [false, false];
  private asked = false;
  private t = 0;
  private dist = 0;
  private v = 0;
  private flow = 0;
  private ui: { part: Picks; year: Picks; todo: Todo; ask: Asker } | null = null;

  constructor(f: Frame) {
    super(f, EV, X);
    const { c } = f;
    this.car.position.set(CX, 0.02, 0.12);
    f.g.add(this.car);
    this.road = new Road(f.g, 3.0, 0.86, 'road');
    this.road.mesh.position.set(0.05, 0.02, 0.12);
    f.solid(paint(box(3.04, 0.018, 0.9, 0.05, 0.009, 0.12), COL.dark));
    const V = (list: THREE.BufferGeometry[]): THREE.Mesh => {
      const m = new THREE.Mesh(join(list), c.M.vc);
      this.car.add(m);
      return m;
    };
    // 바닥 틀과 부품
    V([
      paint(box(1.7, 0.03, 0.5, 0, FY + 0.02, 0), COL.steel),
      paint(cylX(0.055, 0.05, PORT[0], PORT[1], PORT[2]), COL.teal),
      paint(cylX(0.035, 0.056, PORT[0] - 0.002, PORT[1], PORT[2]), COL.dark),
      paint(box(0.18, 0.13, 0.24, ...CHG), COL.orange),
      paint(box(0.05, 0.13, 0.05, CHG[0], 0.23, 0), COL.steel),
      paint(box(0.84, 0.13, 0.46, ...BAT), 0x3b6ea8),
      ...Array.from({ length: 6 }, (_, i) => paint(box(0.11, 0.012, 0.4, BAT[0] - 0.345 + i * 0.138, BAT[1] + 0.07, 0), 0x8fc0ee)),
      // 전동기 겉(위쪽이 열린 통)과 붙잡는 다리
      paint(new THREE.CylinderGeometry(0.105, 0.105, 0.24, 28, 1, true, -0.4, Math.PI + 0.8).rotateX(Math.PI / 2).translate(...MOT), COL.steel),
      paint(box(0.05, 0.05, 0.3, MOT[0] + 0.12, FY + 0.03, 0), COL.steel),
      paint(cylZ(0.016, 0.62, -0.58, R, 0, 14), COL.steel)
    ]);
    // 도는 것: 앞축 + 전동기 회전자
    this.rotor = V([paint(cylZ(0.016, 0.62, 0, 0, 0, 14), COL.steel), paint(cylZ(0.082, 0.2, 0, 0, 0, 26), COL.copper), ...[0, 1, 2].map((i) => paint(box(0.168, 0.02, 0.204).rotateZ((i * Math.PI) / 3), 0x8c4f2c))]);
    this.rotor.position.set(...MOT);
    for (const x of [-0.58, 0.58]) {
      const w = V([...wheelG(R, 0.09).map((g) => g.translate(0, 0, 0.31)), ...wheelG(R, 0.09).map((g) => g.translate(0, 0, -0.31))]);
      w.position.set(x, R, 0);
      this.wheels.push(w);
    }
    this.wires = [W1, W2, W3].map((w, i) => V(pairG(w, DZ, 0.009, i === 0 ? 0xe0c040 : COL.red, i === 0 ? 0x8f8f40 : COL.navy)));
    const shell = new THREE.Mesh(extrude(carShape(S), 0.6).translate(0, FY, 0), clear(c));
    shell.renderOrder = 2;
    this.car.add(shell);
    // 충전 기둥과 선
    f.solid(join([paint(box(0.2, 0.86, 0.18, -1.46, 0.43, 0.12), COL.teal), paint(box(0.13, 0.13, 0.01, -1.46, 0.72, 0.215), COL.black), paint(box(0.24, 0.03, 0.22, -1.46, 0.015, 0.12), COL.dark)]));
    this.plug = V([...pairG(CABLE, 0.03, 0.011, COL.black, COL.black), paint(cylX(0.034, 0.12, -1.02, PORT[1], PORT[2]), COL.black)]);
    this.plug.position.x = 0;
    this.hung = V(pairG([[-1.5, 0.62, 0.12], [-1.44, 0.3, 0.16], [-1.38, 0.5, 0.12]], 0.03, 0.011, COL.black, COL.black));
    this.lamps = [PORT, CHG, BAT, MOT, [0.58, R, 0] as V3].map((p, i) => new Lamp(this.car, 0.022, i === 4 ? 0.86 : p[0], i === 4 ? 0.62 : p[1] + [0.1, 0.1, 0.1, 0.17, 0][i]!, i === 4 ? 0 : p[2]));
    this.lamps[4]!.mesh.position.set(0.58, 2 * R + 0.05, 0.36);
    this.dots = new Dots(this.car, 90, 0.014, 0xffe26a);
    this.paths = { ac: new Path([...CABLE, ...W1.slice(1)]), dc: new Path(W2), run: new Path(W3) };
    const L = X.labels;
    f.tags(f.g, [[L.port, CX - 0.93, 0.66, 0.2], [L.charger, CX - 0.62, 0.07, 0.6], [L.cell, CX, 0.07, 0.6], [L.motor, CX + 0.42, 0.55, 0.45], [L.wheel, CX + 0.86, 0.07, 0.6]], 0.052);
    this.board = new Board(1200, 380, 2.4, 0.76, (g, w, h) => this.draw(g, w, h));
    this.board.mesh.position.set(0.1, 1.32, -0.55);
    f.g.add(this.board.mesh);
    f.solid(join([paint(box(2.46, 0.82, 0.03, 0.1, 1.32, -0.572), COL.dark), ...[-0.9, 1.1].map((x) => paint(box(0.05, 0.92, 0.04, x, 0.46, -0.58), COL.steel))]));
    DEV.report[EV.id] = () => ({ n: this.n, year: this.year, seen: this.seen, t: this.t, v: this.v, dist: this.dist, 바퀴각: this.wheels[0]!.rotation.z, 구름오차: this.wheels[0]!.rotation.z + this.dist / R, 꽂음: this.plug.visible, result: this.res?.kind() });
  }

  private draw(g: CanvasRenderingContext2D, w: number, h: number): void {
    const L = X.labels;
    g.fillStyle = '#f4f7f5';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#17342e';
    g.font = `900 44px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText([L.first, L.third, L.price, L.few][this.year]!, 30, 42);
    const car = (x: number, y: number, s: number, ev: boolean): void => {
      g.fillStyle = ev ? '#1fa58c' : '#8b939b';
      roundRect(g, x, y, s, s * 0.3, 8);
      g.fill();
      roundRect(g, x + s * 0.18, y - s * 0.22, s * 0.5, s * 0.26, 8);
      g.fill();
      g.fillStyle = '#23292f';
      for (const k of [0.22, 0.76]) {
        g.beginPath();
        g.arc(x + s * k, y + s * 0.32, s * 0.11, 0, 7);
        g.fill();
      }
      if (ev) {
        g.fillStyle = '#ffe25a';
        g.beginPath();
        for (const [a, b] of [[0.52, 0.02], [0.4, 0.17], [0.48, 0.17], [0.42, 0.29], [0.58, 0.11], [0.49, 0.11]] as const) g.lineTo(x + s * a, y + s * b);
        g.fill();
      }
    };
    if (this.year === 0) {
      g.fillStyle = '#c9d2cd';
      g.fillRect(0, 262, w, 60);
      car(w / 2 - 130, 180, 260, true);
    } else if (this.year === 2) {
      // 값 막대(길이 = 값에 비례)
      const k = 760 / 1750;
      g.font = `800 34px ${FONT}`;
      [[650, '#8b939b', L.usd[0]!], [1750, '#1fa58c', L.usd[1]!]].forEach(([v, col, t], i) => {
        const y = 100 + i * 130;
        g.fillStyle = '#17342e';
        g.fillText(t as string, 40, y + 16);
        g.fillStyle = col as string;
        roundRect(g, 40, y + 42, (v as number) * k, 48, 8);
        g.fill();
      });
      return;
    } else
      for (const row of [0, 1]) {
        const y = 128 + row * 128;
        g.fillStyle = '#c9d2cd';
        g.fillRect(0, y + 44, w, 26);
        for (let i = 0; i < 6; i++) car(34 + i * 194, y, 138, this.year === 1 && (row * 6 + i) % 3 === 1);
      }
    g.font = `800 28px ${FONT}`;
    g.textAlign = 'right';
    g.fillStyle = '#0f7d69';
    g.fillText(`■ ${L.ev}`, w - 220, 356);
    g.fillStyle = '#6b737b';
    g.fillText(`■ ${L.gas}`, w - 24, 356);
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = new Todo(b, X.todo);
    const part = picks(b, 'part', ORDER_SHOWN.map((i) => X.parts[i]!), -1, (i) => this.act(() => this.link(ORDER_SHOWN[i]!)));
    b.appendChild(el('p', 'nwl-sec', X.yearHead));
    const year = picks(b, 'year', X.years, 0, (i) => this.act(() => this.setYear(i), true));
    const ask = new Asker(b, 3, (i) => this.stay(() => this.answer(i)));
    this.ui = { part, year, todo, ask };
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.part.buttons.forEach((b, i) => {
      const k = ORDER_SHOWN[i]!;
      b.className = k < this.n ? 'good' : this.easy && k === this.n && !this.showing ? 'nwl-blink' : '';
    });
    u.year.set(this.year);
    u.todo.set(0, this.n === 5);
    u.todo.set(1, this.seen[0]!);
    u.todo.set(2, this.seen[1]!);
  }
  protected reset(): void {
    this.n = this.open ? 0 : 5;
    this.t = 0;
    this.v = 0;
    this.seen = [false, false];
    this.asked = false;
    this.ui?.ask.show(null);
    if (this.year !== 0) {
      this.year = 0;
      this.board.redraw();
    }
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private link(k: number): void {
    if (k < this.n) {
      this.res?.set('info', this.n === 5 ? X.got[4]! : X.already);
      return;
    }
    if (k > this.n) {
      this.res?.set('bad', X.why[this.n]!);
      return;
    }
    this.n++;
    this.t = 0;
    this.sync();
    this.res?.set('info', X.got[k]!);
    this.check(X.got[k]!);
  }
  private setYear(i: number): void {
    this.year = i;
    this.board.redraw();
    if (i === 1) this.seen[0] = true;
    if (i === 3) this.seen[1] = true;
    this.sync();
    if (this.done) return;
    this.res?.set('info', X.yearText[i]!);
    this.check(X.yearText[i]!);
  }
  private check(last: string): void {
    if (this.n < 5 || !this.seen[0] || !this.seen[1]) return;
    if (this.easy) this.finish(`${last} ${X.ok}`);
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
    const out: [number, () => void][] = [0, 1, 2, 3, 4].map((k) => [0.6 + k * 1.5, () => this.link(k)]);
    out.push([15, () => this.setYear(1)], [18.5, () => this.setYear(2)], [22, () => this.setYear(3)]);
    if (!this.easy) out.push([26, () => this.answer(1)]);
    return out;
  }
  tick(dt: number): void {
    const n = this.n;
    this.t += dt;
    this.flow += dt;
    const full = n === 5;
    // 다 이으면 충전 4.5초 → 달리기 7초를 되풀이한다
    const q = this.t % 11.5;
    const charge = full ? q < 4.5 : n >= 1;
    const drive = full && q > 5.2;
    this.v += ((drive && q < 10.4 ? 0.75 : 0) - this.v) * (1 - Math.exp(-dt * 2.2));
    if (this.v < 0.004) this.v = 0;
    this.dist += this.v * dt;
    for (const w of this.wheels) roll(w, this.dist, R);
    roll(this.rotor, this.dist, R);
    this.road.go(this.dist);
    this.plug.visible = charge;
    this.hung.visible = !charge;
    this.wires.forEach((w, i) => (w.visible = n > i + 1));
    this.lamps.forEach((l, i) => l.set(i < n));
    let k = 0;
    const loop = (p: Path, count: number, speed: number): void => {
      for (const s of [1, -1])
        for (let i = 0; i < count; i++) {
          const a = (i / count + ((this.flow * speed) / p.len) * 0.12) % 1;
          const [x, y, z] = p.get(s > 0 ? a : 1 - a);
          this.dots.put(k++, x, y + 0.004, z + (s * DZ) / 2, 1, 0xffe26a);
        }
    };
    // 전지까지 이어져야(3) 전류가 흐른다 — 그 앞에서는 길이 끊겨 있다
    if (charge && n >= 3) {
      // 교류: 점이 제자리에서 오간다(두 가닥이 서로 반대로)
      const p = this.paths.ac;
      for (const s of [1, -1])
        for (let i = 0; i < 12; i++) {
          const [x, y, z] = p.get((i + 0.5) / 12 + (s * 0.035 * Math.sin(this.flow * 9)));
          this.dots.put(k++, x, y, z + (s * 0.03) / 2, 1, 0x8fe0ff);
        }
      loop(this.paths.dc, 5, 1);
    }
    if (drive && this.v > 0.1) loop(this.paths.run, 5, 1);
    this.dots.show(k);
  }
}

export function buildEv(f: Frame): Part {
  const l = new EvLab(f);
  l.mount({ dist: 3.0, h: 0.95, look: 0.78, notes: X.notes, bubbleY: 2.7, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
