// craft-wheel 물레로 그릇 빚기 — 아랫판을 발로 밀면 축으로 이어진 윗판과 흙이 함께 돈다. 붉은 화살표 = 손이 누르는 힘.
// 흙은 네 번에 걸쳐 덩이 → 넓게 편 모양 → 벽이 서는 모양 → 사발로 바뀐다(props.ts 의 Turned 로 윤곽을 바꾼다).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { Arrow3, type Part, btn, clamp01, ease, lerp } from '../common';
import { WHEEL, X_WHEEL as X, fill } from '../data';
import { DEV, Lab, addRow, bar, picks, type Bar, type Frame, type Picks } from '../kit';
import { COL, box, cylY, join, paint, type V2, type V3 } from '../mech';
import { Doll, Turned, bowlG, mixPts, skin } from '../props';

const CX = -0.15;
const TOP = 0.62;
/** 바깥 아래 → 위 → 안 아래(점 12개) */
const SHAPES: V2[][] = [
  [[0.0001, 0], [0.13, 0], [0.145, 0.05], [0.14, 0.1], [0.115, 0.14], [0.085, 0.16], [0.06, 0.168], [0.045, 0.17], [0.03, 0.171], [0.02, 0.172], [0.01, 0.172], [0.0001, 0.172]],
  [[0.0001, 0], [0.15, 0], [0.17, 0.025], [0.175, 0.055], [0.17, 0.082], [0.155, 0.092], [0.14, 0.088], [0.115, 0.07], [0.09, 0.055], [0.06, 0.047], [0.03, 0.045], [0.0001, 0.045]],
  [[0.0001, 0], [0.12, 0], [0.135, 0.04], [0.145, 0.09], [0.15, 0.14], [0.145, 0.158], [0.128, 0.155], [0.118, 0.12], [0.108, 0.08], [0.09, 0.045], [0.05, 0.032], [0.0001, 0.03]],
  [[0.0001, 0], [0.095, 0], [0.115, 0.04], [0.145, 0.1], [0.168, 0.16], [0.17, 0.182], [0.157, 0.18], [0.147, 0.14], [0.122, 0.085], [0.09, 0.04], [0.045, 0.026], [0.0001, 0.024]],
  [[0.0001, 0], [0.075, 0], [0.082, 0.022], [0.14, 0.075], [0.19, 0.15], [0.2, 0.185], [0.191, 0.186], [0.178, 0.15], [0.128, 0.084], [0.08, 0.04], [0.04, 0.028], [0.0001, 0.026]]
];
const LOW = 0.45;
const DOWN = 0.055;

class WheelLab extends Lab {
  private disc: THREE.Mesh;
  private clay: Turned;
  private potter: THREE.Group;
  private doll: Doll;
  private arrows: Arrow3[];
  private v = 0;
  private a = 0;
  private step = 0;
  private shape = 0;
  private lean = 0;
  private leanTo = 0;
  private wave = 0;
  private waveTo = 0;
  private hand = 0;
  private press = 0;
  private kick = 0;
  private idle = 0;
  private ui: { hand: Picks; v: Bar; s: Bar } | null = null;

  constructor(f: Frame) {
    super(f, WHEEL, X);
    const { c } = f;
    f.still([
      paint(cylY(0.09, 0.03, CX, 0.015, 0, 28), COL.dark),
      paint(cylY(0.028, 0.6, CX, 0.31, 0, 20), COL.dark),
      paint(box(0.62, 0.07, 0.26, CX, 0.5, -0.66), COL.wood),
      paint(box(0.06, 0.47, 0.22, CX - 0.27, 0.235, -0.66), COL.woodDark),
      paint(box(0.06, 0.47, 0.22, CX + 0.27, 0.235, -0.66), COL.woodDark),
      paint(cylY(0.2, 0.05, 1.08, 0.025, 0.1, 32), COL.wood),
      paint(cylY(0.15, 0.05, -1.2, 0.025, 0.1, 32), COL.wood)
    ]);
    // 아랫판(발로 돌림)과 윗판은 한 축에 붙어 함께 돈다. 줄무늬로 도는 것이 보이게
    const marks = (r: number, y: number): THREE.BufferGeometry[] => [0, 1, 2, 3].map((i) => paint(box(r * 0.8, 0.004, 0.018, r * 0.5, y, 0).rotateY((i * Math.PI) / 2), i ? COL.woodDark : COL.orange));
    this.disc = f.solid(join([paint(cylY(0.42, 0.055, 0, 0.13, 0, 48), COL.wood), ...marks(0.42, 0.159), paint(cylY(0.24, 0.035, 0, TOP - 0.0175, 0, 48), COL.wood), paint(box(0.05, 0.037, 0.02, 0.2, TOP - 0.017, 0.11), COL.orange)]), CX, 0, 0);
    this.clay = new Turned(f.g, skin(COL.clay, 0.75), 12, 56);
    this.clay.mesh.position.set(CX, TOP, 0);
    this.potter = new THREE.Group();
    this.potter.rotation.y = Math.PI;
    this.potter.position.set(CX, 0, 0);
    f.g.add(this.potter);
    this.doll = new Doll(this.potter, c, 1, COL.cream);
    this.arrows = [0, 1].map(() => {
      const w = new Arrow3(c.M.push, 0.009);
      f.g.add(w.group);
      return w;
    });
    // 견줌: 손으로만 빚은 그릇(둘레가 고르지 않음)과 물레로 빚은 사발
    const hand = new Turned(f.g, skin(COL.clayDark, 0.85), 12, 40);
    hand.mesh.position.set(1.08, 0.05, 0.1);
    hand.set(SHAPES[4]!, 0.12, 0.11);
    f.still([paint(bowlG(0.17), COL.clay).translate(-1.2, 0.05, 0.1)]);
    const L = X.labels;
    f.label(L.hand, 1.08, 0.36, 0.1);
    f.label(L.up, CX + 0.42, TOP - 0.02, 0.06);
    f.label(L.down, CX + 0.6, 0.16, 0.12);
    f.label(L.axis, CX + 0.13, 0.36, 0.06);
    f.label(L.name, -1.2, 0.3, 0.1);
    DEV.report[WHEEL.id] = () => ({ v: this.v, step: this.step, hand: this.hand, lean: this.lean, 손모자람: this.doll.miss, done: this.done, result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    addRow(b, btn(X.kick, 'kick', () => this.act(() => this.doKick()), 'mk-btn mk-btn-primary'));
    const v = bar(b, X.speed, [LOW, 1]);
    const hand = picks(b, 'hand', X.hands, 0, (i) =>
      this.act(() => {
        this.hand = i;
        this.res?.set('', '');
        this.sync();
      })
    );
    addRow(b, btn(X.raise, 'raise', () => this.act(() => this.raise()), 'mk-btn mk-btn-primary'));
    const s = bar(b, X.shape);
    this.ui = { hand, v, s };
  }
  protected closed(): void {
    this.ui = null;
  }
  protected reset(): void {
    this.v = this.step = this.shape = 0;
    this.lean = this.leanTo = this.wave = this.waveTo = 0;
    this.hand = 0;
    this.press = this.kick = 0;
    this.sync();
  }
  protected sync(): void {
    this.ui?.hand.set(this.hand);
    this.ui?.v.band(this.easy);
  }
  private doKick(): void {
    this.v = Math.min(1, this.v + 0.3);
    this.kick = 1;
    if (this.res?.kind() === 'bad') this.res.set('', '');
  }
  private raise(): void {
    this.press = 1;
    if (this.v < LOW) {
      this.waveTo = 0.1;
      this.res?.set('bad', X.slow);
      return;
    }
    if (this.hand) {
      this.leanTo = 0.42;
      this.res?.set('bad', X.one);
      return;
    }
    const was = this.leanTo > 0 || this.waveTo > 0;
    this.leanTo = this.waveTo = 0;
    this.step++;
    if (this.step >= 4) this.finish(X.ok);
    else this.res?.set('info', fill(was ? X.fix : X.step, { 수: this.step }));
  }
  protected demoSteps(): [number, () => void][] {
    const k = (): void => this.doKick();
    const s: [number, () => void][] = [[0.4, k], [0.9, k], [1.4, k]];
    for (let i = 0; i < 4; i++) s.push([2.4 + i * 2, () => this.raise()], [3.4 + i * 2, k]);
    return s;
  }

  tick(dt: number, _t: number): void {
    if (!this.open) {
      this.idle = (this.idle + dt) % 14;
      this.v = 0.7;
      this.shape = Math.min(4, this.idle / 2.6);
      this.press = 1;
      this.kick = Math.max(0, 1 - 2.2 * (this.idle % 1.4));
    } else {
      this.v = Math.max(0, this.v - dt * 0.055);
      this.shape = ease(this.shape, this.step, dt, 3);
      this.press = Math.max(0, this.press - dt * 0.8);
      this.kick = Math.max(0, this.kick - dt * 2.2);
    }
    this.lean = ease(this.lean, this.leanTo, dt, 4);
    this.wave = ease(this.wave, this.waveTo, dt, 4);
    this.a += dt * this.v * 9;
    this.disc.rotation.y = this.a;
    const i = Math.min(3, Math.floor(this.shape));
    const pts = mixPts(SHAPES[i]!, SHAPES[i + 1]!, clamp01(this.shape - i));
    this.clay.set(pts, this.lean, this.wave);
    this.clay.mesh.rotation.y = this.a;
    // 손: 누를 때 흙 겉에 닿고, 쉬는 동안은 조금 뗀다. 인형은 돌아앉아 있으므로 x 가 뒤집힌다
    const on = clamp01(this.press * 3);
    const y = lerp(0.05, 0.13, clamp01(this.shape / 3));
    let r = 0;
    for (let j = 1; j < 6; j++) if (pts[j]![1] <= y) r = pts[j]![0];
    const gap = lerp(0.1, 0.045, on);
    const both = !this.open || this.hand === 0;
    const hx = (s: number): V3 => [s * (r + (both || s < 0 ? gap : 0.16)), TOP + y, -0.02];
    // 발은 아랫판이 도는 쪽으로 판을 따라가며 민다(1 → 0)
    const foot = this.kick;
    this.doll.set({ hip: [0, 0.62, 0.62], lean: 0.5, hands: [hx(-1), hx(1)], feet: [[-0.2, DOWN + 0.03, 0.5], [lerp(0.28, 0.1, foot), 0.21, lerp(0.2, 0.32, foot)]] });
    // 받침 좌표에서 누르는 힘(인형의 왼손 = 보는 사람의 오른쪽)
    this.arrows.forEach((w, k) => {
      const s = k ? -1 : 1;
      const need = this.open && this.press > 0.05 && (both || k === 0);
      w.group.visible = false;
      if (need) w.set(new THREE.Vector3(CX + s * (r + 0.26), TOP + y + 0.05, 0.1), new THREE.Vector3(CX + s * (r + 0.02), TOP + y, 0.05));
    });
    const u = this.ui;
    if (u) {
      u.v.set(this.v, '', this.v < LOW && !this.easy ? 'rgba(224,138,60,.8)' : this.v < LOW ? 'rgba(200,90,70,.8)' : 'rgba(60,170,100,.8)');
      u.s.set(this.step / 4, X.shapes[this.step]!, 'rgba(63,154,132,.8)');
    }
  }
}

export function buildWheel(f: Frame): Part {
  const l = new WheelLab(f);
  l.mount({ dist: 2.6, h: 0.85, look: 0.62, notes: X.notes, bubbleY: 2.6, wide: 1.1 });
  return { update: (dt, t) => l.update(dt, t) };
}
