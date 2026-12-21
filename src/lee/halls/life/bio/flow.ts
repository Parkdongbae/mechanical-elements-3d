// life-bio-flow — 바이오 의약품을 만드는 길을 끝까지: 작은 병 → 작은 배양 통 → 중간 배양 통 → 큰 배양 통(잘라 낸 단면)
// → 세포 걸러 내기 → 정제 1~5(붙잡기 기둥 · 산성 통 · 중간 정제 기둥 · 바이러스 거르개 · 농축 장치) → 완성(병에 담기).
// 길은 북쪽 벽을 따라 동쪽으로 가다가 동쪽 벽을 따라 남쪽으로 꺾인다. 기계 사이는 투명한 관으로 잇고, 관 속을 빛 점이 흐른다.
// 「확대해 본 액」 유리 원이 단계를 따라 옮겨 가며 세포·약 성분·불순물·바이러스 점이 단계마다 줄어드는 것을 보인다.
// 배양 조건(온도·산소·양분)과 세포 수는 계기판(다시 그리는 판)에. 모형과 시뮬레이션(FlowSim)은 여기, 조작 칸·과제는 flowExp.ts.

import * as THREE from 'three';
import { FlowDots } from '../../../../musk/kit/fx';
import { COOL, lectern, light, type Ctx, type TagItem } from '../common';
import { BIO } from '../data';
import { buildReactor, ReactorAnim, R_OUT, Y_TOP } from './reactor';
import { Board, Path, clamp01, ease, mat, polyCurve, rrect, sbox, scyl, srod, tagSheet2, txt, addStatic } from './util';
import { FlowExp } from './flowExp';

const U = BIO.flowUi;

/** 전시대 자리(가까움 판정) */
export const FLOW_POS: [number, number] = [15.4, -5.6];
/** 기계 자리 */
export const P_BENCH: [number, number] = [8.9, -11.7];
export const P_S1: [number, number] = [8.5, -9.4];
export const P_S2: [number, number] = [10.3, -10.9];
export const P_R: [number, number] = [13.7, -9.9];
export const P_HARV: [number, number] = [17.0, -11.3];
export const P_PUR: [number, number][] = [
  [20.2, -10.9],
  [20.2, -8.9],
  [20.2, -6.9],
  [20.2, -5.0],
  [20.2, -3.1]
];
export const P_FILL: [number, number] = [18.9, -0.9];

/**
 * 확대 원이 머무는 자리(단계 번호 순서): 0 작은 병 · 1 작은 통 · 2 중간 통 · 3 큰 통 · 4 걸러 내기 · 5~9 정제 1~5 · 10 완성.
 * 반지름 0.42 m 원이 기계 이름표를 가리지 않게 이름표보다 높이(또는 옆에) 둔다. 큰 통 자리는 체험 카메라 왼쪽(조작 칸에 안 가리는 쪽).
 */
const STOPS: [number, number, number][] = [
  [P_BENCH[0] + 0.35, 1.95, P_BENCH[1] + 0.55],
  [P_S1[0], 2.2, P_S1[1] + 0.1],
  [P_S2[0] + 0.1, 3.6, P_S2[1] + 0.4],
  [P_R[0] - 2.25, 3.4, P_R[1] + 1.2],
  [P_HARV[0], 3.0, P_HARV[1] + 0.55],
  ...P_PUR.map(([x, z]): [number, number, number] => [x - 0.95, 2.55, z]),
  [P_FILL[0] + 0.6, 2.45, P_FILL[1] + 0.15]
];
export const STOP_N = STOPS.length;
/** 확대 원이 지나가는 길(큰 통에서 걸러 내기로 갈 때 통 앞을 돌아가는 점 둘을 끼움) */
const WAY: [number, number, number][] = [...STOPS.slice(0, 4), [P_R[0], 3.1, P_R[1] + 2.0], [P_R[0] + 2.0, 3.1, P_R[1] + 1.4], ...STOPS.slice(4)];
const STOP_W = STOPS.map((_, i) => (i < 4 ? i : i + 2));
/** 멈춤 자리마다 확대 원 테가 바라보는 쪽(남쪽 0, 정제 줄은 서쪽에서 보므로 반 바퀴의 반) — 옆에서 보면 테가 막대처럼 보이므로 */
const STOP_YAW = STOPS.map((_, i) => (i >= 5 && i <= 9 ? Math.PI / 2 : 0));

/** 긴 관의 앞부분만(a~b, 거리 비율) 따라가는 곡선 — 체험에서 액이 지나간 데까지만 빛 점을 흘린다 */
class ClipCurve extends THREE.Curve<THREE.Vector3> {
  a = 0;
  b = 1;
  /** 건너뛸 토막(g0~g1, a~b 안에 있을 때만) — 큰 통 속을 지나는 토막 */
  g0 = 0;
  g1 = 0;
  constructor(private base: THREE.Curve<THREE.Vector3>) {
    super();
  }
  /** 빛 점이 실제로 지나는 길이 비율 */
  span(): number {
    const gap = this.g0 >= this.a && this.g1 <= this.b ? this.g1 - this.g0 : 0;
    return this.b - this.a - gap;
  }
  override getPoint(t: number, out = new THREE.Vector3()): THREE.Vector3 {
    let u = this.a + this.span() * t;
    if (this.g0 >= this.a && this.g1 <= this.b && u > this.g0) u += this.g1 - this.g0;
    return this.base.getPointAt(Math.min(1, u), out);
  }
}
/** 배양 조건 알맞은 띠(모형 값, 0~100 눈금) */
export const BANDS = { temp: [55, 72], oxy: [45, 70], feed: [40, 68] } as const;
export type VarKey = keyof typeof BANDS;

export interface FlowState {
  temp: number;
  oxy: number;
  feed: number;
  /** 세포 수(0~1, 모형 값) */
  cells: number;
  /** 배양 중인지 */
  growing: boolean;
  /** 0 옮기기 전 · 1 큰 통에 있음 · 2 다 자람 */
  culture: 0 | 1 | 2;
  failed: boolean;
  /** 지난 흐름 단계 수(0 = 아직, 1 = 세포 걸러 내기, 2~6 = 정제 1~5, 7 = 완성) */
  down: number;
  /** 확대 원이 가는 자리(STOPS 번호, 소수 = 가는 중) */
  stop: number;
  /** 체험 중 쉬움 모드(계기판에 띠를 보임) */
  easy: boolean;
  /** 체험 중인지(아니면 저절로 돈다) */
  auto: boolean;
}

export class FlowSim {
  readonly s: FlowState = { temp: 25, oxy: 20, feed: 15, cells: 1, growing: false, culture: 2, failed: false, down: 0, stop: 3, easy: true, auto: true };
  /** 확대 원이 지금 있는 자리(부드럽게 따라감) */
  at = 3;
  private autoT = 0;
  private grownEvt = false;
  private failEvt = false;
  /** 지금 띠 밖인 조건(가장 먼저 걸리는 것) */
  off: { key: VarKey; high: boolean } | null = null;
  popEvents(): { grown: boolean; fail: boolean } {
    const r = { grown: this.grownEvt, fail: this.failEvt };
    this.grownEvt = this.failEvt = false;
    return r;
  }
  inBand(k: VarKey): number {
    const v = this.s[k];
    const [lo, hi] = BANDS[k];
    return v < lo ? -1 : v > hi ? 1 : 0;
  }
  resetAll(): void {
    Object.assign(this.s, { temp: 25, oxy: 20, feed: 15, cells: 0.2, growing: false, culture: 0, failed: false, down: 0, stop: 0 });
    this.at = 0;
    this.off = null;
  }
  step(dt: number): void {
    const s = this.s;
    if (s.auto) this.stepAuto(dt);
    this.off = null;
    for (const k of ['temp', 'oxy', 'feed'] as VarKey[]) {
      const b = this.inBand(k);
      if (b !== 0 && !this.off) this.off = { key: k, high: b > 0 };
    }
    if (s.growing && s.culture === 1 && !s.failed) {
      const outN = (['temp', 'oxy', 'feed'] as VarKey[]).filter((k) => this.inBand(k) !== 0).length;
      if (outN === 0) s.cells += 0.085 * dt;
      else s.cells -= (0.02 + 0.015 * outN) * dt;
      if (s.cells >= 1) {
        s.cells = 1;
        s.culture = 2;
        s.growing = false;
        this.grownEvt = true;
      } else if (s.cells <= 0.03) {
        s.cells = 0.03;
        s.failed = true;
        s.growing = false;
        this.failEvt = true;
      }
    }
    // 확대 원: 목표 자리로 한 자리씩 지나가며 간다
    const d = s.stop - this.at;
    if (Math.abs(d) > 0.001) this.at += Math.sign(d) * Math.min(Math.abs(d), dt * 1.1);
  }
  /** 전시장에서 지나가는 사람에게 보이는 저절로 도는 흐름 */
  private stepAuto(dt: number): void {
    const s = this.s;
    this.autoT += dt;
    const per = 3.4;
    const n = STOP_N + 1;
    const k = Math.floor(this.autoT / per) % n;
    s.temp = 63;
    s.oxy = 57;
    s.feed = 54;
    s.cells = 1;
    s.culture = 2;
    s.failed = false;
    if (k === 0 && s.stop === STOP_N - 1) {
      this.at = 0; // 끝에서 처음으로는 건너뛴다
    }
    s.stop = Math.min(STOP_N - 1, k);
    s.down = s.stop >= 4 ? Math.min(7, s.stop - 3) : 0;
  }
  autoOn(): void {
    this.s.auto = true;
    this.autoT = 3 * 3.4;
    this.s.stop = 3;
    this.at = 3;
  }
  autoOff(): void {
    this.s.auto = false;
  }
}

export interface FlowDisp {
  object: THREE.Group;
  experience: FlowExp;
  sim: FlowSim;
  update(dt: number, t: number): void;
  dispose(): void;
}

// ───────── 작은 기계들(정적) ─────────

function erlenmeyer(h: number): THREE.Vector2[] {
  const r = h * 0.42;
  return [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(r, 0),
    new THREE.Vector2(r + 0.004, 0.012),
    new THREE.Vector2(h * 0.12, h * 0.72),
    new THREE.Vector2(h * 0.11, h * 0.78),
    new THREE.Vector2(h * 0.11, h),
    new THREE.Vector2(h * 0.125, h + 0.006)
  ];
}

/** 작은 배양 통·중간 배양 통(위아래 둥근 머리 + 다리 + 위 모터) */
function smallVessel(c: Ctx, x: number, z: number, R: number, H: number, yb: number, glassBody: boolean): number {
  const steel = mat(c, 'steel', () => new THREE.MeshStandardMaterial({ color: 0xc6cdd4, metalness: 0.9, roughness: 0.24 }));
  const glass = mat(c, 'glass', () => new THREE.MeshPhysicalMaterial({ color: 0xd6ecf4, transparent: true, opacity: c.bright ? 0.3 : 0.22, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false }));
  const medium = mat(c, 'medium', () => new THREE.MeshStandardMaterial({ color: 0xf2b08c, transparent: true, opacity: c.bright ? 0.55 : 0.45, roughness: 0.2, depthWrite: false }));
  const motor = mat(c, 'motor', () => new THREE.MeshStandardMaterial({ color: 0x2f5d8a, metalness: 0.4, roughness: 0.45 }));
  const hd = R * 0.3;
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    prof.push(new THREE.Vector2(R * Math.sin(a), yb - hd * Math.cos(a)));
  }
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    prof.push(new THREE.Vector2(R * Math.cos(a), yb + H + hd * Math.sin(a)));
  }
  if (glassBody) {
    // 유리 몸통 + 쇠 뚜껑·바닥(작은 통)
    addStatic(c, new THREE.CylinderGeometry(R, R, H, 32, 1, true), glass, x, yb + H / 2, z);
    scyl(c, steel, R + 0.02, 0.05, x, yb + H + 0.025, z, 32);
    scyl(c, steel, R + 0.02, 0.05, x, yb - 0.025, z, 32);
    scyl(c, medium, R - 0.01, H * 0.7, x, yb + H * 0.35, z, 28);
    srod(c, steel, [x, yb + 0.06, z], [x, yb + H + 0.2, z], 0.012);
  } else {
    addStatic(c, new THREE.LatheGeometry(prof, 40), steel, x, 0, z);
    // 들여다보는 창
    scyl(c, mat(c, 'dark', () => new THREE.MeshStandardMaterial({ color: 0x3a4049, metalness: 0.6, roughness: 0.4 })), 0.075, 0.03, x, yb + H * 0.6, z + R + 0.005, 16);
  }
  // 다리 셋
  for (const a of [0.5, 2.6, 4.7]) {
    const lx = x + Math.sin(a) * R * 0.85;
    const lz = z + Math.cos(a) * R * 0.85;
    srod(c, steel, [lx, 0, lz], [lx, yb + 0.05, lz], Math.max(0.025, R * 0.07));
  }
  // 위 모터
  const top = yb + H + (glassBody ? 0.05 : hd);
  scyl(c, motor, R * 0.32, R * 0.6, x, top + R * 0.3, z, 16);
  return top + R * 0.6;
}

/** 크로마토그래피 기둥(투명한 통 + 속 알갱이 층 + 쇠 끝판 + 세발 받침) */
function column(c: Ctx, x: number, z: number, bed: number): void {
  const steel = mat(c, 'steel', () => new THREE.MeshStandardMaterial({ color: 0xc6cdd4, metalness: 0.9, roughness: 0.24 }));
  const acrylic = mat(c, 'acrylic', () => new THREE.MeshPhysicalMaterial({ color: 0xe6f3f8, transparent: true, opacity: c.bright ? 0.32 : 0.24, roughness: 0.04, side: THREE.DoubleSide, depthWrite: false }));
  const bedMat = mat(c, `bed${bed}`, () => new THREE.MeshStandardMaterial({ color: bed, roughness: 0.9 }));
  const y0 = 0.62;
  const H = 1.0;
  const R = 0.3;
  addStatic(c, new THREE.CylinderGeometry(R, R, H, 32, 1, true), acrylic, x, y0 + H / 2, z);
  scyl(c, bedMat, R - 0.015, H * 0.68, x, y0 + 0.12 + H * 0.34, z, 28);
  scyl(c, steel, R + 0.06, 0.08, x, y0 - 0.04, z, 32);
  scyl(c, steel, R + 0.06, 0.08, x, y0 + H + 0.04, z, 32);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    srod(c, steel, [x + Math.sin(a) * (R + 0.04), y0 - 0.04, z + Math.cos(a) * (R + 0.04)], [x + Math.sin(a) * (R + 0.04), y0 + H + 0.04, z + Math.cos(a) * (R + 0.04)], 0.012, 6);
  }
  for (const a of [0.4, 2.5, 4.6]) srod(c, steel, [x + Math.sin(a) * 0.32, 0, z + Math.cos(a) * 0.32], [x + Math.sin(a) * 0.2, y0 - 0.08, z + Math.cos(a) * 0.2], 0.022);
  srod(c, steel, [x, y0 + H + 0.08, z], [x, y0 + H + 0.32, z], 0.02);
}

/** 기계 받침틀(스테인리스 틀 + 바퀴 받침) */
function skid(c: Ctx, x: number, z: number, w: number, d: number): void {
  const steel = mat(c, 'steel', () => new THREE.MeshStandardMaterial({ color: 0xc6cdd4, metalness: 0.9, roughness: 0.24 }));
  const dark = mat(c, 'dark', () => new THREE.MeshStandardMaterial({ color: 0x3a4049, metalness: 0.6, roughness: 0.4 }));
  sbox(c, steel, w, 0.06, d, x, 0.16, z);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) scyl(c, dark, 0.04, 0.13, x + sx * (w / 2 - 0.08), 0.065, z + sz * (d / 2 - 0.08), 10);
}

/** 조작 상자(화면 판은 꺼진 검은 유리) */
function controlBox(c: Ctx, x: number, z: number, yaw: number): void {
  const steel = mat(c, 'steel', () => new THREE.MeshStandardMaterial({ color: 0xc6cdd4, metalness: 0.9, roughness: 0.24 }));
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.2), steel);
  box.position.y = 1.25;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.22), c.M.screenOff);
  scr.position.set(0, 1.32, 0.104);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.98, 8), steel);
  post.position.y = 0.49;
  g.add(box, scr, post);
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  c.statics.add(g);
}

export function buildFlow(c: Ctx): FlowDisp {
  const bright = c.bright;
  const steel = mat(c, 'steel', () => new THREE.MeshStandardMaterial({ color: 0xc6cdd4, metalness: 0.9, roughness: 0.24 }));
  const dark = mat(c, 'dark', () => new THREE.MeshStandardMaterial({ color: 0x3a4049, metalness: 0.6, roughness: 0.4 }));
  const white = mat(c, 'whitePart', () => new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.45, metalness: 0.05 }));
  const glass = mat(c, 'glass', () => new THREE.MeshPhysicalMaterial({ color: 0xd6ecf4, transparent: true, opacity: bright ? 0.3 : 0.22, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false }));
  const medium = mat(c, 'medium', () => new THREE.MeshStandardMaterial({ color: 0xf2b08c, transparent: true, opacity: bright ? 0.55 : 0.45, roughness: 0.2, depthWrite: false }));
  const object = new THREE.Group();

  // ── 0 실험대 위 작은 병 셋(흔드는 판 위) ──
  const [bx, bz] = P_BENCH;
  sbox(c, white, 2.0, 0.05, 0.72, bx, 0.9, bz);
  sbox(c, c.M.caseGrey, 1.9, 0.82, 0.62, bx, 0.45, bz);
  sbox(c, c.M.caseBlack, 1.1, 0.1, 0.5, bx - 0.15, 0.975, bz + 0.02);
  for (const [dx, h] of [[-0.6, 0.18], [-0.28, 0.26], [0.14, 0.36]] as const) {
    addStatic(c, new THREE.LatheGeometry(erlenmeyer(h), 24), glass, bx + dx, 1.027, bz + 0.02); // 흔드는 판 윗면(1.025)과 같은 평면에 두지 않음
    addStatic(c, new THREE.LatheGeometry(erlenmeyer(h * 0.4).map((p) => new THREE.Vector2(p.x * 2.1 * 0.93, p.y)).slice(0, 4), 20), medium, bx + dx, 1.03, bz + 0.02);
    scyl(c, white, h * 0.13, h * 0.12, bx + dx, 1.025 + h + h * 0.06, bz + 0.02, 12);
  }
  // 실험대 뒤 선반
  sbox(c, white, 2.0, 0.04, 0.3, bx, 1.65, bz - 0.22);
  srod(c, steel, [bx - 0.95, 0.92, bz - 0.33], [bx - 0.95, 1.9, bz - 0.33], 0.02);
  srod(c, steel, [bx + 0.95, 0.92, bz - 0.33], [bx + 0.95, 1.9, bz - 0.33], 0.02);
  c.kit.collider.addBox(bx, bz, 1.1, 0.45);

  // ── 1 작은 배양 통(유리) · 2 중간 배양 통(스테인리스) ──
  sbox(c, steel, 0.8, 0.05, 0.8, P_S1[0], 0.75, P_S1[1]);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) srod(c, steel, [P_S1[0] + sx * 0.35, 0, P_S1[1] + sz * 0.35], [P_S1[0] + sx * 0.35, 0.75, P_S1[1] + sz * 0.35], 0.022);
  const s1Top = smallVessel(c, P_S1[0], P_S1[1], 0.2, 0.42, 0.8, true);
  const s2Top = smallVessel(c, P_S2[0], P_S2[1], 0.58, 1.3, 0.85, false);
  c.kit.collider.addCircle(P_S1[0], P_S1[1], 0.6);
  c.kit.collider.addCircle(P_S2[0], P_S2[1], 0.8);

  // ── 3 큰 배양 통 ──
  const [rx, rz] = P_R;
  const parts = buildReactor(c, rx, rz);
  const anim = new ReactorAnim(parts, rx, rz);

  // ── 4 세포 걸러 내기(거르개 통 둘, 받침틀) ──
  const [hx, hz] = P_HARV;
  skid(c, hx, hz, 1.6, 0.9);
  for (const dx of [-0.38, 0.38]) {
    scyl(c, steel, 0.24, 1.15, hx + dx, 0.19 + 0.6 + 0.575, hz, 28);
    addStatic(c, new THREE.SphereGeometry(0.24, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel, hx + dx, 0.19 + 0.6 + 1.15, hz);
    for (const a of [0.3, 2.4, 4.5]) srod(c, steel, [hx + dx + Math.sin(a) * 0.2, 0.19, hz + Math.cos(a) * 0.2], [hx + dx + Math.sin(a) * 0.2, 0.8, hz + Math.cos(a) * 0.2], 0.02);
    // 클램프 띠
    scyl(c, dark, 0.255, 0.05, hx + dx, 0.19 + 0.6 + 0.9, hz, 28);
  }
  srod(c, steel, [hx - 0.38, 2.05, hz], [hx + 0.38, 2.05, hz], 0.03);
  controlBox(c, hx + 0.95, hz + 0.15, -0.3);
  c.kit.collider.addBox(hx, hz, 1.0, 0.6);

  // ── 5~9 정제 1~5(동쪽 벽을 따라) ──
  const [p1, p2, p3, p4, p5] = P_PUR as [[number, number], [number, number], [number, number], [number, number], [number, number]];
  // 정제 1: 붙잡는 기둥(알갱이 층 연노랑)
  skid(c, p1[0], p1[1], 1.2, 1.2);
  column(c, p1[0], p1[1], 0xe9dcb0);
  controlBox(c, p1[0] + 0.62, p1[1] - 0.3, -Math.PI / 2);
  // 정제 2: 산성으로 바꾸는 통(작은 스테인리스 통 + 젓개 모터)
  skid(c, p2[0], p2[1], 1.2, 1.2);
  smallVessel(c, p2[0], p2[1], 0.4, 0.7, 0.72, false);
  // 정제 3: 중간 정제 기둥(알갱이 층 연파랑)
  skid(c, p3[0], p3[1], 1.2, 1.2);
  column(c, p3[0], p3[1], 0xbcd6ea);
  controlBox(c, p3[0] + 0.62, p3[1] - 0.3, -Math.PI / 2);
  // 정제 4: 바이러스 거르개(작은 흰 거르개 통 둘 + 압력계)
  skid(c, p4[0], p4[1], 1.2, 1.0);
  sbox(c, steel, 0.06, 1.3, 0.06, p4[0] + 0.35, 0.19 + 0.65, p4[1] - 0.3);
  sbox(c, steel, 0.06, 1.3, 0.06, p4[0] + 0.35, 0.19 + 0.65, p4[1] + 0.3);
  sbox(c, steel, 0.06, 0.06, 0.66, p4[0] + 0.35, 1.45, p4[1]);
  for (const dz of [-0.18, 0.18]) {
    scyl(c, white, 0.13, 0.5, p4[0], 1.05, p4[1] + dz * 1.3, 24);
    scyl(c, white, 0.035, 0.12, p4[0], 1.36, p4[1] + dz * 1.3, 10);
    scyl(c, white, 0.035, 0.12, p4[0], 0.74, p4[1] + dz * 1.3, 10);
  }
  scyl(c, steel, 0.09, 0.04, p4[0] + 0.33, 1.3, p4[1], 18).rotation.z = Math.PI / 2;
  // 정제 5: 농축 장치(판을 겹친 거르개 묶음 + 도는 통 + 펌프)
  skid(c, p5[0], p5[1], 1.3, 1.3);
  for (let k = 0; k < 7; k++) sbox(c, k % 2 ? white : steel, 0.5, 0.42, 0.04, p5[0] + 0.25, 0.75, p5[1] - 0.3 + k * 0.055);
  sbox(c, steel, 0.08, 0.6, 0.5, p5[0] + 0.25, 0.75, p5[1] - 0.36 + 0.48);
  smallVessel(c, p5[0] - 0.25, p5[1] + 0.25, 0.26, 0.5, 0.62, false);
  const pump = scyl(c, dark, 0.11, 0.3, p5[0] + 0.2, 0.36, p5[1] + 0.35, 16);
  pump.rotation.z = Math.PI / 2;
  for (const p of P_PUR) c.kit.collider.addBox(p[0], p[1], 0.7, 0.7);
  // 정제 줄과 동쪽 벽(x 22) 사이 틈은 1.1 m 남짓이라 통로로 쓰기 좁다 — 양 끝을 낮은 난간으로 막아 장비 구역으로 둔다
  for (const rz of [p1[1] - 0.75, p5[1] + 0.8]) {
    for (const rx of [20.9, 21.9]) scyl(c, steel, 0.03, 0.9, rx, 0.45, rz, 10);
    sbox(c, steel, 1.0, 0.04, 0.04, 21.4, 0.88, rz);
    sbox(c, steel, 1.0, 0.03, 0.03, 21.4, 0.5, rz);
    c.kit.collider.addBox(21.4, rz, 0.62, 0.12);
  }

  // ── 10 완성: 병에 담는 줄(투명 덮개 속 띠, 병은 인스턴스로 움직임) ──
  const [fx, fz] = P_FILL;
  const FW = 2.6;
  sbox(c, steel, FW, 0.85, 0.7, fx, 0.425, fz);
  sbox(c, c.M.caseBlack, FW - 0.1, 0.04, 0.22, fx, 0.87, fz);
  // 덮개(유리 상자 — 위·앞·뒤·옆)
  const hood = 0.7;
  sbox(c, glass, FW, 0.02, 0.7, fx, 0.87 + hood, fz);
  sbox(c, glass, FW, hood, 0.02, fx, 0.87 + hood / 2, fz + 0.35);
  sbox(c, glass, FW, hood, 0.02, fx, 0.87 + hood / 2, fz - 0.35);
  sbox(c, glass, 0.02, hood, 0.7, fx - FW / 2, 0.87 + hood / 2, fz);
  sbox(c, glass, 0.02, hood, 0.7, fx + FW / 2, 0.87 + hood / 2, fz);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) srod(c, steel, [fx + sx * FW / 2, 0.874, fz + sz * 0.35], [fx + sx * FW / 2, 0.874 + hood, fz + sz * 0.35], 0.018, 6); // 끝면이 유리판 위·아래 면과 같은 평면이 되지 않게 4 mm 올림
  // 채우는 바늘 머리
  sbox(c, steel, 0.3, 0.1, 0.2, fx + 0.2, 1.38, fz);
  for (let k = 0; k < 3; k++) srod(c, steel, [fx + 0.12 + k * 0.08, 1.33, fz], [fx + 0.12 + k * 0.08, 1.06, fz], 0.006, 6);
  c.kit.collider.addBox(fx, fz, FW / 2 + 0.1, 0.45);
  const vialMat = new THREE.MeshPhysicalMaterial({ color: 0xeaf6fb, transparent: true, opacity: 0.6, roughness: 0.05, depthWrite: false });
  const vialGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.1, 14);
  vialGeo.translate(0, 0.05, 0);
  const VN = 16;
  const vials = new THREE.InstancedMesh(vialGeo, vialMat, VN);
  const capMat = new THREE.MeshStandardMaterial({ color: 0x3f7fd0, roughness: 0.4, metalness: 0.3 });
  const capGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.025, 14);
  capGeo.translate(0, 0.112, 0);
  const caps = new THREE.InstancedMesh(capGeo, capMat, VN);
  const fillGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.06, 12);
  fillGeo.translate(0, 0.032, 0);
  const fills = new THREE.InstancedMesh(fillGeo, new THREE.MeshStandardMaterial({ color: 0xcfe8ff, roughness: 0.2, transparent: true, opacity: 0.85 }), VN);
  for (const m of [vials, caps, fills]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    c.kit.root.add(m);
  }

  // ── 관(투명 관 + 빛 점) ──
  const PY = 0.34;
  const tubePts: THREE.Vector3[] = [
    new THREE.Vector3(P_S1[0], 0.82, P_S1[1] + 0.22),
    new THREE.Vector3(P_S1[0], PY, P_S1[1] + 0.5),
    new THREE.Vector3(P_S2[0] - 0.9, PY, P_S1[1] + 0.5),
    new THREE.Vector3(P_S2[0] - 0.9, PY, P_S2[1] + 0.7),
    new THREE.Vector3(P_S2[0], PY, P_S2[1] + 0.7),
    new THREE.Vector3(P_S2[0], 0.5, P_S2[1] + 0.4),
    new THREE.Vector3(P_S2[0] + 0.45, 0.5, P_S2[1] + 0.4),
    new THREE.Vector3(P_S2[0] + 0.45, s2Top - 0.1, P_S2[1] + 0.4),
    new THREE.Vector3(rx - 1.7, s2Top - 0.1, P_S2[1] + 0.4),
    new THREE.Vector3(rx - 1.7, Y_TOP + 0.2, rz - 0.4),
    new THREE.Vector3(rx - 0.75, Y_TOP + 0.2, rz - 0.4),
    // 큰 통 밑 배출구 → 걸러 내기
    new THREE.Vector3(rx, 0.42, rz),
    new THREE.Vector3(rx, PY, rz - 0.9),
    new THREE.Vector3(hx - 0.9, PY, rz - 0.9),
    new THREE.Vector3(hx - 0.9, PY, hz),
    new THREE.Vector3(hx - 0.38, 0.8, hz),
    new THREE.Vector3(hx + 0.38, 0.8, hz + 0.3),
    new THREE.Vector3(hx + 0.38, PY, hz + 0.6),
    new THREE.Vector3(p1[0] - 0.75, PY, hz + 0.6),
    new THREE.Vector3(p1[0] - 0.75, PY, p1[1]),
    new THREE.Vector3(p1[0], 0.6, p1[1] - 0.25),
    new THREE.Vector3(p1[0] - 0.75, PY, p1[1] + 0.6),
    new THREE.Vector3(p2[0] - 0.75, PY, p2[1]),
    new THREE.Vector3(p2[0] - 0.3, 0.7, p2[1]),
    new THREE.Vector3(p2[0] - 0.75, PY, p2[1] + 0.6),
    new THREE.Vector3(p3[0] - 0.75, PY, p3[1]),
    new THREE.Vector3(p3[0], 0.6, p3[1] - 0.25),
    new THREE.Vector3(p3[0] - 0.75, PY, p3[1] + 0.6),
    new THREE.Vector3(p4[0] - 0.75, PY, p4[1]),
    new THREE.Vector3(p4[0], 0.78, p4[1] - 0.18),
    new THREE.Vector3(p4[0] - 0.75, PY, p4[1] + 0.55),
    new THREE.Vector3(p5[0] - 0.75, PY, p5[1]),
    new THREE.Vector3(p5[0] - 0.25, 0.62, p5[1] + 0.25),
    new THREE.Vector3(p5[0] - 0.75, PY, p5[1] + 0.8),
    new THREE.Vector3(p5[0] - 0.75, PY, fz - 0.55),
    new THREE.Vector3(fx + 0.2, PY, fz - 0.55),
    new THREE.Vector3(fx + 0.2, 1.38, fz - 0.4)
  ];
  const curve = polyCurve(tubePts);
  const tubeMat = mat(c, 'tube', () => new THREE.MeshPhysicalMaterial({ color: 0xe4f1f7, transparent: true, opacity: bright ? 0.42 : 0.3, roughness: 0.08, depthWrite: false }));
  // 관은 두 토막: 작은 병 → 큰 통 위(들어가는 곳), 큰 통 밑 배출구 → 병 채우기. 큰 통 속을 가로지르는 토막은 만들지 않는다.
  addStatic(c, new THREE.TubeGeometry(polyCurve(tubePts.slice(0, 11)), 140, 0.04, 8, false), tubeMat, 0, 0, 0);
  addStatic(c, new THREE.TubeGeometry(polyCurve(tubePts.slice(11)), 300, 0.04, 8, false), tubeMat, 0, 0, 0);
  // 관 받침(낮은 곳만)
  for (let i = 1; i < tubePts.length; i++) {
    const a = tubePts[i - 1]!;
    const b = tubePts[i]!;
    if (Math.abs(a.y - PY) > 0.01 || Math.abs(b.y - PY) > 0.01) continue;
    const L = a.distanceTo(b);
    for (let k = 0.5; k < L; k += 1.1) {
      const p = a.clone().lerp(b, k / L);
      sbox(c, dark, 0.1, PY - 0.04, 0.1, p.x, (PY - 0.04) / 2, p.z);
    }
  }
  // 관 꺾임 점의 거리 비율(빛 점을 어디까지 흘릴지): 10 = 큰 통 위 들어가는 곳, 11 = 큰 통 밑 배출구,
  // 15 걸러 내기 · 20·23·26·29·32 정제 1~5 들어가는 곳 · 마지막 = 병 채우는 바늘
  const cum = [0];
  for (let i = 1; i < tubePts.length; i++) cum.push(cum[i - 1]! + tubePts[i]!.distanceTo(tubePts[i - 1]!));
  const uOf = (i: number): number => cum[i]! / cum[cum.length - 1]!;
  const STAGE_END = [11, 15, 20, 23, 26, 29, 32, tubePts.length - 1];
  const clip = new ClipCurve(curve);
  clip.g0 = uOf(10);
  clip.g1 = uOf(11);
  const DOT_V = 0.9;
  const dots = new FlowDots(clip, { count: 90, color: 0x4aa8ff, size: 0.07, speed: DOT_V });
  c.kit.root.add(dots);
  const setClip = (a: number, b: number): void => {
    clip.a = a;
    clip.b = b;
    dots.speed = DOT_V / Math.max(0.05, clip.span()); // 짧아져도 같은 빠르기
  };

  // ── 계기판(배양 조건 · 세포 수) — 큰 통 서쪽 앞 ──
  const GX = rx - 2.55;
  const GZ = rz + 2.15;
  const sim = new FlowSim();
  const gauge = new Board(1024, 720, 1.5, 1.05, (g, w, h) => drawGauge(g, w, h, sim));
  gauge.mesh.position.set(GX, 1.75, GZ);
  gauge.mesh.rotation.y = 0.35;
  c.kit.root.add(gauge.mesh);
  srod(c, steel, [GX, 0, GZ - 0.02], [GX, 1.22, GZ - 0.02], 0.035);
  sbox(c, steel, 0.5, 0.03, 0.5, GX, 0.015, GZ);
  sbox(c, dark, 1.56, 1.11, 0.03, GX + Math.sin(0.35) * -0.02, 1.75, GZ - Math.cos(0.35) * 0.02, 0.35);
  c.kit.collider.addCircle(GX, GZ, 0.4);

  // ── 확대해 본 액(유리 원 + 점들) ──
  const mag = new THREE.Group();
  const MR = 0.42;
  // 빛을 받지 않는 옅은 유리(어두운 모드에서 반사·번짐으로 하얀 원판처럼 보이며 속 점을 가리던 것을 막음)
  const magGlass = new THREE.Mesh(new THREE.SphereGeometry(MR, 32, 20), new THREE.MeshBasicMaterial({ color: 0xd8ecf6, transparent: true, opacity: bright ? 0.16 : 0.07, depthWrite: false, side: THREE.BackSide }));
  magGlass.renderOrder = 5;
  const magLiquid = new THREE.Mesh(new THREE.SphereGeometry(MR * 0.93, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf2b08c, transparent: true, opacity: bright ? 0.2 : 0.12, depthWrite: false }));
  magLiquid.renderOrder = 4;
  const ringM = new THREE.Mesh(new THREE.TorusGeometry(MR + 0.02, 0.022, 8, 48), new THREE.MeshStandardMaterial({ color: 0xd9b26a, metalness: 0.7, roughness: 0.3 }));
  mag.add(magGlass, magLiquid, ringM);
  // 점: 공(세포·불순물·바이러스) 하나 + 약 성분(Y 꼴) 하나
  const ballGeo = new THREE.IcosahedronGeometry(1, 1);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0 });
  const NB = 8 + 14 + 6;
  const balls = new THREE.InstancedMesh(ballGeo, ballMat, NB);
  const ys: THREE.BufferGeometry[] = [];
  const armG = (a: number, len: number, off: [number, number]): THREE.BufferGeometry => {
    const g = new THREE.CylinderGeometry(0.14, 0.14, len, 6);
    g.translate(0, len / 2, 0);
    g.rotateZ(a);
    g.translate(off[0], off[1], 0);
    return g.toNonIndexed();
  };
  ys.push(armG(0, 0.6, [0, -0.6]), armG(0.6, 0.6, [0, 0]), armG(-0.6, 0.6, [0, 0]));
  const yGeo = mergeSimple(ys);
  const NP = 16;
  const drugs = new THREE.InstancedMesh(yGeo, new THREE.MeshStandardMaterial({ color: 0x3f8fe8, roughness: 0.35, metalness: 0.1, emissive: 0x0d2f60, emissiveIntensity: bright ? 0.2 : 0.6 }), NP);
  for (const m of [balls, drugs]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.renderOrder = 4;
    mag.add(m);
  }
  const COL = { cell: new THREE.Color(0x5fcf7a), junk: new THREE.Color(0xff9a3c), virus: new THREE.Color(0xb05ad8), dead: new THREE.Color(0x8a8f96) };
  for (let i = 0; i < NB; i++) balls.setColorAt(i, i < 8 ? COL.cell : i < 22 ? COL.junk : COL.virus);
  const seeds = Array.from({ length: NB + NP }, () => ({ p: new THREE.Vector3().randomDirection().multiplyScalar(Math.cbrt(Math.random()) * (MR - 0.1)), w: new THREE.Vector3().randomDirection(), ph: Math.random() * 6 }));
  c.kit.root.add(mag);
  const magPath = new Path(WAY.map((p) => new THREE.Vector3(...p)));

  // ── 이름표 ──
  const T = U.tags;
  const tags: TagItem[] = [
    { text: T.flask, pos: [bx - 0.6, 1.5, bz + 0.4] },
    { text: T.seed1, pos: [P_S1[0], s1Top + 0.28, P_S1[1] + 0.2] },
    { text: T.seed2, pos: [P_S2[0], s2Top + 0.28, P_S2[1] + 0.4] },
    { text: T.reactor, pos: [rx, Y_TOP + 1.55, rz + 0.6] },
    { text: T.cut, pos: [rx, 0.62, rz + R_OUT + 0.25], color: 0xe0793a },
    { text: T.impeller, pos: [rx + 0.55, parts.spots.impeller[1] + 0.32, rz + 1.0] },
    { text: T.sparger, pos: [rx - 0.62, 0.95, rz + 1.05] },
    { text: T.bubbles, pos: [rx - 0.6, 2.25, rz + 1.0] },
    { text: T.jacket, pos: [parts.spots.jacket[0] - 0.25, 3.95, parts.spots.jacket[2] + 0.2], yaw: -0.5 },
    { text: T.probeT, pos: [parts.spots.probeT[0] + 0.55, parts.spots.probeT[1], parts.spots.probeT[2] + 0.1], yaw: 0.4 },
    { text: T.probeO, pos: [parts.spots.probeO[0] + 0.55, parts.spots.probeO[1] + 0.05, parts.spots.probeO[2] + 0.1], yaw: 0.4 },
    { text: T.feed, pos: [parts.spots.feed[0] - 0.25, 2.65, parts.spots.feed[2] + 0.15], yaw: -0.4 },
    { text: T.motor, pos: [rx + 0.95, parts.spots.motor[1], rz + 0.25] },
    { text: T.harvest, pos: [hx + 0.35, 2.4, hz + 0.5] }, // 큰 통의 「산소 재는 막대」 이름표와 비스듬한 시점에서 겹치지 않게 동쪽으로
    ...P_PUR.map(([x, z], i): TagItem => ({ text: T.p[i]!, pos: [x - 0.62, 1.95, z], yaw: -Math.PI / 2 })),
    { text: T.fill, pos: [fx, 1.86, fz + 0.37] },
    ...BIO.notes.dots.split(/(?<=\.) /).map((line, i): TagItem => ({ text: line, pos: [rx, 0.42 - i * 0.17, rz + R_OUT + 0.3], color: 0x5fcf7a }))
  ];
  const sheet = tagSheet2(tags, 0.11);
  c.kit.root.add(sheet);
  // 이름표 → 가리키는 곳 가는 선(정적)
  const lead = mat(c, 'lead', () => new THREE.MeshStandardMaterial({ color: bright ? 0x46505f : 0xb8c2cc, roughness: 0.6 }));
  const leader = (a: [number, number, number], b: [number, number, number]): void => {
    srod(c, lead, a, b, 0.006, 5);
    addStatic(c, new THREE.SphereGeometry(0.022, 8, 6), lead, b[0], b[1], b[2]);
  };
  leader([rx + 0.55, parts.spots.impeller[1] + 0.22, rz + 1.0], parts.spots.impeller);
  leader([rx - 0.62, 0.86, rz + 1.05], parts.spots.sparger);
  leader([rx - 0.6, 2.16, rz + 1.0], parts.spots.bubbles);

  // ── 조명 ──
  light(c, [rx + 0.5, 6.6, rz + 4.6], [rx, 2.6, rz], { color: COOL, intensity: 260, angle: 0.42, lens: 'cool', shadow: true });
  light(c, [rx - 3.4, 6.6, rz + 3.4], [P_S2[0], 1.2, P_S2[1]], { color: COOL, intensity: 240, angle: 0.5, lens: 'cool' });
  light(c, [hx + 1.6, 6.6, hz + 4.0], [p2[0], 1.0, -8.6], { color: COOL, intensity: 300, angle: 0.55, lens: 'cool' });
  light(c, [fx - 1.6, 6.6, -1.2], [p4[0], 1.0, -2.8], { color: COOL, intensity: 300, angle: 0.55, lens: 'cool' });
  // 전시대 자리 안내대(흐름을 내려다보는 자리)
  lectern(c, FLOW_POS[0], FLOW_POS[1] - 0.6, 0);

  const exp = new FlowExp(c, sim, FLOW_POS);

  // ── 확대 원 점 놓기 ──
  const dd = new THREE.Object3D();
  const placeMag = (t: number): void => {
    const st = sim.at;
    const i = Math.round(st);
    const s = sim.s;
    // 단계별 보이는 수
    const k = clamp01(s.cells);
    const nCell = i <= 0 ? 2 : i === 1 ? 4 : i === 2 ? 6 : i === 3 ? Math.max(1, Math.round(8 * k)) : 0;
    const nDrug = i <= 2 ? 0 : i === 3 ? Math.round(NP * k * (s.culture === 2 ? 1 : 0.6)) : NP;
    const nJunk = i <= 4 ? 14 : i <= 6 ? 3 : 0;
    const nVir = i <= 7 ? 6 : 0;
    const dead = i >= 6;
    const conc = i >= 9 ? 0.55 : 1;
    let bi = 0;
    for (let n = 0; n < NB; n++) {
      const kind = n < 8 ? 0 : n < 22 ? 1 : 2;
      const show = kind === 0 ? n < nCell : kind === 1 ? n - 8 < nJunk : n - 22 < nVir;
      const sd = seeds[n]!;
      const wob = Math.sin(t * 0.9 + sd.ph) * 0.03;
      dd.position.copy(sd.p).multiplyScalar(conc).addScaledVector(sd.w, wob);
      const r = kind === 0 ? 0.075 : kind === 1 ? 0.03 : 0.022;
      dd.scale.setScalar(show ? r : 0.0001);
      dd.rotation.set(t * 0.4 + n, t * 0.3, 0);
      dd.updateMatrix();
      balls.setMatrixAt(bi, dd.matrix);
      if (kind === 2) balls.setColorAt(bi, dead ? COL.dead : COL.virus);
      bi++;
    }
    balls.instanceMatrix.needsUpdate = true;
    if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
    for (let n = 0; n < NP; n++) {
      const sd = seeds[NB + n]!;
      dd.position.copy(sd.p).multiplyScalar(conc * 0.9).addScaledVector(sd.w, Math.sin(t * 1.1 + sd.ph) * 0.03);
      dd.scale.setScalar(n < nDrug ? 0.06 : 0.0001);
      dd.rotation.set(sd.ph + t * 0.5, sd.ph * 2 + t * 0.4, sd.ph);
      dd.updateMatrix();
      drugs.setMatrixAt(n, dd.matrix);
    }
    drugs.instanceMatrix.needsUpdate = true;
    const lm = magLiquid.material as THREE.MeshBasicMaterial;
    lm.color.set(i >= 9 ? 0xbfe2ff : i >= 4 ? 0xf3d5a6 : 0xf2b08c);
  };

  // 병 줄
  const vd = new THREE.Object3D();
  let vialPh = 0;
  const placeVials = (dt: number, running: boolean): void => {
    if (running) vialPh += dt * 0.18;
    const L = FW - 0.2;
    for (let i = 0; i < VN; i++) {
      const u = (i / VN + vialPh) % 1;
      const x = fx - L / 2 + u * L;
      vd.position.set(x, 0.89, fz);
      vd.scale.setScalar(1);
      vd.updateMatrix();
      vials.setMatrixAt(i, vd.matrix);
      const filled = x > fx + 0.2;
      vd.scale.setScalar(filled ? 1 : 0.0001);
      vd.updateMatrix();
      caps.setMatrixAt(i, vd.matrix);
      fills.setMatrixAt(i, vd.matrix);
    }
    vials.instanceMatrix.needsUpdate = caps.instanceMatrix.needsUpdate = fills.instanceMatrix.needsUpdate = true;
  };
  const tmp = new THREE.Vector3();
  let gaugeT = 0;
  let lastKey = '';
  return {
    object,
    experience: exp,
    sim,
    update(dt, t) {
      sim.step(dt);
      exp.tick(dt);
      const s = sim.s;
      // 큰 통: 공기 방울은 산소, 세포 수는 세포 몫, 색은 띠 밖이면 흐려짐
      anim.air = clamp01(s.oxy / 100) * 0.9 + 0.1;
      anim.cellK = s.auto ? 1 : s.culture === 0 ? 0 : clamp01(s.cells);
      anim.update(dt, t);
      const sick = !s.auto && s.culture === 1 && sim.off ? 1 : 0;
      parts.cellMat.color.lerp(new THREE.Color(sick ? 0x8d9a7a : 0x5fcf7a), Math.min(1, dt * 3));
      // 관 속 흐름: 저절로 돌 때는 관 전체, 체험에서는 옮겨 담는 동안 작은 병 → 큰 통, 걸러 내기부터는 액이 지나간 단계까지
      const movingIn = !s.auto && s.culture === 0 && Math.abs(s.stop - sim.at) > 0.01;
      if (s.auto) setClip(0, 1);
      else if (movingIn) setClip(0, uOf(10));
      else if (s.down > 0) setClip(uOf(11), uOf(STAGE_END[Math.min(7, s.down)]!));
      dots.visible = s.auto || movingIn || s.down > 0;
      dots.update(dt);
      // 확대 원
      const i0 = Math.min(STOP_N - 1, Math.floor(sim.at));
      const i1 = Math.min(STOP_N - 1, i0 + 1);
      const sA = magPath.sOf(STOP_W[i0]!);
      magPath.at(sA + (sim.at - i0) * (magPath.sOf(STOP_W[i1]!) - sA), tmp);
      mag.position.copy(tmp);
      mag.position.y += Math.sin(t * 1.4) * 0.03;
      mag.rotation.y = STOP_YAW[i0]! + (STOP_YAW[i1]! - STOP_YAW[i0]!) * clamp01(sim.at - i0);
      placeMag(t);
      placeVials(dt, s.auto || s.down >= 7);
      // 계기판(바뀔 때만, 초당 8번까지)
      gaugeT += dt;
      const key = `${Math.round(s.temp)}|${Math.round(s.oxy)}|${Math.round(s.feed)}|${Math.round(s.cells * 100)}|${s.easy}|${s.auto}|${s.culture}|${s.failed}|${s.growing}`;
      if (key !== lastKey && gaugeT > 0.12) {
        lastKey = key;
        gaugeT = 0;
        gauge.redraw();
      }
    },
    dispose() {
      exp.dispose();
      gauge.dispose();
    }
  };
}

/** 색인 없는 도형들을 하나로(같은 속성: position·normal) */
function mergeSimple(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let n = 0;
  for (const g of list) n += g.attributes.position!.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    o += g.attributes.position!.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

/** 계기판 그림: 세 조건의 세로 막대(쉬움이면 알맞은 띠), 세포 수 막대, 범례 */
function drawGauge(g: CanvasRenderingContext2D, w: number, h: number, sim: FlowSim): void {
  const s = sim.s;
  const G = U.gauge;
  g.fillStyle = '#0f1620';
  rrect(g, 0, 0, w, h, 28);
  g.fill();
  g.strokeStyle = '#d9b26a';
  g.lineWidth = 6;
  rrect(g, 3, 3, w - 6, h - 6, 26);
  g.stroke();
  txt(g, G.title, 40, 70, 46, '#ffffff');
  txt(g, G.model, w - 40, 70, 30, '#9fb0c2', 'right', 700);
  const showBand = s.auto || s.easy;
  const cols: [VarKey, string][] = [
    ['temp', G.temp],
    ['oxy', G.oxy],
    ['feed', G.feed]
  ];
  const top = 120;
  const bh = 380;
  cols.forEach(([k, name], i) => {
    const x = 70 + i * 170;
    const bw = 70;
    g.fillStyle = '#26303c';
    rrect(g, x, top, bw, bh, 14);
    g.fill();
    if (showBand) {
      const [lo, hi] = BANDS[k];
      g.fillStyle = 'rgba(53,208,127,0.55)';
      g.fillRect(x, top + bh * (1 - hi / 100), bw, (bh * (hi - lo)) / 100);
    }
    const v = s[k];
    const b = sim.inBand(k);
    const y = top + bh * (1 - v / 100);
    g.fillStyle = b === 0 ? '#35d07f' : '#ff6a4d';
    g.fillRect(x - 14, y - 7, bw + 28, 14);
    txt(g, name, x + bw / 2, top + bh + 50, 36, '#ffffff', 'center');
    const word = b < 0 ? U.words.low : b > 0 ? U.words.high : U.words.ok;
    if (showBand) txt(g, word, x + bw / 2, top + bh + 92, 28, b === 0 ? '#7fe3a8' : '#ff9a85', 'center', 700);
  });
  // 세포 수
  const cx = 600;
  txt(g, G.cells, cx, top + 30, 36, '#ffffff');
  g.fillStyle = '#26303c';
  rrect(g, cx, top + 50, 370, 46, 12);
  g.fill();
  const k = s.auto ? 1 : s.culture === 0 ? 0 : clamp01(s.cells);
  g.fillStyle = s.failed ? '#ff6a4d' : '#5fcf7a';
  rrect(g, cx, top + 50, Math.max(8, 370 * k), 46, 12);
  g.fill();
  // 범례(확대 원 속 점)
  const L = U.legend;
  txt(g, L.title, cx, top + 160, 32, '#ffffff');
  const items: [string, string][] = [
    ['#5fcf7a', L.cell],
    ['#3f8fe8', L.drug],
    ['#ff9a3c', L.junk],
    ['#b05ad8', L.virus],
    ['#8a8f96', L.dead]
  ];
  items.forEach(([col, name], i) => {
    const y = top + 205 + i * 46;
    g.fillStyle = col;
    g.beginPath();
    g.arc(cx + 16, y - 10, 13, 0, Math.PI * 2);
    g.fill();
    txt(g, name, cx + 42, y, 28, '#dfe6ee', 'left', 700);
  });
  if (!showBand) txt(g, G.hidden, 40, h - 30, 28, '#ffcf6a', 'left', 700);
  else txt(g, `■ ${G.band}`, 40, h - 30, 28, '#7fe3a8', 'left', 700);
  void ease;
}
