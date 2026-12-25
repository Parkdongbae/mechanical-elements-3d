// elem-shaft 「축과 베어링」 — 크게 키운 베어링(축 z). 바깥 고리는 받침에 고정, 축·안쪽 고리·뒤쪽 바퀴가 함께 돈다.
// 구르는 구슬: 공전 = ω·ri ÷ (ri + ro), 자전 = −공전·(ri + ro) ÷ 2 ÷ r (두 고리 모두에서 미끄러지지 않음).
// 넣을 것 넷: 아무것도 없이(축 고리가 바깥 고리에 바로 닿음) · 구슬 · 굴림대 · 구슬 한쪽만(축이 기울어 닿음). 똑같은 세기로 돌려 세 바퀴 넘게 도는지 본다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, photoStand } from '../common';
import { SHAFT, X_SHAFT as X, fill } from '../data';
import { type Frame, type Bar, Lab, addRow, bar, picks, DEV, n1 } from '../kit';
import { COL, box, cylZ, join, paint, ringG, TAU } from '../mech';

const RI = 0.2;
const RO = 0.32;
const RB = (RO - RI) / 2;
const RC = (RI + RO) / 2;
const Y = 0.6;
const CX = -0.28;
const NB = 9;
/** 구슬 한쪽만: 안쪽 고리가 바깥 고리에 닿을 만큼 밀리는 길이와 방향(거의 오른쪽) */
const SAG = RO - RI - 0.001;
const SAG_A = -0.14;
/** 그때 구슬 자리: 첫 구슬은 안쪽 고리를 아래에서 받치고, 나머지는 왼쪽으로 서로 맞닿아 있다 */
const LOP0 = SAG_A - Math.acos((RO - RI) / (2 * RC));
const LOP_D = 2 * Math.asin(RB / RC) + 0.002;
/** 처음 빠르기(rad/s)와 넣은 것마다 도는 바퀴 수 */
const W0 = 7;
const TURNS = [0.6, 5.2, 4.4, 1.1];

class ShaftLab extends Lab {
  /** 걸어 볼 때는 구슬이 구르는 모습. 창을 열면 「아무것도 없이」에서 시작한다 */
  private kind = 1;
  private th = 0;
  private orb = 0;
  private w = 0;
  private from = 0;
  private running = false;
  private seen = new Set<number>();
  private rotor: THREE.Mesh;
  private plug: THREE.Mesh;
  private inner: THREE.Mesh;
  private balls: THREE.InstancedMesh;
  private rollers: THREE.InstancedMesh;
  private sag = new THREE.Vector2();
  private seg: ReturnType<typeof picks> | null = null;
  private bt: Bar | null = null;

  constructor(f: Frame) {
    super(f, SHAFT, X);
    const M = f.c.M;
    // 바깥 고리와 받침대(움직이지 않음)
    f.S(ringG(RO, RO + 0.07, 0.14, 0, 64), M.steel, CX, Y, 0);
    f.S(box(0.62, 0.06, 0.42, CX, 0.03, -0.08), M.woodDark);
    const cradle = new THREE.Shape();
    cradle.moveTo(-0.3, 0.06 - Y);
    cradle.lineTo(0.3, 0.06 - Y);
    cradle.lineTo(0.3, -0.2);
    cradle.absarc(0, 0, RO + 0.066, Math.atan2(-0.2, 0.33), Math.PI - Math.atan2(-0.2, 0.33), true);
    cradle.lineTo(-0.3, -0.2);
    cradle.closePath();
    f.S(new THREE.ExtrudeGeometry(cradle, { depth: 0.1, bevelEnabled: false, curveSegments: 30 }).translate(0, 0, -0.05), M.wood, CX, Y, 0);
    // 도는 것: 축 + 뒤쪽 바퀴(살 있음) + 앞 손잡이 점
    const g: THREE.BufferGeometry[] = [paint(cylZ(0.075, 0.5, 0, 0, -0.13, 32), COL.steel), paint(ringG(0.46, 0.52, 0.06, -0.3, 64), COL.red), paint(cylZ(0.1, 0.07, 0, 0, -0.3, 28), COL.dark)];
    // 뒤쪽 바퀴는 바깥 고리보다 커서 앞에서도 테가 보인다
    for (let i = 0; i < 5; i++) g.push(paint(box(0.39, 0.04, 0.03, 0.275, 0, -0.3).rotateZ((i / 5) * TAU), COL.red));
    g.push(paint(box(0.05, 0.016, 0.004, 0.045, 0, 0.1225), COL.red));
    this.rotor = f.solid(join(g), CX, Y);
    this.inner = f.solid(join([paint(ringG(0.076, RI, 0.12, 0, 56), COL.brass), paint(cylZ(0.011, 0.004, 0.14, 0, 0.0625, 12), COL.red)]), CX, Y);
    // 아무것도 없을 때: 안쪽 고리가 바깥 고리까지 꽉 찬 통
    this.plug = f.solid(join([paint(ringG(0.076, RO - 0.002, 0.12, 0, 56), COL.bronze), paint(cylZ(0.011, 0.004, 0.24, 0, 0.0625, 12), COL.red)]), CX, Y);
    const ball = join([paint(new THREE.SphereGeometry(RB, 20, 14), 0xdfe5ea), paint(new THREE.SphereGeometry(RB * 0.36, 10, 8).translate(RB * 0.7, 0, 0), COL.blue)]);
    this.balls = new THREE.InstancedMesh(ball, M.vc, NB);
    this.rollers = new THREE.InstancedMesh(join([paint(cylZ(RB, 0.13, 0, 0, 0, 24), 0xdfe5ea), paint(cylZ(0.012, 0.004, RB * 0.6, 0, 0.0665, 10), COL.blue)]), M.vc, NB);
    this.balls.frustumCulled = this.rollers.frustumCulled = false;
    f.g.add(this.balls, this.rollers);
    // 견본(움직이지 않음): 작은 볼 베어링 · 롤러 베어링 · 굴림대
    f.S(box(0.62, 0.05, 0.34, 0.66, 0.025, 0.14), M.woodDark);
    // 색이 여럿인 덩어리는 정적 묶음에 넣지 않는다(합칠 때 꼭짓점 색이 빠진다)
    const both: THREE.BufferGeometry[] = [];
    [0.5, 0.82].forEach((x, i) => {
      const s: THREE.BufferGeometry[] = [paint(ringG(0.1, 0.12, 0.05), COL.steel), paint(ringG(0.035, 0.055, 0.05), COL.brass)];
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        const c: [number, number] = [0.0775 * Math.cos(a), 0.0775 * Math.sin(a)];
        s.push(paint(i ? cylZ(0.0215, 0.05, c[0], c[1], 0, 14) : new THREE.SphereGeometry(0.0215, 12, 8).translate(c[0], c[1], 0), 0xdfe5ea));
      }
      both.push(join(s).translate(x, 0.188, 0.14));
      f.S(box(0.12, 0.02, 0.07, x, 0.06, 0.14), M.steelDark);
    });
    f.solid(join(both));
    const L = X.labels;
    f.label(L.outer, CX, Y - RO - 0.035, 0.12);
    f.label(L.wheel, CX - 0.42, Y + 0.46, -0.2);
    f.label(L.shaft, CX, Y - 0.12, 0.16);
    f.label(X.kinds[1]!, 0.5, 0.35, 0.16);
    f.label(X.kinds[2]!, 0.82, 0.35, 0.16);
    photoStand(f.c, f.slot, f.top, { lx: 0.44, lz: -0.42, y: 0.72, width: 0.4 });
    photoStand(f.c, f.slot, f.top, { lx: 0.94, lz: -0.42, y: 0.72, width: 0.36, index: 1 });
    DEV.report[SHAFT.id] = () => ({ kind: this.kind, th: this.rotor.rotation.z, orb: this.orb, ratio: RI / (RI + RO), turns: (this.th - this.from) / TAU, running: this.running, result: this.res?.kind() });
    this.show();
    this.pose();
    this.mount({ dist: 2.2, h: 0.62, look: 0.56, notes: ['exp', 'bigger'] });
  }
  private show(): void {
    this.plug.visible = this.kind === 0;
    this.inner.visible = this.kind !== 0;
    this.balls.visible = this.kind === 1 || this.kind === 3;
    this.rollers.visible = this.kind === 2;
    this.balls.count = this.kind === 3 ? 4 : NB;
    // 한쪽에만 있으면 구슬 없는 오른쪽으로 축이 밀려 안쪽 고리가 바깥 고리에 닿는다
    if (this.kind === 3) this.sag.set(SAG * Math.cos(SAG_A), SAG * Math.sin(SAG_A));
    else this.sag.set(0, 0);
  }
  protected build(p: ExpPanel): void {
    this.seg = picks(p.body, 'kind', X.kinds, this.kind, (i) => {
      this.hand();
      this.setKind(i);
    });
    addRow(
      p.body,
      btn(X.spin, 'spin', () => {
        this.hand();
        this.spin();
      }, 'mk-btn mk-btn-primary')
    );
    this.bt = bar(p.body, X.turns);
  }
  protected closed(): void {
    this.seg = null;
    this.bt = null;
  }
  private setKind(i: number): void {
    this.kind = i;
    this.seg?.set(i);
    this.running = false;
    this.w = 0;
    this.from = this.th;
    if (i === 3) this.orb = 0;
    this.show();
    this.res?.set('', '');
  }
  private spin(): void {
    this.from = this.th;
    this.w = W0;
    this.running = true;
    this.res?.set('', '');
  }
  private stopped(): void {
    const 수 = n1((this.th - this.from) / TAU);
    if (this.kind === 0) this.res?.set('bad', fill(X.bare, { 수 }));
    else if (this.kind === 3) this.res?.set('bad', fill(X.lop, { 수 }));
    else {
      this.seen.add(this.kind);
      const a = fill(this.kind === 1 ? X.ball : X.roller, { 수 });
      if (this.easy || this.seen.size > 1) this.res?.set('ok', `${a} ${X.success}`);
      else this.res?.set('info', `${a} ${X.one}`);
    }
  }
  protected reset(): void {
    this.kind = this.open ? 0 : 1;
    this.seg?.set(this.kind);
    this.running = false;
    this.w = 0;
    this.from = this.th;
    this.seen.clear();
    this.show();
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [
      [0.4, () => this.spin()],
      [4.4, () => this.setKind(1)],
      [5.2, () => this.spin()]
    ];
    if (!this.easy) s.push([16.5, () => this.setKind(2)], [17.3, () => this.spin()]);
    return s;
  }
  private pose(): void {
    const { x, y } = this.sag;
    this.rotor.position.set(CX + x, Y + y, 0);
    this.inner.position.set(CX + x, Y + y, 0);
    this.plug.position.set(CX, Y, 0);
    this.rotor.rotation.z = this.inner.rotation.z = this.plug.rotation.z = this.th;
    const spin = (-this.orb * RC) / RB;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin);
    const one = new THREE.Vector3(1, 1, 1);
    const inst = this.kind === 2 ? this.rollers : this.balls;
    for (let i = 0; i < NB; i++) {
      const a = this.kind === 3 ? LOP0 - i * LOP_D : this.orb + (i / NB) * TAU;
      m.compose(new THREE.Vector3(CX + RC * Math.cos(a), Y + RC * Math.sin(a), 0), q, one);
      inst.setMatrixAt(i, m);
    }
    inst.instanceMatrix.needsUpdate = true;
  }
  tick(dt: number): void {
    if (!this.open) this.w = 1.4;
    else if (this.running) {
      // 고르게 느려져 정해진 바퀴 수에서 멈춘다: ω² = 2·a·θ
      this.w -= ((W0 * W0) / (2 * TURNS[this.kind]! * TAU)) * dt;
      if (this.w <= 0) {
        this.w = 0;
        this.running = false;
        this.stopped();
      }
    }
    this.th += this.w * dt;
    this.orb += (this.w * dt * RI) / (RI + RO);
    this.pose();
    if (this.bt) {
      const n = (this.th - this.from) / TAU;
      this.bt.set(n / 6, `${n1(n)} ${X.turnUnit}`, n > 3 ? 'rgba(90,170,110,.6)' : undefined);
    }
  }
}

export const buildShaft = (f: Frame): Lab => new ShaftLab(f);
