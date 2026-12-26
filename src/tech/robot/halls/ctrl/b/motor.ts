// ctrl-motor 「전기로 돌리는 힘」 — 모터의 작은 톱니(이 12)가 관절 축의 큰 톱니(이 36·60)를 돌려 팔이 추를 든다. 감속기가 없으면 모터 축을 관절에 바로 잇는다.
// 셈: 관절의 가장 큰 돌리는 힘 = 모터 힘 1 × 감속비 × 0.93(쓸림으로 조금 준다). 추가 필요로 하는 힘보다 작으면 멈추고, 크면 든다. 빠르기는 감속비만큼 줄고 짐이 걸릴수록 더 느려진다.
// 자리: 관절 각도 하나에서 큰 톱니 = 관절 각도, 작은 톱니 = meshAngle(이가 골에 들어감, 반대로 돈다). 곁의 실린더는 곧게 밀고 당기는 액추에이터.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { B_COLOR, btn, el, photoStand, tagSheet } from '../common';
import { MOTOR, X_MOTOR as X, fill } from '../data';
import { type Bar, type Frame, type Picks, Lab, addRow, bar, picks, DEV } from '../kit';
import { COL, RAD, ball, box, cylX, cylY, cylZ, gearG, join, linkG, meshAngle, meshErr, paint, ringG, rodG, type V2 } from '../mech';

const OUT: V2 = [0, 0.42];
const MOD = 0.0105;
const N1 = 12;
const N2 = [0, 36, 60];
const RATIO = [1, 3, 5];
const EFF = 0.93;
const LOAD = [2.0, 3.6];
const W0 = 5;
const A0 = -25 * RAD;
const A1 = 45 * RAD;
const ARM = 0.42;
const ZA = 0.115;
const HANG = 0.075;
/** 전원 상자 가운데(모터 축에서) — 바닥판 위에 놓인다 */
const PX = -0.17;
const PY = 0.09 - OUT[1];

class MotorLab extends Lab {
  private gear = 1;
  private phi = A0;
  private clock = -1;
  private stall = 0;
  private idle = 0;
  private motor = new THREE.Group();
  private pinion: THREE.Mesh;
  private shaft: THREE.Mesh;
  private gears: (THREE.Mesh | null)[];
  private arm: THREE.Mesh;
  private weight: THREE.Mesh;
  private rod: THREE.Mesh;
  private gearTag: THREE.Mesh;
  private weightTag: THREE.Mesh;
  private host: HTMLElement | null = null;
  private kg: Picks | null = null;
  private need: HTMLElement | null = null;
  private bS: Bar | null = null;
  private bF: Bar | null = null;

  constructor(f: Frame) {
    super(f, MOTOR, X);
    const M = f.c.M;
    f.S(box(1.42, 0.03, 0.6, 0.02, 0.015, -0.03), M.navy);
    // 관절 축을 받치는 두 기둥: 톱니 뒤와 톱니 앞
    for (const z of [-0.055, 0.06]) {
      f.S(box(0.05, OUT[1] - 0.05, 0.022, 0, 0.03 + (OUT[1] - 0.05) / 2, z), M.steelDark);
      f.S(ringG(0.0148, 0.036, 0.024), M.brass, OUT[0], OUT[1], z);
    }
    // 추가 쉬는 받침
    const wx = ARM * Math.cos(A0);
    const wy = OUT[1] + ARM * Math.sin(A0) - HANG - 0.1;
    f.S(box(0.17, wy - 0.03, 0.16, wx, 0.03 + (wy - 0.03) / 2 - 0.002, ZA + 0.004), M.wood);
    // 모터: 몸통 + 뒤 뚜껑 + 식힘 골 + 받침(자리를 통째로 옮긴다)
    f.g.add(this.motor);
    const body = (geo: THREE.BufferGeometry): void => {
      const m = new THREE.Mesh(geo, M.vc);
      this.motor.add(m);
    };
    const fins: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 10; i++) fins.push(paint(box(0.012, 0.012, 0.15, 0, 0.078, -0.2).rotateZ((i / 10) * Math.PI * 2), COL.navy));
    body(
      join([
        paint(cylZ(0.076, 0.17, 0, 0, -0.2, 32), COL.blue),
        ...fins,
        paint(cylZ(0.07, 0.03, 0, 0, -0.3, 32), COL.dark),
        paint(cylZ(0.05, 0.02, 0, 0, -0.106, 28), COL.steel),
        paint(box(0.1, OUT[1] - 0.095, 0.12, 0, -OUT[1] + 0.03 + (OUT[1] - 0.095) / 2, -0.2), COL.dark),
        paint(box(0.05, 0.034, 0.06, 0, 0.09, -0.2), COL.gold),
        // 전원 상자와 전선 두 가닥(전원 → 모터 → 전원, 닫힌 길) — 모터와 함께 옮긴다
        paint(box(0.11, 0.12, 0.1, PX, PY, -0.2), COL.navy),
        ...[-1, 1].flatMap((s) => {
          const x = PX + s * 0.028;
          const y = s < 0 ? 0.098 : 0.082;
          const z = -0.2 - s * 0.014;
          const col = s < 0 ? COL.red : COL.dark;
          return [paint(cylY(0.011, 0.016, x, PY + 0.066, z, 14), COL.brass), paint(rodG([x, PY + 0.06, z], [x, y, z], 0.0048), col), paint(ball(0.0048, x, y, z, 8), col), paint(rodG([x, y, z], [-0.02, y, z], 0.0048), col)];
        })
      ])
    );
    this.shaft = new THREE.Mesh(join([paint(cylZ(0.0105, 0.115, 0, 0, -0.045, 18), COL.steel), paint(box(0.006, 0.012, 0.004, 0, 0.004, 0.0135), COL.red)]), M.vc);
    this.pinion = new THREE.Mesh(gearG(N1, MOD, 0.026, { color: COL.gold, hub: 0.018, windows: 0, mark: COL.red }), M.vc);
    this.motor.add(this.shaft, this.pinion);
    this.gears = N2.map((n) => (n ? f.solid(gearG(n, MOD, 0.022, { color: COL.brass, hub: 0.036, mark: COL.red }), OUT[0], OUT[1], 0) : null));
    // 관절 축 + 팔
    this.arm = f.solid(
      join([
        paint(cylZ(0.014, 0.23, 0, 0, 0.025, 20), COL.steel),
        paint(linkG(ARM, 0.056, 0.022, 0.009).translate(0, 0, ZA), COL.orange),
        paint(cylZ(0.04, 0.034, 0, 0, ZA, 28), COL.dark),
        paint(cylZ(0.0088, 0.05, ARM, 0, ZA + 0.006, 14), COL.steel)
      ]),
      OUT[0],
      OUT[1],
      0
    );
    // 추: 고리가 원점
    this.weight = f.solid(join([paint(ringG(0.0092, 0.018, 0.01), COL.steel), paint(cylY(0.005, HANG - 0.016, 0, -HANG / 2 - 0.008, 0, 10), COL.steel), paint(cylY(0.05, 0.1, 0, -HANG - 0.05, 0, 28), COL.red), paint(cylY(0.051, 0.012, 0, -HANG - 0.05, 0, 28), COL.gold)]), 0, 0, ZA + 0.022);
    // 실린더: 몸통은 멈춰 있고 막대가 곧게 나왔다 들어간다
    const CY = 0.16;
    const CXX = 0.98;
    f.S(box(0.62, 0.03, 0.26, CXX - 0.05, 0.015, 0.1), M.navy);
    f.S(cylX(0.042, 0.24), M.steel, CXX + 0.08, CY, 0.1);
    for (const x of [CXX - 0.045, CXX + 0.205]) f.S(cylX(0.05, 0.02), M.brass, x, CY, 0.1);
    for (const x of [CXX, CXX + 0.16]) f.S(box(0.03, CY - 0.06, 0.05, 0, (CY - 0.06) / 2 + 0.03, 0), M.steelDark, x, 0, 0.1);
    f.S(box(0.3, 0.016, 0.06, CXX - 0.2, 0.05, 0.1), M.steelDark);
    this.rod = f.solid(join([paint(cylX(0.012, 0.2, 0.1, 0, 0, 16), COL.white), paint(box(0.05, 0.086, 0.08, -0.02, -0.022, 0), COL.orange)]), CXX - 0.24, CY - 0.012, 0.1);
    this.rod.position.y = CY;
    const B = X.labels;
    // 모터 이름표는 모터를 따라 옮기고, 감속기 이름표는 감속기가 있을 때만 보인다
    const tm = tagSheet(
      [
        { text: B.motor, pos: [0, 0.18, 0], color: B_COLOR },
        { text: B.power, pos: [PX - 0.01, PY, -0.14], color: B_COLOR }
      ],
      0.05
    );
    this.motor.add(tm);
    // 추 이름표는 추를 따라 오르내린다(추는 무거울 때 굵어지므로 자식으로 두지 않고 자리만 따라간다)
    this.weightTag = tagSheet([{ text: B.weight, pos: [0.14, -HANG - 0.05, 0.05], color: B_COLOR }], 0.05);
    f.g.add(this.weightTag);
    this.gearTag = tagSheet([{ text: B.gearbox, pos: [-0.17, 0.05, 0.3], color: B_COLOR }], 0.05);
    f.g.add(this.gearTag);
    f.label(B.joint, 0, 0.3, 0.16);
    f.label(B.cyl, CXX + 0.08, CY + 0.1, 0.12);
    photoStand(f.c, f.slot, f.top, { lx: -1.0, lz: -0.2, y: 0.5, width: 0.42 });
    DEV.report[MOTOR.id] = () => {
      const n = N2[this.gear]!;
      const d = this.dist();
      return {
        관절각: this.phi / RAD,
        모터각: (n ? this.pinion : this.shaft).rotation.z,
        맞물림: n ? meshErr(OUT, n, this.gears[this.gear]!.rotation.z, [-d, OUT[1]], N1, this.pinion.rotation.z) : 0,
        가운데거리: d,
        err: [Math.abs(this.arm.rotation.z - this.phi), Math.hypot(this.weight.position.x - ARM * Math.cos(this.phi), this.weight.position.y - OUT[1] - ARM * Math.sin(this.phi))],
        low: Math.min(OUT[1] - (n * MOD) / 2 - MOD, wy)
      };
    };
    this.setGear(1);
    this.mount({ dist: 2.6, h: 0.62, look: 0.46, lookX: 0.05 });
  }
  private dist(): number {
    const n = N2[this.gear]!;
    return n ? (MOD * (n + N1)) / 2 : 0;
  }
  private cap(): number {
    return this.gear ? RATIO[this.gear]! * EFF : 1;
  }
  private load(): number {
    return LOAD[this.open && !this.easy ? 1 : 0]!;
  }
  protected build(p: ExpPanel): void {
    p.body.appendChild(el('p', 'ctl-sec', X.gear));
    this.kg = picks(p.body, 'gear', X.gears, 0, (i) => {
      this.hand();
      this.setGear(i);
      this.res?.set('', '');
    });
    addRow(
      p.body,
      btn(X.run, 'run', () => {
        this.hand();
        this.run();
      }, 'mk-btn mk-btn-primary')
    );
    this.host = el('div');
    p.body.appendChild(this.host);
  }
  protected closed(): void {
    this.kg = null;
    this.host = this.need = null;
    this.bS = this.bF = null;
  }
  private setGear(i: number): void {
    this.gear = i;
    this.kg?.set(i);
    this.motor.position.set(-this.dist(), OUT[1], 0);
    this.gears.forEach((g, k) => g && (g.visible = k === i));
    this.pinion.visible = this.gearTag.visible = i > 0;
    this.phi = A0;
    this.clock = -1;
    this.stall = 0;
    this.pose();
    this.meters();
  }
  private run(): void {
    this.setGear(this.gear);
    this.res?.set('', '');
    this.clock = 0;
  }
  protected reset(): void {
    if (this.host) {
      this.host.textContent = '';
      this.bS = bar(this.host, X.speed);
      this.bF = bar(this.host, X.force, [this.load() / 5, 1]);
      this.need = el('p', 'mk-exp-note', fill(X.need, { 수: this.load().toFixed(1) }));
      this.host.appendChild(this.need);
    }
    this.weight.scale.set(this.load() > 3 ? 1.4 : 1, 1, this.load() > 3 ? 1.4 : 1);
    this.setGear(this.open ? 0 : 1);
  }
  protected demoSteps(): [number, () => void][] {
    const go = (i: number) => (): void => {
      this.setGear(i);
      this.run();
    };
    return this.easy
      ? [
          [0.5, go(0)],
          [5.5, go(1)],
          [14, go(2)]
        ]
      : [
          [0.5, go(0)],
          [5.5, go(1)],
          [10.5, go(2)]
        ];
  }
  private meters(): void {
    this.bS?.set((this.gear ? 1 / RATIO[this.gear]! : 1) * 0.98, fill(X.num, { 수: (5 / (this.gear ? RATIO[this.gear]! : 1)).toFixed(1) }), 'rgba(230,160,70,.8)');
    this.bF?.set(this.cap() / 5, fill(X.num, { 수: this.cap().toFixed(1) }), this.cap() < this.load() ? 'rgba(225,95,70,.8)' : undefined);
  }
  private pose(shake = 0): void {
    const a = this.phi + shake;
    this.arm.rotation.z = a;
    this.weight.position.x = ARM * Math.cos(a);
    this.weight.position.y = OUT[1] + ARM * Math.sin(a);
    this.weightTag.position.copy(this.weight.position);
    const n = N2[this.gear]!;
    if (n) {
      this.gears[this.gear]!.rotation.z = a;
      const p = meshAngle(OUT, n, a, [-this.dist(), OUT[1]], N1);
      this.pinion.rotation.z = p;
      this.shaft.rotation.z = p;
    } else this.shaft.rotation.z = a;
  }
  tick(dt: number, t: number): void {
    this.rod.position.x = 0.7 + 0.055 * Math.sin(t * 1.3);
    if (!this.open) {
      // 진열: 팔이 천천히 오르내린다
      this.idle += dt;
      this.phi = A0 + (A1 - A0) * (0.5 - 0.5 * Math.cos(this.idle * 0.8));
      this.pose();
      return;
    }
    if (this.clock < 0) return;
    this.clock += dt;
    const k = 1 - (this.load() * Math.cos(this.phi)) / this.cap();
    if (k <= 0) {
      this.stall += dt;
      // 힘이 모자라 받침에서 떨어지지 못하고 톱니의 틈만큼 떨린다
      this.pose(0.006 * Math.abs(Math.sin(this.clock * 26)) * Math.max(0, 1 - this.stall / 2));
      if (this.stall > 1.9) {
        this.clock = -1;
        this.pose();
        this.res?.set('bad', this.gear ? X.small : X.none);
      }
      return;
    }
    this.phi = Math.min(A1, this.phi + (W0 / RATIO[this.gear]!) * k * dt);
    this.pose();
    if (this.phi >= A1) {
      this.clock = -1;
      this.res?.set('ok', fill(X.ok, { 수: RATIO[this.gear]! }));
    }
  }
}

export const buildMotor = (f: Frame): Lab => new MotorLab(f);
