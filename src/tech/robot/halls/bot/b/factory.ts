// bot-arm 공장에서 일한 로봇 팔 — 사람이 자리 세 곳을 가르치면(팔을 옮겨 주면) 팔이 그 차례를 그대로 되풀이해 틀에서 뜨거운 부품을 꺼낸다.
// 가르칠 때는 사람이 조심해서 옮기므로 위로 들어 돌아가고, 되풀이할 때는 가르친 자리 사이를 곧바로 간다 — 그래서 「들어 올린 곳」을 빼먹으면 틀 벽 앞에서 멈춘다.
// 자리는 팔 받침을 원점으로 한 원통 좌표 [허리 각, 거리, 높이]. 손끝은 늘 아래를 본다(손목이 각도를 맞춘다).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp01, el, lerp, photoStand, smooth } from '../common';
import { ARM, X_ARM as X, fill } from '../data';
import { DEV, Lab, addRow, follow, picks, setText, show, type Frame, type Picks } from '../kit';
import { COL, box, cylX, join, paint, type V3 } from '../mech';
import { Arm3D } from '../arm';

const BZ = -0.25;
const MOLD: [number, number] = [0.5, 0.2];
const MOVED: [number, number] = [0.56, -0.2];
const WM = Math.atan2(MOLD[1], MOLD[0]);
const RM = Math.hypot(...MOLD);
/** 틀 안 · 들어 올린 곳 · 식힘대 위 · 빈 곳 */
const SPOT: V3[] = [
  [WM, RM, 0.062],
  [WM, RM, 0.42],
  [Math.PI - WM, RM, 0.135],
  [Math.PI / 2, 0.5, 0.36]
];
const HOME = 1;
type Stage = 'teach' | 'run' | 'good' | 'moved' | 'run2';

class ArmLab2 extends Lab {
  private arm: Arm3D;
  private mold = new THREE.Group();
  private part: THREE.Mesh;
  private hot: THREE.MeshStandardMaterial;
  private at: V3 = [...SPOT[HOME]!];
  private path: { to: V3; then?: () => void }[] = [];
  private from: V3 = [...SPOT[HOME]!];
  private s = 0;
  private wait = 0;
  private list: number[] = [];
  private stage: Stage = 'teach';
  private where: 'mold' | 'hand' | 'rack' = 'mold';
  private heat = 1;
  private grip = 1;
  private gripTo = 1;
  private spots: Picks | null = null;
  private listEl: HTMLElement | null = null;
  private runB: HTMLButtonElement | null = null;
  private undoB: HTMLButtonElement | null = null;
  private moveB: HTMLButtonElement | null = null;
  private tags: { m: THREE.Mesh; o: THREE.Object3D; d: V3 }[] = [];
  private idle = 0;

  constructor(f: Frame) {
    super(f, ARM, X);
    const { c } = f;
    this.arm = new Arm3D(c, { H: 0.42, L1: 0.34, L2: 0.3, LT: 0.16, tool: 'grip', base: 0.13, shadow: true });
    this.arm.group.position.z = BZ;
    f.g.add(this.arm.group);
    // 틀: 위가 열린 두꺼운 상자
    const w = 0.22;
    const t = 0.034;
    this.mold.add(
      new THREE.Mesh(
        join([
          paint(box(w, 0.022, w, 0, 0.011, 0), COL.dark),
          paint(box(w, 0.16, t, 0, 0.09, (w - t) / 2), 0x6d747c),
          paint(box(w, 0.16, t, 0, 0.09, -(w - t) / 2), 0x6d747c),
          paint(box(t, 0.16, w - 2 * t, (w - t) / 2, 0.09, 0), 0x5d646c),
          paint(box(t, 0.16, w - 2 * t, -(w - t) / 2, 0.09, 0), 0x5d646c),
          paint(box(w + 0.01, 0.014, 0.012, 0, 0.15, w / 2), COL.red)
        ]),
        c.M.vc
      )
    );
    f.tag(this.mold, X.labels.mold, 0, 0.055, w / 2 + 0.012, 0.036);
    f.g.add(this.mold);
    // 식힘대: 살로 된 대
    const rk = [paint(box(0.3, 0.02, 0.24, 0, 0.012, 0), COL.dark)];
    for (const x of [-0.13, 0.13]) for (const z of [-0.1, 0.1]) rk.push(paint(box(0.016, 0.06, 0.016, x, 0.05, z), COL.steel));
    for (const z of [-0.1, 0.1]) rk.push(paint(box(0.3, 0.014, 0.014, 0, 0.081, z), COL.steel));
    for (let i = 0; i < 9; i++) rk.push(paint(box(0.012, 0.012, 0.22, -0.13 + i * 0.0325, 0.089, 0), COL.steel));
    f.solid(join(rk), -MOLD[0], 0, BZ + MOLD[1]);
    f.label(X.labels.rack, -MOLD[0], 0.04, BZ + MOLD[1] + 0.135);
    this.hot = new THREE.MeshStandardMaterial({ color: 0xc8553a, emissive: 0xff4a12, emissiveIntensity: 1.4, roughness: 0.6 });
    this.part = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.08, 28), this.hot);
    f.g.add(this.part);
    f.tag(this.part, X.labels.part, -0.02, -0.065, 0.05, 0.034);
    // 기계실 바닥 줄무늬 테(팔이 닿는 자리)
    f.S(box(2.0, 0.004, 0.02, 0, 0.002, 0.46), c.M.orange);
    f.S(cylX(0.01, 2.0, 0, 0.012, -0.74), c.M.orange);
    const L = X.labels;
    for (const [t2, o, d] of [
      [L.waist, this.arm.group, [-0.2, 0.1, 0.12]],
      [L.shoulder, this.arm.upper, [-0.16, 0.06, 0.14]],
      [L.elbow, this.arm.fore, [0, 0.1, 0.12]],
      [L.grip, this.arm.hand, [0.12, -0.04, 0.08]]
    ] as [string, THREE.Object3D, V3][])
      this.tags.push({ m: f.tag(f.g, t2, 0, 0, 0, 0.034), o, d });
    photoStand(c, f.slot, f.top, { lx: 1.08, lz: -0.55, y: 0.62, width: 0.56 });
    photoStand(c, f.slot, f.top, { lx: -1.08, lz: -0.55, y: 0.62, width: 0.56, index: 1 });
    DEV.report[ARM.id] = () => ({ ...this.arm.report(), stage: this.stage, list: this.list, 부품: this.where, 자리: this.part.position.toArray(), result: this.res?.kind(), 움직임: this.moving });
  }
  private get moving(): boolean {
    return this.path.length > 0 || this.wait > 0;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    this.spots = picks(p.body, 'spot', X.spots, -1, (i) => this.act(() => this.teach(i)));
    for (const b of this.spots.buttons) b.style.flex = '1 1 45%';
    this.listEl = el('p', 'rbt-tip');
    p.body.appendChild(this.listEl);
    this.runB = btn(X.run, 'run', () => this.act(() => this.run()), 'mk-btn mk-btn-primary');
    this.undoB = btn(X.undo, 'undo', () => this.act(() => this.undo()));
    this.moveB = btn(X.move, 'move', () => this.act(() => this.moveMold()));
    addRow(p.body, this.runB, this.undoB, this.moveB);
  }
  protected reset(): void {
    this.list = [];
    this.stage = 'teach';
    this.where = 'mold';
    this.heat = 1;
    this.path = [];
    this.wait = 0;
    this.grab = this.last = false;
    this.s = 0;
    this.spots?.set(-1);
    this.at = [...SPOT[HOME]!];
    this.gripTo = this.grip = 1;
    this.idle = 0;
    this.setMold(MOLD);
    this.draw();
  }
  protected closed(): void {
    this.spots = null;
    this.listEl = this.runB = this.undoB = this.moveB = null;
  }
  private setMold(p: [number, number]): void {
    this.mold.position.set(p[0], 0, BZ + p[1]);
  }
  private draw(): void {
    if (!this.open) return;
    setText(this.listEl, fill(X.list, { 글: this.list.length ? this.list.map((i, k) => `${k + 1} ${X.spots[i]!}`).join(' → ') : X.none }));
    // 가르치는 동안에는 팔이 움직이고 있어도 다음 자리를 누를 수 있다(길에 이어 붙는다). 되풀이하는 동안만 막는다
    const busy = this.moving && !this.script.on && (this.stage === 'run' || this.stage === 'run2');
    const next = this.easy && this.stage === 'teach' && this.list.length < 3 && this.list.every((v, k) => v === k) ? this.list.length : -1;
    this.spots?.buttons.forEach((b, i) => {
      b.disabled = busy;
      b.classList.toggle('rbt-blink', i === next && !busy);
    });
    const good = this.list.length === 3;
    for (const b of [this.runB, this.undoB, this.moveB]) if (b) b.disabled = busy;
    this.runB?.classList.toggle('rbt-blink', this.easy && good && !busy && this.stage === 'teach');
    show(this.moveB, !this.easy && this.stage === 'good');
  }
  private go(...p: { to: V3; then?: () => void }[]): void {
    if (!this.path.length) {
      this.from = [...this.at];
      this.s = 0;
    }
    this.path.push(...p);
  }
  /** 사람이 옮겨 주는 길: 위로 들고 → 돌아서 → 내린다 */
  private safe(to: V3, then?: () => void): void {
    const y = 0.42;
    const last = this.path.length ? this.path[this.path.length - 1]!.to : this.at;
    if (Math.abs(last[0] - to[0]) > 0.02) this.go({ to: [last[0], last[1], y] }, { to: [to[0], to[1], y] });
    this.go({ to, then });
  }
  private teach(i: number): void {
    if (this.stage === 'good' || this.stage === 'moved') {
      this.res?.set('info', this.stage === 'good' ? X.good : X.moved);
      return;
    }
    if (this.list.length >= 3) {
      this.res?.set('info', X.full);
      return;
    }
    this.list.push(i);
    this.spots?.set(i);
    this.safe([...SPOT[i]!]);
    if (this.list.length === 3) this.res?.set('info', X.full);
    else this.res?.set('', '');
    this.draw();
  }
  private undo(): void {
    if (this.stage === 'good' || this.stage === 'moved') {
      this.res?.set('info', this.stage === 'good' ? X.good : X.moved);
      return;
    }
    this.list.pop();
    this.spots?.set(-1);
    this.fresh();
    this.res?.set('', '');
    this.draw();
  }
  /** 부품을 틀에 되돌리고 집게를 연다 */
  private fresh(): void {
    this.where = 'mold';
    this.heat = 1;
    this.gripTo = 1;
    if (this.stage === 'run') this.stage = 'teach';
  }
  private moveMold(): void {
    this.stage = 'moved';
    this.where = 'mold';
    this.heat = 1;
    this.setMold(MOVED);
    this.res?.set('info', X.moved);
    this.draw();
  }
  private run(): void {
    if (this.list.length < 3) {
      this.res?.set('info', fill(X.need, { 수: 3 - this.list.length }));
      return;
    }
    if (this.stage === 'good') {
      this.res?.set('info', X.good);
      return;
    }
    const second = this.stage === 'moved';
    this.fresh();
    this.stage = second ? 'run2' : 'run';
    this.spots?.set(-1);
    this.res?.set('', '');
    this.safe([...SPOT[HOME]!], () => (this.wait = 0.3));
    let prev = HOME;
    for (const [n, i] of this.list.entries()) {
      const a = SPOT[prev]!;
      const b = SPOT[i]!;
      const cut = prev === 0 && i > 1 ? 0.015 / RM : i === 0 && prev > 1 ? -0.24 / RM : 0;
      if (cut) {
        // 틀 벽 앞에서 멈춘다: 안에서는 조금 옆으로 간 자리, 밖에서는 벽에 닿기 바로 앞 자리
        const k = cut > 0 ? cut / Math.abs(b[0] - a[0]) : 1 + cut / Math.abs(b[0] - a[0]);
        this.go({ to: [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], then: () => this.end(cut > 0 ? X.wall : X.wallIn) });
        this.draw();
        return;
      }
      this.go({
        to: [...b],
        then: () => {
          this.spots?.set(i);
          if (i === 0) {
            this.gripTo = 0;
            this.wait = 0.45;
            if (this.where === 'mold' && this.stage === 'run') this.grab = true;
          } else if (i === 2) {
            this.gripTo = 1;
            this.wait = 0.45;
            if (this.where === 'hand') this.where = 'rack';
          }
          if (n === 2) this.last = true;
        }
      });
      prev = i;
    }
    this.draw();
  }
  private grab = false;
  private last = false;
  /** 되풀이가 끝났다. bad = 도중에 멈춘 까닭 */
  private end(bad = ''): void {
    this.last = false;
    if (this.stage === 'run2') {
      this.finish(X.okNormal);
      return;
    }
    if (this.where === 'rack') {
      this.stage = 'good';
      if (this.easy) this.finish(X.ok);
      else this.res?.set('info', X.good);
      return;
    }
    this.stage = 'teach';
    this.res?.set('bad', bad || (!this.list.includes(0) ? X.noPick : this.list.includes(2) ? X.early : X.noPlace));
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [
      [1, () => this.teach(0)],
      [3, () => this.teach(1)],
      [5, () => this.teach(2)],
      [9.5, () => this.run()]
    ];
    if (!this.easy) out.push([21, () => this.moveMold()], [23.5, () => this.run()]);
    return out;
  }
  tick(dt: number): void {
    // 창이 닫혀 있을 때: 가르친 차례를 스스로 되풀이해 보인다
    if (!this.open && dt) {
      this.idle += dt;
      if (this.idle > 2 && !this.moving && (this.stage === 'teach' || this.stage === 'good')) {
        this.idle = 0;
        this.stage = 'teach';
        this.list = [0, 1, 2];
        this.run();
      }
    }
    const was = this.moving;
    if (this.wait > 0) {
      this.wait = Math.max(0, this.wait - dt);
      if (!this.wait) {
        if (this.grab) this.where = 'hand';
        this.grab = false;
        if (this.last) this.end();
      }
    } else if (this.path.length) {
      const q = this.path[0]!;
      const d = Math.hypot(q.to[1] - this.from[1], q.to[2] - this.from[2]);
      const dur = Math.max(0.12, Math.abs(q.to[0] - this.from[0]) / 1.35, d / 0.45);
      this.s = Math.min(1, this.s + dt / dur);
      const k = smooth(0, 1, this.s);
      for (let i = 0; i < 3; i++) this.at[i] = lerp(this.from[i]!, q.to[i]!, k);
      if (this.s >= 1) {
        this.path.shift();
        this.from = [...q.to];
        this.s = 0;
        q.then?.();
        if (!this.wait && this.last) this.end();
      }
    }
    this.grip += Math.sign(this.gripTo - this.grip) * Math.min(Math.abs(this.gripTo - this.grip), dt * 3);
    const [w, r, y] = this.at;
    const j = this.arm.reach(r * Math.cos(w), y, r * Math.sin(w));
    this.arm.pose(...j);
    this.arm.grip(this.grip, 0.031);
    // 부품: 틀 안 / 집게 / 식힘대
    if (this.where === 'mold') this.part.position.set(this.mold.position.x, SPOT[0]![2], this.mold.position.z);
    else {
      const [aw, ar, ay] = this.where === 'hand' ? this.at : SPOT[2]!;
      this.part.position.set(ar * Math.cos(aw), ay, BZ + ar * Math.sin(aw));
    }
    this.heat = clamp01(this.where === 'rack' ? this.heat - dt * 0.22 : 1);
    this.hot.emissiveIntensity = 0.05 + 1.35 * this.heat;
    for (const t of this.tags) follow(t.m, this.f.g, t.o, ...t.d);
    if (was !== this.moving) this.draw();
  }
}

export function buildFactory(f: Frame): Part {
  const l = new ArmLab2(f);
  l.mount({ dist: 2.6, h: 0.95, look: 0.36, notes: ['simple', 'size'] });
  return { update: (dt, t) => l.update(dt, t) };
}
