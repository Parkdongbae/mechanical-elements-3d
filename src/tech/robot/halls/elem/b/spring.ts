// elem-spring 「스프링과 브레이크」 — 왼쪽: 매단 코일 스프링에 추를 단다(추 하나에 5 cm, 다섯 개까지는 비례, 여섯 개째는 범위를 넘어 원래대로 돌아오지 않음).
// 오른쪽: 축에 달려 도는 원판을 앞뒤 두 패드로 누른다(디스크 브레이크). 누르는 힘 1 은 닿지 않고, 2·3 은 약하고, 4·5 는 한 바퀴 안에 멈춘다. 가운데 앞: 판스프링 견본.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, ease, el, photoStand } from '../common';
import { SPRING, X_SPRING as X, fill } from '../data';
import { type Frame, type Bar, Lab, addRow, bar, DEV, n1 } from '../kit';
import { COL, Coil, box, cylY, cylZ, join, paint, ringG, rodG, TAU } from '../mech';

const SX = -0.62;
const TOP = 0.98;
const L0 = 0.2;
const DK = 0.05;
const MAXN = 5;
/** 범위를 넘은 뒤 남는 늘어남(m) */
const SET = 0.07;
/** 추걸이가 받침 바로 위에 오는 용수철 길이 */
const LMAX = 0.625;
const DX = 0.62;
const DY = 0.46;
const DR = 0.26;
const W0 = 5.5;
/** 누르는 힘마다 멈출 때까지 도는 바퀴 수(0 = 닿지 않음) */
const STOP = [0, 0, 3.2, 1.8, 0.8, 0.5];

class SpringLab extends Lab {
  private n = 0;
  private broken = false;
  private L = L0;
  private v = 0;
  private coil: Coil;
  private pan: THREE.Mesh;
  private weights: THREE.InstancedMesh;
  private goal: THREE.Mesh;
  private okS = false;
  private okB = false;
  private th = 0;
  private w = W0;
  private force = 2;
  private braking = 0;
  private from = 0;
  private wait = 0;
  private disc: THREE.Mesh;
  private pads: THREE.Mesh[];
  private slider: { set(v: number): void } | null = null;
  private bs: Bar | null = null;

  constructor(f: Frame) {
    super(f, SPRING, X);
    const M = f.c.M;
    // 스탠드와 자(움직이지 않음)
    f.S(box(0.5, 0.03, 0.34, SX, 0.015, 0), M.woodDark);
    f.S(rodG([SX - 0.2, 0.03, -0.06], [SX - 0.2, TOP + 0.05, -0.06], 0.014), M.steelDark);
    f.S(rodG([SX - 0.2, TOP + 0.03, -0.06], [SX, TOP + 0.03, 0], 0.012), M.steelDark);
    f.S(cylY(0.016, 0.05, SX, TOP + 0.015, 0, 14), M.steelDark);
    f.S(box(0.055, 0.62, 0.008, SX + 0.155, TOP - L0 - 0.19, -0.03), M.woodLight);
    f.S(rodG([SX - 0.2, 0.86, -0.06], [SX + 0.155, 0.86, -0.036], 0.006), M.steelDark);
    for (let i = 0; i <= 8; i++) f.S(box(i % 2 ? 0.02 : 0.035, 0.004, 0.003, SX + 0.14, TOP - L0 - i * DK, -0.0245), M.steelDark);
    this.goal = f.solid(paint(box(0.075, 0.012, 0.012, SX + 0.155, 0, -0.022), COL.green));
    this.coil = new Coil(M.steel, 9, 0.038, 0.0055);
    this.coil.mesh.position.set(SX, TOP - 0.01, 0);
    f.g.add(this.coil.mesh);
    // 추걸이 + 바늘(원점 = 용수철 아래 끝)
    this.pan = f.solid(join([paint(rodG([0, 0, 0], [0, -0.3, 0], 0.005), COL.dark), paint(cylY(0.05, 0.01, 0, -0.3, 0, 20), COL.dark), paint(box(0.13, 0.006, 0.006, 0.065, 0, 0), COL.red), paint(cylZ(0.0065, 0.09, 0, 0, 0, 10), COL.dark)]));
    this.weights = new THREE.InstancedMesh(join([paint(cylY(0.058, 0.03, 0, 0, 0, 24), COL.brass), paint(cylY(0.045, 0.004, 0, 0.0165, 0, 20), COL.bronze)]), M.vc, 6);
    this.weights.frustumCulled = false;
    f.g.add(this.weights);
    // ── 디스크 브레이크 ──
    f.S(box(0.62, 0.04, 0.44, DX, 0.02, -0.02), M.woodDark);
    for (const z of [-0.16, 0.14]) {
      f.S(box(0.07, DY - 0.02, 0.03, DX, DY / 2, z), M.steelDark);
      f.S(ringG(0.026, 0.048, 0.03, 0, 24), M.steelDark, DX, DY, z);
    }
    const dg: THREE.BufferGeometry[] = [paint(ringG(0.1, DR, 0.014, 0, 56), COL.steel), paint(cylZ(0.024, 0.4, 0, 0, -0.01, 20), COL.dark), paint(cylZ(0.05, 0.05), COL.dark)];
    for (let i = 0; i < 5; i++) dg.push(paint(box(0.08, 0.03, 0.012, 0.075, 0, 0).rotateZ((i / 5) * TAU), COL.brass));
    for (let i = 0; i < 10; i++) for (const s of [-1, 1]) dg.push(paint(cylZ(0.012, 0.002, 0.19 * Math.cos((i / 10) * TAU), 0.19 * Math.sin((i / 10) * TAU), s * 0.008, 12), i === 0 ? COL.red : COL.dark));
    this.disc = f.solid(join(dg), DX, DY);
    // 패드 둘(앞뒤에서 원판을 누름)과 집게 몸통(고정) — 집게는 원판 테를 넘어 양쪽을 잇는다
    this.pads = [1, -1].map((s) => f.solid(join([paint(box(0.075, 0.11, 0.012, 0, 0, 0), COL.red), paint(box(0.075, 0.11, 0.006, 0, 0, s * 0.009), COL.dark), paint(cylZ(0.018, 0.04, 0, 0, s * 0.03, 16), COL.steel)]), DX + 0.205, DY, s * 0.03));
    for (const s of [-1, 1]) f.S(box(0.13, 0.15, 0.022, DX + 0.225, DY, s * 0.068), M.brass);
    f.S(box(0.03, 0.15, 0.114, DX + DR + 0.03, DY, 0), M.brass);
    f.S(rodG([DX + DR + 0.03, 0.03, 0], [DX + DR + 0.03, DY - 0.07, 0], 0.016), M.steelDark);
    // 판스프링 견본(움직이지 않음): 긴 판부터 포개고 가운데를 묶었다
    const lg: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const half = 0.24 - i * 0.05;
      const s = new THREE.Shape();
      const R = 0.62 - i * 0.012;
      const a = half / R;
      s.absarc(0, 0, R, -Math.PI / 2 - a, -Math.PI / 2 + a, false);
      s.absarc(0, 0, R - 0.01, -Math.PI / 2 + a, -Math.PI / 2 - a, true);
      s.closePath();
      lg.push(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false, curveSegments: 18 }).translate(0, 0.62 + 0.03 , -0.035));
    }
    for (const q of lg) f.S(q.rotateZ(0), M.steel, 0, 0.075, 0.3);
    f.S(box(0.05, 0.075, 0.09, 0, 0.12, 0.3), M.brass);
    f.S(box(0.6, 0.03, 0.2, 0, 0.015, 0.3), M.woodDark);
    f.S(box(0.07, 0.08, 0.1, 0, 0.06, 0.3), M.wood);
    const L = X.labels;
    f.label(L.coil, SX - 0.04, TOP + 0.14, 0);
    f.label(L.weight, SX - 0.24, 0.24, 0.12);
    f.label(L.leaf, 0, 0.26, 0.3);
    f.label(L.disc, DX - 0.08, DY + DR + 0.08, 0.04);
    f.label(L.pad, DX + DR + 0.09, DY + 0.17, 0.09);
    photoStand(f.c, f.slot, f.top, { lx: 0.02, lz: -0.45, y: 0.74, width: 0.46 });
    photoStand(f.c, f.slot, f.top, { lx: 1.08, lz: -0.45, y: 0.94, width: 0.36, index: 1 });
    DEV.report[SPRING.id] = () => ({ n: this.n, stretch: this.L - L0, broken: this.broken, lowest: TOP - 0.01 - this.L - 0.31, w: this.w, okS: this.okS, okB: this.okB, result: this.res?.kind() });
    this.pose();
    this.mount({ dist: 2.25, h: 0.7, look: 0.52 });
  }
  private get goalN(): number {
    return this.easy ? 3 : 5;
  }
  private rest(): number {
    const over = Math.max(0, this.n - MAXN);
    return L0 + this.n * DK + (this.broken ? SET : 0) + over * 0.03;
  }
  protected build(p: ExpPanel): void {
    p.body.appendChild(el('p', 'em-sec', X.springHead));
    addRow(
      p.body,
      btn(X.add, 'add', () => {
        this.hand();
        this.add(1);
      }),
      btn(X.sub, 'sub', () => {
        this.hand();
        this.add(-1);
      }),
      btn(X.check, 'check', () => {
        this.hand();
        this.check();
      })
    );
    this.bs = bar(p.body, X.stretch);
    p.body.appendChild(el('p', 'em-sec', X.brakeHead));
    this.slider = p.slider({
      label: X.slider,
      min: 1,
      max: 5,
      step: 1,
      value: this.force,
      ends: X.sliderEnds,
      onInput: (v: number) => {
        this.hand();
        this.force = v;
      }
    });
    addRow(
      p.body,
      btn(X.brake, 'brake', () => {
        this.hand();
        this.brake();
      }, 'mk-btn mk-btn-primary')
    );
  }
  protected closed(): void {
    this.slider = null;
    this.bs = null;
  }
  private add(d: number): void {
    if (d > 0 && this.n > MAXN) {
      this.res?.set('bad', X.max);
      return;
    }
    const was = this.n;
    this.n = Math.max(0, Math.min(MAXN + 1, this.n + d));
    if (this.n === was) return;
    if (this.n > MAXN) {
      this.broken = true;
      this.okS = false;
    }
    if (this.broken) this.res?.set('bad', X.over);
    else this.res?.set('info', X.same);
  }
  private check(): void {
    if (this.broken) this.res?.set('bad', X.over);
    else if (this.n < this.goalN) this.res?.set('bad', X.less);
    else if (this.n > this.goalN) this.res?.set('bad', X.more);
    else {
      this.okS = true;
      this.win(fill(X.hit, { 수: this.n, 길이: this.n * 5 }));
    }
  }
  private win(msg: string): void {
    this.res?.set('ok', this.okS && this.okB ? `${msg} ${X.success}` : msg);
  }
  private brake(): void {
    if (this.braking === 1) return;
    this.w = W0;
    this.wait = 0;
    this.from = this.th;
    this.braking = 1;
    this.res?.set('', '');
  }
  protected reset(): void {
    this.n = 0;
    this.broken = this.okS = this.okB = false;
    this.L = L0;
    this.v = 0;
    this.force = 2;
    this.slider?.set(this.force);
    this.braking = 0;
    this.w = W0;
    this.wait = 0;
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [];
    let t = 0.4;
    for (let i = 0; i < this.goalN; i++, t += 1.1) s.push([t, () => this.add(1)]);
    s.push([t + 0.2, () => this.check()]);
    t += 2.6;
    s.push([t, () => this.brake()]);
    s.push([
      t + 6.2,
      () => {
        this.force = 5;
        this.slider?.set(5);
      }
    ]);
    s.push([t + 7.4, () => this.brake()]);
    return s;
  }
  private pose(): void {
    this.coil.set(this.L);
    const y = TOP - 0.01 - this.L;
    this.pan.position.set(SX, y, 0);
    const m = new THREE.Matrix4();
    this.weights.count = this.n;
    for (let i = 0; i < this.n; i++) this.weights.setMatrixAt(i, m.makeTranslation(SX, y - 0.28 + i * 0.0335, 0));
    this.weights.instanceMatrix.needsUpdate = true;
    this.goal.position.y = TOP - 0.01 - L0 - this.goalN * DK;
    this.disc.rotation.z = this.th;
    const press = this.braking && this.force > 1 ? 0.0135 : this.braking ? 0.02 : 0.03;
    this.pads.forEach((q, i) => (q.position.z = (i ? -1 : 1) * press));
  }
  tick(dt: number, t: number): void {
    // 용수철: 감쇠 진동으로 새 길이에 멈춘다
    const to = this.open ? this.rest() : L0 + 0.1 + 0.03 * Math.sin(t * 2);
    const h = dt / 2;
    for (let i = 0; i < 2; i++) {
      this.v += ((to - this.L) * 90 - this.v * 7) * h;
      this.L += this.v * h;
      // 출렁일 때 추걸이가 받침에 박히지 않게
      if (this.L > LMAX) {
        this.L = LMAX;
        this.v = Math.min(0, this.v);
      }
    }
    if (!this.open) this.n = 2;
    if (this.braking && this.force > 1) {
      this.w = Math.max(0, this.w - ((W0 * W0) / (2 * STOP[this.force]! * TAU)) * dt);
      if (this.w === 0 && this.braking === 1) {
        this.braking = 2;
        this.wait = 2.4;
        const 수 = n1((this.from - this.th) / TAU);
        if (this.force >= 4) {
          this.okB = true;
          this.win(fill(X.stop, { 수 }));
        } else this.res?.set('bad', fill(X.weak, { 수 }));
      }
    } else if (this.braking === 1) {
      this.wait += dt;
      if (this.wait > 1.6) {
        this.braking = 0;
        this.wait = 0;
        this.res?.set('bad', X.apart);
      }
    } else this.w = ease(this.w, W0, dt, 2);
    if (this.braking === 2) {
      this.wait -= dt;
      if (this.wait <= 0) this.braking = 0;
    }
    this.th -= this.w * dt;
    this.pose();
    this.bs?.set((this.L - L0) / 0.4, `${n1((this.L - L0) * 100)} ${X.cm} (${X.weights} ${this.n})`, this.broken ? 'rgba(220,90,60,.6)' : undefined);
  }
}

export const buildSpring = (f: Frame): Lab => new SpringLab(f);
