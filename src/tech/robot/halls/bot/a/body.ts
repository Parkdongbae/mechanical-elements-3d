// bot-parts 로봇은 무엇으로 이루어졌나 — 부분이 드러난 작은 로봇. 센서 불 → 제어 불 → 모터가 돌아 팔이 움직이는 차례를 되풀이하고,
// 카드를 고르면 그 부품이 앞으로 나온다. 「떼어 보기」 는 부품을 벌려 보인다(떼어 놓거나 고른 동안에는 전선이 없어지고 움직임도 멈춘다).
// 어깨: 모터의 작은 톱니(12) → 팔에 붙은 큰 톱니(36). 팔·집게는 어깨 묶음 안에 차례로 들어 있어 떨어지지 않는다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, ease, el, smooth } from '../common';
import { PARTS, X_PARTS as X, fill } from '../data';
import { Asker, DEV, Lab, Lamp, Sorter, addRow, follow, setText, show, turnAsk, type Frame } from '../kit';
import { COL, box, cylX, cylY, cylZ, gearG, join, linkG, meshAngle, meshErr, paint, rodG, type V3 } from '../mech';
import { ik } from '../arm';

const LX = -0.05;
const SY = 0.48;
const L1 = 0.3;
const L2 = 0.36;
const TIP: [number, number] = [0.46, 0.16];
const M = 0.004;
const PA = (200 * Math.PI) / 180;
const PC: [number, number] = [0.096 * Math.cos(PA), 0.096 * Math.sin(PA)];
const [A0, E0] = ik(TIP[0], TIP[1] - SY, L1, L2, true);
const UP = 0.42;
const T = 8;

class BodyLab extends Lab {
  private gBody = new THREE.Group();
  /** 떼어 놓을 때 옮기는 묶음: 제어 · 센서 · 팔 · 모터 · 손끝 · 전원 (카드 차례와 같다) */
  private g: THREE.Group[] = [];
  private off: V3[] = [[-0.06, 0.02, 0.2], [0, 0.16, 0.08], [0.2, 0.1, 0.12], [-0.14, 0.1, 0.34], [0.17, 0, 0], [-0.2, 0, 0.14]];
  private pull: V3[] = [[0, 0.02, 0.24], [0.06, 0.06, 0.2], [0.08, 0.05, 0.22], [-0.06, 0.02, 0.24], [0.14, 0, 0], [-0.04, 0.02, 0.24]];
  private cur: V3[] = this.off.map(() => [0, 0, 0]);
  private rot = new THREE.Group();
  private fore = new THREE.Group();
  private pin!: THREE.Mesh;
  private fingers: THREE.Mesh[] = [];
  private cube: THREE.Mesh;
  private wires: THREE.Mesh;
  private beam: THREE.Mesh;
  private lamps: Lamp[] = [];
  private tags: { m: THREE.Mesh; o: THREE.Object3D; d: V3 }[] = [];
  private a = A0 + UP;
  private grip = 1;
  private p = 0;
  private apart = false;
  private sel = -1;
  private put = X.cards.map(() => false);
  private ask = false;
  private bad = -1;
  private sorter: Sorter | null = null;
  private asker: Asker | null = null;
  private count: HTMLElement | null = null;
  private apartB: HTMLButtonElement | null = null;

  constructor(f: Frame) {
    super(f, PARTS, X);
    const { c } = f;
    const root = this.gBody;
    root.position.x = LX;
    f.g.add(root);
    const add = (p: THREE.Object3D, geo: THREE.BufferGeometry): THREE.Mesh => {
      const m = new THREE.Mesh(geo, c.M.vc);
      p.add(m);
      return m;
    };
    const grp = (x: number, y: number, z: number): THREE.Group => {
      const h = new THREE.Group();
      const q = new THREE.Group();
      h.position.set(x, y, z);
      h.add(q);
      root.add(h);
      this.g.push(q);
      return q;
    };
    // 몸체: 받침판 · 기둥 · 센서 기둥 · 물건 놓는 대
    add(
      root,
      join([
        paint(box(1.36, 0.06, 0.44, -0.02, 0.03, 0), COL.dark),
        paint(box(0.1, 0.42, 0.12, 0, 0.26, 0), COL.orange),
        paint(cylZ(0.05, 0.14, 0, SY, 0), COL.orange),
        paint(cylZ(0.014, 0.27, 0, SY, 0.02), COL.steel),
        paint(box(0.03, 0.03, 0.05, -0.062, SY + PC[1], -0.01), COL.dark),
        paint(cylY(0.012, 0.46, -0.28, 0.29, -0.16), COL.steel),
        paint(box(0.16, 0.03, 0.05, -0.28, 0.075, 0.04), COL.steel),
        paint(box(0.15, 0.07, 0.62, TIP[0], 0.095, -0.1), COL.steel)
      ])
    );
    // 제어 장치: 회로판
    const ctrl = grp(-0.28, 0.2, 0.04);
    const chips = [paint(box(0.21, 0.22, 0.02), 0x2f7d55)];
    for (const [x, y, w, h] of [[-0.03, 0.02, 0.08, 0.08], [0.06, 0.05, 0.035, 0.05], [0.06, -0.03, 0.035, 0.05], [-0.05, -0.07, 0.05, 0.025]] as const) chips.push(paint(box(w, h, 0.016, x, y, 0.016), COL.black));
    for (let i = 0; i < 6; i++) chips.push(paint(box(0.01, 0.022, 0.012, -0.08 + i * 0.032, 0.095, 0.014), COL.gold));
    add(ctrl, join(chips));
    this.lamps.push(new Lamp(ctrl, 0.012, 0.075, -0.085, 0.022));
    // 센서 장치: 두 눈처럼 생긴 거리 재는 센서(물건 쪽을 본다)
    const sens = grp(-0.28, 0.56, -0.16);
    add(sens, join([paint(box(0.09, 0.08, 0.14), COL.blue), paint(cylX(0.026, 0.03, 0.055, 0, -0.035), COL.white), paint(cylX(0.026, 0.03, 0.055, 0, 0.035), COL.white), paint(cylX(0.019, 0.034, 0.055, 0, -0.035), COL.black), paint(cylX(0.019, 0.034, 0.055, 0, 0.035), COL.black)]));
    this.lamps.push(new Lamp(sens, 0.012, 0, 0.048, 0.03));
    // 로봇 팔(위팔·큰 톱니) — 어깨에서 돈다
    const arm = grp(0, SY, 0);
    arm.add(this.rot);
    add(this.rot, join([paint(linkG(L1, 0.06, 0.03, 0.013).translate(0, 0, 0.09), COL.orange), gearG(36, M, 0.014, { color: COL.steel, hub: 0.022, mark: COL.red }).translate(0, 0, 0.128), paint(cylZ(0.024, 0.075, L1, 0, 0.07), COL.dark)]));
    this.fore.position.set(L1, 0, 0);
    this.fore.rotation.z = E0;
    this.rot.add(this.fore);
    add(this.fore, join([paint(linkG(L2 - 0.1, 0.048, 0.03, 0.013).translate(0, 0, 0.05), COL.orange)]));
    // 모터: 작은 톱니
    const mot = grp(PC[0], SY + PC[1], 0);
    add(mot, join([paint(cylZ(0.029, 0.1, 0, 0, 0.062), COL.navy), paint(cylZ(0.03, 0.012, 0, 0, 0.02), COL.dark), paint(cylZ(0.006, 0.03, 0, 0, 0.125), COL.steel)]));
    this.pin = add(mot, gearG(12, M, 0.016, { color: COL.gold, hub: 0.008, windows: 0, mark: COL.red }));
    this.pin.position.z = 0.128;
    // 손끝 도구(아래팔을 따라 뗀다)
    const hand = new THREE.Group();
    this.fore.add(hand);
    this.g.push(hand);
    add(hand, join([paint(box(0.03, 0.036, 0.1, L2 - 0.095, 0, 0.05), COL.navy)]));
    for (const k of [-1, 1]) {
      const q = add(hand, join([paint(box(0.09, 0.024, 0.012, L2 - 0.04, 0, 0), COL.dark)]));
      q.userData.k = k;
      this.fingers.push(q);
    }
    // 전원 장치: 전지
    const pow = grp(-0.55, 0.14, 0.02);
    add(pow, join([paint(box(0.17, 0.16, 0.2), 0x3b6f4a), paint(box(0.174, 0.04, 0.204, 0, 0.02, 0), COL.gold), paint(cylY(0.014, 0.02, -0.04, 0.09, 0.04), COL.red), paint(cylY(0.014, 0.02, 0.04, 0.09, 0.04), COL.black)]));
    // 전선: 전지 ↔ 회로판, 회로판 ↔ 모터, 센서 ↔ 회로판 — 모두 나가고 돌아오는 두 가닥
    const w: THREE.BufferGeometry[] = [];
    const run = (pts: V3[], color: number): void => {
      for (let i = 0; i + 1 < pts.length; i++) w.push(paint(rodG(pts[i]!, pts[i + 1]!, 0.0045, 8), color));
      for (const p of pts.slice(1, -1)) w.push(paint(new THREE.SphereGeometry(0.0045, 8, 6).translate(...p), color));
    };
    run([[-0.59, 0.24, 0.06], [-0.59, 0.335, 0.06], [-0.32, 0.335, 0.05], [-0.32, 0.305, 0.05]], COL.red);
    run([[-0.51, 0.24, 0.06], [-0.51, 0.32, 0.075], [-0.35, 0.32, 0.075], [-0.35, 0.305, 0.05]], COL.black);
    for (const [dy, col] of [[0, COL.red], [0.022, COL.black]] as const) run([[-0.18, 0.2 + dy, 0.05], [-0.13 - dy, 0.2 + dy, 0.05], [-0.13 - dy, SY + PC[1] + dy - 0.01, 0.05], [PC[0] - 0.026, SY + PC[1] + dy - 0.01, 0.05]], col);
    for (const [dx, col] of [[0, COL.blue], [0.022, COL.white]] as const) run([[-0.27 + dx, 0.305, 0.045], [-0.27 + dx, 0.36, 0.0], [-0.262 + dx, 0.5, -0.13], [-0.262 + dx, 0.525, -0.13]], col);
    this.wires = add(root, join(w));
    this.cube = add(root, paint(box(0.05, 0.055, 0.05), COL.gold));
    // 센서가 재는 동안 보이는 옅은 줄(실제로는 보이지 않는다)
    this.beam = new THREE.Mesh(rodG([-0.2, 0.55, -0.15], [TIP[0] - 0.02, 0.175, 0.04], 0.004, 8), new THREE.MeshBasicMaterial({ color: 0x5ee08a, transparent: true, opacity: 0.7 }));
    root.add(this.beam);
    const tag = (t: string, o: THREE.Object3D, d: V3): void => {
      this.tags.push({ m: f.tag(root, t, 0, 0, 0, 0.032), o, d });
    };
    const H = X.labels;
    tag(H.ctrl, ctrl, [-0.02, -0.112, 0.14]);
    tag(H.sensor, sens, [0, 0.09, 0.05]);
    tag(H.arm, this.fore, [0.05, 0.07, 0.1]);
    tag(H.motor, mot, [-0.17, 0.06, 0.1]);
    tag(H.grip, hand, [0, 0, 0]);
    tag(H.power, pow, [-0.02, 0.16, 0.08]);
    tag(H.gear, arm, [0.13, -0.09, 0.16]);
    DEV.report[PARTS.id] = () => ({ 어깨: this.a, 톱니어긋남: meshErr([0, 0], 36, this.a, PC, 12, this.pin.rotation.z), 쉼: this.still(), 이음: this.put.filter(Boolean).length, sel: this.sel, result: this.res?.kind() });
  }
  private still(): boolean {
    return this.apart || this.sel >= 0 || this.g.some((_, i) => Math.hypot(...this.cur[i]!) > 0.004);
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    this.count = el('p', 'rbt-count');
    p.body.appendChild(this.count);
    this.sorter = new Sorter(p.body, X.cards, X.bins, (i) => this.stay(() => this.pick(i)), (b) => this.stay(() => this.drop(b)));
    this.asker = new Asker(p.body, 4, (i) => this.stay(() => this.answer(i)));
    this.apartB = btn(X.apart, 'apart', () =>
      this.act(() => {
        this.apart = !this.apart;
        this.draw();
      }, true)
    );
    addRow(p.body, this.apartB);
  }
  protected reset(): void {
    this.sel = -1;
    this.put = X.cards.map(() => false);
    this.ask = false;
    this.bad = -1;
    this.apart = false;
    this.p = 0;
    this.draw();
  }
  protected closed(): void {
    this.sorter = null;
    this.asker = null;
    this.count = this.apartB = null;
  }
  private get q() {
    return turnAsk(X.ask, 4, 2);
  }
  private draw(): void {
    this.sorter?.update(this.easy, this.sel, this.put);
    show(this.sorter?.root ?? null, !this.ask);
    this.asker?.show(this.ask ? this.q : null, this.done && this.ask ? this.q.ok : [], this.bad);
    setText(this.count, fill(X.count, { 수: this.put.filter(Boolean).length }));
    setText(this.apartB, this.apart ? X.join : X.apart);
  }
  private pick(i: number): void {
    this.sel = this.sel === i ? -1 : i;
    this.res?.set('', '');
    this.draw();
  }
  private drop(b: number): void {
    if (this.sel < 0) {
      this.res?.set('info', X.first);
      return;
    }
    const q = X.cards[this.sel]!;
    if (q.bin !== b) {
      this.res?.set('bad', q.why);
      return;
    }
    this.put[this.sel] = true;
    this.sel = -1;
    if (this.put.every(Boolean)) {
      if (this.easy) this.finish(X.ok);
      else {
        this.ask = true;
        this.res?.set('', '');
      }
    } else this.res?.set('info', fill(X.good, { 이름: q.name, 칸: X.bins[b]![0] }));
    this.draw();
  }
  private answer(i: number): void {
    if (this.q.ok.includes(i)) {
      this.bad = -1;
      this.finish(X.okNormal);
    } else {
      this.bad = i;
      this.res?.set('bad', this.q.why[i]!);
    }
    this.draw();
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    X.cards.forEach((q, i) => out.push([1 + i * 2.2, () => this.pick(i)], [2.3 + i * 2.2, () => this.drop(q.bin)]));
    if (!this.easy) out.push([1 + 6 * 2.2 + 1.5, () => this.answer(this.q.ok[0]!)]);
    return out;
  }
  tick(dt: number): void {
    this.g.forEach((g, i) => {
      const to: V3 = this.apart ? this.off[i]! : this.sel === i ? this.pull[i]! : [0, 0, 0];
      const c = this.cur[i]!;
      for (let k = 0; k < 3; k++) c[k] = dt ? ease(c[k]!, to[k]!, dt, 6) : to[k]!;
      g.position.set(...c);
    });
    const still = this.still();
    if (still) {
      this.p = 0;
      this.a = ease(this.a, A0 + UP, dt, 4);
      this.grip = 1;
    } else {
      this.p = (this.p + dt) % T;
      const p = this.p;
      const down = smooth(2, 3.2, p) - smooth(3.6, 4.8, p) + smooth(5.1, 6.1, p) - smooth(6.4, 7.2, p);
      const to = A0 + UP * (1 - down);
      // 쉬다가 다시 움직일 때는 처음 자세에서 이어 간다
      this.a = Math.abs(this.a - to) < 0.02 ? to : ease(this.a, to, dt, 10);
      this.grip = p > 3.3 && p < 6.25 ? 0 : 1;
    }
    const p = this.p;
    this.rot.rotation.z = this.a;
    this.pin.rotation.z = meshAngle([0, 0], 36, this.a, PC, 12);
    for (const q of this.fingers) {
      const k = q.userData.k as number;
      const z = 0.05 + k * (this.grip ? 0.045 : 0.0315);
      q.position.z = dt ? ease(q.position.z, z, dt, 14) : z;
    }
    this.wires.visible = !still;
    this.lamps[1]!.set(!still && p > 1 && p < 7.2);
    this.lamps[0]!.set(!still && p > 1.5 && p < 7.2);
    this.beam.visible = !still && p > 1 && p < 2;
    // 물건: 뒤에서 밀려 들어왔다가, 집게를 따라 올라갔다 내려오고, 다시 뒤로 나간다
    this.cube.visible = !still;
    if (p > 3.4 && p < 6.2) {
      const e = this.a + E0;
      this.cube.position.set(L1 * Math.cos(this.a) + L2 * Math.cos(e), SY + L1 * Math.sin(this.a) + L2 * Math.sin(e), 0.05);
    } else this.cube.position.set(TIP[0], TIP[1], 0.05 - 0.4 * (1 - smooth(0, 1, p) + smooth(7.1, 8, p)));
    for (const t of this.tags) follow(t.m, this.gBody, t.o, ...t.d);
    // 손끝 이름표는 손끝 자리로
    const g = this.tags[4]!.m;
    const e = this.a + E0;
    const reach = L2 + this.cur[4]![0];
    const h = this.cur[2]!;
    g.position.set(L1 * Math.cos(this.a) + reach * Math.cos(e) + h[0] + 0.14, SY + L1 * Math.sin(this.a) + reach * Math.sin(e) + h[1] + 0.05, 0.12 + h[2]);
  }
}

export function buildBody(f: Frame): Part {
  const l = new BodyLab(f);
  l.mount({ dist: 2.25, h: 0.7, look: 0.32, lookX: 0.08, notes: ['simple', 'size'] });
  return { update: (dt, t) => l.update(dt, t) };
}
