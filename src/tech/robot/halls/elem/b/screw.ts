// elem-screw 「나사」 — 오른나사 볼트(축 x, 머리 왼쪽)가 두 판을 꿰고, 너트가 오른쪽에서 들어간다. 너트 한 바퀴 = 나사산 한 칸(4 cm 로 크게 그린 4 mm).
// 오른쪽(너트 쪽)에서 볼 때 시계 방향으로 돌리면 안쪽(왼쪽)으로 나아간다: x = x0 + 칸 × 각도 ÷ 2π (각도는 +x 축 오른손 방향).
// 처음 틈은 한 칸, 너트는 판에서 두 칸 떨어져 있어 세 바퀴에 틈이 없어진다. 보통은 핀을 끼우고 흔들어도 풀리지 않아야 성공.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, ease, photoStand } from '../common';
import { SCREW, X_SCREW as X } from '../data';
import { type Frame, type Bar, Lab, addRow, bar, DEV, n1 } from '../kit';
import { COL, box, cylX, cylY, join, paint, rodG, TAU, threadG } from '../mech';

const P = 0.04;
const RC = 0.05;
const RO = 0.066;
/** 볼트 축 높이 */
const Y = 0.42;
/** 왼쪽 판의 오른쪽 면(두 판이 만나는 자리) */
const X0 = -0.12;
const TP = 0.09;
const NW = 0.09;
/** 다 죄었을 때 너트 왼쪽 면 */
const XN = X0 + TP + 0.0005;
const NEED = 3;

class ScrewLab extends Lab {
  /** 처음에서 안으로 돌린 바퀴 수(목표) */
  private n = 0;
  private a = 0;
  private pinned = false;
  private pinK = 0;
  private shake = 0;
  private nut: THREE.Group;
  private plate: THREE.Mesh;
  private pin: THREE.Mesh;
  private rig = new THREE.Group();
  private bg: Bar | null = null;

  constructor(f: Frame) {
    super(f, SCREW, X);
    const M = f.c.M;
    f.g.add(this.rig);
    const fixed = (geo: THREE.BufferGeometry): THREE.Mesh => {
      const m = new THREE.Mesh(geo, M.vc);
      this.rig.add(m);
      return m;
    };
    // 볼트: 육각 머리 + 몸통 + 나사산
    const xh = X0 - TP - 0.07;
    const hex = (w: number, x: number): THREE.BufferGeometry => new THREE.CylinderGeometry(0.12, 0.12, w, 6).rotateZ(Math.PI / 2).translate(x, 0, 0);
    const xe = 0.42;
    const a0 = ((X0 - TP - P) / P) * TAU;
    const a1 = ((xe - P * 0.6) / P) * TAU;
    fixed(
      join([
        paint(hex(0.07, xh + 0.035), COL.steel),
        paint(cylX(RC, xe - xh - 0.02, (xe + xh) / 2 + 0.01, 0, 0, 32), COL.steel),
        paint(threadG(P, RC - 0.001, RO, a0, a1, 30), 0xd3d9de),
        paint(cylX(0.011, 0.004, xe + 0.0025, 0, 0.026, 12), COL.dark)
      ])
    ).position.y = Y;
    // 왼쪽 판은 받침 다리에 고정, 오른쪽 판은 레일 위를 미끄러진다
    const hole = (color: number): THREE.BufferGeometry => {
      const s = new THREE.Shape([new THREE.Vector2(-0.24, -0.22), new THREE.Vector2(0.24, -0.22), new THREE.Vector2(0.24, 0.22), new THREE.Vector2(-0.24, 0.22)]);
      const h = new THREE.Path();
      h.absarc(0, 0, RO + 0.004, 0, TAU, true);
      s.holes.push(h);
      return paint(new THREE.ExtrudeGeometry(s, { depth: TP, bevelEnabled: false, curveSegments: 20 }).rotateY(Math.PI / 2), color);
    };
    fixed(hole(COL.wood)).position.set(X0 - TP, Y, 0);
    this.plate = fixed(hole(0xdcb888));
    f.S(box(0.1, Y - 0.22, 0.4, X0 - TP / 2, (Y - 0.22) / 2, 0), M.woodDark);
    f.S(box(0.62, 0.03, 0.46, 0.0, 0.015, 0), M.woodDark);
    for (const s of [-1, 1]) f.S(box(0.36, Y - 0.22 - 0.002, 0.03, X0 + 0.23, (Y - 0.22) / 2, s * 0.16), M.steelDark);
    // 너트 + 와셔
    this.nut = new THREE.Group();
    this.rig.add(this.nut);
    const ns = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      if (i) ns.lineTo(0.12 * Math.cos(a), 0.12 * Math.sin(a));
      else ns.moveTo(0.12, 0);
    }
    const nh = new THREE.Path();
    nh.absarc(0, 0, RO + 0.002, 0, TAU, true);
    ns.holes.push(nh);
    this.nut.add(
      new THREE.Mesh(
        join([
          paint(new THREE.ExtrudeGeometry(ns, { depth: NW, bevelEnabled: false, curveSegments: 24 }).rotateY(Math.PI / 2), COL.brass),
          // 도는 것이 보이게: 오른쪽 면 점 + 윗면 붉은 띠
          paint(cylX(0.012, 0.004, NW + 0.0025, 0.088, 0, 14), COL.red),
          paint(box(NW * 0.9, 0.004, 0.05, NW / 2, 0.106, 0), COL.red)
        ]),
        M.vc
      )
    );
    // 핀(위에서 볼트 구멍으로) — 다 죈 너트 바로 바깥
    this.pin = fixed(join([paint(cylY(0.009, 0.2, 0, 0, 0, 14), COL.red), paint(new THREE.TorusGeometry(0.022, 0.006, 8, 20).translate(0, 0.12, 0), COL.red)]));
    // 옆: 너트를 반으로 자른 모습(움직이지 않음) — 볼트 나사산이 너트 나사골에 들어가 있다
    const cx = 0.86;
    const cy = 0.36;
    const cut: THREE.BufferGeometry[] = [];
    const turns = 3;
    const w = turns * P;
    cut.push(paint(cylX(RC, 0.3, 0, 0, 0, 28), COL.steel), paint(threadG(P, RC - 0.001, RO, (-0.14 / P) * TAU, (0.14 / P) * TAU, 30), 0xd3d9de));
    const half = new THREE.Shape();
    half.absarc(0, 0, 0.115, Math.PI * 0.5, Math.PI * 1.5, false);
    half.lineTo(0, -(RO + 0.002));
    half.absarc(0, 0, RO + 0.002, Math.PI * 1.5, Math.PI * 0.5, true);
    half.closePath();
    // 뒤쪽 반(보는 사람 반대쪽)만 남긴 너트: 단면이 앞을 본다
    const hg = new THREE.ExtrudeGeometry(half, { depth: w, bevelEnabled: false, curveSegments: 20 }).rotateY(Math.PI / 2).translate(-w / 2, 0, 0);
    // rotateY(90°): 모양의 x → −z, 그래서 왼쪽 반(x<0)은 +z 로 온다 — 뒤로 보내려고 반 바퀴 돌린다
    hg.rotateX(Math.PI);
    cut.push(paint(hg, COL.brass));
    for (let i = -2; i < 2; i++) {
      // 암나사산: 반 칸 비켜, 뒤쪽 반 바퀴(각도 π~2π = −z 쪽)만
      const g = threadG(P, RO + 0.003, RC + 0.003, i * TAU + Math.PI, i * TAU + TAU, 28).translate(P / 2, 0, 0);
      g.computeBoundingBox();
      const b = g.boundingBox!;
      if (b.min.x >= -w / 2 - 0.004 && b.max.x <= w / 2 + 0.004) cut.push(paint(g, 0xe6c27c));
      else g.dispose();
    }
    f.S(rodG([cx, 0, 0], [cx, cy - 0.115, 0], 0.014), M.steelDark);
    f.S(box(0.2, 0.02, 0.2, cx, 0.01, 0), M.steelDark);
    const cm = f.solid(join(cut), cx, cy, 0);
    cm.name = 'elem:cut';
    const L = X.labels;
    f.label(L.bolt, -0.42, Y + 0.22, 0.05);
    f.label(L.plate, X0 + 0.02, Y + 0.3, 0.05);
    f.label(L.nut, 0.22, Y + 0.24, 0.05);
    f.label(L.thread, 0.42, Y - 0.17, 0.08);
    f.label(L.cut, cx, cy + 0.2, 0.06);
    photoStand(f.c, f.slot, f.top, { lx: -0.82, lz: -0.3, y: 0.5, width: 0.5 });
    DEV.report[SCREW.id] = () => ({ turns: this.a, nutX: this.nut.position.x, nutRot: this.nut.rotation.x, pitch: P, gap: this.gap(), pinned: this.pinned, result: this.res?.kind() });
    this.pose();
    this.mount({ dist: 2.0, h: 0.75, look: 0.36, notes: ['exp', 'bigger'] });
  }
  /** 두 판의 틈(m) */
  private gap(): number {
    return Math.max(0, Math.min(P, (NEED - this.a) * P));
  }
  protected build(p: ExpPanel): void {
    addRow(
      p.body,
      btn(X.cw, 'cw', () => {
        this.hand();
        this.turn(1);
      }),
      btn(X.ccw, 'ccw', () => {
        this.hand();
        this.turn(-1);
      })
    );
    p.text(X.view, 'mk-exp-note');
    addRow(
      p.body,
      btn(X.pin, 'pin', () => {
        this.hand();
        this.putPin();
      }),
      btn(X.shake, 'shake', () => {
        this.hand();
        this.doShake();
      })
    );
    this.bg = bar(p.body, X.gap);
  }
  protected closed(): void {
    this.bg = null;
  }
  private turn(d: number): void {
    if (this.pinned) {
      this.res?.set('info', X.pinned);
      return;
    }
    if (d > 0 && this.n >= NEED) {
      this.res?.set('info', X.full);
      return;
    }
    if (d < 0 && this.n <= -1) {
      this.res?.set('bad', X.end);
      return;
    }
    this.n += d;
    if (d < 0) this.res?.set('bad', X.loose);
    else if (this.n < NEED) this.res?.set('info', X.went);
    else if (this.easy) this.res?.set('ok', X.closed);
    else this.res?.set('info', X.closedNext);
  }
  private putPin(): void {
    if (this.pinned) return;
    if (this.n < NEED) {
      this.res?.set('bad', X.pinEarly);
      return;
    }
    this.pinned = true;
    this.res?.set('info', X.pinIn);
  }
  private doShake(): void {
    this.shake = 1;
    if (this.n < NEED) this.res?.set('bad', X.shakeOpen);
    else if (this.pinned) this.res?.set('ok', X.success);
    else {
      this.n -= 1;
      this.res?.set('bad', X.shakeLoose);
    }
  }
  protected reset(): void {
    this.n = 0;
    this.pinned = false;
    this.shake = 0;
  }
  protected demoSteps(): [number, () => void][] {
    const s: [number, () => void][] = [
      [0.4, () => this.turn(-1)],
      [2.2, () => this.turn(1)],
      [3.6, () => this.turn(1)],
      [5.0, () => this.turn(1)],
      [6.4, () => this.turn(1)]
    ];
    if (!this.easy) s.push([8.4, () => this.doShake()], [11.0, () => this.turn(1)], [12.6, () => this.putPin()], [14.4, () => this.doShake()]);
    return s;
  }
  private pose(): void {
    // 안으로 a 바퀴: 각도 −2πa, x 는 −P·a (오른나사)
    this.nut.position.set(XN + (NEED - this.a) * P, Y, 0);
    this.nut.rotation.x = -this.a * TAU;
    this.plate.position.set(X0 + this.gap(), Y, 0);
    this.pin.position.set(XN + NW + 0.02, Y + 0.3 * (1 - this.pinK), 0);
    this.pin.visible = this.pinK > 0.01;
    this.pin.scale.setScalar(Math.max(0.01, Math.min(1, this.pinK * 3)));
  }
  tick(dt: number, t: number): void {
    if (!this.open) this.n = 1 + Math.round(1 - Math.cos(t * 0.35)) ;
    const d = this.n - this.a;
    this.a += Math.sign(d) * Math.min(Math.abs(d), dt * 0.95);
    this.pinK = ease(this.pinK, this.pinned ? 1 : 0, dt, 5);
    if (this.pinned && this.pinK > 0.995) this.pinK = 1;
    this.shake = Math.max(0, this.shake - dt * 0.7);
    this.rig.position.y = 0.006 * this.shake * Math.sin(t * 60);
    this.pose();
    this.bg?.set(this.gap() / P, `${n1(this.gap() * 100)} ${X.mm}`, this.gap() < 0.001 ? 'rgba(90,170,110,.6)' : undefined);
  }
}

export const buildScrew = (f: Frame): Lab => new ScrewLab(f);
