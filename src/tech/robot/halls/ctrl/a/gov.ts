// 쇠공 조속기 모형(조속기 전시대와 퀴즈 받침이 함께 쓴다) — 증기 관 → 나비 밸브 → 원통과 피스톤 → 크랭크 → 가로축과 큰 바퀴 → 베벨 기어 한 쌍 → 세로축 → 쇠공 → 미끄럼 고리 → 지레 → 이음 막대 → 나비 밸브.
// 자리는 모두 길이가 변하지 않는 막대로 이어 셈한다: 빠르기 → 벌어진 각도(한 방향으로만 커짐) → 고리 높이 → 지레 각도 → 두 원의 만나는 점(이음 막대 길이) → 밸브 각도.
// 좌표: x 오른쪽, y 위, z 앞. 가로축은 x 방향, 세로축은 y 방향. 바닥판 아랫면이 y = 0.

import * as THREE from 'three';
import { type Ctx, clamp, clamp01 } from '../common';
import { COL, RAD, TAU, ball, bevelG, box, cylX, cylY, cylZ, join, lathe, linkG, paint, ringG, rodG, type V2 } from '../mech';

/** 가로축 높이 · 세로축 x · 팔이 매달린 높이 · 팔 핀 비낌 */
const AY = 0.3;
const SX = 0.28;
const YT = 0.98;
const PE = 0.026;
const ARM = 0.34;
const HALF_ARM = 0.2;
/** 고리 핀에서 지레 홈까지 */
const GR = 0.07;
/** 지레 받침점과 오른팔 */
const P: V2 = [-0.3, 0.605];
const LV = 0.58;
/** 밸브 축 자리와 이음 막대 길이 · 왼쪽(거꾸로)·오른쪽(알맞게) 팔 */
const V: V2 = [-0.712, 0.74];
const LR = 0.135;
const SIDE = { 1: { arm: 0.345, r: 0.074 }, [-1]: { arm: 0.505, r: 0.127 } } as Record<number, { arm: number; r: number }>;
const EX = -0.42;
const CR = 0.055;
const ROD = 0.2;
const ZL = 0.1;
const BR = 0.055;
const BN = 14;
const PIPE0 = -1.12;
/** 이음: 1 알맞게 · 0 떼어 둠 · −1 거꾸로 */
export type Link = 1 | 0 | -1;

/** 빠르기(35~85) → 팔이 벌어진 각도 */
export function spread(w: number): number {
  return Math.acos(clamp(0.951 - 0.377 * ((w * w - 1225) / 6000), 0.574, 0.951));
}
/** 두 원이 만나는 점 가운데 sg 쪽 */
function meet(e: V2, r: number, sg: number): V2 {
  const dx = V[0] - e[0];
  const dy = V[1] - e[1];
  const d = Math.hypot(dx, dy);
  const a = (LR * LR - r * r + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, LR * LR - a * a));
  const m: V2 = [e[0] + (a * dx) / d, e[1] + (a * dy) / d];
  const c: V2[] = [
    [m[0] - (h * dy) / d, m[1] + (h * dx) / d],
    [m[0] + (h * dy) / d, m[1] - (h * dx) / d]
  ];
  return c.sort((p, q) => sg * (q[0] - p[0]))[0]!;
}
interface Train {
  tilt: number;
  end: V2;
  pin: V2;
  /** 밸브 팔이 돈 각도 */
  rho: number;
}
function train(a: number, side: 1 | -1): Train {
  const y = YT - 2 * HALF_ARM * Math.cos(a) - GR;
  const tilt = Math.asin((y - P[1]) / LV);
  const s = SIDE[side]!;
  const end: V2 = [P[0] - s.arm * Math.cos(tilt), P[1] - s.arm * Math.sin(tilt)];
  const pin = meet(end, s.r, side);
  return { tilt, end, pin, rho: side > 0 ? Math.atan2(pin[1] - V[1], pin[0] - V[0]) : Math.atan2(V[1] - pin[1], V[0] - pin[0]) };
}
/** 빠르기 60 에서 밸브가 관과 이루는 각도(0 = 활짝 열림) */
const D60 = 37 * RAD;
const OFFSET = { 1: -D60 - train(spread(60), 1).rho, [-1]: -D60 - train(spread(60), -1).rho } as Record<number, number>;

/** 밸브 판 각도(관과 이루는 각, 앞에서 볼 때 반시계 +) */
function plate(a: number, link: Link): number {
  return link ? train(a, link).rho + OFFSET[link]! : -D60;
}
export const opening = (ang: number): number => clamp01(1 - Math.sin(Math.min(Math.PI / 2, Math.abs(ang))));
/** 짐이 「보통」일 때 빠르기 60 에서 힘이 맞는 짐 */
const LOAD0 = 100 * opening(D60) - 15;
export const LOADS = [LOAD0 - 18, LOAD0, LOAD0 + 15];

/** 기관의 셈: 증기가 미는 힘(밸브 열림) − 짐 − 쓸림 → 빠르기, 쇠공은 조금 늦게 따라온다 */
export class GovSim {
  w = 60;
  /** 쇠공이 느끼는 빠르기 */
  b = 60;
  load = 1;
  link: Link = 1;
  step(dt: number): void {
    this.b += (this.w - this.b) * (1 - Math.exp(-dt / 0.3));
    this.w = clamp(this.w + 0.25 * (100 * this.open() - LOADS[this.load]! - 0.25 * this.w) * dt, 0, 100);
  }
  open(): number {
    return opening(plate(spread(this.b), this.link));
  }
}

const STEAM = 30;

export class GovModel {
  readonly group = new THREE.Group();
  /** 가로축과 함께 도는 묶음(로컬 z = 세상 x) */
  private eng = new THREE.Group();
  private main: THREE.Mesh;
  private con: THREE.Mesh;
  private piston: THREE.Mesh;
  private spin = new THREE.Group();
  private arms: THREE.Mesh[] = [];
  private links: THREE.Mesh[] = [];
  private collar: THREE.Mesh;
  private lever: THREE.Mesh;
  private rod: THREE.Mesh;
  private valve: THREE.Mesh;
  private weights: THREE.Mesh;
  private weights2: THREE.Mesh;
  private steam: THREE.InstancedMesh;
  private s: number[] = [];
  private th = 0;
  private a = spread(60);
  private link: Link = 1;

  constructor(c: Ctx) {
    const g = this.group;
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0): THREE.Mesh => {
      const m = new THREE.Mesh(geo, c.M.vc);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    // ── 움직이지 않는 틀 ──
    const st: THREE.BufferGeometry[] = [paint(box(1.86, 0.03, 0.62, -0.22, 0.015, 0.06), COL.navy)];
    const post = (x: number, y0: number, y1: number, z: number, w = 0.035, col = COL.dark): void => void st.push(paint(box(w, y1 - y0, w, x, (y0 + y1) / 2, z), col));
    // 가로축 받침 둘
    for (const x of [-0.31, 0.09]) st.push(paint(box(0.03, AY - 0.05, 0.05, x, 0.03 + (AY - 0.05) / 2, 0), COL.dark), paint(ringG(0.0145, 0.032, 0.034).rotateY(Math.PI / 2).translate(x, AY, 0), COL.brass));
    // 세로축: 아래 받침컵과 위 고리, 뒤 기둥
    st.push(paint(cylY(0.03, 0.05, SX, 0.055, 0, 20), COL.brass));
    post(SX, 0.03, 0.46, -0.13);
    st.push(paint(box(0.03, 0.026, 0.11, SX, 0.447, -0.075), COL.dark), paint(ringG(0.0115, 0.026, 0.026).rotateX(Math.PI / 2).translate(SX, 0.447, 0), COL.brass));
    // 원통과 그 기둥(앞쪽 반을 터서 피스톤이 보인다)
    post(EX, 0.03, 0.83, -0.115, 0.05);
    st.push(paint(new THREE.CylinderGeometry(0.066, 0.066, 0.23, 28, 1, true, Math.PI * 0.42, Math.PI * 1.16).rotateY(0).translate(EX, 0.7, 0), COL.steel));
    st.push(paint(new THREE.CylinderGeometry(0.058, 0.058, 0.23, 28, 1, true, Math.PI * 0.42, Math.PI * 1.16).scale(-1, 1, 1).translate(EX, 0.7, 0), 0x8e979f));
    st.push(paint(cylY(0.07, 0.016, EX, 0.823, 0, 28), COL.brass), paint(ringG(0.0105, 0.07, 0.016).rotateX(Math.PI / 2).translate(EX, 0.577, 0), COL.brass));
    st.push(paint(box(0.05, 0.03, 0.06, EX, 0.7, -0.09), COL.dark));
    // 지레 받침점 기둥(지레 앞)과 핀
    post(P[0], 0.03, P[1] + 0.02, ZL + 0.036, 0.026);
    st.push(paint(cylZ(0.0095, 0.06, P[0], P[1], ZL + 0.012, 16), COL.steel), paint(cylZ(0.016, 0.008, P[0], P[1], ZL + 0.053, 16), COL.brass));
    // 증기 관 받침과 마구리 고리, 밸브 축받이
    for (const x of [-1.02]) {
      post(x, 0.03, V[1] - 0.05, 0, 0.04);
      st.push(paint(box(0.05, 0.02, 0.11, x, V[1] - 0.056, 0), COL.dark));
    }
    for (const x of [PIPE0, V[0] - 0.09, V[0] + 0.09, EX - 0.078]) st.push(paint(ringG(0.049, 0.064, 0.02).rotateY(Math.PI / 2).translate(x, V[1], 0), COL.copper));
    st.push(paint(ringG(0.0065, 0.014, 0.02).translate(V[0], V[1], 0.06), COL.brass));
    // 짐: 큰 바퀴 앞면을 누르는 제동 나무와 팔걸이
    const BX = -0.11;
    post(BX - 0.05, 0.03, 0.47, 0.285, 0.026);
    st.push(paint(cylX(0.009, 0.1, BX - 0.02, 0.46, 0.285, 14), COL.steel));
    st.push(paint(box(0.024, 0.19, 0.02, BX, 0.375, 0.272), COL.woodDark), paint(box(0.046, 0.07, 0.034, BX, 0.3, 0.2395), COL.wood), paint(box(0.024, 0.018, 0.17, BX, 0.462, 0.345), COL.woodDark), paint(cylY(0.05, 0.008, BX, 0.474, 0.4, 24), COL.dark));
    add(g, join(st));
    const disk = (k: number): THREE.BufferGeometry => paint(cylY(0.042, 0.03, BX, 0.4935 + k * 0.032, 0.4, 24), k % 2 ? COL.orange : COL.red);
    this.weights = add(g, join([disk(1), paint(cylY(0.008, 0.005, BX, 0.543, 0.4, 10), COL.dark)]));
    this.weights2 = add(g, disk(2));
    add(g, disk(0));
    // 유리 증기 관(앞이 보이게)
    const pl = EX - 0.075 - PIPE0;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, pl, 24, 1, true).rotateZ(Math.PI / 2).translate(PIPE0 + pl / 2, V[1], 0), c.M.glass);
    g.add(pipe);

    // ── 가로축 덩어리(축 z = 세상 x) ──
    this.eng.position.set(0, AY, 0);
    this.eng.rotation.y = Math.PI / 2;
    g.add(this.eng);
    const x0 = EX + 0.018;
    const x1 = SX - BR + 0.004;
    const m: THREE.BufferGeometry[] = [paint(cylZ(0.0135, x1 - x0, 0, 0, (x0 + x1) / 2, 20), COL.steel)];
    m.push(paint(ringG(0.178, 0.22, 0.045, BX), COL.red), paint(cylZ(0.036, 0.05, 0, 0, BX, 24), COL.dark));
    for (let i = 0; i < 6; i++) m.push(paint(box(0.16, 0.022, 0.016, 0.105, 0, BX).rotateZ((i / 6) * TAU), i ? COL.navy : COL.gold));
    // 크랭크 팔과 핀
    m.push(paint(linkG(CR, 0.036, 0.014, 0.002).translate(0, 0, x0), COL.dark), paint(cylZ(0.009, 0.036, CR, 0, x0 - 0.018, 16), COL.steel));
    m.push(bevelG(BN, BR, 0.026, 0.0135, COL.brass, COL.red).translate(0, 0, SX - BR));
    this.main = add(this.eng, join(m));
    this.con = add(this.eng, paint(linkG(ROD, 0.026, 0.01, 0.0092), COL.blue), 0, 0, EX);
    // 피스톤: 아래 핀(원점)에서 막대 .16 위
    this.piston = add(g, join([paint(cylX(0.009, 0.034, 0.004, 0, 0, 14), COL.steel), paint(cylY(0.01, 0.17, 0, 0.09, 0, 14), COL.steel), paint(cylY(0.0565, 0.035, 0, 0.19, 0, 28), COL.dark), paint(cylY(0.0568, 0.006, 0, 0.19, 0, 28), COL.brass)]), EX, 0, 0);

    // ── 세로축 덩어리 ──
    this.spin.position.set(SX, 0, 0);
    g.add(this.spin);
    add(this.spin, join([
      paint(cylY(0.0105, YT + 0.03 - 0.045, 0, (YT + 0.03 + 0.045) / 2, 0, 18), COL.steel),
      bevelG(BN, BR, 0.026, 0.0105, COL.teal, COL.red).rotateX(Math.PI / 2).translate(0, AY + BR, 0),
      paint(box(PE * 2 + 0.024, 0.03, 0.014, 0, YT, 0), COL.brass),
      paint(ball(0.02, 0, YT + 0.04, 0, 18), COL.brass),
      ...[-1, 1].map((s) => paint(cylZ(0.0065, 0.04, s * PE, YT, 0, 12), COL.dark))
    ]));
    for (const s of [0, 1]) {
      const h = new THREE.Group();
      h.rotation.y = s * Math.PI;
      this.spin.add(h);
      this.arms.push(add(h, join([paint(rodG([0, 0, 0], [0, -ARM, 0], 0.0075, 12), COL.steel), paint(ball(0.052, 0, -ARM, 0, 26), COL.dark), paint(cylZ(0.0065, 0.034, 0, -HALF_ARM, 0.006, 12), COL.brass)]), PE, YT, 0));
      this.links.push(add(h, paint(linkG(HALF_ARM, 0.016, 0.006, 0.0066).rotateZ(-Math.PI / 2), COL.blue), 0, 0, 0.0135));
    }
    // 미끄럼 고리: 핀 높이가 원점
    this.collar = add(this.spin, join([
      paint(lathe([[0.0112, -0.1], [0.036, -0.1], [0.036, -0.082], [0.024, -0.08], [0.024, -0.06], [0.036, -0.058], [0.036, -0.04], [0.018, -0.036], [0.018, 0.012], [0.0112, 0.012], [0.0112, -0.1]], 28), COL.brass),
      ...[-1, 1].map((s) => paint(cylZ(0.0065, 0.04, s * PE, 0, 0, 12), COL.dark)),
      paint(box(PE * 2 + 0.01, 0.016, 0.012, 0, 0, 0), COL.brass)
    ]));

    // ── 지레(원점 = 받침점): 오른쪽 끝에 고리 홈을 감싸는 갈래 ──
    const ol = SIDE[-1]!.arm;
    this.lever = add(g, join([
      paint(box(LV + ol - 0.03, 0.022, 0.012, (LV - 0.03 - ol) / 2, 0, 0), COL.orange),
      paint(cylZ(0.02, 0.016, 0, 0, 0, 20), COL.orange),
      ...[SIDE[1]!.arm, ol].map((x) => paint(cylZ(0.013, 0.014, -x, 0, 0, 16), COL.brass)),
      paint(box(0.014, 0.014, 0.07, LV - 0.036, 0, -0.035), COL.orange),
      paint(ringG(0.0265, 0.04, 0.013).rotateX(Math.PI / 2).translate(LV, 0, -ZL), COL.orange)
    ]), P[0], P[1], ZL);
    // 이음 막대(아래 핀이 원점, +x 로 길이 LR)
    this.rod = add(g, join([paint(linkG(LR, 0.022, 0.007, 0.006), COL.blue), ...[0, LR].map((x) => paint(cylZ(0.0065, 0.034, x, 0, -0.004, 12), COL.steel))]), 0, 0, ZL + 0.012);
    // 나비 밸브: 관 속 판 + 축 + 양쪽 팔(원점 = 밸브 축)
    this.valve = add(g, join([
      paint(cylY(0.046, 0.005, 0, 0, 0, 26).scale(1, 1, 1), COL.red),
      paint(cylZ(0.006, 0.17, 0, 0, 0.035, 14), COL.steel),
      paint(cylZ(0.014, 0.01, 0, 0, ZL, 16), COL.dark)
    ]), V[0], V[1], 0);
    this.crank = add(g, join([paint(linkG(SIDE[1]!.r, 0.02, 0.007, 0.0064).translate(0, 0, 0), COL.gold), paint(linkG(SIDE[-1]!.r, 0.02, 0.007, 0.0064).rotateZ(Math.PI), COL.gold)]), V[0], V[1], ZL);

    // ── 증기 점 ──
    this.steam = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0085, 10, 8), new THREE.MeshBasicMaterial({ color: c.bright ? 0x6f9fd6 : 0xbfe0ff, transparent: true, opacity: 0.9, depthWrite: false }), STEAM);
    this.steam.frustumCulled = false;
    g.add(this.steam);
    for (let i = 0; i < STEAM; i++) this.s.push(i / STEAM);
    this.pose(60);
  }
  private crank: THREE.Mesh;

  setLink(l: Link): void {
    this.link = l;
  }
  setLoad(n: number): void {
    this.weights.visible = n > 0;
    this.weights2.visible = n > 1;
  }
  /** 쇠공이 느끼는 빠르기로 짜임의 자리를 정한다 */
  pose(b: number): void {
    const a = (this.a = spread(b));
    for (const m of this.arms) m.rotation.z = a;
    for (const m of this.links) {
      m.position.x = PE + HALF_ARM * Math.sin(a);
      m.position.y = YT - HALF_ARM * Math.cos(a);
      m.rotation.z = -a;
    }
    this.collar.position.y = YT - 2 * HALF_ARM * Math.cos(a);
    const t = train(a, this.link || 1);
    this.lever.rotation.z = t.tilt;
    // 떼어 두면 막대는 지레 핀에 매달려 아래로 늘어진다(밸브 팔에는 닿지 않는다)
    this.rod.position.set(t.end[0], t.end[1], this.rod.position.z);
    this.rod.rotation.z = this.link ? Math.atan2(t.pin[1] - t.end[1], t.pin[0] - t.end[0]) : -Math.PI / 2;
    // 밸브 팔은 고른 이음 쪽에 맞춰 축에 끼운다(판 각도는 plate 로)
    this.valve.rotation.z = plate(a, this.link);
    this.crank.rotation.z = this.link ? t.rho : train(spread(60), 1).rho;
  }
  turn(dt: number, w: number): void {
    this.th = (this.th + w * 0.09 * dt) % (TAU * 100);
    const th = this.th;
    this.main.rotation.z = th;
    // 베벨 기어: 맞닿는 자리에서 한쪽은 이, 한쪽은 골
    this.spin.rotation.y = th + Math.PI / 2 - Math.PI / BN;
    const px = CR * Math.cos(th);
    const py = CR * Math.sin(th);
    const yc = py + Math.sqrt(ROD * ROD - px * px);
    this.con.position.set(px, py, EX - 0.014);
    this.con.rotation.z = Math.atan2(yc - py, -px);
    this.piston.position.y = AY + yc;
    // 증기: 관 → 밸브 → 원통. 밸브가 좁으면 적게, 천천히
    const u = opening(this.valve.rotation.z);
    const L = EX - 0.07 - PIPE0;
    const kv = (V[0] - PIPE0) / L;
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < STEAM; i++) {
      let s = this.s[i]! + (dt * (0.05 + 0.5 * u) * (w > 1 || u > 0.05 ? 1 : 0.2)) / 1;
      if (s > 1) s -= 1;
      this.s[i] = s;
      const past = s > kv;
      // 밸브를 지난 쪽은 열린 만큼만 점이 남는다
      const on = !past || (i * 7) % STEAM < u * 1.5 * STEAM;
      const near = Math.max(0, 1 - Math.abs(s - kv) / 0.09);
      const r = 0.032 * (((i * 13) % 11) / 5.5 - 1);
      const y = V[1] + (near > 0 ? Math.sign(r || 1) * Math.max(Math.abs(r), 0.034 * near) : r);
      const k = on ? 1 : 0.0001;
      m4.makeScale(k, k, k).setPosition(PIPE0 + 0.01 + s * (L - 0.02), y, 0.02 * (((i * 5) % 7) / 3 - 1));
      this.steam.setMatrixAt(i, m4);
    }
    this.steam.instanceMatrix.needsUpdate = true;
  }
  report(): Record<string, unknown> {
    const l = this.link;
    const e = this.lever.rotation.z;
    const s = SIDE[l || 1]!;
    const end: V2 = [P[0] - s.arm * Math.cos(e), P[1] - s.arm * Math.sin(e)];
    const r = this.rod.rotation.z;
    const top: V2 = [this.rod.position.x + LR * Math.cos(r), this.rod.position.y + LR * Math.sin(r)];
    const q = this.crank.rotation.z + (l < 0 ? Math.PI : 0);
    const pin: V2 = [V[0] + s.r * Math.cos(q), V[1] + s.r * Math.sin(q)];
    const err = l ? [Math.hypot(top[0] - pin[0], top[1] - pin[1]), Math.hypot(this.rod.position.x - end[0], this.rod.position.y - end[1])] : [0];
    // 이음 고리: 링크 아래 끝과 고리 핀
    const lk = this.links[0]!;
    const lx = lk.position.x + HALF_ARM * Math.sin(lk.rotation.z);
    const ly = lk.position.y - HALF_ARM * Math.cos(lk.rotation.z);
    err.push(Math.hypot(lx - PE, ly - this.collar.position.y), Math.abs(P[1] + LV * Math.sin(e) - (this.collar.position.y - GR)));
    // 연결봉과 피스톤 핀
    const c = this.con;
    err.push(Math.hypot(c.position.x + ROD * Math.cos(c.rotation.z), AY + c.position.y + ROD * Math.sin(c.rotation.z) - this.piston.position.y));
    const p = TAU / BN;
    const bev = (Math.PI / 2 - this.main.rotation.z) / p + (Math.PI + this.spin.rotation.y) / p - 0.5;
    return { 벌어짐: this.a / RAD, 고리: this.collar.position.y, 밸브각: this.valve.rotation.z / RAD, 열림: opening(this.valve.rotation.z), 베벨: Math.abs(bev - Math.round(bev)), err, low: AY - 0.22 };
  }
  /** 빠르기를 35 에서 85 까지 올리며 짜임을 읽는다(검증용) */
  sweep(link: Link): { w: number; a: number; y: number; u: number; err: number }[] {
    const l0 = this.link;
    this.setLink(link);
    const out = [];
    for (let w = 35; w <= 85; w += 2.5) {
      this.pose(w);
      this.turn(0, w);
      const r = this.report();
      out.push({ w, a: r.벌어짐 as number, y: r.고리 as number, u: r.열림 as number, err: Math.max(...(r.err as number[])) });
    }
    this.setLink(l0);
    return out;
  }
}
