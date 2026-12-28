// chip-tube-why 진공관은 커요 — 뜨거운 전극에서 나온 전자가 격자를 지나 받는 쪽 전극으로 가고, 전선과 전원을 돌아 다시 돌아온다(닫힌 길).
// 격자에 넣은 작은 신호가 지나가는 전자 수를 다스려 나온 신호가 크게 흔들린다. 쉬움 = 신호가 커지면 끝, 보통 = 나온 신호를 초록 띠에 맞춰 잠시 지키기.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Board, type Part, ease, photoStand } from '../common';
import { TUBE, X_TUBE as X } from '../data';
import { Apart, DEV, Lab, Lamp, addRow, apartFlip, bar, flip, show, type Bar, type Flip, type Frame } from '../kit';
import { COL, box, cylY, paint, wireG, type V3 } from '../mech';
import { Boxes, Dots, Path, flowOn } from '../props';
import { FONT } from '../../../../../musk/kit/text';

const N = 26;
const BAND: [number, number] = [0.55, 0.78];
const CX = -0.2;
const PX = 0.24;
const Y0 = 0.16;

class TubeLab extends Lab {
  private hot = false;
  private heat = 0;
  private sig = 0;
  private hold = 0;
  private time = 0;
  private flow = 0;
  private apart = new Apart();
  private cathode: Lamp;
  private elec: Dots;
  private wire: Dots;
  private waves: Boxes;
  private path: Path;
  private rnd: number[];
  private ui: { heat: Flip; grid: { set(v: number): void }; a: Bar; b: Bar; bandB: Bar; apart: Flip } | null = null;

  constructor(f: Frame) {
    super(f, TUBE);
    const { c } = f;
    f.still([
      paint(cylY(0.34, 0.12, 0, 0.06, 0, 40), COL.black),
      paint(cylY(0.36, 0.02, 0, 0.13, 0, 40), COL.brass),
      paint(cylY(0.01, 0.06, CX, 0.165, 0, 10), COL.steel), // 뜨거운 전극을 밑동에 세우는 다리
      // 전원 상자와 전선(받는 쪽 전극 → 전원 → 뜨거운 전극)
      paint(box(0.24, 0.16, 0.16, 0.62, 0.08, 0.2), COL.navy),
      paint(box(0.05, 0.03, 0.05, 0.57, 0.175, 0.2), COL.red),
      paint(box(0.05, 0.03, 0.05, 0.67, 0.175, 0.2), COL.white),
      ...wireG([[PX, 0.14, 0], [PX, 0.03, 0.36], [0.57, 0.03, 0.36], [0.57, 0.08, 0.28]], 0.008, COL.red),
      ...wireG([[0.67, 0.08, 0.28], [0.67, 0.03, 0.42], [CX, 0.03, 0.42], [CX, 0.14, 0]], 0.008, COL.steel),
      // 신호 막대 자리
      paint(box(0.62, 0.03, 0.14, -0.95, 0.015, 0.2), COL.dark),
      paint(box(0.62, 0.03, 0.14, 1.16, 0.015, 0.2), COL.dark)
    ]);
    // 안쪽 부품
    this.cathode = new Lamp(f.g, 0.001, CX, Y0, 0, 0xff7a2a, 0x6a5a50);
    this.cathode.mesh.geometry.dispose();
    this.cathode.mesh.geometry = new THREE.CylinderGeometry(0.035, 0.035, 0.5, 20).translate(0, 0.28, 0);
    const grid: THREE.BufferGeometry[] = [-0.12, 0.12].map((z) => paint(cylY(0.008, 0.59, 0, 0.265, z, 8), COL.brass));
    for (let i = 0; i < 9; i++) grid.push(paint(new THREE.CylinderGeometry(0.005, 0.005, 0.24, 6).rotateX(Math.PI / 2).translate(0, 0.06 + i * 0.055, 0), COL.brass));
    this.apart.add(f.solid(grid, 0, Y0, 0), 0, 0, 0.42);
    this.apart.add(f.solid([paint(box(0.02, 0.5, 0.3, 0, 0.28, 0), COL.steel), paint(cylY(0.008, 0.06, 0, 0.0, 0, 8), COL.steel)], PX, Y0, 0), 0.0, 0, 0);
    const glass = new THREE.Mesh(new THREE.LatheGeometry([[0.33, 0], [0.33, 0.5], [0.3, 0.62], [0.2, 0.72], [0.08, 0.77], [0.001, 0.785]].map(([x, y]) => new THREE.Vector2(x, y)), 40), c.M.glass);
    glass.position.set(0, 0.14, 0);
    glass.renderOrder = 2;
    f.g.add(glass);
    this.apart.add(glass, 0, 0.62, -0.1);
    this.elec = new Dots(f.g, 60, 0.013, 0x4aa8ff);
    this.wire = new Dots(f.g, 24, 0.014, 0x4aa8ff);
    this.waves = new Boxes(f.g, N * 2, COL.gold, { basic: true });
    // 전자가 전선을 돌아오는 길: 받는 쪽 전극 → 전원 → 뜨거운 전극
    const pts: V3[] = [[PX, 0.14, 0], [PX, 0.045, 0.36], [0.57, 0.045, 0.36], [0.57, 0.1, 0.3], [0.67, 0.1, 0.3], [0.67, 0.045, 0.42], [CX, 0.045, 0.42], [CX, 0.14, 0]];
    this.path = new Path(pts);
    this.rnd = Array.from({ length: 60 }, (_, i) => (i * 0.618034) % 1);
    // 점 180개 판
    const wall = new Board(720, 460, 0.86, 0.55, (g, w, h) => {
      g.fillStyle = '#17233a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffb45a';
      for (let i = 0; i < 180; i++) {
        g.beginPath();
        g.arc(36 + (i % 20) * 34, 34 + Math.floor(i / 20) * 38, 11, 0, 7);
        g.fill();
      }
      g.fillStyle = '#f3f7ff';
      g.font = `800 30px ${FONT}`;
      g.textAlign = 'center';
      const [a, b] = X.labels.wall.split(' — ') as [string, string];
      g.fillText(a, w / 2, 400);
      g.fillText(b, w / 2, 440);
    });
    wall.mesh.position.set(1.02, 0.78, -0.5);
    f.g.add(wall.mesh);
    f.still([paint(box(0.92, 0.6, 0.02, 1.02, 0.78, -0.514), COL.dark), ...[0.72, 1.32].map((x) => paint(cylY(0.012, 0.5, x, 0.25, -0.514, 8), COL.dark))]);
    photoStand(c, f.slot, f.top, { lx: -1.02, lz: -0.5, y: 0.78, width: 0.72 });
    const L = X.labels;
    f.label(L.cathode, -0.58, 0.42, 0.1);
    f.label(L.grid, -0.02, 1.02, 0.1);
    f.label(L.plate, 0.6, 0.4, 0.1);
    f.label(X.inBar, -0.95, 0.075, 0.3);
    f.label(X.outBar, 1.16, 0.075, 0.3);
    DEV.report[TUBE.id] = () => ({ hot: this.hot, heat: this.heat, sig: this.sig, out: this.out(), done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  protected level() {
    return X.level;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const heat = flip('heat', X.heatOff, X.heatOn, () => this.act(() => this.setHot(!this.hot), true));
    const apart = apartFlip(() => this.side(() => (this.apart.on = !this.apart.on)));
    addRow(b, heat.b, apart.b);
    const grid = p.slider({ label: X.grid, min: 0, max: 10, step: 1, value: 0, ends: X.ends, onInput: (v) => this.act(() => this.setSig(v), true) });
    grid.input.dataset.k = 'grid';
    this.ui = { heat, grid, a: bar(b, X.inBar), b: bar(b, X.outBar), bandB: bar(b, X.outBar, BAND), apart };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.hot = false;
    this.sig = 0;
    this.hold = 0;
    this.apart.on = false;
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.heat.set(this.hot);
    u.grid.set(this.sig);
    u.apart.set(this.apart.on);
    show(u.b.root, this.easy);
    show(u.bandB.root, !this.easy);
  }
  protected busy(): boolean {
    return this.hold > 0;
  }
  /** 나온 신호의 크기(0~1). 식은 전극에서는 전자가 나오지 않는다 */
  private out(): number {
    return this.heat > 0.5 ? this.sig / 10 : 0;
  }
  private setHot(v: boolean): void {
    this.apart.on = false; // 벌려 놓은 채로는 신호를 키울 수 없으니 부품을 모으고 한다
    this.hot = v;
    this.hold = 0;
    this.sync();
    this.say();
  }
  private setSig(v: number): void {
    this.apart.on = false;
    this.sig = v;
    this.hold = 0;
    this.sync();
    this.say();
  }
  private say(): void {
    if (this.done) return;
    if (!this.hot) this.res?.set(this.sig > 0 ? 'bad' : '', this.sig > 0 ? X.cold : '');
    else if (!this.sig) this.res?.set('info', X.zero);
    else if (!this.easy && this.sig / 10 < BAND[0]) this.res?.set('info', X.low);
    else if (!this.easy && this.sig / 10 > BAND[1]) this.res?.set('info', X.high);
    else this.res?.set('', '');
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [0.6, () => this.setSig(4)],
      [3.2, () => this.setHot(true)],
      [5.4, () => this.setSig(2)],
      [7.4, () => this.setSig(7)],
      [10.6, () => undefined]
    ];
  }
  tick(dt: number, _t: number): void {
    this.apart.tick(dt);
    this.time += dt;
    const live = !this.open; // 창이 닫혀 있을 때는 켜진 모습으로 진열한다
    this.heat = dt ? ease(this.heat, this.hot || live ? 1 : 0, dt, 2.2) : live ? 1 : 0;
    this.cathode.set(this.heat);
    const amp = this.heat > 0.5 && !this.apart.on ? (live ? 0.6 : this.sig / 10) : 0;
    const wave = (k: number): number => Math.sin(k * 0.9);
    // 막대 물결: 왼쪽은 넣은 신호(작게), 오른쪽은 나온 신호(크게)
    const inA = live ? 0.6 : this.sig / 10;
    for (let i = 0; i < N; i++) {
      const s = wave(i - this.time * 5);
      this.waves.put(i, -1.24 + (i * 0.58) / (N - 1), 0.03, 0.2, 0.014, 0.05 + 0.025 * inA * s, 0.03, 0xffc24a);
      this.waves.put(N + i, 0.87 + (i * 0.58) / (N - 1), 0.03, 0.2, 0.014, this.heat > 0.5 && !this.apart.on ? 0.22 + 0.19 * amp * wave(i - this.time * 5) : 0.012, 0.03, 0x4aa8ff);
    }
    this.waves.show(N * 2);
    const now = this.heat * (0.55 + 0.45 * amp * wave(-this.time * 5));
    // 전자: 뜨거운 전극 → 격자 틈 → 받는 쪽 전극
    const n = Math.round(60 * now);
    const open = this.apart.on ? 0 : 1;
    for (let i = 0; i < 60; i++) {
      const k = (this.rnd[i]! + this.time * 0.8) % 1;
      const y = Y0 + 0.07 + ((i * 7) % 9) * 0.05;
      this.elec.put(i, CX + 0.04 + (PX - CX - 0.06) * k, y, Math.sin(i * 2.3) * 0.09, i < n ? open : 0);
    }
    this.elec.show(60);
    this.flow += dt * 0.16 * now;
    flowOn(this.wire, 0, 24, this.path, this.flow, this.heat > 0.3 ? open : 0);
    this.wire.show(24);
    const u = this.ui;
    if (!u) return;
    u.a.set(inA * 0.12, this.sig ? '작아요' : '없어요', 'rgba(242,194,48,.85)');
    for (const q of [u.b, u.bandB]) q.set(amp, amp ? '크게 흔들려요' : '변하지 않아요', 'rgba(74,150,240,.8)');
    if (this.done || !this.script || this.script.on) return;
    const good = this.easy ? amp >= 0.3 : amp >= BAND[0] && amp <= BAND[1];
    this.hold = good ? this.hold + dt : 0;
    if (this.hold > 1.6) {
      this.hold = -1e9;
      this.finish(X.ok);
    }
  }
}

export function buildTube(f: Frame): Part {
  const l = new TubeLab(f);
  l.mount({ dist: 2.7, h: 0.95, look: 0.5, side: -0.12, notes: X.notes, wide: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
