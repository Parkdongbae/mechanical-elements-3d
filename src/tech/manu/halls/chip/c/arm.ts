// chip-robot-arm 로봇 팔의 관절과 자유도 — 관절 여섯 개짜리 팔 하나로 두 체험.
// ① 관절 켜 보기: 켠 관절만 목표 각도로 돈다. 1·2·3번은 자리, 4·5·6번은 방향. 여섯을 다 켜야 토막이 비스듬한 틀에 맞는다(틀은 목표 각도로 셈한 자리에 놓았다).
// ② 가르치고 되풀이하기: 사람이 옮겨 준 자리를 기억했다가 그대로 되풀이한다. 토막이 옮겨지면 알아채지 못하고 헛손질한다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp, ease, el, smooth } from '../common';
import { ARM, X_ARM as X, fill } from '../data';
import { DEV, Lab, addRow, flip, picks, setText, show, type Flip, type Frame, type Picks } from '../kit';
import { COL, box, cylY, cylZ, paint, wireG, type V3 } from '../mech';

const BASE: V3 = [-0.25, 0, -0.05];
const SH = 0.3;
const UP = 0.42;
const FORE = 0.36;
const HAND = 0.17;
/** 놓을 때 토막을 틀 안으로 밀어 넣는 길이 */
const SLIDE = 0.075;
/** 여섯 관절의 쉬는 각도와 목표 각도 */
const HOME = [0.55, 0.1, 0.75, 0, 0.35, 0];
const GOAL = [-0.55, 0.72, 1.0, 0.75, 0.95, 0.6];
/** 토막 크기 */
const BL: V3 = [0.15, 0.1, 0.08];
/** 토막 자리 · 가운데 위 · 상자 자리 · 바꾼 토막 자리(손끝이 가는 곳) */
const SPOT: V3[] = [[0.42, 0.13, 0.3], [0.05, 0.52, 0.52], [-0.82, 0.13, 0.36]];
const ALT: V3 = [0.62, 0.13, 0.02];

class ArmLab extends Lab {
  private mode = 0;
  private on = [false, false, false, false, false, false];
  private q = [...HOME];
  private spot = 1;
  private saved: number[] = [];
  private shifted = false;
  private moved = false;
  /** 되풀이: 지금 가는 저장 번호(−1 = 쉬는 중)와 진행 */
  private step = -1;
  private k = 0;
  private from: V3 = [...SPOT[1]!];
  private tip: V3 = [...SPOT[1]!];
  private hold = false;
  private missed = false;
  private placed = false;
  private slide = 0;
  /** 토막이 있는 곳: 0 토막 자리 · 2 상자 */
  private at = 0;
  private grip = 1;
  private j: THREE.Object3D[] = [];
  private fingers: THREE.Mesh[];
  private held: THREE.Mesh;
  private free: THREE.Mesh;
  private slot: THREE.Group;
  private teach = new THREE.Group();
  private tips: THREE.Mesh[] = [];
  private marks: THREE.Mesh[] = [];
  private V = new THREE.Vector3();
  private ui: { mode: Picks; a: HTMLElement; b: HTMLElement; joints: HTMLButtonElement[]; free: HTMLElement; spot: Picks; saved: HTMLElement; shift: Flip } | null = null;

  constructor(f: Frame) {
    super(f, ARM);
    const L = X.labels;
    const orange = 0xe88a2e;
    f.still([
      paint(cylY(0.2, 0.08, BASE[0], 0.04, BASE[2], 40), COL.dark),
      paint(box(0.32, 0.42, 0.24, -1.2, 0.21, -0.45), COL.navy),
      paint(box(0.22, 0.12, 0.01, -1.2, 0.3, -0.326), 0x9fc4ff),
      ...wireG([[-1.04, 0.05, -0.45], [-0.6, 0.02, -0.45], [BASE[0], 0.02, -0.32], [BASE[0], 0.04, -0.2]], 0.014, COL.black)
    ]);
    // 관절 여섯(0 몸통 · 1 어깨 · 2 팔꿈치 · 3 아래팔 돌리기 · 4 손목 굽히기 · 5 손끝 돌리기). 모두 곧게 선 자세가 0
    const add = (parent: THREE.Object3D, y: number): THREE.Group => {
      const g = new THREE.Group();
      g.position.y = y;
      parent.add(g);
      this.j.push(g);
      return g;
    };
    const j0 = add(f.g, 0.08);
    j0.position.set(BASE[0], 0.08, BASE[2]);
    f.solid([paint(cylY(0.15, 0.1, 0, 0.05, 0, 36), orange), paint(box(0.2, 0.16, 0.06, 0, 0.17, -0.1), orange), paint(box(0.2, 0.16, 0.06, 0, 0.17, 0.1), orange)], 0, 0, 0, j0);
    const j1 = add(j0, SH - 0.08);
    f.solid([paint(cylZ(0.085, 0.3, 0, 0, 0, 32), COL.dark), paint(box(0.12, UP - 0.08, 0.13, 0, UP / 2, 0), orange)], 0, 0, 0, j1);
    const j2 = add(j1, UP);
    f.solid([paint(cylZ(0.07, 0.2, 0, 0, 0, 32), COL.dark), paint(box(0.1, FORE * 0.45, 0.11, 0, FORE * 0.27, 0), orange)], 0, 0, 0, j2);
    const j3 = add(j2, FORE * 0.5);
    f.solid([paint(cylY(0.05, FORE * 0.42, 0, FORE * 0.21, 0, 28), COL.steel), paint(box(0.02, FORE * 0.34, 0.012, 0, FORE * 0.2, 0.05), COL.red)], 0, 0, 0, j3);
    const j4 = add(j3, FORE * 0.5);
    f.solid([paint(cylZ(0.042, 0.13, 0, 0, 0, 24), COL.dark)], 0, 0, 0, j4);
    const j5 = add(j4, 0.045);
    f.solid([paint(cylY(0.036, 0.04, 0, 0.012, 0, 24), COL.steel), paint(box(0.2, 0.02, 0.07, 0, 0.04, 0), COL.dark), paint(box(0.014, 0.012, 0.05, 0.05, 0.04, 0.05), COL.red)], 0, 0, 0, j5);
    this.fingers = [-1, 1].map(() => f.solid([paint(box(0.014, 0.1, 0.05, 0, 0.09, 0), COL.steel)], 0, 0, 0, j5));
    const block = (): THREE.BufferGeometry[] => [paint(box(...BL), COL.blue), paint(box(0.04, 0.004, BL[2] * 0.9, 0.04, BL[1] / 2 + 0.002, 0), COL.gold), paint(box(0.04, 0.004, BL[2] * 0.9, 0.04, -BL[1] / 2 - 0.002, 0), COL.gold)];
    this.held = f.solid(block(), 0, HAND - 0.045, 0, j5);
    // 비스듬한 틀: 여섯 관절이 모두 목표 각도일 때 토막이 있는 자리
    this.pose(GOAL);
    f.g.updateMatrixWorld(true);
    this.slot = new THREE.Group();
    const inv = new THREE.Matrix4().copy(f.g.matrixWorld).invert().multiply(this.held.matrixWorld);
    inv.decompose(this.slot.position, this.slot.quaternion, this.slot.scale);
    // 틀은 손끝보다 SLIDE 만큼 더 앞에 둔다. 「놓기」가 맞으면 손이 토막을 그만큼 밀어 넣는다(맞지 않을 때 토막이 틀을 파고들지 않게)
    this.slot.position.add(new THREE.Vector3(0, SLIDE, 0).applyQuaternion(this.slot.quaternion));
    f.g.add(this.slot);
    const [bw, bh, bd] = BL;
    const t = 0.014;
    f.solid([paint(box(bw + t * 3, t, bd + t * 3, 0, bh / 2 + t * 0.9, 0), COL.green), ...[-1, 1].flatMap((s) => [paint(box(t, bh * 0.45, bd + t * 3, s * (bw / 2 + t), bh * 0.35, 0), COL.green), paint(box(bw + t * 3, bh * 0.45, t, 0, bh * 0.35, s * (bd / 2 + t)), COL.green)])], 0, 0, 0, this.slot);
    // 틀을 받치는 기둥: 틀 바깥쪽 면에서 받침까지
    const back = new THREE.Vector3(0, bh / 2 + t * 1.6, 0).applyQuaternion(this.slot.quaternion).add(this.slot.position);
    this.stand = f.solid([...wireG([[back.x, back.y, back.z], [back.x + 0.1, back.y - 0.04, back.z + 0.03], [back.x + 0.1, 0.02, back.z + 0.03]], 0.014, COL.steel), paint(cylY(0.09, 0.02, back.x + 0.1, 0.01, back.z + 0.03, 28), COL.dark)]);
    // 가르치기: 토막 받침 · 상자 · 자리 표시
    f.g.add(this.teach);
    const pad = (p: V3, col: number): THREE.BufferGeometry => paint(box(0.24, 0.06, 0.2, p[0], 0.03, p[2]), col);
    const [cx, , cz] = SPOT[2]!;
    f.solid([pad(SPOT[0]!, COL.dark), pad(ALT, COL.dark), paint(box(0.3, 0.06, 0.24, cx, 0.03, cz), COL.wood), ...[-1, 1].flatMap((s) => [paint(box(0.012, 0.09, 0.24, cx + s * 0.15, 0.1, cz), COL.wood), paint(box(0.3, 0.09, 0.012, cx, 0.1, cz + s * 0.12), COL.wood)])], 0, 0, 0, this.teach);
    this.free = f.solid(block(), 0, 0, 0, this.teach);
    // 저장한 자리마다 옆 바닥에 초록 핀을 세운다
    this.marks = SPOT.map((p, i) => {
      const x = p[0] + [-0.19, 0, 0.22][i]!;
      return f.solid([paint(cylY(0.03, 0.01, x, 0.005, p[2], 20), COL.dark), paint(cylY(0.006, 0.12, x, 0.06, p[2], 10), COL.steel), paint(cylY(0.024, 0.03, x, 0.13, p[2], 20), COL.green)], 0, 0, 0, this.teach);
    });
    f.tags(this.teach, [
      [X.spots[0]!, SPOT[0]![0] + 0.1, 0.055, SPOT[0]![2] + 0.17],
      [L.box, cx, 0.06, cz + 0.15]
    ]);
    f.label(L.brain, -1.2, 0.5, -0.32);
    this.slotTag = f.tags(f.g, [[L.slot, back.x + 0.12, 0.05, back.z + 0.15]]);
    this.tips = [L.shoulder, L.elbow, L.wrist].map((s) => f.tags(f.g, [[s, 0, 0, 0]], 0.044));
    DEV.report[ARM.id] = () => ({ mode: this.mode, on: this.on, spot: this.spot, saved: this.saved, shifted: this.shifted, moved: this.moved, step: this.step, at: this.at, hold: this.hold, done: this.done, showing: this.showing, result: this.res?.kind(), text: this.res?.text() });
  }
  private stand: THREE.Mesh;
  private slotTag: THREE.Mesh;
  private pose(q: readonly number[]): void {
    this.j[0]!.rotation.y = q[0]!;
    this.j[1]!.rotation.z = -q[1]!;
    this.j[2]!.rotation.z = -q[2]!;
    this.j[3]!.rotation.y = q[3]!;
    this.j[4]!.rotation.z = -q[4]!;
    this.j[5]!.rotation.y = q[5]!;
  }
  /** 손끝을 p 에, 손은 아래를 보게 하는 여섯 각도 */
  private solve(p: V3): number[] {
    const dx = p[0] - BASE[0];
    const dz = p[2] - BASE[2];
    const r = Math.hypot(dx, dz);
    const h = p[1] + HAND - SH;
    const d = clamp(Math.hypot(r, h), 0.12, UP + FORE - 0.002);
    const a = Math.atan2(r, h) - Math.acos(clamp((UP * UP + d * d - FORE * FORE) / (2 * UP * d), -1, 1));
    const b = Math.PI - Math.acos(clamp((UP * UP + FORE * FORE - d * d) / (2 * UP * FORE), -1, 1));
    return [-Math.atan2(dz, dx), a, b, 0, Math.PI - a - b, 0];
  }
  protected level() {
    return X.level[this.mode]!;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    this.mode = 0;
    const mode = picks(b, 'mode', X.modes, 0, (i) => this.turn(() => (this.mode = i)));
    const a = el('div');
    const d = el('div');
    b.append(a, d);
    const row = el('div', 'chp-pick');
    const joints = X.joints.map((t, i) => {
      const q = btn(t, `joint${i}`, () => this.act(() => this.toggle(i)), '');
      row.appendChild(q);
      return q;
    });
    const free = el('p', 'chp-count');
    a.append(row, free);
    addRow(a, btn(X.place, 'place', () => this.act(() => this.place()), 'mk-btn mk-btn-primary'));
    d.appendChild(el('p', 'chp-sec', X.spotHead));
    const spot = picks(d, 'spot', X.spots, -1, (i) => this.act(() => this.setSpot(i)));
    const saved = el('p', 'chp-count');
    d.appendChild(saved);
    const shift = flip('shift', X.shift[0]!, X.shift[1]!, () => this.act(() => this.setShift(!this.shifted)));
    addRow(d, btn(X.save, 'save', () => this.act(() => this.save())), btn(X.replay, 'replay', () => this.act(() => this.replay()), 'mk-btn mk-btn-primary'));
    addRow(d, shift.b);
    this.ui = { mode, a, b: d, joints, free, spot, saved, shift };
  }
  protected closed(): void {
    this.ui = null;
    this.mode = 0;
  }
  protected reset(): void {
    this.on = Array(6).fill(!this.open);
    this.placed = !this.open;
    this.spot = 1;
    this.saved = [];
    this.shifted = this.moved = this.hold = this.missed = false;
    this.step = -1;
    this.k = 0;
    this.at = 0;
    this.tip = [...SPOT[1]!];
    this.from = [...SPOT[1]!];
    this.sync();
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    u.mode.set(this.mode);
    show(u.a, this.mode === 0);
    show(u.b, this.mode === 1);
    u.joints.forEach((b, i) => {
      b.className = this.on[i] ? 'sel' : this.easy && !this.showing && this.on.indexOf(false) === i ? 'chp-blink' : '';
      b.setAttribute('aria-pressed', String(this.on[i]));
    });
    setText(u.free, fill(X.free, { 수: this.on.filter(Boolean).length }));
    u.spot.set(this.spot);
    setText(u.saved, `${X.saved}: ${this.saved.length ? this.saved.map((i, k) => `${k + 1}) ${X.spots[i]!}`).join(' → ') : X.none}`);
    u.shift.set(this.shifted);
  }
  protected busy(): boolean {
    return this.step >= 0;
  }
  // ── ① ──
  private toggle(i: number): void {
    this.on[i] = !this.on[i];
    this.res?.set(this.on[i] ? 'info' : '', this.on[i] ? X.jointTell[i]! : '');
    this.sync();
  }
  private place(): void {
    if (this.on.every(Boolean)) {
      this.placed = true;
      this.finish(X.okJoint);
    } else this.res?.set('bad', this.on.slice(0, 3).every(Boolean) ? X.noTurn : X.noReach);
  }
  // ── ② ──
  private wait(): boolean {
    if (this.step < 0) return false;
    this.res?.set('info', X.busy);
    this.sync();
    return true;
  }
  private setSpot(i: number): void {
    if (this.wait()) return;
    this.spot = i;
    this.from = [...this.tip];
    this.k = 0;
    this.res?.set('', '');
    this.sync();
  }
  private save(): void {
    if (this.wait()) return;
    if (this.saved.length >= 6) return void this.res?.set('info', X.full);
    this.saved.push(this.spot);
    this.res?.set('info', fill(X.savedOne, { 이름: X.spots[this.spot]! }));
    this.sync();
  }
  private setShift(v: boolean): void {
    if (this.wait()) return;
    this.shifted = v;
    this.at = 0;
    this.hold = false;
    this.res?.set('', '');
    this.sync();
  }
  private replay(): void {
    if (this.wait()) return;
    if (!this.saved.length) return void this.res?.set('bad', X.noSave);
    this.at = 0;
    this.hold = this.missed = false;
    this.step = 0;
    this.k = 0;
    this.from = [...this.tip];
    this.res?.set('', '');
  }
  private arrive(): void {
    const s = this.saved[this.step]!;
    // 가르친 자리에서 손을 쥐고, 상자 자리에서 손을 편다
    if (s === 0 && !this.hold) {
      if (!this.shifted && this.at === 0) this.hold = true;
      else this.missed = true;
    } else if (s === 2 && this.hold) {
      this.hold = false;
      this.at = 2;
    }
    this.spot = s;
    this.from = [...this.tip];
    this.k = 0;
    this.step++;
    if (this.step < this.saved.length) return;
    this.step = -1;
    this.sync();
    if (this.at === 2) {
      this.moved = true;
      if (this.easy) this.finish(`${X.moved} ${X.okTeach}`);
      else this.res?.set('info', `${X.moved} ${X.leftShift}`);
    } else if (this.missed && this.shifted) {
      if (!this.easy && this.moved) this.finish(X.okMiss);
      else this.res?.set('bad', X.miss);
    } else {
      this.hold = false;
      this.res?.set('bad', X.needBox);
    }
  }
  protected demoSteps(): [number, () => void][] {
    if (this.mode === 0) return [...[0, 1, 2, 3, 4, 5].map((i): [number, () => void] => [0.6 + i * 1.7, () => this.toggle(i)]), [11.2, () => this.place()]];
    const s: [number, () => void][] = [
      [0.6, () => this.setSpot(0)],
      [2.2, () => this.save()],
      [3.0, () => this.setSpot(1)],
      [4.4, () => this.save()],
      [5.2, () => this.setSpot(2)],
      [6.8, () => this.save()],
      [7.8, () => this.replay()]
    ];
    if (!this.easy) s.push([14.6, () => this.setShift(true)], [16, () => this.replay()]);
    return s;
  }
  tick(dt: number, _t: number): void {
    const m = this.open ? this.mode : 0;
    this.teach.visible = m === 1;
    this.slot.visible = this.stand.visible = this.slotTag.visible = m === 0;
    if (m === 0) {
      for (let i = 0; i < 6; i++) {
        const to = this.on[i] ? GOAL[i]! : HOME[i]!;
        this.q[i] = dt ? ease(this.q[i]!, to, dt, 5) : to;
      }
      this.held.visible = true;
      // 관절이 다 돌아 자리에 선 뒤에 밀어 넣는다
      const near = this.q.every((v, i) => Math.abs(v - GOAL[i]!) < 0.02);
      this.slide = dt ? ease(this.slide, this.placed && near ? 1 : 0, dt, 6) : this.placed ? 1 : 0;
      this.grip = 1 - this.slide * 0.6;
    } else {
      const goal = SPOT[this.step >= 0 ? this.saved[this.step]! : this.spot]!;
      const far = Math.hypot(goal[0] - this.from[0], goal[1] - this.from[1], goal[2] - this.from[2]);
      this.k = Math.min(1, this.k + dt / (0.5 + far * 0.9));
      const e = smooth(0, 1, this.k);
      // 살짝 들어 올렸다 내려놓으며 옮긴다
      const hop = Math.sin(Math.PI * e) * Math.min(0.24, far * 0.4);
      this.tip = [0, 1, 2].map((i) => this.from[i]! + (goal[i]! - this.from[i]!) * e + (i === 1 ? hop : 0)) as V3;
      const to = this.solve(this.tip);
      for (let i = 0; i < 6; i++) this.q[i] = dt ? ease(this.q[i]!, to[i]!, dt, 18) : to[i]!;
      this.held.visible = this.hold;
      this.free.visible = !this.hold;
      const p = this.at === 2 ? SPOT[2]! : this.shifted ? ALT : SPOT[0]!;
      this.free.position.set(p[0], 0.06 + BL[1] / 2 + 0.004, p[2]);
      this.free.rotation.y = this.at === 2 ? this.solve(SPOT[2]!)[0]! : this.solve(SPOT[0]!)[0]!;
      this.marks.forEach((o, i) => (o.visible = this.saved.includes(i)));
      this.grip = ease(this.grip, this.hold || (this.missed && this.step >= 0) ? 1 : 0, dt, 10);
      if (this.step >= 0 && this.k >= 1) this.arrive();
    }
    this.pose(this.q);
    this.held.position.y = HAND - 0.045 + (m === 0 ? this.slide * SLIDE : 0);
    // 손가락 사이: 토막을 물 때는 토막 너비, 빈손으로 쥐면 더 좁게
    const w = 0.5 * (BL[0] + 0.014) + (1 - this.grip) * 0.03 - (m === 1 && this.missed && !this.hold ? this.grip * 0.06 : 0);
    this.fingers.forEach((o, i) => (o.position.x = (i ? 1 : -1) * w));
    // 관절 이름표는 관절을 따라다닌다(창을 연 동안만). 팔이 왼쪽(상자)으로 가면 어깨 이름표는 오른쪽으로 비켜난다
    this.j[4]!.getWorldPosition(this.V);
    const right = smooth(-0.15, 0.1, this.f.g.worldToLocal(this.V).x - BASE[0]);
    this.tips.forEach((t, i) => {
      t.visible = this.open;
      if (!this.open) return;
      this.j[[1, 2, 4][i]!]!.getWorldPosition(this.V);
      this.f.g.worldToLocal(this.V);
      t.position.set(this.V.x + [0.27 - 0.54 * right, 0.02, 0.24][i]!, this.V.y + [0.03, 0.15, 0.07][i]!, this.V.z + [0.16, 0.05, 0.05][i]!);
    });
  }
}

export function buildArm(f: Frame): Part {
  const l = new ArmLab(f);
  l.mount({ dist: 2.5, h: 1.05, look: 0.45, lookX: -0.12, notes: X.notes, wide: 1.2 });
  return { update: (dt, t) => l.update(dt, t) };
}
