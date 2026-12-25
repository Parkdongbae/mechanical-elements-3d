// elem-belt-chain 「벨트와 체인」 — 먼 두 축에 걸 것 넷(열린 벨트 · 엇걸린 벨트 · 체인 · 마찰차)을 과제에 맞춰 고른다.
// 벨트는 넓은 면이 풀리 테를 감싸고 폭은 축 방향이다. 겉 빠르기가 같아 받는 축 각도 = 벨트가 간 길이 ÷ 반지름(엇걸리면 반대로). 체인은 롤러가 이 골에 앉는다.
// 무거운 바퀴를 벨트로 돌리면 벨트가 모터 쪽 풀리 위에서 미끄러진다(벨트와 받는 풀리는 느리게 함께 간다). 마찰차는 멀어서 닿지 않는다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, ease, el, photoStand } from '../common';
import { BELT, X_BELT as X, fill } from '../data';
import { type Frame, Lab, addRow, picks, DEV } from '../kit';
import { Belt, COL, Chain, box, chainErr, cylZ, join, paint, pulleyG, ringG, sprocketG, sprocketR, TAU, type V2 } from '../mech';

const Y = 0.5;
const C1: V2 = [-0.6, Y];
const R1 = 0.1;
const R2 = 0.19;
const TH = 0.007;
const BW = 0.055;
const P = 0.04;
const N1 = 16;
const N2 = 30;
const ZF = 0.08;
const W = 2.0;
/** 벨트가 미끄러질 때 벨트가 따라가는 만큼 */
const SLIP = 0.22;

class BeltLab extends Lab {
  private kind = 0;
  private task = 0;
  private solved = [false, false, false];
  private th = 0;
  private travel = 0;
  private sp = 1;
  private runs = false;
  private check = -1;
  private c2: V2;
  private belts: Belt[];
  private chain: Chain;
  private d: THREE.Mesh[] = [];
  private v: THREE.Mesh[] = [];
  private shaft1: THREE.Mesh;
  private shaft2: THREE.Mesh;
  private heavy: THREE.Mesh;
  private light: THREE.Mesh;
  private th2 = 0;
  private kinds: ReturnType<typeof picks> | null = null;
  private tasks: ReturnType<typeof picks> | null = null;
  private goal: HTMLElement | null = null;

  constructor(f: Frame) {
    super(f, BELT, X);
    const M = f.c.M;
    this.chain = new Chain(M.vc, C1, N1, 1.12, N2, P, 0.011, 0);
    this.chain.group.position.z = ZF;
    f.g.add(this.chain.group);
    const c2 = (this.c2 = this.chain.center2);
    this.belts = [new Belt(C1, R1, c2, R2, BW, TH, false, ZF), new Belt(C1, R1, c2, R2, BW, TH, true, ZF)];
    for (const b of this.belts) f.g.add(b.mesh);
    const at = (g: THREE.BufferGeometry, c: V2): THREE.Mesh => f.solid(g, c[0], c[1], ZF);
    const wheel = (r: number, col: number): THREE.BufferGeometry => join([paint(ringG(r * 0.55, r, 0.05, 0, 48), col), paint(ringG(r, r + 0.012, 0.046, 0, 48), COL.black), paint(ringG(0.02, r * 0.55, 0.02, 0, 40), COL.dark), paint(cylZ(0.012, 0.004, r * 0.75, 0, 0.0265, 12), COL.red)]);
    // 풀리 · 스프로킷 · 마찰차(모터 쪽, 받는 쪽)
    this.d = [at(pulleyG(R1, BW + 0.012, COL.brass, { mark: COL.red }), C1), at(sprocketG(N1, P, 0.009, COL.steel, { mark: COL.red, hub: 0.03 }), C1), at(wheel(R1, COL.brass), C1)];
    this.v = [at(pulleyG(R2, BW + 0.012, COL.brass, { mark: COL.red }), c2), at(sprocketG(N2, P, 0.009, COL.steel, { mark: COL.red, hub: 0.03 }), c2), at(wheel(R2, COL.brass), c2)];
    this.shaft1 = f.solid(join([paint(cylZ(0.015, 0.36, 0, 0, -0.05, 18), COL.steel), paint(box(0.006, 0.02, 0.004, 0, 0.004, 0.131), COL.red)]), C1[0], C1[1]);
    this.shaft2 = f.solid(join([paint(cylZ(0.015, 0.5, 0, 0, -0.12, 18), COL.steel), paint(box(0.006, 0.02, 0.004, 0, 0.004, 0.131), COL.red)]), c2[0], c2[1]);
    // 바퀴 짐(뒤쪽): 가벼운 것 / 무거운 것
    const load = (r: number, w: number, col: number): THREE.BufferGeometry => {
      const g = [paint(ringG(r * 0.72, r, w, 0, 56), col), paint(cylZ(0.035, w * 0.8, 0, 0, 0, 20), COL.dark)];
      for (let i = 0; i < 6; i++) g.push(paint(box(r * 0.76, 0.03, w * 0.35, r * 0.38, 0, 0).rotateZ((i / 6) * TAU), i ? col : COL.red));
      return join(g);
    };
    this.light = f.solid(load(0.19, 0.03, COL.cream), c2[0], c2[1], -0.2);
    this.heavy = f.solid(load(0.29, 0.13, COL.dark), c2[0], c2[1], -0.2);
    // 받침(움직이지 않음): 앞뒤 축받이 기둥, 모터 몸통, 바닥 판
    f.S(box(1.9, 0.04, 0.6, 0, 0.02, -0.08), M.woodDark);
    const post = (x: number, z: number): void => {
      f.S(box(0.07, Y - 0.03, 0.035, x, 0.03 + (Y - 0.06) / 2, z), M.wood);
      f.S(ringG(0.0165, 0.042, 0.04, 0, 24), M.brass, x, Y, z);
    };
    post(C1[0], -0.02);
    post(c2[0], -0.02);
    post(c2[0], -0.345);
    f.S(cylZ(0.1, 0.2, 0, 0, 0, 28), M.steelDark, C1[0], Y, -0.22);
    f.S(box(0.2, Y - 0.12, 0.16, 0, 0, 0), M.steelDark, C1[0], 0.04 + (Y - 0.12) / 2, -0.22);
    for (let i = 0; i < 4; i++) f.S(ringG(0.1, 0.106, 0.012, 0, 28), M.steel, C1[0], Y, -0.29 + i * 0.045);
    const L = X.labels;
    f.label(L.motor, C1[0], Y + 0.24, -0.1);
    f.label(L.load, c2[0] + 0.02, Y + 0.38, -0.12);
    photoStand(f.c, f.slot, f.top, { lx: -0.06, lz: -0.5, y: 0.76, width: 0.52 });
    photoStand(f.c, f.slot, f.top, { lx: -1.04, lz: -0.5, y: 0.76, width: 0.36, index: 1 });
    photoStand(f.c, f.slot, f.top, { lx: 1.1, lz: -0.5, y: 0.76, width: 0.34, index: 2 });
    DEV.report[BELT.id] = () => {
      const i = this.kind < 2 ? 0 : this.kind - 1;
      const b = this.kind < 2 ? this.belts[this.kind]! : null;
      return {
        kind: this.kind,
        a1: this.d[i]!.rotation.z,
        a2: this.v[i]!.rotation.z,
        r: this.kind < 2 ? [R1 + TH / 2 + 0.0012, R2 + TH / 2 + 0.0012] : [sprocketR(N1, P), sprocketR(N2, P)],
        teeth: [N1, N2],
        belt: b?.shown(),
        chain: this.kind === 2 ? [chainErr(this.chain, C1, N1, sprocketR(N1, P), this.d[1]!.rotation.z), chainErr(this.chain, this.c2, N2, sprocketR(N2, P), this.v[1]!.rotation.z)] : null,
        dist: this.chain.dist,
        solved: this.solved,
        result: this.res?.kind()
      };
    };
    this.show();
    this.mount({ dist: 2.25, h: 0.7, look: 0.46 });
  }
  private show(): void {
    const i = this.kind < 2 ? 0 : this.kind - 1;
    this.d.forEach((m, k) => (m.visible = k === i));
    this.v.forEach((m, k) => (m.visible = k === i));
    this.belts.forEach((b, k) => (b.mesh.visible = this.kind === k));
    this.chain.group.visible = this.kind === 2;
    this.heavy.visible = this.open && this.task === 2;
    this.light.visible = !this.heavy.visible;
  }
  protected build(p: ExpPanel): void {
    this.tasks = picks(p.body, 'task', [1, 2, 3].map((n) => fill(X.task, { 수: n })), 0, (i) => {
      this.hand();
      this.setTask(i);
    });
    this.goal = el('p', 'em-count');
    p.body.appendChild(this.goal);
    this.kinds = picks(p.body, 'kind', X.kinds, this.kind, (i) => {
      this.hand();
      this.setKind(i);
    });
    addRow(
      p.body,
      btn(X.run, 'run', () => {
        this.hand();
        this.run();
      }, 'mk-btn mk-btn-primary')
    );
  }
  protected closed(): void {
    this.tasks = this.kinds = null;
    this.goal = null;
  }
  private setTask(i: number): void {
    this.task = i;
    this.tasks?.set(i);
    this.runs = false;
    this.check = -1;
    if (this.goal) this.goal.textContent = this.easy ? `${X.goals[i]} ${X.hints[i]}` : X.goals[i]!;
    this.res?.set('', '');
    this.show();
  }
  private setKind(i: number): void {
    this.kind = i;
    this.kinds?.set(i);
    this.runs = false;
    this.check = -1;
    this.res?.set('', '');
    this.show();
  }
  private run(): void {
    this.runs = true;
    this.check = 1.8;
    this.res?.set('', '');
  }
  private judge(): void {
    const k = this.kind;
    const t = this.task;
    if (k === 3) return this.res?.set('bad', X.far);
    if (t === 2 && k !== 2) return this.res?.set('bad', X.slip);
    if (t === 0 && k === 1) return this.res?.set('bad', X.dirOpp);
    if (t === 1 && k !== 1) return this.res?.set('bad', X.dirSame);
    this.solved[t] = true;
    this.tasks?.buttons[t]?.classList.add('good');
    this.res?.set('ok', this.solved.every(Boolean) ? `${X.ok[t]} ${X.success}` : X.ok[t]!);
  }
  protected reset(): void {
    this.solved = [false, false, false];
    this.tasks?.buttons.forEach((b) => b.classList.remove('good'));
    this.setKind(0);
    this.setTask(0);
  }
  protected demoSteps(): [number, () => void][] {
    const go = (t: number, k: number) => (): void => {
      this.setTask(t);
      this.setKind(k);
      this.run();
    };
    return [
      [0.4, go(0, 0)],
      [4.6, go(1, 1)],
      [9.6, go(2, 0)],
      [14.4, go(2, 2)]
    ];
  }
  tick(dt: number): void {
    this.sp = ease(this.sp, this.runs || !this.open ? 1 : 0, dt, 5);
    const dth = -W * this.sp * dt;
    this.th += dth;
    const i = this.kind < 2 ? 0 : this.kind - 1;
    this.d[i]!.rotation.z = this.shaft1.rotation.z = this.th;
    if (this.kind < 2) {
      const r1 = R1 + TH / 2 + 0.0012;
      const r2 = R2 + TH / 2 + 0.0012;
      const ds = dth * r1 * (this.heavy.visible ? SLIP : 1);
      this.travel += ds;
      this.th2 += ((this.kind ? -1 : 1) * ds) / r2;
      this.belts[this.kind]!.setTravel(this.travel);
    } else if (this.kind === 2) this.th2 = this.chain.set(this.th);
    this.v[i]!.rotation.z = this.shaft2.rotation.z = this.light.rotation.z = this.heavy.rotation.z = this.th2;
    if (this.check > 0) {
      this.check -= dt;
      if (this.check <= 0) this.judge();
    }
  }
}

export const buildBelts = (f: Frame): Lab => new BeltLab(f);
