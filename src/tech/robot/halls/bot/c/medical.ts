// bot-medical 의사를 돕는 로봇 팔 — 조종 단추를 누르는 동안만 로봇 팔의 안내 막대가 같은 쪽으로 움직인다. 연습용 표적 상자의 초록 표시에 자리(보통은 방향도)를 맞춘다.
// 환자·바늘은 없다. 표적 상자는 속이 비쳐, 표시에서 속으로 이어진 선이 보인다. 막대를 그 선과 나란히 맞추면 막대와 선이 한 줄이 된다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp, ease, lerp, smooth } from '../common';
import { MEDICAL, X_MED as X, fill } from '../data';
import { DEV, HoldPad, Lab, addRow, bar, follow, type Bar, type Frame } from '../kit';
import { COL, RAD, ball, box, cylY, join, paint, rodG } from '../mech';
import { Arm3D } from '../arm';

const BASE: [number, number] = [-0.32, -0.08];
/** 표적 상자 가운데 x · 윗면 높이 */
const TX = 0.3;
const TOP = 0.2;
/** 초록 표시 자리와 속 선의 기울기 */
const GOAL: [number, number] = [TX + 0.03, 0.02];
const LEAN = 18;
const BEGIN: [number, number, number] = [TX - 0.07, 0.09, -6];
const TOL = 0.0055;
const TOL_A = 2.2;

class MedicalLab extends Lab {
  private arm: Arm3D;
  private stick = new THREE.Group();
  private x = BEGIN[0];
  private z = BEGIN[1];
  private lean = LEAN;
  private lift = 0;
  private pad: HoldPad | null = null;
  private distBar: Bar | null = null;
  private angBar: Bar | null = null;
  private angBox: HTMLElement | null = null;
  private auto: { x: number; z: number; a: number } | null = null;
  private tags: { m: THREE.Mesh; o: THREE.Object3D; d: [number, number, number] }[] = [];
  private idle = 0;

  constructor(f: Frame) {
    super(f, MEDICAL, X);
    const { c } = f;
    this.arm = new Arm3D(c, { H: 0.46, L1: 0.4, L2: 0.36, LT: 0.22, tool: 'rod', color: COL.white, color2: 0x7d8a97, shadow: true });
    this.arm.group.position.set(BASE[0], 0, BASE[1]);
    f.g.add(this.arm.group);
    // 표적 상자: 받침 + 비치는 상자 + 속 선과 구슬
    const h = 0.16;
    const y0 = TOP - h;
    const dir: [number, number, number] = [Math.sin(LEAN * RAD), -Math.cos(LEAN * RAD), 0];
    const end: [number, number, number] = [GOAL[0] + dir[0] * 0.13, TOP + dir[1] * 0.13, GOAL[1]];
    const g = [paint(box(0.44, y0, 0.34, TX, y0 / 2, 0), COL.navy), paint(rodG([GOAL[0], TOP, GOAL[1]], end, 0.004), COL.teal), paint(ball(0.014, ...end), COL.gold)];
    for (const x of [-0.19, 0.19]) for (const z of [-0.14, 0.14]) g.push(paint(box(0.008, h, 0.008, TX + x, y0 + h / 2, z), COL.steel));
    f.solid(join(g));
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.38, h, 0.28).translate(TX, y0 + h / 2, 0), c.M.glass);
    f.g.add(gl);
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.012, 0.02, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1fa050, side: THREE.DoubleSide }));
    mark.position.set(GOAL[0], TOP + 0.002, GOAL[1]);
    f.g.add(mark);
    // 조종대와 손잡이
    f.solid(join([paint(box(0.3, 0.1, 0.24, 0, 0.05, 0), 0x59626d), paint(box(0.3, 0.02, 0.24, 0, 0.11, 0), COL.cream), paint(cylY(0.04, 0.02, 0, 0.125, 0, 28), COL.dark)]), -0.88, 0, 0.42);
    this.stick.position.set(-0.88, 0.13, 0.42);
    this.stick.add(new THREE.Mesh(join([paint(cylY(0.009, 0.13, 0, 0.065, 0, 14), COL.steel), paint(ball(0.026, 0, 0.14, 0), COL.red)]), c.M.vc));
    f.g.add(this.stick);
    // 조종대와 로봇을 잇는 선(신호 · 전원 두 가닥)
    f.solid(join([0, 0.02].map((d) => paint(rodG([-0.73, 0.012, 0.36 - d], [BASE[0] - 0.1, 0.012, BASE[1] + 0.06 - d], 0.006), d ? COL.black : COL.blue))));
    const L = X.labels;
    f.label(L.stick, -0.88, 0.05, 0.545);
    f.label(L.target, TX, 0.045, 0.2);
    this.tags.push({ m: f.tag(f.g, L.arm, 0, 0, 0, 0.038), o: this.arm.fore, d: [-0.1, 0.1, 0.1] }, { m: f.tag(f.g, L.rod, 0, 0, 0, 0.036), o: this.arm.hand, d: [0.14, -0.02, 0.06] });
    DEV.report[MEDICAL.id] = () => ({ ...this.arm.report(), 자리: [this.x, this.z], 차이: this.off * 1000, 기울기차: this.lean - LEAN, result: this.res?.kind() });
  }
  private get off(): number {
    return Math.hypot(this.x - GOAL[0], this.z - GOAL[1]);
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    this.pad = new HoldPad(
      p.body,
      [['tl', X.tl], ['back', X.back], ['tr', X.tr], ['left', X.left], null, ['right', X.right], null, ['front', X.front], null],
      () => this.act(() => this.res?.set('', ''))
    );
    this.distBar = bar(p.body, X.dist);
    this.angBox = document.createElement('div');
    p.body.appendChild(this.angBox);
    this.angBar = bar(this.angBox, X.angle);
    addRow(p.body, btn(X.set, 'set', () => this.act(() => this.check()), 'mk-btn mk-btn-primary'));
  }
  protected reset(): void {
    [this.x, this.z] = BEGIN;
    this.lean = this.easy ? LEAN : BEGIN[2];
    this.lift = 0;
    this.auto = null;
    this.pad?.clear();
    for (const k of ['tl', 'tr']) {
      const b = this.pad?.root.querySelector<HTMLElement>(`[data-k="${k}"]`);
      if (b) b.style.visibility = this.easy ? 'hidden' : '';
    }
    if (this.angBox) this.angBox.style.display = this.easy ? 'none' : '';
  }
  protected closed(): void {
    this.pad?.dispose();
    this.pad = null;
    this.distBar = this.angBar = null;
    this.angBox = null;
  }
  private check(): void {
    const dx = this.x - GOAL[0];
    const dz = this.z - GOAL[1];
    if (this.off > TOL) {
      const S = X.sides;
      const side = Math.abs(dx) >= Math.abs(dz) ? (dx < 0 ? S.l : S.r) : dz < 0 ? S.b : S.f;
      this.res?.set('bad', fill(X.off, { 쪽: side }));
      return;
    }
    if (!this.easy && Math.abs(this.lean - LEAN) > TOL_A) {
      this.res?.set('bad', X.tilt);
      return;
    }
    this.finish(this.easy ? X.ok : X.okNormal);
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [
      [1, () => (this.auto = { x: GOAL[0], z: BEGIN[1], a: this.lean })],
      [5, () => (this.auto = { x: GOAL[0], z: GOAL[1], a: this.lean })]
    ];
    if (!this.easy) out.push([8.5, () => (this.auto = { x: GOAL[0], z: GOAL[1], a: LEAN })]);
    out.push([this.easy ? 8.5 : 12.5, () => this.check()]);
    return out;
  }
  tick(dt: number): void {
    let vx = 0;
    let vz = 0;
    let va = 0;
    const V = 0.034;
    const W = 11;
    if (this.open) {
      const on = this.done ? new Set<string>() : (this.pad?.step(dt) ?? new Set<string>());
      vx = (on.has('right') ? 1 : 0) - (on.has('left') ? 1 : 0);
      vz = (on.has('front') ? 1 : 0) - (on.has('back') ? 1 : 0);
      va = (on.has('tr') ? 1 : 0) - (on.has('tl') ? 1 : 0);
      const q = this.auto;
      if (q) {
        const to = (d: number, v: number): number => (Math.abs(d) < 1e-4 ? 0 : clamp(d / (v * Math.max(dt, 1e-4)), -1, 1));
        vx = to(q.x - this.x, V);
        vz = to(q.z - this.z, V);
        va = -to(q.a - this.lean, W);
      }
      this.x = clamp(this.x + vx * V * dt, TX - 0.12, TX + 0.065); // 오른쪽 끝에서 막대를 눕혀도 팔이 닿는 자리까지
      this.z = clamp(this.z + vz * V * dt, -0.1, 0.12);
      // 화면에서 「기울기 ↷」 는 막대 윗쪽이 오른쪽으로 눕는 것 = 막대 끝이 왼쪽을 향하는 것
      this.lean = clamp(this.lean - va * W * dt, -14, 30);
      this.lift = ease(this.lift, 0, dt, 5);
    } else if (dt) {
      // 진열: 표시 둘레를 천천히 돌아보고 표시로 돌아온다(표적에서 조금 띄운 채)
      this.idle = (this.idle + dt) % 12;
      const k = smooth(0, 2, this.idle) - smooth(9, 11, this.idle);
      const a = this.idle * 0.9;
      const nx = GOAL[0] + 0.07 * k * Math.cos(a);
      const nz = GOAL[1] + 0.06 * k * Math.sin(a);
      vx = clamp((nx - this.x) / dt / 0.06, -1, 1);
      vz = clamp((nz - this.z) / dt / 0.06, -1, 1);
      this.x = nx;
      this.z = nz;
      this.lean = LEAN;
      this.lift = lerp(this.lift, 0.03, 0.05);
    }
    this.stick.rotation.z = ease(this.stick.rotation.z, -0.32 * vx, dt, 12);
    this.stick.rotation.x = ease(this.stick.rotation.x, 0.32 * vz, dt, 12);
    this.stick.rotation.y = ease(this.stick.rotation.y, -0.5 * va, dt, 12);
    const tilt = -Math.PI / 2 + this.lean * RAD;
    // 막대 끝은 표적 상자 윗면에서 조금 떠 있다
    this.arm.pose(...this.arm.reach(this.x - BASE[0], TOP + 0.006 + this.lift, this.z - BASE[1], true, tilt), tilt);
    for (const t of this.tags) follow(t.m, this.f.g, t.o, ...t.d);
    if (!this.open) return;
    const ok = this.off <= TOL;
    this.distBar?.set(this.off / 0.13, fill(X.mm, { 수: Math.round(this.off * 1000) }), ok ? 'rgba(90,200,130,.8)' : undefined);
    const da = Math.abs(this.lean - LEAN);
    this.angBar?.set(da / 30, fill(X.deg, { 수: Math.round(da) }), da <= TOL_A ? 'rgba(90,200,130,.8)' : undefined);
  }
}

export function buildMedical(f: Frame): Part {
  const l = new MedicalLab(f);
  l.mount({ dist: 2.2, h: 0.95, look: 0.28, lookX: -0.12, notes: ['exp', 'simple'] });
  return { update: (dt, t) => l.update(dt, t) };
}
