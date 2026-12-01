// 092 인형 뽑기의 집게 — 식과 링크 모양. 설계표 docs/modern100-sheets/092.md
// 식은 시각 c = mod(t, 15) 만의 닫힌 식. 모양 도우미는 three 만 쓴다(repo 파일을 가져오지 않아 node 로 정점을 검산할 수 있다).
// 집게 로컬: 통 밑 기준 y = 0, 발의 평면에서 x = 바깥쪽 r, y = 위, z = 두께. 크기를 곱하기 전의 값이다.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export const T = 15;

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mod = (a: number, n: number): number => ((a % n) + n) % n;
export const S = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

// ───────────── 네 점 링크 ─────────────
export const HX = 0.36;
export const HY = 0.1;
export const PXC = 0.15;
export const PY0 = -0.36;
export const A_LEN = 0.4;
/** 고리 길이: 열린 발의 P → M 각이 −4° 일 때 H 와 M 의 거리 */
export const L_LINK = Math.hypot(PXC + A_LEN * Math.cos(4 * DEG) - HX, PY0 - A_LEN * Math.sin(4 * DEG) - HY);
export const U_MAX = 0.2;
/** 인형을 잡은 때 막대가 오른 거리 */
export const U_HOLD = 0.13;

export interface Pose {
  px: number;
  py: number;
  mx: number;
  my: number;
  /** 발(P → M)의 각 */
  psi: number;
  /** 고리(H → M)의 각 */
  hm: number;
}
export const newPose = (): Pose => ({ px: PXC, py: PY0, mx: 0, my: 0, psi: 0, hm: 0 });

/** 막대가 u 올랐을 때의 링크 자세. M 은 P 에서 H 로 갈 때 오른쪽(바깥쪽) 교점 */
export function pose(u: number, o: Pose): Pose {
  const px = PXC;
  const py = PY0 + u;
  const dx = HX - px;
  const dy = HY - py;
  const d = Math.hypot(dx, dy);
  const k = (d * d + A_LEN * A_LEN - L_LINK * L_LINK) / (2 * d);
  const b = Math.sqrt(Math.max(0, A_LEN * A_LEN - k * k));
  const ex = dx / d;
  const ey = dy / d;
  o.px = px;
  o.py = py;
  o.mx = px + k * ex + b * ey;
  o.my = py + k * ey - b * ex;
  o.psi = Math.atan2(o.my - py, o.mx - px);
  o.hm = Math.atan2(o.my - HY, o.mx - HX);
  return o;
}

// ───────────── 발의 모양(잡은 자세에서 만든 P 기준 점) ─────────────
const G0 = pose(U_HOLD, newPose());
const toLocal = (wx: number, wy: number): [number, number] => {
  const dx = wx - G0.px;
  const dy = wy - G0.py;
  const c = Math.cos(-G0.psi);
  const s = Math.sin(-G0.psi);
  return [dx * c - dy * s, dx * s + dy * c];
};
/** 잡은 자세의 세계 점 (.50, −.72), (.46, −.92), T(.2785116951, −1.05) 를 발의 로컬로 */
export const FOOT_Q1: [number, number] = toLocal(0.5, -0.72);
export const FOOT_Q2: [number, number] = toLocal(0.46, -0.92);
export const FOOT_T: [number, number] = toLocal(0.2785116951, -1.05);
/** 발의 중심선(P 기준): P, M, Q1, Q2, T */
export const FOOT_LINE: [number, number][] = [[0, 0], [A_LEN, 0], FOOT_Q1, FOOT_Q2, FOOT_T];
export const TUBE_R = 0.03;
export const TIP_R = 0.04;
export const DOLL_R = 0.3;
/** 인형 중심의 높이: 발끝이 중심보다 35° 아래에서 닿는다 */
export const YB = -1.05 + (DOLL_R + TIP_R) * Math.sin(35 * DEG);

/** 발끝 T 의 위치(집게 로컬, r·y) */
export function tipAt(p: Pose, out: [number, number]): [number, number] {
  const c = Math.cos(p.psi);
  const s = Math.sin(p.psi);
  out[0] = p.px + FOOT_T[0] * c - FOOT_T[1] * s;
  out[1] = p.py + FOOT_T[0] * s + FOOT_T[1] * c;
  return out;
}

// ───────────── 시간표 ─────────────
export interface Doll {
  x: number;
  y: number;
  z: number;
  size: number;
  show: boolean;
}
export const newDoll = (): Doll => ({ x: 0, y: 0, z: 0, size: 1, show: true });

export interface Run {
  c: number;
  /** 집게(통 밑)의 세계 위치 */
  x: number;
  y0: number;
  z: number;
  /** 0 ~ 1: 감는 바퀴가 푼 정도 */
  lower: number;
  u: number;
  coil: boolean;
  doll: Doll;
}
export const newRun = (): Run => ({ c: 0, x: 0, y0: 0, z: 0, lower: 0, u: 0, coil: false, doll: newDoll() });

/** 0단계: 줄이 풀리는 양 */
export const DROP0 = 0.7725078;
export const Y0_TOP0 = 2.1;
export const DOLL0_HOME_X = 0.45;
export const DOLL0_HOME_Z = -0.15;
export const DOLL0_HOME_Y = 0.9;
export const DOLL0_R = 0.15;
export const HOLE_X = -0.95;
export const HOLE_Z = 0.35;
export const FLOOR_ROOM_Y = 0.39;

/** 0단계(k .5). 도는 인형의 중심 높이는 y0 + .5·YB */
export function run0(t: number, o: Run): Run {
  const c = mod(t, T);
  o.c = c;
  o.x = -0.95 + 1.4 * (S((c - 0.6) / 1.8) - S((c - 9.1) / 1.8));
  o.z = 0.35 - 0.5 * (S((c - 2.4) / 1.2) - S((c - 7.9) / 1.2));
  o.lower = S((c - 3.8) / 1.5) - S((c - 6.4) / 1.5);
  o.y0 = Y0_TOP0 - DROP0 * o.lower;
  o.u = U_HOLD * (S((c - 5.4) / 0.7) - S((c - 11.2) / 0.3));
  o.coil = c >= 5.4 && c < 11.2;
  const d = o.doll;
  d.show = true;
  d.size = 1;
  if (c < 6.4) {
    d.x = DOLL0_HOME_X;
    d.y = DOLL0_HOME_Y;
    d.z = DOLL0_HOME_Z;
  } else if (c < 11.2) {
    d.x = o.x;
    d.y = o.y0 + 0.5 * YB;
    d.z = o.z;
  } else if (c < 13) {
    d.x = HOLE_X;
    d.y = Math.max(FLOOR_ROOM_Y, Y0_TOP0 + 0.5 * YB - 3 * (c - 11.2) * (c - 11.2));
    d.z = HOLE_Z;
    if (c >= 12.2 && c < 12.7) d.z += 0.8 * S((c - 12.2) / 0.5);
    else if (c >= 12.7) {
      d.z += 0.8;
      d.size = 1 - S((c - 12.7) / 0.3);
    }
  } else if (c < 13.2) {
    d.show = false;
    d.size = 0;
    d.x = DOLL0_HOME_X;
    d.y = 0.75;
    d.z = DOLL0_HOME_Z;
  } else if (c < 14) {
    const q = S((c - 13.2) / 0.8);
    d.size = q;
    d.x = DOLL0_HOME_X;
    d.y = 0.75 + 0.15 * q;
    d.z = DOLL0_HOME_Z;
  } else {
    d.x = DOLL0_HOME_X;
    d.y = DOLL0_HOME_Y;
    d.z = DOLL0_HOME_Z;
  }
  return o;
}

/** 0단계 「지금」의 글 번호 */
export function phase0(c: number): number {
  return c < 0.6 ? 0 : c < 2.4 ? 1 : c < 3.8 ? 2 : c < 5.4 ? 3 : c < 6.4 ? 4 : c < 7.9 ? 5 : c < 9.1 ? 6 : c < 11.2 ? 7 : c < 12.2 ? 8 : c < 13.2 ? 9 : c < 14 ? 10 : 0;
}
export const PHASE0 = [
  '위에서 기다림',
  '수레가 오른쪽으로 감',
  '틀이 뒤로 감',
  '줄을 풀어 집게를 내림',
  '발을 오므림',
  '줄을 감아 올림',
  '틀이 앞으로 감',
  '수레가 왼쪽으로 감',
  '발을 벌려 인형을 놓음',
  '손이 인형을 꺼냄',
  '다른 인형을 채움'
];

/** 1단계(k .85) */
export const Y0_TOP1 = 1.67173;
export const DROP1 = 0.45;
export const DOLL1_R = 0.255;
export const DOLL1_REST_Y = 0.495;
export function run1(t: number, o: Run): Run {
  const c = mod(t, T);
  o.c = c;
  o.x = 0;
  o.z = 0;
  o.lower = S((c - 0.5) / 1.5) - S((c - 3.3) / 1.7) + S((c - 8) / 1.7) - S((c - 11.4) / 1.5);
  o.y0 = Y0_TOP1 - DROP1 * o.lower;
  o.u = U_HOLD * (S((c - 2.1) / 0.7) - S((c - 10.1) / 0.7));
  o.coil = c >= 2.1 && c < 10.1;
  const d = o.doll;
  d.show = true;
  d.size = 1;
  d.x = 0;
  d.z = 0;
  d.y = c >= 3.3 && c < 9.7 ? o.y0 + 0.85 * YB : DOLL1_REST_Y;
  return o;
}
export function phase1(c: number): number {
  return c < 0.5 ? 7 : c < 2.1 ? 0 : c < 3.3 ? 1 : c < 5 ? 2 : c < 8 ? 3 : c < 10.1 ? 4 : c < 11.4 ? 5 : c < 12.9 ? 6 : 7;
}
export const PHASE1 = ['집게를 내림', '발을 오므림', '들어 올림', '들고 있음', '내려놓음', '발을 벌림', '빈 집게를 올림', '기다림'];

/** 2단계(k 1.3) 자동 */
export function u2(t: number): number {
  const c = mod(t, T);
  return U_MAX * (S((c - 1.5) / 0.9) - S((c - 5.5) / 0.9) + S((c - 8.5) / 0.9) - S((c - 12.5) / 0.9));
}
export const coil2 = (t: number): boolean => {
  const c = mod(t, T);
  return (c >= 1.5 && c < 5.5) || (c >= 8.5 && c < 12.5);
};

// ───────────── 줄·전선·감는 바퀴 ─────────────
export const REEL0_R = 0.07;
export const REEL1_R = 0.12;
export const rope0 = (y0: number): number => 2.5 - y0;
export const cord0 = (y0: number): number => 2.34 - y0;
export const rope1 = (y0: number): number => 2.24 - y0;
export const cord1 = (y0: number): number => 1.92 - y0;
export const reel0Rot = (lower: number): number => -(DROP0 * lower) / REEL0_R;
export const reel1Rot = (lower: number): number => -(DROP1 * lower) / REEL1_R;
export const cartWheelRot = (x: number): number => -(x + 0.95) / 0.045;
export const gantryWheelRot = (z: number): number => (z - 0.35) / 0.05;
/** 벌리는 용수철의 길이(크기를 곱하기 전) */
export const springLen = (u: number): number => 0.28 - u;

// ───────────── 모양 도우미(three) ─────────────
/** 병합 가능하게 정리하고 주름 법선을 준다 */
export function mergeG(list: THREE.BufferGeometry[], crease = 36): THREE.BufferGeometry {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
    if (!n.getAttribute('normal')) n.computeVertexNormals();
    if (!n.getAttribute('uv')) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.getAttribute('position').count * 2), 2));
    return n;
  });
  const out = mergeGeometries(flat, false);
  if (!out) throw new Error('mergeGeometries failed');
  out.scale(1000, 1000, 1000);
  const cr = toCreasedNormals(out, crease * DEG);
  cr.scale(0.001, 0.001, 0.001);
  return cr;
}

export function circleAt(cx: number, cy: number, r: number): THREE.Path {
  const p = new THREE.Path();
  p.absarc(cx, cy, r, 0, TAU, true);
  return p;
}

/** z0 ~ z1 로 눌러 만든 판(모양은 x–y 평면) */
export function zExtrude(shape: THREE.Shape, z0: number, z1: number, seg = 20): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: seg });
  g.translate(0, 0, z0);
  return g;
}

export function stadium(x0: number, y0: number, x1: number, y1: number, w: number): THREE.Shape {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const s = new THREE.Shape();
  s.absarc(x1, y1, w, ang - Math.PI / 2, ang + Math.PI / 2, false);
  s.absarc(x0, y0, w, ang + Math.PI / 2, ang + Math.PI * 1.5, false);
  s.closePath();
  return s;
}

/** 두 점을 잇는 원기둥(r) */
export function tubeBetween(a: [number, number], b: [number, number], r: number, seg = 18): THREE.BufferGeometry {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, false);
  g.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2);
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
  return g;
}

export function ballAt(p: [number, number], r: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(r, 22, 14);
  g.translate(p[0], p[1], 0);
  return g;
}

export const FOOT_PLATE_Z = 0.02;
export const EAR_R = 0.03;
export const HOLE_R = 0.018;
export const PIN_R = 0.016;
/** M 에서 첫 둥근 관 공의 중심까지 거리(고리 판의 귀와 겹치지 않게) */
export const S0_DIST = 0.04;

/** 발의 점들(P 기준, 중심선): 판 P→M, M 에서 .04 떨어진 S0, Q1, Q2, T */
export function footPoints(): { s0: [number, number]; q1: [number, number]; q2: [number, number]; t: [number, number] } {
  const ex = FOOT_Q1[0] - A_LEN;
  const ey = FOOT_Q1[1];
  const l = Math.hypot(ex, ey);
  return { s0: [A_LEN + (ex / l) * S0_DIST, (ey / l) * S0_DIST], q1: FOOT_Q1, q2: FOOT_Q2, t: FOOT_T };
}

/** 집게 발 하나(주황): P 의 둥근 귀와 구멍, M 까지 판, M 부터 둥근 관과 꺾인 곳의 공, 발끝 공 */
export function footGeo(): THREE.BufferGeometry {
  const t = Math.sqrt(EAR_R * EAR_R - 0.024 * 0.024);
  const a0 = Math.atan2(0.024, t);
  const sh = new THREE.Shape();
  sh.moveTo(A_LEN - t, 0.024);
  sh.lineTo(t, 0.024);
  sh.absarc(0, 0, EAR_R, a0, TAU - a0, false);
  sh.lineTo(A_LEN - t, -0.024);
  sh.absarc(A_LEN, 0, EAR_R, Math.PI + a0, Math.PI - a0 + TAU, false);
  sh.closePath();
  sh.holes.push(circleAt(0, 0, HOLE_R), circleAt(A_LEN, 0, HOLE_R));
  const parts: THREE.BufferGeometry[] = [zExtrude(sh, -FOOT_PLATE_Z, FOOT_PLATE_Z, 24)];
  const f = footPoints();
  parts.push(tubeBetween(f.s0, f.q1, TUBE_R), tubeBetween(f.q1, f.q2, TUBE_R), tubeBetween(f.q2, f.t, TUBE_R));
  parts.push(ballAt(f.s0, TUBE_R), ballAt(f.q1, TUBE_R), ballAt(f.q2, TUBE_R), ballAt(f.t, TIP_R));
  return mergeG(parts, 40);
}

/** 고리(파랑): H 가 원점, M 쪽이 +x 로 길이 L. 판 둘(z ±(.027~.041)) */
export function linkGeo(): THREE.BufferGeometry {
  const sh = stadium(0, 0, L_LINK, 0, 0.023);
  sh.holes.push(circleAt(0, 0, HOLE_R), circleAt(L_LINK, 0, HOLE_R));
  return mergeG([zExtrude(sh, 0.027, 0.041, 24), zExtrude(sh, -0.041, -0.027, 24)], 40);
}

/** 막대의 P 쪽 귀 둘(막대 그룹 로컬, 막대 그룹 원점 = 허브 가운데). P = (.15, 0) */
export function plungerEarGeo(): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(0.11, -0.03);
  sh.lineTo(0.17, -0.03);
  sh.lineTo(0.17, 0.03);
  sh.lineTo(0.11, 0.03);
  sh.closePath();
  sh.holes.push(circleAt(PXC, 0, HOLE_R));
  return mergeG([zExtrude(sh, 0.026, 0.04, 24), zExtrude(sh, -0.04, -0.026, 24)], 40);
}

/** 통 고리의 H 쪽 귀 둘(통 로컬). H = (.36, .10) */
export function holderEarGeo(): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(0.29, 0.05);
  sh.lineTo(0.39, 0.05);
  sh.lineTo(0.39, 0.15);
  sh.lineTo(0.29, 0.15);
  sh.closePath();
  sh.holes.push(circleAt(HX, HY, HOLE_R));
  return mergeG([zExtrude(sh, 0.046, 0.06, 24), zExtrude(sh, -0.06, -0.046, 24)], 40);
}

/** 목: 허브에서 귀까지 */
export function neckBox(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.115 - 0.08, 0.04, 0.06);
  g.translate((0.115 + 0.08) / 2, 0, 0);
  return g;
}

/** 세 발의 방향 */
export const ALPHA = [0, 120, 240].map((d) => d * DEG);
