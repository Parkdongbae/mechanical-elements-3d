// bot-hubo 두 발로 걷는 로봇 — 한 발에 몸을 싣고 다른 발을 내딛는 차례를 맞춰 계단 한 칸을 올라 밸브를 돌린다. 어느 발로 시작해도 된다.
// 발은 자리(발목 점)로 정하고, 엉덩이에서 발목까지를 두 막대로 이어 무릎을 푼다(Limb). 디딘 발은 움직이지 않고 발바닥은 늘 수평이다.
// 엉덩이 높이는 두 발에 모두 닿을 수 있는 높이로 낮춘다. 넘어지는 장면은 없다 — 차례가 틀리면 발을 들지 않고 까닭을 알려 준다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, clamp01, ease, el, lerp, smooth } from '../common';
import { HUBO, X_HUBO as X, fill } from '../data';
import { Asker, DEV, Lab, Lamp, follow, picks, setText, show, turnAsk, type Frame, type Picks } from '../kit';
import { COL, ball, box, cylX, cylY, cylZ, join, paint, rodG } from '../mech';

const L = 0.19;
const ANK = 0.04;
const H0 = 0.35;
const FZ = 0.055;
const START = -0.6;
/** 걸음마다 발이 놓일 자리(발목 x) */
const HOLD = [-0.42, -0.24, -0.06, 0.15, 0.15];
const EDGE = 0.07;
const RISE = 0.07;
const footY = (x: number): number => (x > EDGE ? RISE : 0);
const VX = 0.385;
const VY = 0.56;
const VR = 0.085;
const SC = 1.35;

/** 두 막대 팔다리: 뿌리 a 에서 끝 b 까지, 가운데 관절은 pole 쪽으로 굽는다 */
export class Limb {
  private a = new THREE.Vector3();
  private d = new THREE.Vector3();
  private p = new THREE.Vector3();
  private m4 = new THREE.Matrix4();
  readonly mid = new THREE.Vector3();
  err = 0;
  constructor(readonly m1: THREE.Object3D, readonly m2: THREE.Object3D, private l1: number, private l2: number) {}
  set(a: THREE.Vector3, b: THREE.Vector3, pole: THREE.Vector3): void {
    this.d.subVectors(b, a);
    const D0 = this.d.length();
    const D = Math.min(this.l1 + this.l2 - 1e-5, D0);
    this.err = D0 - D;
    this.d.divideScalar(D0);
    this.p.copy(pole).addScaledVector(this.d, -pole.dot(this.d)).normalize();
    const c = (this.l1 * this.l1 + D * D - this.l2 * this.l2) / (2 * this.l1 * D);
    this.mid.copy(a).addScaledVector(this.d, this.l1 * c).addScaledVector(this.p, this.l1 * Math.sqrt(Math.max(0, 1 - c * c)));
    this.put(this.m1, a, this.mid);
    this.put(this.m2, this.mid, b);
  }
  /** 막대의 로컬 −y 가 from → to 를 향하게, 로컬 +x 는 굽는 쪽 */
  private put(m: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3): void {
    const y = this.a.subVectors(from, to).normalize();
    const x = new THREE.Vector3().copy(this.p).addScaledVector(y, -this.p.dot(y)).normalize();
    const z = new THREE.Vector3().crossVectors(x, y);
    m.position.copy(from);
    m.quaternion.setFromRotationMatrix(this.m4.makeBasis(x, y, z));
  }
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const KNEE = V(1, 0, 0);
const ELBOW = V(-0.6, -1, 0);

class HuboLab extends Lab {
  private g = new THREE.Group();
  private torso: THREE.Mesh;
  private feet: THREE.Mesh[] = [];
  private legs: Limb[] = [];
  private arms: Limb[] = [];
  private hands: THREE.Mesh[] = [];
  private wheel: THREE.Mesh;
  private lamp: Lamp;
  private tags: { m: THREE.Mesh; o: THREE.Object3D; d: [number, number, number] }[] = [];
  /** 발목 자리 [왼발, 오른발] */
  private fx = [START, START];
  private fy = [0, 0];
  /** 몸을 실은 발(-1 = 두 발에 고르게) */
  private w = -1;
  private wt = [0.5, 0.5];
  private k = 0;
  private last = -1;
  private swing: { f: number; x0: number; y0: number; x1: number; y1: number; t: number } | null = null;
  private busyT = 0;
  private turn = 0;
  private turning = 0;
  private reach = 0;
  private turned = false;
  private hip = V(START, H0, 0);
  private next: (() => void) | null = null;
  private ask = false;
  private bad = -1;
  private acts: Picks | null = null;
  private count: HTMLElement | null = null;
  private nowEl: HTMLElement | null = null;
  private asker: Asker | null = null;
  private idle = 0;
  private slip = 0;

  constructor(f: Frame) {
    super(f, HUBO, X);
    const { c } = f;
    const g = this.g;
    g.scale.setScalar(SC);
    g.position.set(0.14, 0, 0.05);
    f.g.add(g);
    const mk = (p: THREE.Object3D, ...q: THREE.BufferGeometry[]): THREE.Mesh => {
      const m = new THREE.Mesh(join(q), c.M.vc);
      m.castShadow = true;
      p.add(m);
      return m;
    };
    const body = 0xdfe4ea;
    const blue = 0x3f7fbf;
    // 바닥 판 · 계단 · 밸브가 달린 벽 기둥
    const set = [paint(box(1.2, 0.004, 0.44, -0.33, -0.002, 0), 0xd8d2c6), paint(box(0.78, RISE, 0.44, EDGE + 0.39, RISE / 2, 0), 0xc9bfae), paint(box(0.012, 0.008, 0.44, EDGE + 0.008, RISE + 0.001, 0), COL.orange)];
    set.push(paint(box(0.05, 0.72, 0.34, VX + 0.12, RISE + 0.36, 0), 0x6d7a88), paint(cylX(0.012, 0.09, VX + 0.05, VY, 0, 16), COL.steel), paint(cylX(0.034, 0.03, VX + 0.09, VY, 0, 24), COL.brass));
    set.push(paint(cylY(0.024, 0.5, VX + 0.18, RISE + 0.37, 0, 20), COL.copper));
    mk(g, ...set);
    const wh = [paint(new THREE.TorusGeometry(VR, 0.009, 12, 44).rotateY(Math.PI / 2), COL.red), paint(cylX(0.018, 0.02, 0, 0, 0, 20), COL.dark)];
    for (let i = 0; i < 3; i++) wh.push(paint(box(0.008, VR * 2, 0.009).rotateX((i * Math.PI) / 3), COL.red));
    wh.push(paint(ball(0.012, -0.006, VR, 0), COL.gold));
    this.wheel = mk(g, ...wh);
    this.wheel.position.set(VX, VY, 0);
    this.lamp = new Lamp(g, 0.014, VX + 0.09, VY + 0.17, 0);
    // 몸통: 원점 = 엉덩이 가운데. 얼굴은 그리지 않는다(카메라가 든 검은 띠만)
    this.torso = mk(
      g,
      paint(box(0.07, 0.05, 0.12, 0, 0.01, 0), COL.dark),
      paint(cylY(0.028, 0.05, 0, 0.05, 0, 20), COL.steel),
      paint(box(0.09, 0.13, 0.15, 0, 0.135, 0), body),
      paint(box(0.006, 0.07, 0.09, 0.047, 0.145, 0), blue),
      paint(box(0.05, 0.11, 0.11, -0.065, 0.14, 0), blue),
      paint(cylZ(0.026, 0.21, 0, 0.178, 0, 22), COL.dark),
      paint(cylY(0.016, 0.03, 0, 0.212, 0, 16), COL.steel),
      paint(box(0.075, 0.07, 0.08, 0.004, 0.26, 0), body),
      paint(box(0.006, 0.026, 0.07, 0.043, 0.264, 0), COL.black)
    );
    for (let i = 0; i < 2; i++) {
      const up = mk(g, paint(cylZ(0.024, 0.04, 0, 0, 0, 22), COL.dark), paint(rodG([0, -0.01, 0], [0, -L + 0.015, 0], 0.021, 18), body), paint(box(0.012, 0.09, 0.03, 0.017, -0.09, 0), blue));
      const lo = mk(g, paint(cylZ(0.023, 0.046, 0, 0, 0, 22), COL.dark), paint(rodG([0, -0.01, 0], [0, -L + 0.012, 0], 0.017, 18), body), paint(cylZ(0.017, 0.044, 0, -L, 0, 18), COL.steel));
      this.legs.push(new Limb(up, lo, L, L));
      this.feet.push(mk(g, paint(box(0.15, 0.016, 0.075, 0.025, 0.008, 0), COL.dark), paint(box(0.12, 0.014, 0.066, 0.02, 0.022, 0), body), paint(box(0.03, 0.026, 0.026, 0, 0.032, 0), COL.steel)));
      const ua = mk(g, paint(ball(0.022), COL.dark), paint(rodG([0, 0, 0], [0, -0.12, 0], 0.014, 16), body));
      const la = mk(g, paint(ball(0.017), COL.dark), paint(rodG([0, 0, 0], [0, -0.115, 0], 0.012, 16), blue));
      this.arms.push(new Limb(ua, la, 0.12, 0.125));
      this.hands.push(mk(g, paint(box(0.024, 0.03, 0.022), COL.dark)));
    }
    const T = X.labels;
    const tag = (t: string, o: THREE.Object3D, d: [number, number, number]): void => {
      this.tags.push({ m: f.tag(f.g, t, 0, 0, 0, 0.038), o, d });
    };
    tag(T.body, this.torso, [-0.24, 0.24, 0.1]);
    tag(T.knee, this.legs[1]!.m2, [0.13, 0.03, 0.08]);
    tag(T.ankle, this.feet[1]!, [-0.15, 0.06, 0.08]);
    f.label(T.stair, g.position.x + 0.5 * SC, 0.045, g.position.z + 0.225 * SC);
    f.label(T.valve, g.position.x + (VX + 0.12) * SC, (VY + 0.29) * SC, g.position.z + 0.02);
    DEV.report[HUBO.id] = () => ({
      걸음: this.k,
      w: this.w,
      발: [0, 1].map((i) => [this.fx[i], this.fy[i], this.feet[i]!.position.y - footY(this.fx[i]!)]),
      미끄럼: this.slip,
      다리모자람: Math.max(...this.legs.map((l) => l.err)),
      팔모자람: Math.max(...this.arms.map((l) => l.err)),
      엉덩이: this.hip.toArray(),
      바쁨: this.busy,
      밸브: this.turn,
      ask: this.ask,
      답: this.q.ok,
      result: this.res?.kind()
    });
  }
  private get q() {
    return turnAsk(X.ask, 4, 3);
  }
  private get busy(): boolean {
    return !!this.swing || this.busyT > 0 || (this.turning > 0 && !this.turned);
  }
  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    this.count = el('p', 'rbt-count');
    this.nowEl = el('p', 'rbt-tip');
    p.body.append(this.count, this.nowEl);
    this.acts = picks(p.body, 'do', X.acts, -1, (i) => this.act(() => this.press(i)));
    for (const b of this.acts.buttons) b.style.flex = '1 1 45%';
    this.asker = new Asker(p.body, 4, (i) => this.stay(() => this.answer(i)));
  }
  protected reset(): void {
    this.fx = [START, START];
    this.fy = [0, 0];
    this.w = -1;
    this.wt = [0.5, 0.5];
    this.k = 0;
    this.last = -1;
    this.swing = null;
    this.busyT = 0;
    this.turn = this.turning = this.reach = 0;
    this.turned = false;
    this.next = null;
    this.ask = false;
    this.bad = -1;
    this.hip.set(START, H0, 0);
    this.idle = 0;
    this.draw();
  }
  protected closed(): void {
    this.acts = null;
    this.count = this.nowEl = null;
    this.asker = null;
  }
  /** 쉬움에서 빛나는 다음 단추 */
  private hint(): number {
    if (this.k >= HOLD.length) return 4;
    const f = this.last >= 0 ? 1 - this.last : this.w >= 0 ? 1 - this.w : 1;
    return this.w === 1 - f ? 2 + f : 1 - f;
  }
  private draw(): void {
    if (!this.open) return;
    setText(this.count, fill(X.steps, { 수: this.k, 모두: HOLD.length }));
    setText(this.nowEl, fill(X.now, { 글: X.lean[this.w + 1]! }));
    const h = this.easy && !this.turning ? this.hint() : -1;
    this.acts?.buttons.forEach((b, i) => b.classList.toggle('rbt-blink', i === h));
    show(this.acts?.row ?? null, !this.ask);
    show(this.nowEl, !this.ask);
    this.asker?.show(this.ask ? this.q : null, this.done && this.ask ? this.q.ok : [], this.bad);
  }
  private press(i: number): void {
    // 움직이는 동안 누른 것은 하나만 기억했다가 이어서 한다
    if (this.busy) {
      this.next = () => this.press(i);
      return;
    }
    if (i === 4) {
      if (this.k < HOLD.length) this.res?.set('bad', X.notYet);
      else {
        this.turning = 1e-6;
        this.w = -1;
        this.res?.set('', '');
      }
      this.draw();
      return;
    }
    if (this.k >= HOLD.length) {
      this.res?.set('info', X.arrived);
      return;
    }
    const f = i % 2;
    if (i < 2) {
      this.w = f;
      this.busyT = 0.75;
      this.res?.set('', '');
      this.draw();
      return;
    }
    const foot = f ? '오른발' : '왼발';
    if (this.w < 0) {
      this.res?.set('bad', X.both);
      return;
    }
    if (this.w === f) {
      this.res?.set('bad', fill(X.same, { 발: foot }));
      return;
    }
    if (this.last === f) {
      this.res?.set('bad', fill(X.ahead, { 발: foot }));
      return;
    }
    const x1 = HOLD[this.k]!;
    this.swing = { f, x0: this.fx[f]!, y0: this.fy[f]!, x1, y1: footY(x1), t: 0 };
    this.res?.set('', '');
  }
  private landed(f: number): void {
    this.last = f;
    this.k++;
    this.res?.set('info', this.k >= HOLD.length ? X.arrived : X.good);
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
    let t = 1;
    for (let n = 0; n < HOLD.length; n++) {
      const f = n % 2 ? 0 : 1;
      out.push([t, () => this.press(1 - f)], [t + 1.2, () => this.press(2 + f)]);
      t += 3.2;
    }
    out.push([t, () => this.press(4)]);
    if (!this.easy) out.push([t + 8.5, () => this.answer(this.q.ok[0]!)]);
    return out;
  }
  tick(dt: number): void {
    if (!this.open && dt) {
      // 진열: 스스로 걸어가 밸브를 돌리고 처음 자리로
      this.idle += dt;
      if (this.turned ? this.idle > 3 : false) this.reset();
      else if (!this.busy && !this.turned && this.idle > 0.5) {
        this.idle = 0;
        this.press(this.hint());
      }
    }
    this.busyT = Math.max(0, this.busyT - dt);
    const old = [...this.fx];
    const q = this.swing;
    if (q) {
      q.t = Math.min(1, q.t + dt / 1.05);
      const s = q.t;
      this.fx[q.f] = lerp(q.x0, q.x1, smooth(0.15, 1, s));
      this.fy[q.f] = lerp(q.y0, q.y1, smooth(0, 0.35, s)) + 0.055 * Math.sin(Math.PI * clamp01(s)) ** 1.2;
      if (s >= 1) {
        this.fx[q.f] = q.x1;
        this.fy[q.f] = q.y1;
        this.swing = null;
        this.landed(q.f);
      }
    }
    // 디딘 발은 제자리(검증용으로 미끄럼을 잰다)
    for (const i of [0, 1]) if (q?.f !== i && dt) this.slip = Math.max(this.slip, Math.abs(this.fx[i]! - old[i]!));
    if (this.turning && !this.turned) {
      this.turning += dt;
      const t = this.turning - 1;
      this.reach = clamp01(this.turning / 0.9);
      // 잡고 돌리고, 놓고 되돌아가 다시 잡기를 세 번
      const n = Math.floor(t / 1.8);
      if (t > 0) this.turn = (Math.min(n, 3) + (n < 3 ? smooth(0, 1, (t / 1.8 - n) / 0.6) : 0)) * 0.9;
      if (n >= 3) {
        this.turned = true;
        this.idle = 0;
        if (this.open) {
          if (this.easy) this.finish(X.ok);
          else {
            this.ask = true;
            this.res?.set('', '');
          }
        }
        this.draw();
      }
    }
    if (this.turned) this.reach = ease(this.reach, 0, dt, 3);
    if (!this.busy && this.next) {
      const n = this.next;
      this.next = null;
      n();
    }
    this.pose(dt);
  }
  private pose(dt: number): void {
    // 몸을 싣는 정도
    for (const i of [0, 1]) this.wt[i] = dt ? ease(this.wt[i]!, this.w < 0 ? 0.5 : this.w === i ? 1 : 0, dt, 6.5) : this.w < 0 ? 0.5 : this.w === i ? 1 : 0;
    const [a, b] = this.wt as [number, number];
    // 두 발의 자리 대신, 디딘 자리로 몸을 옮긴다. 발을 내딛는 동안 몸은 디딘 발 위에 머문다
    const x = this.fx[0]! * a + this.fx[1]! * b;
    const z = FZ * (b - a) * 0.8;
    const y0 = footY(this.fx[0]!) * a + footY(this.fx[1]!) * b;
    const lim = (i: number): number => {
      const dx = this.fx[i]! - x;
      const dz = (i ? 1 : -1) * (FZ - 0.045) - z;
      return this.fy[i]! + ANK + Math.sqrt(Math.max(0, 0.372 ** 2 - dx * dx - dz * dz));
    };
    const y = Math.min(H0 + y0, lim(0), lim(1));
    this.hip.set(x, y, z);
    this.torso.position.copy(this.hip);
    this.torso.rotation.x = -z * 0.6;
    const cy = this.torso.rotation.x;
    [-1, 1].forEach((s, i) => {
      this.feet[i]!.position.set(this.fx[i]!, this.fy[i]!, s * FZ);
      this.legs[i]!.set(V(x, y, z + s * 0.045), V(this.fx[i]!, this.fy[i]! + ANK, s * FZ), KNEE);
      const sh = V(x, y + 0.178 * Math.cos(cy) - s * 0.112 * Math.sin(cy), z + 0.178 * Math.sin(cy) + s * 0.112 * Math.cos(cy));
      // 쉴 때는 아래로 내리고(걸을 때는 반대쪽 발과 함께 흔든다), 밸브에서는 테의 양쪽을 잡는다
      const o = this.fx[1 - i]! - x;
      const rest = V(sh.x + 0.03 + 0.35 * o, sh.y - 0.215, sh.z + s * 0.012);
      const t = this.turning - 1;
      const u = (t / 1.8) % 1;
      const moving = t > 0 && !this.turned;
      const back = moving && u > 0.6;
      const swing = back ? 0.9 * (1 - smooth(0.68, 0.94, u)) : moving ? 0.9 * smooth(0, 1, u / 0.6) : 0;
      const off = back ? 0.03 * (smooth(0.6, 0.68, u) - smooth(0.94, 1, u)) : 0;
      // 왼손은 테의 왼쪽(−z), 오른손은 오른쪽(+z). 바퀴는 x 축 둘레로 돈다
      const ang = -0.45 + swing;
      const hy = -s * VR * Math.sin(ang);
      const hz = s * VR * Math.cos(ang);
      const hold = V(VX - 0.012 - off, VY + hy, hz);
      const h = rest.lerp(hold, smooth(0, 1, this.reach));
      this.arms[i]!.set(sh, h, ELBOW);
      this.hands[i]!.position.copy(h);
    });
    this.wheel.rotation.x = this.turn;
    this.lamp.set(this.turned);
    for (const t of this.tags) follow(t.m, this.f.g, t.o, ...t.d);  }
}

export function buildHubo(f: Frame): Part {
  const l = new HuboLab(f);
  l.mount({ dist: 2.65, h: 0.8, look: 0.45, notes: ['simple', 'size'] });
  return { update: (dt, t) => l.update(dt, t) };
}
