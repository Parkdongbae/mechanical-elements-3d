// auto-intro 「스스로 움직인다는 말」 — 앞이 트인 상자 오토마타: 앞 손잡이 → 캠축 → 둥근 판(축이 비껴 있음) → 종동절 → 인형.
// 판을 고른다: 없음(힘이 끊김) · 축이 가운데(오르내림 0) · 조금 비낌 · 많이 비낌. 세 바퀴 돌린 뒤 발판이 초록 줄에 닿았는지 본다.
// 종동절 높이는 늘 Cam.at 로만 놓는다. 판이 없으면 종동절 턱이 상자 윗면에 걸려 가만히 있다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, ease } from '../common';
import { Cam, discR, dollG, followerG } from '../cam';
import { INTRO, X_INTRO as X } from '../data';
import { type Bar, type Frame, Lab, addRow, bar, picks, DEV, n1 } from '../kit';
import { COL, TAU, box, cylZ, handleG, join, paint, ringG } from '../mech';

const AY = 0.21;
const RHO = 0.014;
const R = 0.085;
/** 축이 비낀 거리: 가운데 · 조금 · 많이 */
const OFF = [0, 0.018, 0.045];
const LEN = 0.225;
/** 상자 윗면 */
const TOP = 0.445;
const REST = AY + 0.03;
const W = 2.6;

class IntroLab extends Lab {
  private kind = 3;
  private th = 0;
  private sp = 1;
  private left = 0;
  private turned = 0;
  private cams = OFF.map((e) => new Cam(discR(R, e), RHO));
  private disks: THREE.Mesh[];
  private shaft: THREE.Mesh;
  private rod: THREE.Mesh;
  private goal: THREE.Mesh;
  private yLo = 9;
  private yHi = 0;
  private kinds: ReturnType<typeof picks> | null = null;
  private bTurn: Bar | null = null;
  private bLift: Bar | null = null;

  constructor(f: Frame) {
    super(f, INTRO, X);
    const M = f.c.M;
    this.disks = this.cams.map((c) => f.solid(c.geo(0.03, COL.brass), 0, AY, 0));
    this.shaft = f.solid(join([paint(cylZ(0.012, 0.42, 0, 0, 0.02, 18), COL.steel), handleG(0.085).translate(0, 0, 0.235), paint(box(0.006, 0.018, 0.004, 0, 0.004, 0.231), COL.red)]), 0, AY, 0);
    // 종동절 + 발판 + 인형(함께 오르내린다)
    this.rod = f.solid(
      join([
        followerG(RHO, LEN, 0.009),
        paint(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 28).translate(0, LEN + 0.006, 0), COL.red),
        dollG(0.26, COL.teal, COL.red).translate(0, LEN + 0.012, 0),
        ...[-1, 1].map((s) => paint(new THREE.CapsuleGeometry(0.013, 0.075, 4, 10).rotateZ(s * 0.9).translate(s * 0.062, LEN + 0.155, 0.01), COL.teal))
      ])
    );
    this.goal = f.solid(join([paint(box(0.1, 0.007, 0.02, 0.14, 0, 0), COL.green), paint(ringG(0.008, 0.014, 0.016).rotateX(Math.PI / 2).translate(0.21, 0, 0), COL.dark)]));
    // 상자(움직이지 않음)
    f.S(box(0.62, 0.03, 0.36, 0, 0.015, 0), M.woodDark);
    f.S(box(0.6, 0.03, 0.34, 0, TOP - 0.015, 0), M.wood);
    for (const s of [-1, 1]) f.S(box(0.03, TOP - 0.06, 0.34, s * 0.285, TOP / 2, 0), M.wood);
    f.S(box(0.54, TOP - 0.06, 0.02, 0, TOP / 2, -0.16), M.woodLight);
    // 앞 가로대: 축 앞쪽을 받친다(캠이 보이게 낮은 기둥 하나)
    f.S(box(0.04, AY - 0.045, 0.025, 0, 0.03 + (AY - 0.045) / 2, 0.15), M.woodDark);
    f.S(ringG(0.0128, 0.026, 0.026), M.brass, 0, AY, 0.15);
    f.S(ringG(0.0128, 0.03, 0.02), M.brass, 0, AY, -0.14);
    // 안내 구멍 고리 · 목표 기둥
    f.S(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 20, 1, true), M.brass, 0, TOP - 0.01, 0);
    f.S(new THREE.CylinderGeometry(0.0075, 0.0075, 0.3, 12), M.steelDark, 0.21, TOP + 0.15, 0);
    const L = X.labels;
    f.label(L.handle, 0.2, AY - 0.12, 0.27);
    f.label(L.cam, -0.17, AY + 0.09, 0.175);
    f.label(L.doll, -0.2, TOP + 0.24, 0.02);
    f.label(L.box, -0.22, 0.07, 0.19);
    f.label(L.goal, 0.3, TOP + 0.17, 0.0);
    DEV.report[INTRO.id] = () => {
      const i = this.kind - 1;
      const y = this.rod.position.y - AY;
      return { 캠각도: this.shaft.rotation.z, 종동절: this.rod.position.y, err: i >= 0 ? Math.abs(this.cams[i]!.gap(this.disks[i]!.rotation.z, 0, y)) : 0, low: AY - (i >= 0 ? R + OFF[i]! : 0.12) };
    };
    this.setKind(3);
    this.pose();
    this.mount({ dist: 1.75, h: 0.62, look: 0.36 });
  }
  private goalY(): number {
    return AY + this.cams[this.easy ? 1 : 2]!.hi + LEN + 0.012;
  }
  protected build(p: ExpPanel): void {
    this.kinds = picks(p.body, 'cam', X.cams, 1, (i) => {
      this.hand();
      this.setKind(i);
    });
    addRow(
      p.body,
      btn(X.run, 'run', () => {
        this.hand();
        this.run();
      }, 'mk-btn mk-btn-primary'),
      btn(X.stop, 'stop', () => {
        this.hand();
        if (this.left <= 0) return;
        this.left = 0;
        this.res?.set('info', X.stopped);
      })
    );
    this.bTurn = bar(p.body, X.turns);
    this.bLift = bar(p.body, X.lift);
  }
  protected closed(): void {
    this.kinds = null;
    this.bTurn = this.bLift = null;
  }
  private setKind(i: number): void {
    this.kind = i;
    this.kinds?.set(i);
    this.left = 0;
    this.turned = 0;
    this.yLo = 9;
    this.yHi = 0;
    this.res?.set('', '');
    this.disks.forEach((d, k) => (d.visible = k === i - 1));
  }
  private run(): void {
    this.left = TAU * 3;
    this.turned = 0;
    this.yLo = 9;
    this.yHi = 0;
    this.res?.set('', '');
  }
  private judge(): void {
    const k = this.kind;
    if (k === 0) return this.res?.set('bad', X.none);
    if (k === 1) return this.res?.set('bad', X.center);
    if (k === 2 && !this.easy) return this.res?.set('bad', X.small);
    this.res?.set('ok', X.ok);
  }
  protected reset(): void {
    this.setKind(this.open ? 1 : 3);
  }
  protected demoSteps(): [number, () => void][] {
    const go = (k: number) => (): void => {
      this.setKind(k);
      this.run();
    };
    return [
      [0.4, go(0)],
      [9.5, go(1)],
      [18.6, go(3)]
    ];
  }
  private pose(): void {
    const i = this.kind - 1;
    this.shaft.rotation.z = this.th;
    for (const d of this.disks) d.rotation.z = this.th;
    this.rod.position.y = i >= 0 ? AY + this.cams[i]!.at(this.th) : REST;
    this.goal.position.y = this.goalY();
  }
  tick(dt: number): void {
    const on = !this.open || this.left > 0;
    this.sp = ease(this.sp, on ? 1 : 0, dt, on ? 5 : 14);
    if (this.sp < 0.01) this.sp = 0;
    const d = W * this.sp * dt * (this.open ? 1 : 0.6);
    this.th -= d;
    this.pose();
    if (!this.open) return;
    if (this.turned < TAU * 3) this.turned += d;
    const y = this.rod.position.y;
    if (this.turned > 0) {
      this.yLo = Math.min(this.yLo, y);
      this.yHi = Math.max(this.yHi, y);
    }
    const t = Math.min(3, this.turned / TAU);
    this.bTurn?.set(t / 3, n1(t));
    const lift = Math.max(0, this.yHi - this.yLo) * 100;
    this.bLift?.set(lift / 9, `${n1(lift)} cm`);
    if (this.left > 0) {
      this.left -= d;
      if (this.left <= 0) this.judge();
    }
  }
}

export const buildIntro = (f: Frame): Lab => new IntroLab(f);
