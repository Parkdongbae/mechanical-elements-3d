// 370 거울 연마 운동 전용 키트 — 상수 K370, 닫힌 식 자세(state370), 돌쩌귀 걸쇠(핀에 매단 폴)의 밂 각 식(alpha370)과
// 접촉 각 찾기(pawlContact370 — 바퀴 윤곽에 코가 닿는 각, 이분법), 긴 막대·걸쇠 묶음·편심·편심 막대·크랭크 부품·틀·연마판·문지른 자취 형상.
// 설계표 docs/mm507-sheets/370.md 의 치수·식 그대로. 크랭크 각만 시간표, 걸쇠 각은 팔 위치·바퀴 각·래칫 윤곽의 접촉으로 정한다.
import * as THREE from 'three';
import { brass, castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { circlePath, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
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
  /** 걸쇠 돌쩌귀 핀 — 미끄럼 토막 중심 기준 자리 */
  PIVOT: [-0.43, -0.03] as V2,
  /** 돌쩌귀 핀 → 걸쇠 코(코 핀 중심) 길이 */
  ELL: 0.17,
  R_TIP: 0.015,
  TEETH: 24,
  R_OUT: 0.4,
  R_ROOT: 0.34,
  Q: 15 * DEG,
  V_ENG: -0.039617,
  A_ENG: 172.145 * DEG,
  PSI0: -5.49 * DEG,
  TH0: 4.857176,
  PERIOD: 48,
  HANDLE_R: 0.45
};

// ───────────── 닫힌 식 ─────────────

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
  const ex = bx - ax;
  const ey = by - ay;
  const det = -dx * ey + dy * ex;
  if (Math.abs(det) < 1e-12) return Math.hypot(px, py) < R_ROOT;
  const s = (-ax * ey + ay * ex) / det;
  return Math.hypot(px, py) < s;
}

/** 걸쇠 코 원(바퀴 로컬 점 (px,py), 반지름 R_TIP)과 바퀴 윤곽의 틈 — 겹치면 음수 */
export function tipClear370(px: number, py: number): number {
  let dmin = Infinity;
  for (const [a, b] of SEGS) dmin = Math.min(dmin, segDist(px, py, a, b));
  return (insideWheel(px, py) ? -dmin : dmin) - K370.R_TIP;
}

/** 앉은 자리 — 코가 V 홈(곧은 면 각 0 + 앞 이 비탈)에 두 면 다 닿아 앉았을 때 코 중심(바퀴 로컬) */
export const SEAT370: V2 = (() => {
  const { Q, R_OUT, R_ROOT, R_TIP } = K370;
  const A: V2 = [R_OUT * Math.cos(-Q), R_OUT * Math.sin(-Q)];
  const B: V2 = [R_ROOT, 0];
  const ex = B[0] - A[0];
  const ey = B[1] - A[1];
  const l = Math.hypot(ex, ey);
  let nx = -ey / l;
  let ny = ex / l;
  if (nx * A[0] + ny * A[1] < 0) {
    nx = -nx;
    ny = -ny;
  }
  // 중심 (x, −R_TIP): 곧은 면(y = 0)에서 R_TIP, 비탈 선에서 R_TIP
  const x = (R_TIP + A[0] * nx + A[1] * ny + R_TIP * ny) / nx;
  return [x, -R_TIP];
})();
const RHO_S = Math.hypot(SEAT370[0], SEAT370[1]);
const SIG_S = Math.atan2(SEAT370[1], SEAT370[0]);

/** 돌쩌귀 핀 자리(바퀴 중심 기준 막대 좌표) — 미끄럼 토막 중심 (0, 0.195 − v) + PIVOT */
export function pivot370(v: number): V2 {
  return [K370.PIVOT[0], K370.F_TIP - v + K370.PIVOT[1]];
}

/** 밂 각 — 코가 V 홈에 앉은 채 핀이 v 에 있을 때 앉은 자리의 막대 좌표 각 α(rad, π 근처). |핀 − ρ_s∠α| = ℓ 의 닫힌 해 */
export function alpha370(v: number): number {
  const P = pivot370(v);
  const pr = Math.hypot(P[0], P[1]);
  const pa = Math.atan2(P[1], P[0]);
  const c = (pr * pr + RHO_S * RHO_S - K370.ELL * K370.ELL) / (2 * pr * RHO_S);
  const d = Math.acos(Math.max(-1, Math.min(1, c)));
  const a1 = pa + d;
  const a2 = pa - d;
  const off = (a: number): number => Math.abs((((a - Math.PI) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
  return off(a1) < off(a2) ? a1 : a2;
}

/** 걸쇠 코 각 β(핀 → 코 방향, 막대 좌표) — 바퀴가 ψ 에 멈춰 있고 스프링이 코를 바퀴 쪽(β 증가)으로 누를 때의 접촉 각.
 *  직전 각 b0 에서 시작: 겹쳐 있으면 양쪽으로 1e−7 rad 부터 1.3 배씩 넓혀 가장 가까운 빈자리를 찾고, 떠 있으면 안쪽으로 1e−7 부터 1.5 배씩
 *  (0.002 rad 까지) 늘리며 가 경계를 찾고 이분법 44 번(겹침 0). 비탈과 앞 면 사이 창이 아주 좁아도 건너뛰지 않는다. 안쪽으로 가다 이 끝을 넘으면
 *  그대로 다음 비탈까지 떨어진다(딸깍). */
export function pawlContact370(v: number, psi: number, b0: number): number {
  const P = pivot370(v);
  const c = Math.cos(-psi);
  const s = Math.sin(-psi);
  const L = K370.ELL;
  const cl = (b: number): number => {
    const x = P[0] + L * Math.cos(b);
    const y = P[1] + L * Math.sin(b);
    return tipClear370(c * x - s * y, s * x + c * y);
  };
  let lo: number; // 떠 있는 쪽(바깥)
  let hi: number; // 겹친 쪽(안쪽)
  let start = b0;
  if (cl(b0) < 0) {
    // 겹침: 양쪽으로 1e−7 rad 부터 1.3 배씩 넓히며 가장 가까운 빈자리를 찾는다
    let d = 1e-7;
    let side = 0;
    while (d < 0.6) {
      if (cl(b0 - d) >= 0) {
        side = -1;
        break;
      }
      if (cl(b0 + d) >= 0) {
        side = 1;
        break;
      }
      d *= 1.3;
    }
    if (side === 0 || d > 0.02) {
      // 창이 너무 좁아 건너뛰었을 수 있다(밂 시작·끝 바로 곁, 창이 V 홈 앉은 자리로 줄어듦) — 먼저 가장 가까운 V 홈 앉은 자리 쪽 각,
      // 안 되면 b0 ± 0.003 을 1e−6 rad 씩 훑어 가장 가까운 빈자리
      const x0 = P[0] + L * Math.cos(b0);
      const y0 = P[1] + L * Math.sin(b0);
      const aw = Math.atan2(s * x0 + c * y0, c * x0 - s * y0);
      const kq = Math.round((aw - SIG_S) / K370.Q);
      const sw = SIG_S + kq * K370.Q + psi; // 앉은 자리의 막대 좌표 각
      const bf = Math.atan2(RHO_S * Math.sin(sw) - P[1], RHO_S * Math.cos(sw) - P[0]);
      if (Math.abs(bf - b0) < 0.02 && cl(bf) >= -1e-10) return bf;
      let found = 0;
      for (let k = 1; k <= 3000 && !found; k++) {
        if (cl(b0 - k * 1e-6) >= 0) found = -k;
        else if (cl(b0 + k * 1e-6) >= 0) found = k;
      }
      if (!found) return Math.abs(bf - b0) < 0.02 ? bf : b0;
      if (found < 0) {
        lo = b0 + found * 1e-6;
        hi = lo + 1e-6;
        for (let i = 0; i < 30; i++) {
          const m = (lo + hi) / 2;
          if (cl(m) >= 0) lo = m;
          else hi = m;
        }
        return lo;
      }
      side = 1;
      d = found * 1e-6;
    }
    if (side < 0) {
      // 바깥 쪽 빈자리 — 그 안쪽 끝(b0 쪽 경계)이 닿는 자리
      lo = b0 - d;
      hi = b0 - d / 1.3;
      for (let i = 0; i < 44; i++) {
        const m = (lo + hi) / 2;
        if (cl(m) >= 0) lo = m;
        else hi = m;
      }
      return lo;
    }
    start = b0 + d; // 안쪽 빈자리 — 거기서 스프링 쪽으로 더 들어가 닿는 자리
  }
  {
    let d = 1e-7;
    lo = start;
    hi = start + d;
    let n = 0;
    while (cl(hi) >= 0 && n++ < 800) {
      lo = hi;
      d = Math.min(d * 1.5, 0.002);
      hi = lo + d;
    }
  }
  for (let i = 0; i < 44; i++) {
    const m = (lo + hi) / 2;
    if (cl(m) >= 0) lo = m;
    else hi = m;
  }
  return lo;
}

const A_MAX = alpha370(0.055);
const A_ENG = A_MAX - K370.Q;
const PSI0 = A_ENG - SIG_S - 12 * K370.Q;

/** 앉은 걸쇠 각 — 코가 V 홈에 앉았을 때(밂) 핀 v 에서의 β(닫힌 식) */
function seatBeta370(v: number): number {
  const P = pivot370(v);
  const a = alpha370(v);
  return Math.atan2(RHO_S * Math.sin(a) - P[1], RHO_S * Math.cos(a) - P[0]);
}

/** 되돌아오는 반 바퀴 ~ 다음 밂 시작까지 걸쇠 각 표 — 밂 끝(t = 1, 앉은 자리)에서 0.0005 초씩 접촉을 이어 간다.
 *  바퀴·이가 2 초마다 15° 씩 되풀이되므로 tc 만의 함수. BETA_TAB[i] = β(t = 1 + i·H) */
const H_TAB = 0.0005;
const BETA_TAB: number[] = [];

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
  /** 걸쇠 코 각 β(핀 → 코, 막대 좌표) */
  beta: number;
  /** 걸쇠 회전(= β + 90°, 0 이면 코가 핀 바로 아래) */
  phi: number;
  /** 걸쇠 코 중심(바퀴 중심 기준 막대 좌표) */
  nose: V2;
  pushing: boolean;
  /** 걸쇠 단계 — 'push' 밂, 'ride' 물러나며 비탈을 타고 들림, 'drop' 딸깍 떨어져 다음 이 앞에 있음 */
  phase: 'push' | 'ride' | 'drop';
  W: V2;
}

/** 걸쇠 각을 뺀 자세(자취 계산용 — 가볍다) */
function pose370(t: number): Omit<State370, 'beta' | 'phi' | 'nose' | 'phase'> {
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
  const g = alpha370(v);
  const pushing = tc <= 1 && g > A_ENG;
  let psi: number;
  if (tc <= 1) psi = PSI0 + Q * n + Math.min(Math.max(g - A_ENG, 0), Q);
  else psi = PSI0 + Q * (n + 1);
  const ca = Math.cos(gamma + psi);
  const sa = Math.sin(gamma + psi);
  const W: V2 = [M[0] + ca * 0.34 - sa * 0.34, M[1] + sa * 0.34 + ca * 0.34];
  return { theta, K, u, gamma, M, E, uc, Pc, v, tc, psi, pushing, W };
}

(() => {
  let b = seatBeta370(pose370(1).v);
  BETA_TAB.push(b);
  for (let i = 1; ; i++) {
    const t = 1 + i * H_TAB;
    const p = pose370(t);
    if (t > 2 && p.pushing) break;
    b = pawlContact370(p.v, p.psi, b);
    BETA_TAB.push(b);
  }
})();

/** 딸깍 시각(tc) — 표에서 걸쇠 각이 가장 크게 뛰는 칸(이 끝을 넘어 다음 비탈로 떨어짐, 약 1.838 초 = 크랭크 249°) */
export const T_CLICK370 = (() => {
  let best = 0;
  let at = 0;
  for (let i = 1; i < BETA_TAB.length; i++) {
    const d = BETA_TAB[i]! - BETA_TAB[i - 1]!;
    if (d > best) {
      best = d;
      at = i;
    }
  }
  return 1 + at * H_TAB;
})();

/** t(초) → 자세. 크랭크 각 θ = 4.857176 + π·t 만 시간표, 걸쇠 각은 접촉으로 */
export function state370(t: number): State370 {
  const p = pose370(t);
  const P = pivot370(p.v);
  let beta: number;
  if (p.pushing) beta = seatBeta370(p.v); // 밂: 코가 V 홈에 앉아 있다
  else {
    // 표의 바로 앞 칸 각에서 접촉을 이어 찾는다(딸깍이 그 사이에 있으면 여기서 떨어진다)
    const tr = p.tc >= 1 ? p.tc - 1 : p.tc + 1;
    const i = Math.min(BETA_TAB.length - 1, Math.max(0, Math.floor(tr / H_TAB)));
    beta = pawlContact370(p.v, p.psi, BETA_TAB[i]!);
  }
  const nose: V2 = [P[0] + K370.ELL * Math.cos(beta), P[1] + K370.ELL * Math.sin(beta)];
  const phase = p.pushing ? 'push' : p.tc > 1 && p.tc < T_CLICK370 ? 'ride' : 'drop';
  return { ...p, beta, phi: beta + Math.PI / 2, nose, phase };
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

/** 띠 윤곽 — 중심 꺾은선 pts 를 반폭 hw 로 두른 다각형(모서리 맞댐, 끝은 네모) */
function stripShape(pts: V2[], hw: number): THREE.Shape {
  const L: V2[] = [];
  const R: V2[] = [];
  const nrm = (a: V2, b: V2): V2 => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy);
    return [-dy / l, dx / l];
  };
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    let n: V2;
    if (i === 0) n = nrm(p, pts[1]!);
    else if (i === pts.length - 1) n = nrm(pts[i - 1]!, p);
    else {
      const n0 = nrm(pts[i - 1]!, p);
      const n1 = nrm(p, pts[i + 1]!);
      const mx = n0[0] + n1[0];
      const my = n0[1] + n1[1];
      const k = 1 / Math.max(0.3, (mx * n0[0] + my * n0[1]) / Math.hypot(mx, my)) / Math.hypot(mx, my);
      n = [mx * k, my * k];
    }
    L.push([p[0] + hw * n[0], p[1] + hw * n[1]]);
    R.push([p[0] - hw * n[0], p[1] - hw * n[1]]);
  }
  return shapeFrom([...L, ...R.reverse()]);
}

/** 걸쇠(돌쩌귀 폴) 중심선 — 핀(원점)에서 바깥(−x)으로 휘어 나갔다가 코 (0, −ℓ) 로 돌아오는 갈고리(판화의 휜 걸쇠) */
const PAWL_CTRL: V2 = [-0.08, -0.085];
const PAWL_HW = 0.017;
function pawlCurve(u: number): { c: V2; t: V2 } {
  const L = K370.ELL;
  const P1 = PAWL_CTRL;
  const P2: V2 = [0, -L];
  const a = (1 - u) * (1 - u);
  const b = 2 * u * (1 - u);
  const d = u * u;
  const c: V2 = [b * P1[0] + d * P2[0], b * P1[1] + d * P2[1]];
  const tx = 2 * (1 - u) * P1[0] + 2 * u * (P2[0] - P1[0]);
  const ty = 2 * (1 - u) * P1[1] + 2 * u * (P2[1] - P1[1]);
  const l = Math.hypot(tx, ty);
  void a;
  return { c, t: [tx / l, ty / l] };
}

/** 걸쇠 윤곽(걸쇠 로컬, 원점 = 돌쩌귀 핀) — 휜 띠 + 양 끝 반원, 핀 구멍 */
function pawlShape(): THREE.Shape {
  const N = 28;
  const hw = PAWL_HW;
  const side1: V2[] = [];
  const side2: V2[] = [];
  for (let i = 0; i <= N; i++) {
    const { c, t } = pawlCurve(i / N);
    const n: V2 = [-t[1], t[0]];
    side1.push([c[0] + hw * n[0], c[1] + hw * n[1]]);
    side2.push([c[0] - hw * n[0], c[1] - hw * n[1]]);
  }
  const s = new THREE.Shape();
  s.moveTo(...side1[0]!);
  for (let i = 1; i <= N; i++) s.lineTo(...side1[i]!);
  const tE = pawlCurve(1).t;
  const aE = Math.atan2(tE[0], -tE[1]); // n 방향 각
  s.absarc(0, -K370.ELL, hw, aE, aE - Math.PI, true);
  for (let i = N; i >= 0; i--) s.lineTo(...side2[i]!);
  const t0 = pawlCurve(0).t;
  const a0 = Math.atan2(-t0[0], t0[1]); // −n 방향 각
  s.absarc(0, 0, hw, a0, a0 - Math.PI, true);
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.0085));
  return s;
}

/** 스프링이 미는 걸쇠 등 점(걸쇠 로컬) — 휜 등 바깥 가장자리 */
const PAWL_B: V2 = (() => {
  const { c, t } = pawlCurve(0.45);
  return [c[0] + (PAWL_HW + 0.003) * t[1], c[1] - (PAWL_HW + 0.003) * t[0]];
})();
const PHI_REF = 14 * DEG;
/** 스프링 받침 기둥(토막 로컬) — 기준 걸쇠 각에서 등 점을 바퀴 쪽으로 미는 방향 뒤로 0.075 */
const SPRING_A: V2 = (() => {
  const c = Math.cos(PHI_REF);
  const s = Math.sin(PHI_REF);
  const B: V2 = [K370.PIVOT[0] + c * PAWL_B[0] - s * PAWL_B[1], K370.PIVOT[1] + s * PAWL_B[0] + c * PAWL_B[1]];
  const r: V2 = [B[0] - K370.PIVOT[0], B[1] - K370.PIVOT[1]];
  const l = Math.hypot(r[0], r[1]);
  const d: V2 = [-r[1] / l, r[0] / l]; // 반시계(코가 바퀴 쪽) 방향
  return [B[0] - 0.075 * d[0], B[1] - 0.075 * d[1]];
})();

export interface Click370 {
  /** 막대 자식 — 위치 y = −u_c 로 움직인다(걸쇠 토막 중심 = 편심 막대 핀) */
  group: THREE.Group;
  /** 막대에 고정된 안내 띠 둘 */
  strips: THREE.Mesh;
  /** 돌쩌귀 걸쇠 묶음(원점 = 돌쩌귀 핀, rotation.z = φ) */
  pawl: THREE.Group;
  spring: THREE.Mesh;
  /** 걸쇠 회전 φ 에 맞춰 걸쇠·스프링을 놓는다 */
  setPhi(phi: number): void;
}

const ZP0 = -0.039; // 걸쇠 판 뒤
const ZP1 = -0.022; // 걸쇠 판 앞

/** 걸쇠 미끄럼 토막·안내 띠·팔(+스프링 받침)·돌쩌귀 핀·돌쩌귀 걸쇠(코 핀)·코일 스프링 */
export function click370(): Click370 {
  const group = new THREE.Group();
  group.name = 'clickAssembly';
  const slide = named(mesh(new THREE.BoxGeometry(0.12, 0.1, 0.04), brass()), 'clickSlide');
  slide.position.set(0, 0, -0.06);
  const pin = named(mesh(zRod(0.015, -0.04, -0.01), steel()), 'clickSlidePin');
  // 팔: 토막 → 돌쩌귀 핀 → 스프링 받침(놋쇠, 토막과 한 몸), z −0.065 ~ −0.045
  const PV = K370.PIVOT;
  const arm = named(mesh(zExt(stripShape([[-0.04, 0], [PV[0], PV[1]], SPRING_A], 0.018), -0.065, -0.045, 0.002), brass()), 'clickArm');
  const hinge = named(mesh(merge([zRod(0.008, -0.065, -0.0215, 0, 0, 20), zRod(0.014, -0.0215, -0.017, 0, 0.002, 24)]), steel()), 'clickHinge');
  hinge.position.set(PV[0], PV[1], 0);
  const post = named(mesh(merge([zRod(0.008, -0.065, -0.019, 0, 0.002, 20)]), steel()), 'springPost');
  post.position.set(SPRING_A[0], SPRING_A[1], 0);
  // 돌쩌귀 걸쇠(빨강) + 코 핀(강철, 바퀴 층까지 뒤로)
  const pawl = new THREE.Group();
  pawl.name = 'pawlGroup';
  pawl.position.set(PV[0], PV[1], 0);
  const body = named(mesh(zExt(pawlShape(), ZP0, ZP1, 0.002, 24), paint(0xc8553d)), 'click');
  const tip = named(mesh(zRod(K370.R_TIP, -0.2, ZP1 + 0.001, 0.002, 0.002, 24), steel()), 'clickTip');
  tip.position.set(0, -K370.ELL, 0);
  pawl.add(body, tip);
  // 코일 스프링(밝은 강철) — 받침 기둥에서 걸쇠 등까지, 걸쇠를 바퀴 쪽으로 늘 민다
  const spring = coilSpring(0.013, 0.003, 6);
  spring.name = 'clickSpring';
  spring.material = steel({ color: 0xf4f7fa });
  spring.position.set(SPRING_A[0], SPRING_A[1], (ZP0 + ZP1) / 2);
  group.add(slide, pin, arm, hinge, post, pawl, spring);
  // 안내 띠(막대에 고정)
  const strips = named(
    mesh(merge([box(-0.09, -0.062, -1.36, -1.08, -0.08, -0.07), box(0.062, 0.09, -1.36, -1.08, -0.08, -0.07)]), brass()),
    'guideStrips'
  );
  const setPhi = (phi: number): void => {
    pawl.rotation.z = phi;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const bx = PV[0] + c * PAWL_B[0] - s * PAWL_B[1];
    const by = PV[1] + s * PAWL_B[0] + c * PAWL_B[1];
    const dx = bx - SPRING_A[0];
    const dy = by - SPRING_A[1];
    spring.rotation.z = Math.atan2(dy, dx);
    spring.scale.x = Math.hypot(dx, dy);
  };
  setPhi(PHI_REF);
  return { group, strips, pawl, spring, setPhi };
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
