// 390 흔들림을 회전으로 바꾸는 장치 전용 키트 — 상수 K390, 레버 삼각 시간표(beta390), 걸쇠 들림 표(pawlDelta390),
// 닫힌 식 자세(state390), 레버+반원 A·도르래·걸쇠·래칫·플라이휠 형상, 띠 C·D 경로(bandPaths390).
// 설계표 docs/mm507-sheets/390.md 의 치수·식 그대로(걸쇠 핀 시작 z 와 레버 두께는 면 겹침을 피하려 0.003 안쪽으로 묻음).
import * as THREE from 'three';
import { arcPoints } from './rope';
import { tagArc } from './mm';
import { zExt, zHex, zRod, zTube } from './k336';
import { brass, castIron, paint, steel, wood } from '../../models/materials';
import { circlePath, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const K390 = {
  A_PIVOT: [0, 2.85] as V2,
  F: [0, 1.15] as V2,
  RB: 1.04,
  RP: 0.346667,
  K: 3,
  BETA_MAX: 0.261799,
  T: 4,
  OMEGA_F: 0.785398,
  GAMMA_O: 0.420092,
  GAMMA_X: 0.95392,
  PAWL_PIVOT_R: 0.235,
  PAWL_L: 0.195907,
  CHI1: 3.861927,
  CHI2: 0.720335,
  /** 걸쇠 Δ(도) — ρm = 0, −0.5, … −45° (0.5° 간격) */
  DELTA_TABLE: [
    0, -0.055, -0.118, -0.184, -0.252, -0.323, -0.397, -0.474, -0.553, -0.636, -0.722, -0.813, -0.907, -1.004, -1.104, -1.207, -1.313, -1.423, -1.536, -1.652, -1.774, -1.9, -2.029, -2.162,
    -2.299, -2.439, -2.583, -2.732, -2.885, -3.044, -3.208, -3.376, -3.548, -3.725, -4.039, -4.463, -4.872, -5.261, -5.689, -6.102, -6.501, -6.887, -7.268, -7.671, -8.061, -8.437, -8.78,
    -9.174, -9.554, -9.921, -10.275, -10.611, -10.981, -11.339, -11.684, -12.017, -12.343, -12.691, -13.026, -13.351, -13.65, -13.975, -14.301, -14.615, -14.919, -15.188, -15.385,
    -15.438, -15.411, -15.878, -16.421, -16.767, -16.988, -17.123, -17.19, -17.187, -17.13, -17.02, -16.857, -16.631, -16.345, -15.986, -15.529, -14.925, -13.983, -12.27, -10.415,
    -8.409, -6.17, -3.568, 0
  ] as number[]
};

const Q = TAU / 8;
const RATCHET_ROOT = 0.11;
const RATCHET_TIP = 0.17;

// ───────────── 닫힌 식 ─────────────

/** 레버 각 β(t) — 삼각파, 주기 4 초(반시계 +) */
export function beta390(t: number): number {
  const u = t / K390.T + 0.25;
  const p = u - Math.floor(u);
  return K390.BETA_MAX * (1 - 4 * Math.abs(p - 0.5));
}

/** ρm(−45° < ρm ≤ 0, 라디안) → 걸쇠가 들린 각(라디안, 음수 = 시계) — 표 선형 보간 */
export function pawlDelta390(rho: number): number {
  const d = Math.min(45, Math.max(0, -rho / DEG));
  const x = d / 0.5;
  const i = Math.min(K390.DELTA_TABLE.length - 2, Math.floor(x));
  const f = x - i;
  return (K390.DELTA_TABLE[i]! * (1 - f) + K390.DELTA_TABLE[i + 1]! * f) * DEG;
}

/** ρ → ρm = ρ − 45°·ceil(ρ/45°) (45° 의 배수면 0) */
function rhoMod(rho: number): number {
  const m = rho / Q;
  const c = Math.abs(m - Math.round(m)) < 1e-7 ? Math.round(m) : Math.ceil(m);
  return rho - Q * c;
}

export interface State390 {
  beta: number;
  phi1: number;
  phi2: number;
  thetaF: number;
  rho1m: number;
  rho2m: number;
  chi1: number;
  chi2: number;
  /** β 가 느는 중(도르래 1 이 미는 반 주기) */
  rising: boolean;
}

export function state390(t: number): State390 {
  const beta = beta390(t);
  const phi1 = K390.K * beta;
  const phi2 = -K390.K * beta;
  const thetaF = K390.OMEGA_F * t;
  const rho1m = rhoMod(phi1 - thetaF);
  const rho2m = rhoMod(phi2 - thetaF);
  const u = t / K390.T + 0.25;
  const p = u - Math.floor(u);
  return {
    beta,
    phi1,
    phi2,
    thetaF,
    rho1m,
    rho2m,
    chi1: K390.CHI1 + pawlDelta390(rho1m),
    chi2: K390.CHI2 + pawlDelta390(rho2m),
    rising: p < 0.5
  };
}

// ───────────── 형상 ─────────────

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

function boxG(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return b;
}

/** 반고리(그룹 각 180° ~ 360°, 아래 반) 한 층 */
function halfRing(r0: number, r1: number, z0: number, z1: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, Math.PI, TAU, false);
  s.lineTo(r0, 0);
  s.absarc(0, 0, r0, TAU, Math.PI, true);
  s.closePath();
  return zExt(s, z0, z1, 0, 64);
}

export interface PieceA390 {
  /** 원점 = 받침점 a, rotation.z = β */
  group: THREE.Group;
  lever: THREE.Mesh;
  piece: THREE.Mesh;
}

/** 레버 + 반원 A + 띠 끝 꼭지 + 손잡이 꼭지 */
export function pieceA390(): PieceA390 {
  const group = new THREE.Group();
  group.name = 'leverGroup';
  // 레버: 상자 + 허브 원판(구멍 0.031). 앞뒤를 반원 A 보다 0.003 안쪽으로
  const ls = shapeFrom([[-1.3, -0.05], [1.3, -0.05], [1.3, 0.05], [-1.3, 0.05]]);
  ls.holes.push(circlePath(0, 0, 0.031));
  const hub = new THREE.Shape();
  hub.absarc(0, 0, 0.1, 0, TAU, false);
  hub.holes.push(circlePath(0, 0, 0.031));
  const lever = named(mesh(merge([zExt(ls, -0.027, 0.197, 0, 24), zExt(hub, -0.03, 0.2, 0, 48)]), wood(0xb08850)), 'lever');
  // 손잡이 꼭지 (레버 앞면에 박음)
  const knob = named(mesh(zRod(0.04, 0.19, 0.32, 0, 0.003, 32), wood(0x7a5a3a)), 'leverKnob');
  knob.position.set(1.22, 0, 0);
  // 반원 A — 다섯 층
  const layers = merge([
    halfRing(0.9, 1.06, -0.03, -0.015),
    halfRing(0.9, 1.03, -0.015, 0.035),
    halfRing(0.9, 1.06, 0.035, 0.125),
    halfRing(0.9, 1.03, 0.125, 0.185),
    halfRing(0.9, 1.06, 0.185, 0.2)
  ]);
  const piece = named(mesh(layers, wood(0xc29a5b)), 'pieceA');
  // 띠 끝 꼭지(강철): 그룹 각 182° · 358°, 반지름 1.04
  const studs: THREE.BufferGeometry[] = [];
  for (const a of [182, 358]) {
    const x = K390.RB * Math.cos(a * DEG);
    const y = K390.RB * Math.sin(a * DEG);
    studs.push(zRod(0.012, 0.145, 0.165, 0, 0, 16).translate(x, y, 0));
    studs.push(zRod(0.012, -0.013, 0.033, 0, 0, 16).translate(x, y, 0));
  }
  const stud = named(mesh(merge(studs), steel()), 'bandStuds');
  group.add(lever, knob, piece, stud);
  return { group, lever, piece };
}

/** 받침점 보스(뒤판에 붙음) · 받침점 핀 a(강철, 칼라·머리 포함) */
export function fulcrum390(): { boss: THREE.Mesh; pin: THREE.Mesh } {
  const boss = named(mesh(zRod(0.08, -0.3, -0.05, 0, 0.003, 48), castIron()), 'fulcrumBoss');
  const pin = named(mesh(merge([zRod(0.03, -0.31, 0.2, 0, 0, 32), zRod(0.05, 0.2, 0.215, 0.002, 0.002, 32), zRod(0.05, -0.05, -0.03, 0, 0, 32)]), steel()), 'fulcrumPin');
  return { boss, pin };
}

/** 플라이휠 축(강철) + 앞 육각 너트 · 축 보스 · 칼라 */
export function shaft390(): { shaft: THREE.Mesh; boss: THREE.Mesh; collar: THREE.Mesh } {
  const shaft = named(mesh(merge([zRod(0.05, -0.31, 0.255, 0, 0, 40), zHex(0.14, 0.235, 0.26)]), steel()), 'flyShaft');
  const boss = named(mesh(zTube(0.051, 0.11, -0.3, -0.22, 0.003), castIron()), 'shaftBoss');
  const collar = named(mesh(zTube(0.049, 0.08, -0.105, -0.027, 0.002, 40), steel()), 'shaftCollar');
  return { shaft, boss, collar };
}

/** 플라이휠(주철): 테 고리 · 바퀴살 넷 · 허브 관 + 노란 표시 */
export function flywheel390(): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [zTube(0.84, 0.92, -0.2, -0.12, 0.002, 96), zTube(0.049, 0.11, -0.215, -0.105, 0.002, 40)];
  for (let k = 0; k < 4; k++) {
    const g = boxG(0.1, 0.85, -0.03, 0.03, -0.185, -0.135);
    g.rotateZ((k * Math.PI) / 2);
    geos.push(g);
  }
  const fw = named(mesh(merge(geos), castIron()), 'flywheel');
  const mark = named(mesh(new THREE.BoxGeometry(0.08, 0.04, 0.01), paint(0xf2b619)), 'flywheelMark');
  mark.position.set(0.88 * Math.cos(Math.PI / 4), 0.88 * Math.sin(Math.PI / 4), -0.115);
  mark.rotation.z = Math.PI / 4;
  fw.add(mark);
  return fw;
}

/** 걸쇠 피벗 자리(도르래 좌표) */
export function pivotAt390(deg: number): V2 {
  return [K390.PAWL_PIVOT_R * Math.cos(deg * DEG), K390.PAWL_PIVOT_R * Math.sin(deg * DEG)];
}

export interface Pulley390Opts {
  /** 림·허브 앞뒤 z 범위 */
  z0: number;
  z1: number;
  /** 림 테두리 두께 */
  flange: number;
  /** 몸판 z 범위 */
  web: [number, number];
  webOpacity: number;
  /** 죔쇠 가운데 z·두께 */
  clampZ: number;
  clampH: number;
  /** 피벗 핀 z 범위(머리 앞까지), 칼라 z 범위, 말린 스프링 z */
  pinZ: [number, number];
  collarZ: [number, number];
  springZ: number;
  /** 걸쇠 피벗(도르래 각, 도) */
  pivotDeg: number;
}

/** 도르래(원점 = 축 F, z 는 절대) — 홈 림 · 몸판 · 허브 · 죔쇠 · 피벗 핀 · 말린 스프링 장식. 걸쇠는 모델이 피벗 자리에 붙인다 */
export function pulley390(o: Pulley390Opts): THREE.Group {
  const g = new THREE.Group();
  const { z0, z1, flange } = o;
  const rim: V2[] = [
    [0.29, z0],
    [0.37, z0],
    [0.37, z0 + flange],
    [0.3367, z0 + flange],
    [0.3367, z1 - flange],
    [0.37, z1 - flange],
    [0.37, z1],
    [0.29, z1],
    [0.29, z0]
  ];
  const rimG = lathe(rim, 96);
  rimG.rotateX(Math.PI / 2);
  const hubG = zTube(0.053, 0.09, z0, z1, 0.002, 40);
  g.add(named(mesh(merge([rimG, hubG]), brass()), 'rimHub'));
  const webMat = brass();
  if (o.webOpacity < 1) {
    webMat.transparent = true;
    webMat.opacity = o.webOpacity;
    webMat.depthWrite = false;
  }
  const web = named(mesh(zTube(0.085, 0.295, o.web[0], o.web[1], 0, 96), webMat), 'web');
  if (o.webOpacity < 1) web.castShadow = false;
  g.add(web);
  // 띠 죔쇠: 각 270°, 반지름 0.3467
  const clamp = named(mesh(new THREE.BoxGeometry(0.05, 0.024, o.clampH), paint(0x333333)), 'bandClamp');
  clamp.position.set(0, -0.3467, o.clampZ);
  g.add(clamp);
  // 피벗 핀 + 칼라 + 머리 + 말린 스프링 장식
  const pv = pivotAt390(o.pivotDeg);
  const pin = named(
    mesh(merge([zRod(0.01, o.pinZ[0], o.pinZ[1], 0, 0, 20), zRod(0.014, o.collarZ[0], o.collarZ[1], 0, 0, 20), zRod(0.018, o.pinZ[1], o.pinZ[1] + 0.005, 0.001, 0.001, 20)]), steel()),
    'pawlPin'
  );
  pin.position.set(pv[0], pv[1], 0);
  g.add(pin);
  const pts: THREE.Vector3[] = [];
  const n = 60;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = u * 1.5 * TAU;
    const r = 0.02 + 0.012 * u;
    pts.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 0));
  }
  const coil = named(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.003, 6, false), steel({ color: 0xf4f7fa })), 'pawlCoil');
  coil.position.set(pv[0], pv[1], o.springZ);
  g.add(coil);
  return g;
}

const HOOK: [V2, V2, V2] = [[0, 0], [0.09795, -0.07], [0.18391, -0.004]];

function hookPoint(u: number): { c: V2; t: V2 } {
  const [p0, p1, p2] = HOOK;
  const a = (1 - u) * (1 - u);
  const b = 2 * u * (1 - u);
  const d = u * u;
  const c: V2 = [a * p0[0] + b * p1[0] + d * p2[0], a * p0[1] + b * p1[1] + d * p2[1]];
  const tx = 2 * (1 - u) * (p1[0] - p0[0]) + 2 * u * (p2[0] - p1[0]);
  const ty = 2 * (1 - u) * (p1[1] - p0[1]) + 2 * u * (p2[1] - p1[1]);
  const l = Math.hypot(tx, ty);
  return { c, t: [tx / l, ty / l] };
}

/** 걸쇠(빨강, 원점 = 피벗, +x 가 끝 쪽) — 보스(구멍 0.011) + 갈고리 몸(베지어) + 끝 원. 보스·끝 원은 몸보다 0.002 두껍다 */
export function pawl390(z0: number, z1: number): THREE.Group {
  const g = new THREE.Group();
  const mat = paint(0xc8553d);
  const bs = new THREE.Shape();
  bs.absarc(0, 0, 0.022, 0, TAU, false);
  bs.holes.push(circlePath(0, 0, 0.011));
  const boss = mesh(zExt(bs, z0, z1, 0, 32), mat);
  boss.name = 'pawlBoss';
  // 몸: 보스 속(피벗에서 0.016)에서 시작해 끝 원 속에서 끝나는 띠
  const N = 24;
  const u0 = 0.04;
  const L: V2[] = [];
  const R: V2[] = [];
  for (let i = 0; i <= N; i++) {
    const u = u0 + ((1 - u0) * i) / N;
    const { c, t } = hookPoint(u);
    const hw = 0.01 - 0.002 * (i / N);
    L.push([c[0] - hw * t[1], c[1] + hw * t[0]]);
    R.push([c[0] + hw * t[1], c[1] - hw * t[0]]);
  }
  const e = hookPoint(1);
  const aE = Math.atan2(e.t[0], -e.t[1]);
  const s = new THREE.Shape();
  s.moveTo(...L[0]!);
  for (let i = 1; i <= N; i++) s.lineTo(...L[i]!);
  s.absarc(e.c[0], e.c[1], 0.008, aE, aE - Math.PI, true);
  for (let i = N; i >= 0; i--) s.lineTo(...R[i]!);
  s.closePath();
  const body = mesh(zExt(s, z0 + 0.002, z1 - 0.002, 0, 12), mat);
  body.name = 'pawlHook';
  const tip = mesh(zRod(0.012, z0, z1, 0, 0, 28).translate(K390.PAWL_L, 0, 0), mat);
  tip.name = 'pawlTip';
  g.add(boss, body, tip);
  return g;
}

/** 래칫 바퀴 윤곽(검사용) */
export function ratchetOutline390(): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < 8; k++) {
    const a = k * Q;
    out.push([RATCHET_ROOT * Math.cos(a), RATCHET_ROOT * Math.sin(a)], [RATCHET_TIP * Math.cos(a), RATCHET_TIP * Math.sin(a)]);
  }
  return out;
}

/** 래칫 바퀴(강철, 이 8, 원점 = 축 F, z0~z1) — 곧은 면(각 45°·k) 뒤가 비어 있고 비탈은 반시계로 내려간다 */
export function ratchet390(z0: number, z1: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const sh = shapeFrom(ratchetOutline390());
  sh.holes.push(circlePath(0, 0, 0.048));
  const body = mesh(zExt(sh, z0, z1, 0, 8), steel());
  body.name = name + 'Body';
  grp.add(body);
  grp.userData.outline = ratchetOutline390();
  return grp;
}

// ───────────── 띠 경로 ─────────────

function arcZ(c: V2, r: number, a0: number, a1: number, z0: number, z1: number, seg = 14): THREE.Vector3[] {
  const count = Math.max(2, Math.ceil((Math.abs(a1 - a0) / Math.PI) * seg) + 1);
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    const a = a0 + (a1 - a0) * u;
    out.push(new THREE.Vector3(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, z0 + (z1 - z0) * u));
  }
  return tagArc(out, { c: [c[0], c[1], (z0 + z1) / 2], r, ccw: a1 > a0, src: 'arcZ' });
}

/** 직선 가닥 위 중간 점(양 끝 제외) — 엇갈림 자리에서 z 를 벌린다(코사인 봉우리, 끝에서 0) */
function strandZ(p: [number, number], q: [number, number], z: number, dir: 1 | -1, sc: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const n = 16;
  const w = 0.25;
  for (let i = 1; i < n; i++) {
    const s = i / n;
    const d = Math.abs(s - sc);
    const bump = d < w ? 0.5 * (1 + Math.cos((Math.PI * d) / w)) : 0;
    out.push(new THREE.Vector3(p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, z + dir * Z_SPLIT * bump));
  }
  return out;
}

export const Z_C = 0.155;
export const Z_D1 = -0.003;
export const Z_D2 = 0.023;
/** 엇갈림 자리에서 두 가닥을 앞뒤로 더 벌린 양(설계표 틈 0.006 → 0.018) */
const Z_SPLIT = 0.006;

/** 띠 C·D 점열 — A 쪽 끝 원호만 β 로 다시 만들고 나머지는 고정 */
export function bandPaths390(beta: number): { C: THREE.Vector3[]; D: THREE.Vector3[] } {
  const a = K390.A_PIVOT;
  const f = K390.F;
  const rb = K390.RB;
  const rp = K390.RP;
  const go = Math.PI + K390.GAMMA_O; // 204.069°
  const gx = Math.PI + K390.GAMMA_X; // 234.655°
  // 띠 C — 열림
  const C = [
    ...arcPoints(a, rb, 182 * DEG + beta, go, Z_C),
    ...arcPoints(f, rp, go, TAU - K390.GAMMA_O, Z_C, 20),
    ...arcPoints(a, rb, TAU - K390.GAMMA_O, 358 * DEG + beta, Z_C)
  ];
  // 띠 D — 엇걸림(왼쪽 가닥은 뒤 z, 오른쪽 가닥은 앞 z)
  const pa = (ang: number, c: V2, r: number): [number, number] => [c[0] + r * Math.cos(ang), c[1] + r * Math.sin(ang)];
  const D = [
    ...arcPoints(a, rb, 182 * DEG + beta, gx, Z_D1),
    ...strandZ(pa(gx, a, rb), pa(K390.GAMMA_X, f, rp), Z_D1, -1, 0.75),
    ...arcZ(f, rp, K390.GAMMA_X, -gx, Z_D1, Z_D2, 20),
    ...strandZ(pa(Math.PI - K390.GAMMA_X, f, rp), pa(TAU - K390.GAMMA_X, a, rb), Z_D2, 1, 0.25),
    ...arcPoints(a, rb, TAU - K390.GAMMA_X, 358 * DEG + beta, Z_D2)
  ];
  return { C, D };
}
