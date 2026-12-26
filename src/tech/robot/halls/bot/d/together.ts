// bot-together 사람과 함께 일하는 로봇 — 작업자(얼굴 없는 모형)가 명령하면 협동 로봇이 뚜껑을 건네고 붙잡아 준다. 나사는 사람이 조인다.
// 보통은 이어서 네 가지 일을 사람과 로봇에게 나눠 본다 — 정답이 없고, 어느 쪽을 골라도 받아들인다(결론을 내리지 않는다).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, btn, clamp01, ease, el, lerp, smooth } from '../common';
import { TOGETHER, X_TOG as X, fill } from '../data';
import { DEV, Lab, Lamp, addRow, follow, picks, setText, show, type Frame, type Picks } from '../kit';
import { COL, ball, box, cylY, join, paint, rodG, type V3 } from '../mech';
import { Arm3D } from '../arm';
import { Limb } from './hubo';

/** 작업대 윗면 · 로봇 받침 · 상자 · 뚜껑 쟁반 자리 */
const BT = 0.5;
const RB: V3 = [0.5, BT, -0.12];
const BOX: V3 = [-0.02, BT, 0.06];
const BH = 0.12;
const TRAY: V3 = [0.6, BT, 0.24];
/** 뚜껑: 손잡이 가운데가 뚜껑 밑면에서 위로 */
const KNOB = 0.034;
const polar = (x: number, y: number, z: number): V3 => [Math.atan2(z - RB[2], x - RB[0]), Math.hypot(x - RB[0], z - RB[2]), y - RB[1]];
const P_TRAY = polar(TRAY[0], BT + 0.022 + KNOB, TRAY[2]);
const P_BOX = polar(BOX[0], BT + BH + KNOB, BOX[2]);
const up = (p: V3, d: number): V3 => [p[0], p[1], p[2] + d];
const HOME: V3 = [2.0, 0.36, 0.34];
const SCREW: [number, number] = [-0.075, -0.05];
/** 작업자가 선 자리 · 위팔과 아래팔 길이 */
const WX = -0.18;
const WZ = -0.43;
const LIMB = 0.26;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

interface Go {
  to: V3;
  grip?: number;
  then?: () => void;
}

class TogLab extends Lab {
  private arm: Arm3D;
  private lid: THREE.Mesh;
  private screws: THREE.Mesh;
  private driver: THREE.Mesh;
  private limbs: Limb[] = [];
  private hands: THREE.Mesh[] = [];
  private hp: THREE.Vector3[] = [];
  private lamp: Lamp;
  private tags: { m: THREE.Mesh; o: THREE.Object3D; d: V3 }[] = [];
  private at: V3 = [...HOME];
  private from: V3 = [...HOME];
  private path: Go[] = [];
  private s = 0;
  private wait = 0;
  private stop = false;
  private grip = 1;
  private gripTo = 1;
  private where: 'tray' | 'hand' | 'box' = 'tray';
  private held = false;
  private turn = 0;
  private turned = false;
  private wig = 0;
  private who: number[] = X.jobs.map(() => -1);
  private cmds: Picks | null = null;
  private turnB: HTMLButtonElement | null = null;
  private jobs: HTMLElement | null = null;
  private jobB: HTMLButtonElement[][] = [];
  private work: HTMLElement | null = null;
  private idle = 0;

  constructor(f: Frame) {
    super(f, TOGETHER, X);
    const { c } = f;
    const mk = (...g: THREE.BufferGeometry[]): THREE.Mesh => {
      const m = f.solid(join(g));
      m.castShadow = true;
      return m;
    };
    // 작업대와 상자, 쟁반, 공구
    const b = [paint(box(2.0, 0.04, 0.78, 0.05, BT - 0.02, 0.06), 0xd9cdbb), paint(box(1.96, 0.03, 0.74, 0.05, BT - 0.055, 0.06), COL.dark)];
    for (const x of [-0.88, 0.98]) for (const z of [-0.27, 0.39]) b.push(paint(box(0.06, BT - 0.06, 0.06, x, (BT - 0.06) / 2, z), COL.navy));
    b.push(paint(box(0.26, 0.01, 0.22, TRAY[0], BT + 0.005, TRAY[2]), COL.blue), paint(box(0.2, 0.012, 0.16, TRAY[0], BT + 0.016, TRAY[2]), COL.cream));
    const w = 0.008;
    b.push(paint(box(0.22, w, 0.17, BOX[0], BT + w / 2, BOX[2]), COL.wood), paint(box(0.22, BH, w, BOX[0], BT + BH / 2, BOX[2] + 0.081), COL.wood), paint(box(0.22, BH, w, BOX[0], BT + BH / 2, BOX[2] - 0.081), COL.wood), paint(box(w, BH, 0.17, BOX[0] - 0.106, BT + BH / 2, BOX[2]), COL.wood), paint(box(w, BH, 0.17, BOX[0] + 0.106, BT + BH / 2, BOX[2]), COL.wood));
    // 센서 기둥
    b.push(paint(cylY(0.012, 0.62, 0.95, BT + 0.31, -0.24, 14), COL.steel), paint(box(0.09, 0.05, 0.05, 0.93, BT + 0.63, -0.22), COL.navy), paint(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 18).rotateX(Math.PI / 2).translate(0.915, BT + 0.63, -0.19), COL.black));
    mk(...b);
    this.lamp = new Lamp(f.g, 0.009, 0.955, BT + 0.635, -0.192);
    this.arm = new Arm3D(c, { H: 0.24, L1: 0.31, L2: 0.28, LT: 0.15, u: 0.85, tool: 'grip', color: COL.white, color2: 0x4d8f86, shadow: true });
    this.arm.group.position.set(...RB);
    f.g.add(this.arm.group);
    // 뚜껑(밑면이 원점) — 가운데 손잡이, 귀퉁이 나사 구멍 둘
    this.lid = mk(paint(box(0.224, 0.012, 0.174, 0, 0.006, 0), 0x6fa8dc), paint(cylY(0.013, 0.036, 0, KNOB - 0.004, 0, 20), COL.dark), paint(cylY(0.011, 0.002, SCREW[0], 0.013, SCREW[1], 16), COL.black), paint(cylY(0.011, 0.002, -SCREW[0], 0.013, SCREW[1], 16), COL.black));
    this.screws = mk(paint(cylY(0.0095, 0.008, 0, 0.004, 0, 18), COL.gold), paint(box(0.016, 0.003, 0.003, 0, 0.009, 0), COL.black));
    // 작업자: 얼굴 없는 모형, 안전모와 작업복. 작업대 뒤에 서서 앞을 본다
    const cl = 0xe8843c;
    const skin = 0xd9b48c;
    const z0 = WZ;
    const x0 = WX;
    mk(
      paint(rodG([x0 - 0.06, 0.46, z0], [x0 - 0.075, 0.04, z0], 0.05, 18), COL.navy),
      paint(rodG([x0 + 0.06, 0.46, z0], [x0 + 0.075, 0.04, z0], 0.05, 18), COL.navy),
      paint(box(0.08, 0.05, 0.17, x0 - 0.075, 0.025, z0 + 0.03), COL.black),
      paint(box(0.08, 0.05, 0.17, x0 + 0.075, 0.025, z0 + 0.03), COL.black),
      paint(new THREE.CylinderGeometry(0.135, 0.11, 0.36, 28).scale(1, 1, 0.66).translate(x0, 0.63, z0), cl),
      paint(new THREE.CylinderGeometry(0.129, 0.124, 0.03, 28).scale(1, 1, 0.68).translate(x0, 0.66, z0), COL.cream),
      paint(cylY(0.036, 0.06, x0, 0.835, z0, 18), skin),
      paint(ball(0.075, x0, 0.915, z0, 26), skin),
      paint(new THREE.SphereGeometry(0.084, 26, 12, 0, Math.PI * 2, 0, Math.PI * 0.46).translate(x0, 0.925, z0), COL.gold),
      paint(cylY(0.1, 0.01, x0, 0.935, z0 + 0.012, 28), COL.gold)
    );
    for (const s of [-1, 1]) {
      const a = mk(paint(ball(0.05), cl), paint(rodG([0, 0, 0], [0, -LIMB, 0], 0.036, 18), cl));
      const q = mk(paint(ball(0.036), cl), paint(rodG([0, 0, 0], [0, 0.03 - LIMB, 0], 0.028, 18), cl), paint(rodG([0, 0.04 - LIMB, 0], [0, -LIMB, 0], 0.022, 16), skin));
      this.limbs.push(new Limb(a, q, LIMB, LIMB));
      this.hands.push(mk(paint(ball(0.031, 0, 0, 0, 18), skin)));
      this.hp.push(v3(x0 + s * 0.2, BT + 0.035, -0.18));
    }
    this.driver = mk(paint(cylY(0.013, 0.06, 0, 0.085, 0, 16), COL.red), paint(cylY(0.0045, 0.06, 0, 0.03, 0, 10), COL.steel), paint(box(0.012, 0.004, 0.024, 0, 0.116, 0), COL.black));
    const T = X.labels;
    const o = new THREE.Object3D();
    o.position.set(x0, 0.9, z0);
    f.g.add(o);
    this.tags.push({ m: f.tag(f.g, T.worker, 0, 0, 0, 0.042), o, d: [-0.26, 0.02, 0.1] }, { m: f.tag(f.g, T.bot, 0, 0, 0, 0.042), o: this.arm.upper, d: [0.24, 0.08, 0.1] }, { m: f.tag(f.g, T.lid, 0, 0, 0, 0.034), o: this.lid, d: [0.12, 0.05, 0.1] });
    f.label(T.bench, -0.68, BT - 0.02, 0.46);
    f.label(T.sensor, 0.93, BT + 0.7, -0.2);
    DEV.report[TOGETHER.id] = () => ({ ...this.arm.report(), lid: this.where, held: this.held, turned: this.turned, 멈춤: this.stop, 움직임: this.moving, 팔모자람: Math.max(...this.limbs.map((l) => l.err)), who: this.who, result: this.res?.kind() });
  }
  private get moving(): boolean {
    return (this.path.length > 0 || this.wait > 0) && !this.stop;
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    this.work = el('div');
    p.body.appendChild(this.work);
    this.cmds = picks(this.work, 'cmd', X.cmds, -1, (i) => this.stay(() => this.command(i)));
    this.turnB = btn(X.turn, 'turn', () => this.stay(() => this.screw()), 'mk-btn mk-btn-primary');
    addRow(this.work, this.turnB);
    this.jobs = el('div');
    this.jobs.appendChild(el('p', 'rbt-tip', X.split));
    const g = el('div', 'rbt-jobs');
    this.jobB = X.jobs.map((t, i) => {
      g.appendChild(el('span', '', t));
      return X.who.map((w, k) => {
        const b = btn(w, `job${i}${k}`, () => this.act(() => this.assign(i, k), true), '');
        g.appendChild(b);
        return b;
      });
    });
    this.jobs.appendChild(g);
    p.body.appendChild(this.jobs);
  }
  protected reset(): void {
    this.at = [...HOME];
    this.path = [];
    this.s = this.wait = 0;
    this.stop = this.held = this.turned = false;
    this.grip = this.gripTo = 1;
    this.where = 'tray';
    this.turn = this.wig = this.idle = 0;
    this.who = X.jobs.map(() => -1);
    this.draw();
  }
  protected closed(): void {
    this.cmds = null;
    this.turnB = this.jobs = this.work = null;
    this.jobB = [];
  }
  private draw(): void {
    if (!this.open) return;
    const split = this.turned && !this.easy;
    show(this.work, !split);
    show(this.jobs, split);
    const next = this.easy && !this.turned && !this.moving && !this.turn ? (this.where !== 'box' ? 0 : this.held ? 3 : 1) : -1;
    this.cmds?.buttons.forEach((b, i) => b.classList.toggle('rbt-blink', i === next));
    this.turnB?.classList.toggle('rbt-blink', next === 3);
    this.jobB.forEach((row, i) => row.forEach((b, k) => {
      b.classList.toggle('sel', this.who[i] === k);
      b.setAttribute('aria-pressed', String(this.who[i] === k));
    }));
    setText(this.turnB, X.turn);
  }
  private go(list: Go[]): void {
    this.from = [...this.at];
    this.s = 0;
    this.path = list;
    this.stop = false;
    // 집게를 여닫는 도중에 「멈춰」를 누른 뒤 다시 시키면, 남은 기다림이 새 길의 첫 자리를 건너뛰게 하지 않는다
    this.wait = 0;
    this.gripTo = this.where === 'hand' ? 0 : 1;
  }
  private command(i: number): void {
    if (this.turn > 0 && !this.turned) return;
    if (i === 2) {
      if (this.moving) {
        this.stop = true;
        this.res?.set('info', X.halt);
      } else this.res?.set('info', X.idle);
      this.draw();
      return;
    }
    if (this.moving) {
      this.res?.set('info', X.busy);
      return;
    }
    if (i === 0) {
      if (this.where === 'box') {
        this.res?.set('info', X.has);
        return;
      }
      this.res?.set('', '');
      const over: Go[] = [
        { to: up(P_BOX, 0.12) },
        {
          to: P_BOX,
          grip: 1,
          then: () => {
            this.where = 'box';
          }
        },
        { to: up(P_BOX, 0.12), then: () => this.say(X.given) }
      ];
      if (this.where === 'hand') this.go([{ to: [this.at[0], this.at[1], P_BOX[2] + 0.12] }, ...over]);
      else this.go([{ to: up(P_TRAY, 0.12) }, { to: P_TRAY, grip: 0, then: () => (this.where = 'hand') }, { to: up(P_TRAY, 0.12) }, ...over]);
    } else {
      if (this.where !== 'box') {
        this.res?.set('info', X.first);
        return;
      }
      if (this.held) {
        this.res?.set('info', X.held);
        return;
      }
      this.res?.set('', '');
      this.go([
        {
          to: P_BOX,
          grip: 0,
          then: () => {
            this.held = true;
            this.say(X.held);
          }
        }
      ]);
    }
    this.draw();
  }
  private say(t: string): void {
    this.res?.set('info', t);
  }
  private screw(): void {
    if (this.turn > 0) return;
    if (this.moving) {
      this.res?.set('info', X.busy);
      return;
    }
    if (this.where !== 'box') {
      this.res?.set('info', X.first);
      return;
    }
    if (!this.held) {
      this.wig = 1.2;
      this.res?.set('bad', X.noHold);
      return;
    }
    this.turn = 1e-6;
    this.res?.set('', '');
    this.draw();
  }
  private assign(i: number, k: number): void {
    this.who[i] = k;
    const t = X.think[i]![k]!;
    if (this.who.every((w) => w >= 0)) {
      const r = this.who.filter((w) => w === 1).length;
      this.finish(`${t} ${fill(X.mine, { 사람: this.who.length - r, 로봇: r })}`);
    } else this.res?.set('info', t);
    this.draw();
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [
      [1, () => this.command(0)],
      [10, () => this.command(1)],
      [12.5, () => this.screw()]
    ];
    // 나눠 맡기는 시범하지 않는다(정해진 답처럼 보이지 않게)
    return out;
  }
  tick(dt: number, t: number): void {
    if (!this.open && dt) {
      this.idle += dt;
      if (this.turned) {
        if (this.idle > 3) this.reset();
      } else if (!this.moving && !this.turn && this.idle > 1.5) {
        this.idle = 0;
        if (this.where !== 'box') this.command(0);
        else if (!this.held) this.command(1);
        else this.screw();
      }
    }
    const was = this.moving;
    if (this.moving) {
      if (this.wait > 0) {
        this.wait = Math.max(0, this.wait - dt);
        if (!this.wait) this.arrive();
      } else {
        const q = this.path[0]!;
        const d = Math.hypot(q.to[1] - this.from[1], q.to[2] - this.from[2]);
        const dur = Math.max(0.15, Math.abs(q.to[0] - this.from[0]) / 1.1, d / 0.26);
        this.s = Math.min(1, this.s + dt / dur);
        const k = smooth(0, 1, this.s);
        for (let i = 0; i < 3; i++) this.at[i] = lerp(this.from[i]!, q.to[i]!, k);
        if (this.s >= 1) {
          if (q.grip !== undefined) {
            this.gripTo = q.grip;
            this.wait = 0.4;
          } else this.arrive();
        }
      }
    }
    this.grip += Math.sign(this.gripTo - this.grip) * Math.min(Math.abs(this.gripTo - this.grip), dt * 3.2);
    const [w, r, y] = this.at;
    const j = this.arm.reach(r * Math.cos(w), y, r * Math.sin(w));
    this.arm.pose(...j);
    this.arm.grip(this.grip, 0.0155);
    // 뚜껑
    this.wig = Math.max(0, this.wig - dt);
    if (this.where === 'tray') {
      this.lid.position.set(TRAY[0], BT + 0.022, TRAY[2]);
      this.lid.rotation.y = P_BOX[0] - P_TRAY[0];
    } else if (this.where === 'hand') {
      this.lid.position.set(RB[0] + r * Math.cos(w), RB[1] + y - KNOB, RB[2] + r * Math.sin(w));
      this.lid.rotation.y = P_BOX[0] - w;
    } else {
      this.lid.position.set(BOX[0], BT + BH, BOX[2]);
      this.lid.rotation.y = 0.1 * Math.sin(this.wig * 16) * clamp01(this.wig);
    }
    // 나사 조이기: 손과 드라이버가 귀퉁이로 가서 돌린다
    if (this.turn > 0 && !this.turned) {
      this.turn += dt;
      if (this.turn > 4.4) {
        this.turned = true;
        this.idle = 0;
        if (this.open) {
          if (this.easy) this.finish(X.ok);
          else this.res?.set('ok', X.ok);
        }
        this.draw();
      }
    }
    const k = this.turn;
    const on = smooth(0, 0.9, k) * (1 - smooth(3.5, 4.3, k));
    const down = smooth(1, 3.3, k);
    const spin = down * 22;
    const sx = BOX[0] + SCREW[0];
    const sz = BOX[2] + SCREW[1];
    const sy = BT + BH + 0.012;
    this.screws.position.set(sx, sy + 0.016 * (1 - down), sz);
    this.screws.rotation.y = -spin;
    this.screws.visible = k > 0.5 || this.turned;
    const rest = v3(-0.42, BT + 0.02, 0.0);
    const tip = rest.clone().lerp(v3(sx, sy + 0.012 + 0.016 * (1 - down), sz), on);
    tip.y += 0.12 * Math.sin(Math.PI * on);
    this.driver.position.copy(tip);
    this.driver.rotation.set(0, -spin, 0);
    // 작업자의 손: 왼쪽 화면의 손이 드라이버를 쥐고, 다른 손은 상자 옆을 짚는다
    const h0 = v3(tip.x, tip.y + 0.09, tip.z - 0.012);
    const h1 = v3(BOX[0] + 0.05 + 0.004 * Math.sin(t * 1.3), BT + 0.033, -0.13);
    const wig = this.wig ? 0.01 * Math.sin(this.wig * 16) : 0;
    [h0, h1].forEach((h, i) => {
      h.x += i ? 0 : wig;
      const p = this.hp[i]!;
      if (dt) p.set(ease(p.x, h.x, dt, 14), ease(p.y, h.y, dt, 14), ease(p.z, h.z, dt, 14));
      else p.copy(h);
      const s = i ? 1 : -1;
      this.limbs[i]!.set(v3(WX + s * 0.165, 0.765, WZ), p, v3(s * 1.2, -0.7, -0.3));
      this.hands[i]!.position.copy(p);
    });
    this.lamp.set(this.moving, this.stop ? 0xffb03a : 0x5ee08a);
    for (const q of this.tags) follow(q.m, this.f.g, q.o, ...q.d);
    if (was !== this.moving) this.draw();
  }
  private arrive(): void {
    const q = this.path.shift()!;
    this.from = [...q.to];
    this.s = 0;
    q.then?.();
    if (!this.path.length) this.draw();
  }
}

export function buildTogether(f: Frame): Part {
  const l = new TogLab(f);
  l.mount({ dist: 2.7, h: 1.15, look: 0.55, notes: ['simple'], bubbleY: 2.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
