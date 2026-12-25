// ★ 오토마타 작업대의 장면 — CamBox(손잡이 → 캠축 → 종동절 → 인형 고개, 기어 24·12, 베벨 기어 세로축과 돌판), WingBoard(손잡이 → 4절 링크 → 새 날개), LabScene(전용 방).
// 화면의 자리는 모두 손잡이 각도 하나에서 나온다: 캠 각도 = 처음 각도 + 회전비 × 손잡이, 종동절 높이 = Cam.at, 고개 각도 = 종동절 높이, 날개 각도 = 종동절(링크) 각도.
// 맞물림은 meshAngle(이가 골에 들어감), 베벨 기어는 맞닿는 자리에서 한쪽은 이, 한쪽은 골이 오게 반 칸 어긋나게 놓는다.

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, D_COLOR } from '../common';
import { followerG, type Cam } from '../cam';
import { X_LAB as X } from '../data';
import { COL, TAU, ball, bevelG, box, cylX, cylY, cylZ, gearG, handleG, join, lathe, linkG, meshAngle, meshErr, paint, ringG, rodG, type V2 } from '../mech';
import { BARS, COUPLER, GROUND, RHO, ROCKER, U, camTurn, four, jams, makeCams, swing, type Setup } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 작업대 윗면 */
export const BT = 0.85;

type Mk = (parent: THREE.Object3D, geo: THREE.BufferGeometry, x?: number, y?: number, z?: number) => THREE.Mesh;
const maker = (mat: THREE.Material): Mk => (parent, geo, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

// ═════════════ 캠 상자 ═════════════

const Y = 0.2;
const TOP = 0.42;
const HW = 0.36;
const MOD = 0.011;
const GX = -18 * MOD;
const ZG = -0.1;
/** 두 베벨 기어의 축이 만나는 자리 z, 피치 반지름, 이 수 */
const ZV = -0.25;
const BR = 0.07;
const BN = 16;
const TN = 20;
const TM = 0.0125;
const DOLL = 0.36;
const NECK = TOP + 0.05 + DOLL * 0.64;
const LENF = 0.36;
/** 캠마다 처음 각도(굴림대가 만나는 테의 자리) */
const START = [Math.PI, Math.PI, 0, 1.2].map((a) => Math.PI / 2 - a);

/** 고개를 빼고 지은 인형 몸(발 y = 0) */
function bodyG(h: number): THREE.BufferGeometry {
  return join([
    paint(lathe([[0.001, 0], [h * 0.21, 0], [h * 0.2, h * 0.05], [h * 0.14, h * 0.4], [h * 0.12, h * 0.58], [h * 0.05, h * 0.65], [0.001, h * 0.65]], 32), COL.red),
    paint(lathe([[h * 0.141, h * 0.36], [h * 0.152, h * 0.38], [h * 0.146, h * 0.43], [h * 0.132, h * 0.44]], 32), COL.gold),
    ...[-1, 1].flatMap((s) => [paint(rodG([s * h * 0.12, h * 0.55, 0], [s * h * 0.2, h * 0.38, h * 0.1], h * 0.04, 12), COL.red), paint(ball(h * 0.045, s * h * 0.205, h * 0.365, h * 0.108, 12), COL.skin)]),
    ...[0.47, 0.53].map((k) => paint(ball(h * 0.016, 0, h * k, h * 0.13, 8), COL.gold))
  ]);
}
/** 고개(목이 원점, 앞 = +z) */
function headG(h: number): THREE.BufferGeometry {
  return join([
    paint(cylY(h * 0.04, h * 0.06, 0, h * 0.01, 0, 14), COL.skin),
    paint(new THREE.SphereGeometry(h * 0.14, 26, 18).translate(0, h * 0.15, 0), COL.skin),
    ...[-1, 1].map((s) => paint(ball(h * 0.017, s * h * 0.05, h * 0.165, h * 0.13, 10), COL.black)),
    paint(ball(h * 0.018, 0, h * 0.13, h * 0.14, 10), 0xd9937a),
    ...[-1, 1].map((s) => paint(ball(h * 0.02, s * h * 0.085, h * 0.115, h * 0.106, 8), 0xe89a86)),
    paint(lathe([[h * 0.17, h * 0.215], [h * 0.172, h * 0.23], [h * 0.11, h * 0.24], [h * 0.095, h * 0.35], [0.001, h * 0.37]], 32), COL.teal),
    paint(ball(h * 0.03, 0, h * 0.385, 0, 12), COL.gold)
  ]);
}

export class CamBox {
  readonly group = new THREE.Group();
  readonly cams: Cam[] = makeCams();
  private disks: THREE.Mesh[];
  private shaft: THREE.Mesh;
  private handle: THREE.Mesh;
  private g24: THREE.Mesh;
  private g12: THREE.Mesh;
  private bA: THREE.Mesh;
  private riser: THREE.Mesh;
  private posts: THREE.Mesh;
  private follower: THREE.Mesh;
  private bush: THREE.Mesh;
  private spin = new THREE.Group();
  private disk: THREE.Mesh;
  private table: THREE.Mesh;
  private head: THREE.Mesh;
  private set: Setup = { task: 0, cam: 0, gear: 0, guide: 0, dir: 0, bar: 0 };
  /** 캠축 각도 */
  th = 0;
  /** 종동절 높이(굴림대 가운데까지 거리) */
  h = 0;

  constructor(c: Ctx) {
    const mk = maker(c.M.vc);
    const g = this.group;
    // ── 상자: 바닥 · 옆 · 뒤 · 윗판(앞이 트임) · 축받이 ──
    mk(g, join([
      paint(box(HW * 2 + 0.06, 0.03, 0.56, 0, 0.015, -0.08), COL.woodDark),
      ...[-1, 1].map((s) => paint(box(0.026, TOP - 0.05, 0.5, s * (HW - 0.013), 0.03 + (TOP - 0.05) / 2, -0.08), COL.wood)),
      paint(box(HW * 2 - 0.05, TOP - 0.05, 0.018, 0, 0.03 + (TOP - 0.05) / 2, -0.33), 0xd2a468),
      // 윗판: 가운데 종동절 구멍과 뒤 세로축 구멍을 남긴 네 조각
      ...[-1, 1].map((s) => paint(box(HW - 0.03, 0.022, 0.5, s * (HW + 0.03) / 2, TOP - 0.011, -0.08), COL.wood)),
      paint(box(0.062, 0.022, 0.12, 0, TOP - 0.011, 0.11), COL.wood),
      paint(box(0.062, 0.022, 0.19, 0, TOP - 0.011, -0.135), COL.wood),
      paint(box(0.062, 0.022, 0.06, 0, TOP - 0.011, -0.3), COL.wood),
      ...[-0.145, 0.15].flatMap((z) => [paint(ringG(0.0106, 0.024, 0.018, z).translate(0, Y, 0), COL.gold), paint(box(0.026, Y - 0.05, 0.016, 0, 0.03 + (Y - 0.05) / 2, z), COL.woodDark)]),
      paint(ringG(0.0085, 0.02, 0.016).rotateX(Math.PI / 2).translate(0, Y + 0.145, ZV), COL.gold),
      paint(box(0.02, 0.014, 0.05, 0, Y + 0.145, -0.293), COL.woodDark)
    ]));
    this.disks = this.cams.map((q, i) => mk(g, q.geo(0.03, [COL.brass, COL.green, COL.rose, COL.blue][i]!, { hub: 0.022 }), 0, Y, 0));
    this.shaft = mk(g, join([paint(cylZ(0.01, 0.42, 0, 0, 0.0, 18), COL.steel), paint(box(0.005, 0.014, 0.004, 0, 0.003, 0.2115), COL.red)]), 0, Y, 0);
    this.handle = mk(g, handleG(0.085, 1.05), 0, Y, 0.2);
    // 손잡이 쪽 톱니 24(제 축과 축받이) · 캠축 톱니 12
    this.g24 = mk(g, join([gearG(24, MOD, 0.022, { color: COL.bronze, mark: COL.red }).translate(0, 0, ZG), paint(cylZ(0.01, 0.38, 0, 0, 0.02, 18), COL.steel)]), GX, Y, 0);
    this.g12 = mk(g, gearG(12, MOD, 0.022, { color: COL.steel, mark: COL.red, hub: 0.02 }), 0, Y, ZG);
    this.posts = mk(g, join([-0.145, 0.15].flatMap((z) => [paint(ringG(0.0106, 0.024, 0.018, z).translate(GX, Y, 0), COL.gold), paint(box(0.026, Y - 0.05, 0.016, GX, 0.03 + (Y - 0.05) / 2, z), COL.woodDark)])));
    // 베벨 기어: 캠축 뒤 끝 + 세로축(위로 올라가 윗판 위 톱니까지 한 덩어리)
    const a = new THREE.Group();
    a.position.set(0, Y, ZV + BR);
    a.rotation.y = Math.PI;
    g.add(a);
    this.bA = mk(a, bevelG(BN, BR, 0.034, 0.012, COL.gold, COL.red));
    const flat = (q: THREE.BufferGeometry): THREE.BufferGeometry => q.rotateX(-Math.PI / 2);
    this.riser = mk(g, join([
      bevelG(BN, BR, 0.034, 0.01, COL.teal, COL.red).rotateX(Math.PI / 2).translate(0, Y + BR, 0),
      paint(cylY(0.008, TOP + 0.05 - Y - 0.055, 0, (TOP + 0.05 + Y + 0.055) / 2, 0, 16), COL.steel),
      flat(gearG(TN, TM, 0.018, { color: COL.teal, windows: 0, hub: 0.02, mark: COL.red })).translate(0, TOP + 0.026, 0)
    ]), 0, 0, ZV);
    // ── 종동절 + 안내 구멍 ──
    this.follower = mk(g, followerG(RHO, LENF, 0.0085, COL.steel));
    this.bush = mk(g, paint(lathe([[0.0092, -0.035], [0.02, -0.035], [0.02, -0.012], [0.03, -0.012], [0.03, 0.004], [0.0092, 0.004], [0.0092, -0.035]], 24), COL.gold), 0, TOP, 0);
    // ── 인형(돌판 위) ──
    this.spin.position.y = 0;
    g.add(this.spin);
    this.disk = mk(this.spin, join([paint(cylY(0.1, 0.018, 0, TOP + 0.026, 0, 36), COL.wood)]));
    this.table = mk(this.spin, flat(gearG(TN, TM, 0.018, { color: COL.gold, windows: 0, hub: 0.02, mark: COL.red })).translate(0, TOP + 0.026, 0));
    mk(this.spin, join([bodyG(DOLL).translate(0, TOP + 0.04, 0), paint(cylY(0.05, 0.012, 0, TOP + 0.04, 0, 24), COL.woodDark)]));
    this.head = mk(this.spin, headG(DOLL), 0, NECK, 0);
    this.apply(this.set);
  }
  apply(s: Setup): void {
    this.set = { ...s };
    const g1 = s.gear === 1;
    const g2 = s.gear === 2;
    this.disks.forEach((d, i) => (d.visible = i === s.cam));
    this.g24.visible = this.g12.visible = this.posts.visible = g1;
    this.bA.visible = this.riser.visible = this.table.visible = g2;
    this.disk.visible = !g2;
    this.bush.visible = !s.guide;
    this.pose(0, 0);
  }
  /** 손잡이 각도 hand, 흔들림 세기 shake(0~1) */
  pose(hand: number, shake: number): void {
    const s = this.set;
    const g1 = s.gear === 1;
    this.handle.position.x = g1 ? GX : 0;
    this.handle.rotation.z = hand + 0.6;
    const c1: V2 = [GX, Y];
    const c2: V2 = [0, Y];
    let turn = hand;
    if (g1) {
      this.g24.rotation.z = hand;
      const a = meshAngle(c1, 24, hand, c2, 12);
      this.g12.rotation.z = a;
      turn = a - meshAngle(c1, 24, 0, c2, 12);
    }
    this.th = START[s.cam]! + turn;
    this.shaft.rotation.z = this.th;
    this.disks[s.cam]!.rotation.z = this.th;
    this.h = this.cams[s.cam]!.at(this.th);
    this.follower.position.y = Y + this.h;
    const lean = s.guide ? 0.075 + 0.06 * shake * Math.sin(this.th * 5) + 0.02 * shake * Math.sin(this.th * 13) : 0;
    this.follower.rotation.z = lean;
    // 고개: 종동절이 오르면 고개를 든다(낮을 때 숙임)
    const k = this.lift() / 20;
    this.head.rotation.set(0.62 - 0.92 * k, 0, s.guide ? shake * 0.16 * Math.sin(this.th * 7) : 0);
    if (s.gear === 2) {
      // 캠축이 앞에서 볼 때 φ 만큼 돌면 세로축은 위에서 볼 때 그 반대로 같은 만큼 돈다
      this.bA.rotation.z = Math.PI / 2 - turn;
      this.riser.rotation.y = -turn + RISER0;
      const v = this.riser.rotation.y;
      this.spin.rotation.y = meshAngle([0, -ZV], TN, v, [0, 0], TN) - meshAngle([0, -ZV], TN, 0, [0, 0], TN) + TABLE0;
    } else this.spin.rotation.y = -0.55;
  }
  /** 지금 종동절이 가장 낮은 자리에서 오른 만큼(캠 칸 숫자) */
  lift(): number {
    return (this.h - RHO) / U - [10, 20, 20, 20][this.set.cam]!;
  }
  /** 달팽이 캠이 걸리기까지 손잡이가 도는 각도(걸리지 않으면 아주 큼) */
  jamAt(): number {
    if (!jams(this.set)) return Infinity;
    return (1.2 - this.cams[3]!.jam) / Math.abs(camTurn(this.set));
  }
  report(): Record<string, unknown> {
    const s = this.set;
    const c1: V2 = [GX, Y];
    const err = [Math.abs(this.cams[s.cam]!.gap(this.disks[s.cam]!.rotation.z, 0, this.follower.position.y - Y))];
    const out: Record<string, unknown> = { 손잡이: this.handle.rotation.z, 캠축: this.shaft.rotation.z, 종동절: this.follower.position.y, 고개: this.head.rotation.x, 돌판: this.spin.rotation.y, 오름: this.lift(), low: Y - 0.12 };
    if (s.gear === 1) out.맞물림 = meshErr(c1, 24, this.g24.rotation.z, [0, Y], 12, this.g12.rotation.z);
    if (s.gear === 2) {
      out.맞물림 = meshErr([0, -ZV], TN, this.riser.rotation.y, [0, 0], TN, this.spin.rotation.y);
      // 베벨: 맞닿는 자리에서 캠축 쪽 이의 자리와 세로축 쪽 골의 자리
      const p = TAU / BN;
      const e = (Math.PI / 2 - this.bA.rotation.z + (this.riser.rotation.y + Math.PI / 2)) / p - 0.5;
      out.베벨 = Math.abs(e - Math.round(e));
    }
    out.err = err;
    return out;
  }
}
/**
 * 베벨 기어 처음 각도. 세로축 쪽 이 0 은 (cos γ, 0, sin γ) 방향이고 세상 y 로 v 만큼 돌면 γ = −v 이다. 맞닿는 자리는 γ = 90°.
 * 캠축 쪽 이가 꼭 위(맞닿는 자리)에 올 때 세로축 쪽은 골이 와야 하므로 γ = 90° + 반 칸.
 */
const RISER0 = -(Math.PI / 2 + Math.PI / BN);
/** 돌판 톱니의 처음 각도: 세로축 톱니와 이가 맞는 자리 가운데 인형이 앞을 비스듬히 보는 것 */
const TABLE0 = ((): number => {
  const a = meshAngle([0, -ZV], TN, RISER0, [0, 0], TN);
  const b = meshAngle([0, -ZV], TN, RISER0, [0, 0], TN) - meshAngle([0, -ZV], TN, 0, [0, 0], TN);
  const p = TAU / TN;
  // spin = b + TABLE0 가 a 와 이 한 칸의 배수만큼 다르고 −0.55 에 가깝게
  return a - b + Math.round((-0.55 - a) / p) * p;
})();

// ═════════════ 링크 날개 ═════════════

const LU = 0.03;
const A: V2 = [0.07, 0.29];
const D: V2 = [A[0], A[1] + GROUND * LU];
const ZR = 0.098;
const ZC = 0.114;
const ZB = 0.13;
/** 왼쪽 어깨 톱니에 미리 준 각도(오른쪽 톱니의 이가 이쪽 골에 들어가게) */
const HALF14 = Math.PI / 14;
/** 주동절 처음 각도(9칸짜리도 이어지는 자리) */
export const BAR_START = 0.55;

export class WingBoard {
  readonly group = new THREE.Group();
  private cranks: THREE.Mesh[];
  private handle: THREE.Mesh;
  private coupler: THREE.Mesh;
  private rocker: THREE.Mesh;
  private wingR: THREE.Mesh;
  private wingL: THREE.Mesh;
  private bar = 0;
  private mid = swing(5).mid;
  psi = 0;
  constructor(c: Ctx) {
    const mk = maker(c.M.vc);
    const g = this.group;
    const mod = 0.0108;
    const gx = [D[0], D[0] - 14 * mod];
    mk(g, join([
      paint(box(0.62, 0.03, 0.4, 0, 0.015, 0), COL.woodDark),
      paint(box(0.22, D[1] + 0.02, 0.03, D[0] - 7 * mod, 0.03 + (D[1] - 0.01) / 2, -0.095), COL.wood),
      ...[-1, 1].map((s) => paint(box(0.03, 0.24, 0.03, D[0] - 7 * mod + s * 0.16, 0.13, -0.095).rotateZ(0), COL.woodDark)),
      paint(box(0.36, 0.03, 0.03, D[0] - 7 * mod, 0.24, -0.095), COL.woodDark),
      // 고정 링크: 두 축 사이를 잇는 표시 막대(판 앞면)
      paint(linkG(GROUND * LU, 0.03, 0.006, 0.0105).rotateZ(Math.PI / 2).translate(A[0], A[1], -0.074), COL.dark),
      ...[A, [gx[0]!, D[1]], [gx[1]!, D[1]]].map(([x, y]) => paint(ringG(0.0102, 0.022, 0.012, -0.066).translate(x!, y!, 0), COL.gold)),
      // 새 몸 · 고개 · 꼬리 깃
      paint(new THREE.SphereGeometry(0.08, 28, 18).scale(0.82, 1.15, 0.72).translate(D[0] - 7 * mod, D[1] - 0.012, 0.006), COL.blue),
      paint(new THREE.SphereGeometry(0.06, 24, 14).scale(0.8, 1.05, 0.4).translate(D[0] - 7 * mod, D[1] - 0.035, 0.044), COL.cream),
      paint(ball(0.05, D[0] - 7 * mod, D[1] + 0.112, 0.018, 24), COL.blue),
      ...[-1, 1].map((s) => paint(ball(0.0075, D[0] - 7 * mod + s * 0.02, D[1] + 0.124, 0.062, 10), COL.black)),
      paint(new THREE.ConeGeometry(0.013, 0.04, 14).rotateX(Math.PI / 2).translate(D[0] - 7 * mod, D[1] + 0.105, 0.082), COL.gold),
      ...[-1, 0, 1].map((k) => paint(box(0.028, 0.11, 0.008, 0, -0.055, 0).rotateZ(k * 0.3).translate(D[0] - 7 * mod, D[1] - 0.085, -0.03), k ? COL.teal : COL.blue))
    ]));
    this.cranks = BARS.map((b) => mk(g, join([paint(linkG(b * LU, 0.03, 0.012), COL.red), paint(cylZ(0.0118, 0.05, b * LU, 0, -0.012, 16), COL.steel), paint(cylZ(0.017, 0.006, b * LU, 0, 0.009, 18), COL.dark), paint(cylZ(0.0118, 0.26, 0, 0, -0.055, 18), COL.steel)]), A[0], A[1], ZB));
    this.handle = mk(g, handleG(0.075, 0.95), A[0], A[1], ZB + 0.055);
    this.coupler = mk(g, paint(linkG(COUPLER * LU, 0.028, 0.012), COL.gold), 0, 0, ZC);
    // 종동절(링크)과 오른쪽 어깨 축·톱니·날개는 한 축에 박혀 함께 흔들린다
    this.rocker = mk(g, join([paint(linkG(ROCKER * LU, 0.03, 0.012), COL.teal).translate(0, 0, ZR), paint(cylZ(0.0118, 0.05, ROCKER * LU, 0, ZR + 0.012, 16), COL.steel), paint(cylZ(0.017, 0.006, ROCKER * LU, 0, ZC + 0.01, 18), COL.dark), paint(cylZ(0.01, 0.19, 0, 0, 0.022, 18), COL.steel)]), D[0], D[1], 0);
    const wing = (color: number): THREE.BufferGeometry => {
      const out: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 6; i++) {
        const L = 0.36 - i * 0.045;
        out.push(paint(new THREE.SphereGeometry(1, 18, 10).scale(L / 2, 0.028, 0.006).translate(L / 2, 0, 0).rotateZ(-i * 0.16).translate(0.0, -0.004 * i, -i * 0.0022), i % 2 ? COL.teal : color));
      }
      return join(out);
    };
    this.wingR = mk(g, join([wing(COL.blue).translate(0, 0, -0.024), gearG(14, mod, 0.012, { color: COL.gold, hub: 0.014, windows: 0 }).translate(0, 0, -0.048)]), D[0], D[1], 0);
    this.wingL = mk(g, join([wing(COL.blue).rotateY(Math.PI).translate(0, 0, -0.036), gearG(14, mod, 0.012, { color: COL.gold, hub: 0.014, windows: 0 }).rotateZ(HALF14).translate(0, 0, -0.048), paint(cylZ(0.01, 0.07, 0, 0, -0.035, 16), COL.steel)]), gx[1]!, D[1], 0);
    this.apply(1);
  }
  apply(bar: number): void {
    this.bar = bar;
    this.cranks.forEach((m, i) => (m.visible = i === bar));
    this.pose(0);
  }
  /** 손잡이를 hand 만큼 돌린 자리. 이을 수 없으면 false(그대로 멈춤) */
  pose(hand: number): boolean {
    const c = BARS[this.bar]!;
    const th = BAR_START + hand;
    const p = four(c, th);
    if (!p) return false;
    this.cranks[this.bar]!.rotation.z = th;
    this.handle.rotation.z = th;
    const B: V2 = [A[0] + p.B[0] * LU, A[1] + p.B[1] * LU];
    const C: V2 = [A[0] + p.C[0] * LU, A[1] + p.C[1] * LU];
    this.coupler.position.set(B[0], B[1], ZC);
    this.coupler.rotation.z = Math.atan2(C[1] - B[1], C[0] - B[0]);
    this.rocker.rotation.z = this.psi = p.psi;
    const w = p.psi - this.mid + 0.08;
    this.wingR.rotation.z = w;
    // 같은 크기 톱니 한 쌍이라 왼쪽 날개는 거울처럼 반대로 돈다
    this.wingL.rotation.z = -w;
    return true;
  }
  /** 이 주동절로 손잡이가 막히기까지 도는 각도 */
  jamAt(dir: number): number {
    const c = BARS[this.bar]!;
    for (let a = 0; a < TAU; a += 0.002) if (!four(c, BAR_START + dir * a)) return Math.max(0, a - 0.002);
    return Infinity;
  }
  report(): Record<string, unknown> {
    const c = BARS[this.bar]!;
    const a = this.cranks[this.bar]!.rotation.z;
    const B: V2 = [A[0] + c * LU * Math.cos(a), A[1] + c * LU * Math.sin(a)];
    const r = this.rocker.rotation.z;
    const C: V2 = [D[0] + ROCKER * LU * Math.cos(r), D[1] + ROCKER * LU * Math.sin(r)];
    const k = this.coupler;
    const e = [k.position.x + COUPLER * LU * Math.cos(k.rotation.z) - C[0], k.position.y + COUPLER * LU * Math.sin(k.rotation.z) - C[1], k.position.x - B[0], k.position.y - B[1]];
    return { 주동절: a, 종동절: r, 오른날개: this.wingR.rotation.z, 왼날개: this.wingL.rotation.z, 연결길이: Math.hypot(C[0] - B[0], C[1] - B[1]) / LU, 맞물림: meshErr([1, 0], 14, this.wingR.rotation.z, [0, 0], 14, this.wingL.rotation.z + HALF14), err: Math.max(...e.map(Math.abs)) };
  }
}

// ═════════════ 전용 방 ═════════════

export class LabScene {
  readonly group = new THREE.Group();
  readonly box: CamBox;
  readonly wing: WingBoard;
  private tags: Record<string, THREE.Mesh> = {};
  private set: Setup | null = null;

  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'auto:labScene';
    // 뒷막(주름 진 청록 천)과 바닥
    const cloth = canvasTex(512, 64, (q) => {
      for (let x = 0; x < 512; x++) {
        const k = 0.5 + 0.5 * Math.sin((x / 512) * TAU * 6);
        q.fillStyle = `rgb(${24 + 26 * k},${92 + 50 * k},${86 + 46 * k})`;
        q.fillRect(x, 0, 1, 64);
      }
    });
    cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
    const wood = canvasTex(512, 512, (q) => {
      q.fillStyle = '#8c6a48';
      q.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 4; i++) {
        q.fillStyle = ['#93714d', '#876444', '#8f6d4a', '#846142'][i]!;
        q.fillRect(i * 128 + 2, 0, 124, 512);
      }
    });
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    const tint = c.bright ? 0xffffff : 0x9a9a94;
    const cm = new THREE.MeshStandardMaterial({ map: cloth, color: tint, roughness: 0.95 });
    const fm = new THREE.MeshStandardMaterial({ map: wood, color: tint, roughness: 0.85 });
    const plane = (m: THREE.Material, w: number, h: number, u: number, x: number, y: number, z: number, rx: number, ry: number): void => {
      const geo = new THREE.PlaneGeometry(w, h);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * w) / u, (uv.getY(k) * h) / u);
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, 0);
      o.receiveShadow = true;
      g.add(o);
    };
    plane(cm, 16, 7, 2.4, 0, 3.5, -2.2, 0, 0);
    plane(cm, 14, 7, 2.4, -8, 3.5, 4.8, 0, Math.PI / 2);
    plane(cm, 14, 7, 2.4, 8, 3.5, 4.8, 0, -Math.PI / 2);
    plane(fm, 16, 14, 1.6, 0, 0, 4.8, -Math.PI / 2, 0);
    g.add(new THREE.HemisphereLight(0xfff6e8, 0x5a6a60, c.bright ? 2.6 : 1.6));
    const key = new THREE.SpotLight(0xfff2de, c.bright ? 170 : 125, 0, 0.7, 0.6, 2);
    key.position.set(-1.4, 4.2, 3.8);
    key.target.position.set(0, 1.1, 0);
    if (c.kit.quality === 'high') {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
    }
    g.add(key, key.target);
    const mk = maker(c.M.vc);
    mk(g, deskGeo(1.7));
    this.box = new CamBox(c);
    this.wing = new WingBoard(c);
    this.box.group.position.y = this.wing.group.position.y = BT;
    g.add(this.box.group, this.wing.group);
    for (const [k, t] of Object.entries(X.labels)) {
      const m = tagSheet([{ text: t, pos: [0, 0, 0], color: D_COLOR }], 0.03);
      m.visible = false;
      g.add(m);
      this.tags[k] = m;
    }
  }
  apply(s: Setup): void {
    this.set = { ...s };
    const link = s.task === 3;
    this.box.group.visible = !link;
    this.wing.group.visible = link;
    if (link) this.wing.apply(s.bar);
    else this.box.apply(s);
    this.label(s);
  }
  private label(s: Setup): void {
    for (const t of Object.values(this.tags)) t.visible = false;
    const put = (k: string, x: number, y: number, z: number): void => {
      const t = this.tags[k]!;
      t.visible = true;
      t.position.set(x, BT + y, z);
    };
    if (s.task === 3) {
      put('handle', A[0], A[1] - 0.19, 0.2);
      put('l1', D[0] - 0.33, A[1] + 0.06, 0.0);
      put('l2', A[0] - 0.24, A[1] - 0.08, 0.17);
      put('l3', A[0] + 0.32, A[1] + 0.02, 0.17);
      put('l4', D[0] + 0.3, D[1] - 0.09, 0.17);
      put('wing', D[0] - 0.42, D[1] + 0.27, 0.02);
      return;
    }
    const g1 = s.gear === 1;
    put('handle', (g1 ? GX : 0) + 0.0, 0.07, 0.29);
    put('cam', 0.19, Y - 0.03, 0.05);
    if (g1) put('follower', 0.16, Y + 0.09, 0.05);
    else put('follower', -0.13, Y + 0.13, 0.05);
    if (!s.guide) put('guide', 0.13, TOP + 0.02, 0.15);
    put('doll', 0.17, TOP + 0.33, 0.05);
    if (g1) {
      put('g24', GX + 0.05, Y + 0.13, 0.05);
      put('g12', 0.12, Y - 0.1, 0.02);
    } else put('shaft', -0.12, Y + 0.0, 0.17);
    if (s.gear === 2) put('bevel', 0.23, Y + 0.09, -0.08);
  }
  report(): Record<string, unknown> {
    return this.set?.task === 3 ? this.wing.report() : this.box.report();
  }
}

/** 작업대(윗면 y = BT) */
export function deskGeo(w: number): THREE.BufferGeometry {
  return join([
    paint(box(w, 0.05, 0.8, 0, BT - 0.025, 0), COL.wood),
    paint(box(w - 0.12, 0.09, 0.66, 0, BT - 0.095, 0), COL.woodDark),
    ...[-1, 1].flatMap((a) => [-1, 1].map((b) => paint(box(0.07, BT - 0.05, 0.07, a * (w / 2 - 0.09), (BT - 0.05) / 2, b * 0.31), COL.woodDark))),
    paint(cylX(0.02, w - 0.2, 0, 0.2, -0.31, 12), COL.woodDark)
  ]);
}
