// ctrl-maxwell 「왜 어떤 조속기는 흔들릴까」 — 막대 저울의 바늘을 목표 눈금에 맞춘다. 고치는 힘 = 세기 × (목표 − 지금), 다만 힘이 조금 늦게 따라온다.
// θ'' = −1.6 θ' + 힘, 힘은 0.35초 늦게. 세기가 작으면 천천히 다가가다 시간이 끝나고, 크면 지나쳐 앞뒤로 흔들린다. 뒤의 종이에 시간에 따른 바늘 자리가 남는다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT } from '../../../../../musk/kit/text';
import { Arrow3, Board, btn, clamp, el } from '../common';
import { LOOP3, MAXWELL, X_MAX as X, fill } from '../data';
import { type Bar, type Frame, type Picks, Lab, LoopView, addRow, bar, picks, DEV } from '../kit';
import { COL, TAU, ball, box, cylZ, join, paint, ringG, rodG } from '../mech';

const CX = -0.42;
const CY = 0.42;
const NL = 0.36;
const LIMIT = 9;
/** 자리 잡았다고 보는 폭과 머무는 시간 */
const TOL = 0.05;
const HOLD = 1.5;
const START = -0.5;
const EASY = [0.22, 0.95, 9];
const gainOf = (n: number): number => 0.15 * Math.pow(1.6, n);

class MaxwellLab extends Lab {
  private level = 1;
  private x = START;
  private v = 0;
  private w = 0;
  private clock = -1;
  /** 끝난 때(−1 = 아직) — 남은 시간 막대를 그때에 멈춰 둔다 */
  private endAt = -1;
  private held = 0;
  private flips = 0;
  private side = 0;
  private trace: [number, number][] = [];
  private beam: THREE.Mesh;
  private knob: THREE.Mesh;
  private arrow: Arrow3;
  private paper: Board;
  private host: HTMLElement | null = null;
  private kg: Picks | null = null;
  private bT: Bar | null = null;
  private bD: Bar | null = null;
  private loop: LoopView | null = null;
  private idle = 0;
  private drawAt = 0;

  constructor(f: Frame) {
    super(f, MAXWELL, X);
    const M = f.c.M;
    f.S(box(2.0, 0.03, 0.5, 0, 0.015, 0), M.navy);
    // 받침 기둥과 축받이
    for (const z of [-0.07, 0.075]) f.S(box(0.05, CY + 0.02, 0.03, CX, 0.03 + (CY - 0.01) / 2, z), M.steelDark);
    f.S(ringG(0.0125, 0.03, 0.04, 0.075), M.brass, CX, CY, 0);
    f.S(ringG(0.0125, 0.03, 0.04, -0.07), M.brass, CX, CY, 0);
    // 눈금판: 부채꼴 판 + 눈금
    const plate = new THREE.Shape();
    plate.absarc(0, 0, NL + 0.12, Math.PI / 2 - 0.95, Math.PI / 2 + 0.95, false);
    plate.absarc(0, 0, NL - 0.12, Math.PI / 2 + 0.95, Math.PI / 2 - 0.95, true);
    f.S(new THREE.ExtrudeGeometry(plate, { depth: 0.012, bevelEnabled: false, curveSegments: 40 }), M.paper, CX, CY, -0.075);
    for (const s of [-1, 1]) f.S(box(0.022, 0.5, 0.016, 0, 0.25, 0).rotateZ(-s * 0.8), M.steelDark, CX, CY, -0.085);
    const ticks: THREE.BufferGeometry[] = [];
    for (let i = -8; i <= 8; i++) ticks.push(paint(box(i % 4 ? 0.005 : 0.009, i % 4 ? 0.035 : 0.055, 0.003, 0, NL + 0.075, 0).rotateZ(-i * 0.1), COL.black));
    ticks.push(paint(new THREE.RingGeometry(NL - 0.02, NL + 0.105, 24, 1, Math.PI / 2 - TOL, TOL * 2).translate(0, 0, 0.0005), COL.green));
    const tk = f.solid(join(ticks), CX, CY, -0.0615);
    tk.name = 'scale';
    // 막대 저울 + 바늘 + 축
    this.beam = f.solid(
      join([
        paint(cylZ(0.0118, 0.24, 0, 0, 0.02, 18), COL.steel),
        paint(box(0.46, 0.026, 0.02, 0, 0, 0), COL.brass),
        ...[-1, 1].map((s) => paint(ball(0.045, s * 0.24, 0, 0, 24), COL.dark)),
        paint(rodG([0, 0, 0], [0, NL + 0.02, 0], 0.007, 12), COL.red),
        paint(new THREE.ConeGeometry(0.018, 0.05, 14).translate(0, NL + 0.04, 0), COL.red),
        paint(cylZ(0.03, 0.03, 0, 0, 0, 24), COL.brass)
      ]),
      CX,
      CY,
      0
    );
    // 고치는 손잡이: 축 앞 끝의 바퀴(힘을 주는 쪽으로 기운다)
    this.knob = f.solid(
      join([paint(ringG(0.075, 0.095, 0.02), COL.orange), paint(cylZ(0.026, 0.03, 0, 0, 0, 20), COL.dark), ...[0, 1, 2].map((i) => paint(box(0.16, 0.014, 0.012, 0, 0, 0).rotateZ((i / 3) * Math.PI), COL.orange)), paint(ball(0.018, 0, 0.085, 0.012, 14), COL.gold)]),
      CX,
      CY,
      0.16
    );
    this.arrow = new Arrow3(M.push, 0.011);
    f.g.add(this.arrow.group);
    // 기록 종이
    const px = 0.5;
    this.paper = new Board(640, 400, 0.84, 0.525, (g, w, h) => this.draw(g, w, h));
    this.paper.mesh.position.set(px, 0.42, -0.075);
    f.g.add(this.paper.mesh);
    f.S(box(0.9, 0.585, 0.02, px, 0.42, -0.088), M.woodDark);
    for (const s of [-1, 1]) f.S(box(0.03, 0.12, 0.03, px + s * 0.36, 0.08, -0.09), M.woodDark);
    const B = X.labels;
    f.label(B.goal, CX, CY + NL + 0.19, -0.04);
    f.label(B.knob, CX + 0.03, CY - 0.17, 0.2);
    f.label(B.paper, px, 0.76, -0.05);
    DEV.report[MAXWELL.id] = () => ({ 세기: this.gain(), 바늘: this.x, 고치는힘: this.w, 기록: this.trace.map((p) => p[1]), 넘어감: this.flips, err: Math.abs(this.beam.rotation.z + this.x), low: CY - 0.24 * Math.sin(0.95) - 0.045 });
    this.reset();
    this.mount({ dist: 2.35, h: 0.62, look: 0.46 });
  }
  private gain(): number {
    return this.open && !this.easy ? gainOf(this.level) : EASY[this.level]!;
  }
  protected build(p: ExpPanel): void {
    p.body.appendChild(el('p', 'ctl-sec', X.gain));
    this.host = el('div');
    p.body.appendChild(this.host);
    addRow(
      p.body,
      btn(X.run, 'run', () => {
        this.hand();
        this.run();
      }, 'mk-btn mk-btn-primary')
    );
    this.bD = bar(p.body, X.diff);
    this.bT = bar(p.body, X.time);
    this.loop = new LoopView(p.body, LOOP3, X.loop);
  }
  protected closed(): void {
    this.host = null;
    this.kg = null;
    this.bD = this.bT = null;
    this.loop = null;
  }
  private setLevel(i: number): void {
    this.level = i;
    this.kg?.set(i);
    this.rest();
    this.res?.set('', '');
  }
  private rest(): void {
    this.clock = this.endAt = -1;
    this.x = START;
    this.v = this.w = 0;
    this.held = this.flips = this.side = 0;
    this.trace = [];
    this.paper.redraw();
  }
  private run(): void {
    this.rest();
    this.res?.set('', '');
    this.clock = 0;
  }
  protected reset(): void {
    if (this.host) {
      this.host.textContent = '';
      const names = this.easy ? X.gains : Array.from({ length: 10 }, (_, i) => String(i + 1));
      this.kg = picks(this.host, 'gain', names, 0, (i) => {
        this.hand();
        this.setLevel(i);
      });
      if (!this.easy) for (const b of this.kg.buttons) b.style.flex = '1 1 16%';
    }
    this.setLevel(this.open ? 0 : 1);
  }
  protected demoSteps(): [number, () => void][] {
    const [a, b, c] = this.easy ? [0, 2, 1] : [0, 9, 4];
    const go = (i: number) => (): void => {
      this.setLevel(i);
      this.run();
    };
    return [
      [0.4, go(a!)],
      [11, go(b!)],
      [21.6, go(c!)]
    ];
  }
  tick(dt: number): void {
    if (!this.open) {
      this.idle += dt;
      if (this.clock < 0 || this.clock > LIMIT) {
        this.level = [1, 2, 0][Math.floor(this.idle / LIMIT) % 3]!;
        this.rest();
        this.clock = 0;
      }
    }
    const moving = this.clock >= 0 && this.clock < LIMIT;
    if (moving) {
      this.clock += dt;
      const want = clamp(-this.gain() * this.x, -3, 3);
      this.w += (want - this.w) * (1 - Math.exp(-dt / 0.35));
      this.v += (this.w - 1.6 * this.v) * dt;
      this.x += this.v * dt;
      if (Math.abs(this.x) > 0.95) {
        this.x = Math.sign(this.x) * 0.95;
        this.v = 0;
      }
      const s = Math.sign(this.x);
      if (Math.abs(this.x) > TOL && s !== this.side) {
        if (this.side) this.flips++;
        this.side = s;
      }
      this.held = Math.abs(this.x) < TOL ? this.held + dt : 0;
      if (this.trace.length < this.clock / 0.05) this.trace.push([this.clock, this.x]);
      this.drawAt -= dt;
      if (this.drawAt <= 0) {
        this.drawAt = 0.1;
        this.paper.redraw();
      }
      if (this.open) {
        if (this.held >= HOLD) this.finish('ok');
        else if (this.clock >= LIMIT) this.finish(this.flips >= 1 ? 'strong' : 'weak');
      }
    }
    this.beam.rotation.z = -this.x;
    this.knob.rotation.z = -this.x - clamp(this.w, -3, 3) * 0.35;
    // 고치는 힘 화살표: 바늘 끝에서 힘이 미는 쪽으로
    const tip = new THREE.Vector3(CX + (NL - 0.09) * Math.sin(this.x), CY + (NL - 0.09) * Math.cos(this.x), 0.03);
    const k = clamp(this.w * (this.gain() > 3 ? 0.12 : 0.34), -0.26, 0.26);
    this.arrow.set(tip, tip.clone().add(new THREE.Vector3(k * Math.cos(this.x), -k * Math.sin(this.x), 0)));
    if (!this.open) return;
    const d = Math.abs(this.x);
    this.bD?.set(d / 0.6, d < TOL ? X.settled : '', d < TOL ? 'rgba(90,190,120,.8)' : undefined);
    const used = Math.max(0, this.endAt >= 0 ? this.endAt : this.clock);
    this.bT?.set(1 - used / LIMIT, fill(X.sec, { 수: Math.max(0, Math.ceil(LIMIT - used)) }), 'rgba(230,160,70,.8)');
    this.loop?.set(moving ? Math.floor(this.clock / 0.6) % 3 : -1);
  }
  private finish(k: 'ok' | 'weak' | 'strong'): void {
    this.endAt = Math.min(LIMIT, this.clock);
    this.clock = LIMIT;
    this.paper.redraw();
    this.res?.set(k === 'ok' ? 'ok' : 'bad', X[k]);
  }
  /** 기록 종이: 가로 = 시간, 세로 = 바늘 자리(위가 오른쪽) */
  private draw(g: CanvasRenderingContext2D, w: number, h: number): void {
    const k = this.f.c.bright ? 1 : 0.72;
    g.fillStyle = `rgb(${247 * k},${244 * k},${232 * k})`;
    g.fillRect(0, 0, w, h);
    const px = (t: number): number => 30 + (t / LIMIT) * (w - 60);
    const py = (x: number): number => h / 2 - (x / 0.75) * (h / 2 - 24);
    g.strokeStyle = 'rgba(70,90,120,.28)';
    g.lineWidth = 2;
    for (let i = 0; i <= LIMIT; i++) {
      g.beginPath();
      g.moveTo(px(i), 14);
      g.lineTo(px(i), h - 14);
      g.stroke();
    }
    g.fillStyle = 'rgba(79,168,96,.35)';
    g.fillRect(px(0), py(TOL), px(LIMIT) - px(0), py(-TOL) - py(TOL));
    g.strokeStyle = '#2f8a48';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(px(0), py(0));
    g.lineTo(px(LIMIT), py(0));
    g.stroke();
    g.fillStyle = '#1f6a34';
    g.font = `800 28px ${FONT}`;
    g.textAlign = 'right';
    g.textBaseline = 'bottom';
    g.fillText(X.labels.goal, px(LIMIT) - 6, py(TOL) - 4);
    g.fillStyle = '#a8321f';
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(X.labels.now, px(0) + 6, py(START) + 14);
    if (!this.trace?.length) return;
    g.strokeStyle = '#c8432e';
    g.lineWidth = 7;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(px(0), py(START));
    for (const [t, x] of this.trace) g.lineTo(px(t), py(x));
    g.stroke();
    const e = this.trace[this.trace.length - 1]!;
    g.fillStyle = '#c8432e';
    g.beginPath();
    g.arc(px(e[0]), py(e[1]), 11, 0, TAU);
    g.fill();
  }
}

export const buildMaxwell = (f: Frame): Lab => new MaxwellLab(f);
