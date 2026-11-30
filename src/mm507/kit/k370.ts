// 370 거울 연마 운동 전용 키트 — 상수 K370, 닫힌 식 자세(state370), 걸쇠 밂 각 식(gFace370)과 꼭지 들림 이분법(tipLift370),
// 긴 막대·걸쇠 묶음·편심·편심 막대·크랭크 부품·틀·연마판·문지른 자취 형상.
// 설계표 docs/mm507-sheets/370.md 의 치수·식 그대로. 크랭크 각만 시간표, 나머지는 닫힌 식 + 들림 찾기(이분법).
import * as THREE from 'three';
import { brass, castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { circlePath, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { coilSpring } from './gear2';
import { zExt, zRod, zTube } from './k336';

const DEG = Math.PI / 180;

export const K370 = {
  C: [-0.1, 2.8] as V2,
  R_CRANK: 0.25,
  E_ECC: 0.19,
  RHO: 1.25,
  G: [0.17, 0.95] as V2,
  D_M: 1.45,
  BAR_W: 0.4,
  BAR_L: 2.25,
  GAMMA_M: 8.3035 * DEG,
  PIN_OFF: 0.23208,
  PINS: [
    [-0.0597, 0.9165],
    [0.3997, 0.9835]
  ] as V2[],
  F_TIP: 0.195,
  X_TIP: 0.375,
  R_TIP: 0.015,
  TEETH: 24,
  R_OUT: 0.4,
  R_ROOT: 0.34,
  Q: 15 * DEG,
  V_ENG: -0.043819,
  G_ENG: 175.612 * DEG,
  PSI0: -4.388 * DEG,
  TH0: 4.857176,
  PERIOD: 48,
  HANDLE_R: 0.45
};

// ───────────── 닫힌 식 ─────────────

/** 막대 좌표(바퀴 중심 기준)에서 꼭지가 곧은 면에 닿는 면의 각(rad) */
export function gFace370(v: number): number {
  const X = K370.X_TIP;
  return Math.PI + Math.atan(v / X) + Math.asin(K370.R_TIP / Math.hypot(X, v));
}

const G_ENG = gFace370(K370.V_ENG);
const PSI0 = G_ENG - 12 * K370.Q;

/** 바퀴 윤곽 선분 — 곧은 면(뿌리→끝, 각 k·Q) 과 비탈(끝 k·Q → 뿌리 (k+1)·Q) */
const SEGS: [V2, V2][] = (() => {
  const out: [V2, V2][] = [];
  const { TEETH, Q, R_OUT, R_ROOT } = K370;
  for (let k = 0; k < TEETH; k++) {
    const a0 = k * Q;
    const a1 = (k + 1) * Q;
    out.push([[R_ROOT * Math.cos(a0), R_ROOT * Math.sin(a0)], [R_OUT * Math.cos(a0), R_OUT * Math.sin(a0)]]);
    out.push([[R_OUT * Math.cos(a0), R_OUT * Math.sin(a0)], [R_ROOT * Math.cos(a1), R_ROOT * Math.sin(a1)]]);
  }
  return out;
})();

function segDist(px: number, py: number, a: V2, b: V2): number {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * abx + (py - a[1]) * aby) / (abx * abx + aby * aby)));
  return Math.hypot(px - (a[0] + t * abx), py - (a[1] + t * aby));
}

/** 바퀴 로컬 점이 윤곽 안인가 — 그 각의 이 하나(곧은 면 k·Q ~ 비탈)에서 비탈 위 반지름과 견줌 */
function insideWheel(px: number, py: number): boolean {
  const { Q, R_OUT, R_ROOT } = K370;
  const ang = ((Math.atan2(py, px) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const k = Math.floor(ang / Q);
  const ax = R_OUT * Math.cos(k * Q);
  const ay = R_OUT * Math.sin(k * Q);
  const bx = R_ROOT * Math.cos((k + 1) * Q);
  const by = R_ROOT * Math.sin((k + 1) * Q);
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  // s·d = A + w·(B − A)
  const ex = bx - ax;
  const ey = by - ay;
  const det = -dx * ey + dy * ex;
  if (Math.abs(det) < 1e-12) return Math.hypot(px, py) < R_ROOT;
  const s = (-ax * ey + ay * ex) / det;
  return Math.hypot(px, py) < s;
}

/** 꼭지 원(바퀴 로컬 점 (px,py))과 바퀴 윤곽의 틈 — 겹치면 음수 */
function tipClear(px: number, py: number): number {
  let dmin = Infinity;
  for (const [a, b] of SEGS) dmin = Math.min(dmin, segDist(px, py, a, b));
  return (insideWheel(px, py) ? -dmin : dmin) - K370.R_TIP;
}

/** 꼭지 들림(옆으로 밀려난 거리) — 막대 좌표에서 꼭지 중심 (−X, −v), 바퀴는 ψ 만큼 돌아 있다. 바퀴 윤곽과 겹치지 않는 가장 작은 X ≥ 0.375 */
export function tipLift370(v: number, psi: number): number {
  const c = Math.cos(-psi);
  const s = Math.sin(-psi);
  const clear = (X: number): number => {
    const bx = -X;
    const by = -v;
    return tipClear(c * bx - s * by, s * bx + c * by);
  };
  if (clear(K370.X_TIP) >= -1e-9) return 0;
  let lo = K370.X_TIP;
  let hi = K370.X_TIP + 0.2;
  for (let i = 0; i < 45; i++) {
    const mid = (lo + hi) / 2;
    if (clear(mid) >= -1e-9) hi = mid;
    else lo = mid;
  }
  return hi - K370.X_TIP;
}

export interface State370 {
  theta: number;
  K: V2;
  u: V2;
  gamma: number;
  M: V2;
  E: V2;
  uc: number;
  Pc: V2;
  v: number;
  tc: number;
  psi: number;
  lift: number;
  pushing: boolean;
  W: V2;
}

/** 들림을 뺀 자세(자취 계산용 — 가볍다) */
function pose370(t: number): Omit<State370, 'lift' | 'pushing'> & { pushing: boolean } {
  const { C, R_CRANK, E_ECC, RHO, G, D_M, Q } = K370;
  const theta = K370.TH0 + Math.PI * t;
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const K: V2 = [C[0] + R_CRANK * ct, C[1] + R_CRANK * st];
  const dx = G[0] - K[0];
  const dy = G[1] - K[1];
  const L = Math.hypot(dx, dy);
  const u: V2 = [dx / L, dy / L];
  const gamma = Math.atan2(u[0], -u[1]);
  const M: V2 = [K[0] + D_M * u[0], K[1] + D_M * u[1]];
  const E: V2 = [C[0] + E_ECC * ct, C[1] + E_ECC * st];
  const wx = E[0] - K[0];
  const wy = E[1] - K[1];
  const a = wx * u[0] + wy * u[1];
  const px = wx - a * u[0];
  const py = wy - a * u[1];
  const uc = a + Math.sqrt(RHO * RHO - (px * px + py * py));
  const Pc: V2 = [K[0] + uc * u[0], K[1] + uc * u[1]];
  const v = uc + K370.F_TIP - D_M;
  const n = Math.floor(t / 2);
  const tc = t - 2 * n;
  const g = gFace370(v);
  const pushing = tc <= 1 && g > G_ENG;
  let psi: number;
  if (tc <= 1) psi = PSI0 + Q * n + Math.min(Math.max(g - G_ENG, 0), Q);
  else psi = PSI0 + Q * (n + 1);
  const ca = Math.cos(gamma + psi);
  const sa = Math.sin(gamma + psi);
  const W: V2 = [M[0] + ca * 0.34 - sa * 0.34, M[1] + sa * 0.34 + ca * 0.34];
  return { theta, K, u, gamma, M, E, uc, Pc, v, tc, psi, pushing, W };
}

/** t(초) → 자세. 크랭크 각 θ = 4.857176 + π·t 만 시간표 */
export function state370(t: number): State370 {
  const p = pose370(t);
  const lift = p.pushing ? 0 : tipLift370(p.v, p.psi);
  return { ...p, lift };
}

// ───────────── 형상 ─────────────

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return b;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 래칫 바퀴 윤곽(검사용) */
export function wheelOutline370(): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < K370.TEETH; k++) {
    const a = k * K370.Q;
    out.push([K370.R_ROOT * Math.cos(a), K370.R_ROOT * Math.sin(a)], [K370.R_OUT * Math.cos(a), K370.R_OUT * Math.sin(a)]);
  }
  return out;
}

/** 긴 막대(그룹 원점 = 크랭크 핀 K, +y = 막대 위쪽) — 몸통 longBar, 바퀴 축 wheelAxle, 받침 고리 wheelSpacer */
export function longBar370(): { bar: THREE.Mesh; axle: THREE.Mesh; spacer: THREE.Mesh } {
  const hw = K370.BAR_W / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, -K370.BAR_L);
  s.lineTo(hw, -K370.BAR_L);
  s.lineTo(hw, 0);
  s.absarc(0, 0, hw, 0, Math.PI, false);
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.027), circlePath(0, -K370.D_M, 0.04));
  const barMat = wood(0xb08850); barMat.transparent = true; barMat.opacity = 0.5; barMat.depthWrite = false; // 반투명 — 뒤 래칫·걸쇠가 보이게(Opus 판정)
  const bar = named(mesh(zExt(s, -0.12, -0.08, 0.003, 48), barMat), 'longBar');
  bar.castShadow = false;
  const axle = named(mesh(merge([zRod(0.04, -0.2085, -0.07), zRod(0.06, -0.08, -0.06, 0, 0.004)]), steel()), 'wheelAxle');
  axle.position.set(0, -K370.D_M, 0);
  const spacer = named(mesh(zTube(0.042, 0.07, -0.1485, -0.12), darkSteel()), 'wheelSpacer');
  spacer.position.set(0, -K370.D_M, 0);
  return { bar, axle, spacer };
}

/** 걸쇠 팔 윤곽(토막 로컬): 토막 왼쪽 면 x −0.06 에서 시작해 소매 x −0.30 에서 세로로 끝 */
function clickArmShape(): THREE.Shape {
  const A: V2 = [-0.03, -0.02];
  const B: V2 = [-0.3, -K370.F_TIP];
  const dx = B[0] - A[0];
  const dy = B[1] - A[1];
  const L = Math.hypot(dx, dy);
  const d: V2 = [dx / L, dy / L];
  const n: V2 = [-d[1], d[0]];
  const w = 0.02;
  const at = (sg: number, x: number): V2 => {
    const p0: V2 = [A[0] + sg * w * n[0], A[1] + sg * w * n[1]];
    const t = (x - p0[0]) / d[0];
    return [x, p0[1] + t * d[1]];
  };
  return shapeFrom([at(1, -0.06), at(1, -0.3), at(-1, -0.3), at(-1, -0.06)]);
}

export interface Click370 {
  /** 막대 자식 — 위치 y = −u_c 로 움직인다(걸쇠 토막 중심 = 편심 막대 핀) */
  group: THREE.Group;
  /** 막대에 고정된 안내 띠 둘 */
  strips: THREE.Mesh;
  tip: THREE.Mesh;
  spring: THREE.Mesh;
  /** 들림에 맞춰 꼭지·용수철을 놓는다 */
  setLift(lift: number): void;
}

const ZA = -0.055; // 걸쇠 팔·소매·꼭지 막대 중심 z

/** 걸쇠 미끄럼 토막·안내 띠·걸쇠 팔·소매·꼭지·용수철 */
export function click370(): Click370 {
  const group = new THREE.Group();
  group.name = 'clickAssembly';
  const slide = named(mesh(new THREE.BoxGeometry(0.12, 0.1, 0.04), brass()), 'clickSlide');
  slide.position.set(0, 0, -0.06);
  const pin = named(mesh(zRod(0.015, -0.04, -0.01), steel()), 'clickSlidePin');
  const arm = named(mesh(zExt(clickArmShape(), -0.065, -0.045, 0.002), paint(0xc8553d)), 'click');
  // 소매: 축 x, x −0.36 ~ −0.28
  const sleeveGeo = lathe(tubeProfile(0.017, 0.022, 0, 0.08, 0.002), 32);
  sleeveGeo.rotateZ(-Math.PI / 2); // y 축 관 → x 축
  const sleeve = named(mesh(sleeveGeo, steel()), 'clickSleeve');
  sleeve.position.set(-0.36, -K370.F_TIP, ZA);
  // 꼭지: 원점 = 꼭지 핀 중심. 핀(z −0.20 ~ −0.045) + 막대(반지름 0.009, 원점에서 +x 로 0.075) + 안쪽 칼라
  const rodG = new THREE.CylinderGeometry(0.009, 0.009, 0.075, 16);
  rodG.rotateZ(-Math.PI / 2);
  rodG.translate(0.0375, 0, ZA);
  const collar = new THREE.CylinderGeometry(0.0155, 0.0155, 0.006, 20);
  collar.rotateZ(-Math.PI / 2);
  collar.translate(0.072, 0, ZA);
  const tip = named(mesh(merge([zRod(0.015, -0.2, -0.045, 0.002, 0.002, 24), rodG, collar]), steel()), 'clickTip');
  const spring = coilSpring(0.012, 0.003, 5);
  spring.name = 'clickSpring';
  spring.position.set(-0.36, -K370.F_TIP, ZA);
  group.add(slide, pin, arm, sleeve, tip, spring);
  // 안내 띠(막대에 고정)
  const strips = named(
    mesh(merge([box(-0.09, -0.062, -1.36, -1.08, -0.08, -0.07), box(0.062, 0.09, -1.36, -1.08, -0.08, -0.07)]), brass()),
    'guideStrips'
  );
  const setLift = (lift: number): void => {
    tip.position.set(-(K370.X_TIP + lift), -K370.F_TIP, 0);
    spring.scale.x = Math.max(0.004, 0.06 - lift);
  };
  setLift(0);
  return { group, strips, tip, spring, setLift };
}

/** 편심 판(원점 = 크랭크 축 C, 로컬 +x = 크랭크 핀 쪽) · 크랭크 핀(원점 = 핀 중심 K) */
export function eccentric370(): { ecc: THREE.Mesh; pin: THREE.Mesh } {
  const s = new THREE.Shape();
  s.absarc(K370.E_ECC, 0, 0.23, 0, Math.PI * 2, false);
  s.holes.push(circlePath(0, 0, 0.035), circlePath(K370.R_CRANK, 0, 0.025));
  const ecc = named(mesh(zExt(s, -0.04, -0.01, 0.002, 72), steel({ color: 0xe8edf3 })), 'eccentric');
  const pin = named(mesh(merge([zRod(0.025, -0.125, -0.01, 0, 0.002), zRod(0.04, -0.135, -0.12, 0.003, 0)]), steel()), 'crankPin');
  return { ecc, pin };
}

/** 편심 띠쇠·막대(원점 = 편심 중심 E, +x = 걸쇠 핀 쪽, 길이 ρ = 1.25) */
export function eccRod370(): THREE.Mesh {
  const R0 = 0.27;
  const R1 = 0.03;
  const w = 0.025;
  const L = K370.RHO;
  const xa = Math.sqrt(R0 * R0 - w * w);
  const xb = L - Math.sqrt(R1 * R1 - w * w);
  const a1 = Math.asin(w / R1);
  const a0 = Math.atan2(w, xa);
  const s = new THREE.Shape();
  s.moveTo(xa, w);
  s.lineTo(xb, w);
  s.absarc(L, 0, R1, a1, -a1, true);
  s.lineTo(xa, -w);
  s.absarc(0, 0, R0, -a0, a0 - 2 * Math.PI, true);
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.232), circlePath(L, 0, 0.016));
  return named(mesh(zExt(s, -0.04, -0.01, 0.002, 64), darkSteel()), 'eccRod');
}

/** 손잡이 팔(원점 = 축 중심, +x 가 꼭지 쪽, z 0.14 ~ 0.18, 축 구멍 0.035) */
export function handleArm370(): THREE.Mesh {
  const R0 = 0.06;
  const w = 0.03;
  const L = K370.HANDLE_R + 0.02;
  const xa = Math.sqrt(R0 * R0 - w * w);
  const a0 = Math.atan2(w, xa);
  const s = new THREE.Shape();
  s.moveTo(xa, w);
  s.lineTo(L, w);
  s.lineTo(L, -w);
  s.lineTo(xa, -w);
  s.absarc(0, 0, R0, -a0, a0 - 2 * Math.PI, true);
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.035));
  return named(mesh(zExt(s, 0.14, 0.18, 0.003, 32), steel()), 'handleArm');
}

/** 크랭크 부품 — 축·손잡이 꼭지·축 받이 보스 */
export function crankParts370(): { shaft: THREE.Mesh; handle: THREE.Mesh; boss: THREE.Mesh } {
  const shaft = named(mesh(zRod(0.035, -0.04, 0.18, 0, 0.003), steel()), 'crankShaft');
  const handle = named(mesh(zRod(0.04, 0.18, 0.3, 0, 0.006), wood(0x7a4a2a)), 'handle');
  const boss = named(mesh(zTube(0.037, 0.09, 0.02, 0.14, 0.003), castIron()), 'crankBoss');
  return { shaft, handle, boss };
}

/** 틀 — 위·아래 레일, 벽 토막, 나사 구멍 장식, 안내 핀 둘, 연마판 */
export function frame370(): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  const railMat = (): THREE.Material => wood(0x7a5a3a);
  const [cx, cy] = K370.C;
  const RB = 0.09; // 보스 바깥 반지름 — 레일이 보스 둘레에서 끊겨 보스에 닿는다
  const ang = Math.atan2(0.08, Math.sqrt(RB * RB - 0.08 * 0.08));
  const dxi = Math.sqrt(RB * RB - 0.08 * 0.08);
  const N = 16;
  const wiggle = (sg: number, k: number): V2 => {
    const y = 2.72 + (0.16 * k) / N;
    return [sg * (1.58 + 0.02 * Math.sin((2 * Math.PI * k * 2) / N)), y];
  };
  // 위 레일: 왼쪽 조각(끝 물결 → 보스 호), 오른쪽 조각
  const left = new THREE.Shape();
  left.moveTo(cx - dxi, 2.72);
  for (let k = 0; k <= N; k++) left.lineTo(...wiggle(-1, k));
  left.lineTo(cx - dxi, 2.88);
  left.absarc(cx, cy, RB, Math.PI - ang, Math.PI + ang, false);
  left.closePath();
  const right = new THREE.Shape();
  right.moveTo(cx + dxi, 2.72);
  for (let k = 0; k <= N; k++) right.lineTo(...wiggle(1, k));
  right.lineTo(cx + dxi, 2.88);
  right.absarc(cx, cy, RB, ang, -ang, true);
  right.closePath();
  out.push(named(mesh(zExt([left, right], 0.04, 0.12, 0.002, 24), railMat()), 'upperRail'));
  out.push(named(mesh(merge([box(-1.6, -1.48, 2.72, 2.88, -0.3, 0.04), box(1.48, 1.6, 2.72, 2.88, -0.3, 0.04)]), railMat()), 'upperWalls'));
  // 아래 레일: 안내 핀 구멍
  const lr = shapeFrom([[-1.6, 0.86], [1.6, 0.86], [1.6, 1.04], [-1.6, 1.04]]);
  for (const p of K370.PINS) lr.holes.push(circlePath(p[0], p[1], 0.03));
  out.push(named(mesh(zExt(lr, -0.06, 0.02, 0.002, 24), railMat()), 'lowerRail'));
  out.push(named(mesh(merge([box(-1.6, -1.48, 0.86, 1.04, -0.3, -0.06), box(1.48, 1.6, 0.86, 1.04, -0.3, -0.06)]), railMat()), 'lowerWalls'));
  // 나사 구멍 장식
  const screws = merge([zRod(0.025, 0.02, 0.0235, 0, 0.0005, 24).translate(-1.0, 0.95, 0), zRod(0.025, 0.02, 0.0235, 0, 0.0005, 24).translate(1.25, 0.95, 0)]);
  out.push(named(mesh(screws, darkSteel()), 'screwHoles'));
  // 안내 핀 둘
  K370.PINS.forEach((p, i) => {
    const pin = named(mesh(merge([zRod(0.03, -0.125, 0.025, 0.002, 0), zRod(0.045, 0.02, 0.03, 0, 0.003)]), steel()), i === 0 ? 'guidePinL' : 'guidePinR');
    pin.position.set(p[0], p[1], 0);
    out.push(pin);
  });
  // 연마판
  const bed = named(mesh(box(-1.05, 1.05, 0.45, 2.35, -0.3, -0.24), paint(0x5f6f5a)), 'bed');
  out.push(bed);
  return out;
}

/** 문지른 자취 — 한 주기(48 초) 점을 0.02 초마다 미리 깔아 두고 시각에 따라 그리는 길이만 바꾼다(되감기·건너뛰기에도 틀리지 않음) */
export function rubTrace370(): { mesh: THREE.Mesh; set(t: number): void } {
  const n = Math.round(K370.PERIOD / 0.02) + 1; // 2401
  const pts: V2[] = [];
  for (let i = 0; i < n; i++) pts.push(pose370(i * 0.02).W);
  const pos = new Float32Array(n * 2 * 3);
  const hw = 0.004;
  const Z = -0.2393;
  let nx = 0;
  let ny = 1;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = Math.hypot(tx, ty);
    if (l > 1e-9) {
      nx = -ty / l;
      ny = tx / l;
    }
    const p = pts[i]!;
    pos.set([p[0] + hw * nx, p[1] + hw * ny, Z, p[0] - hw * nx, p[1] - hw * ny, Z], i * 6);
  }
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const l0 = 2 * i;
    const r0 = 2 * i + 1;
    const l1 = 2 * i + 2;
    const r1 = 2 * i + 3;
    idx.push(r0, r1, l0, r1, l1, l0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const nor = new Float32Array(n * 2 * 3);
  for (let i = 0; i < n * 2; i++) nor[i * 3 + 2] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = paint(0xc8553d);
  mat.side = THREE.DoubleSide;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -1;
  mat.polygonOffsetUnits = -1;
  const m = named(mesh(geo, mat), 'rubTrace');
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  const set = (t: number): void => {
    const tm = ((t % K370.PERIOD) + K370.PERIOD) % K370.PERIOD;
    const k = Math.min(n - 1, Math.floor(tm / 0.02));
    geo.setDrawRange(0, k * 6);
  };
  set(0);
  return { mesh: m, set };
}
