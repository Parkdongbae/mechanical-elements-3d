// 058 짐 쌓는 로봇의 나란한 팔 — 식(three 없음, node 로 그대로 검산). 설계표 docs/modern100-sheets/058.md
// 좌표는 돌림대(turn 그룹)의 로컬: +x 가 팔을 뻗는 쪽, y 가 위, +z 가 보조 막대와 모터가 있는 쪽. 모든 값은 시각 t 만의 닫힌 식이다(T = 15초).
export const DEG = Math.PI / 180;
export const PERIOD = 15;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** 5차 다항식 S(u) = v³(v(6v−15)+10) */
export function S(u: number): number {
  const v = clamp01(u);
  return v * v * v * (v * (6 * v - 15) + 10);
}
/** 0~1 사이의 한 번 부드럽게 올랐다 내리는 봉우리(최대 1) */
export function F(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  return 1.299038105676658 * Math.sin(Math.PI * u) * Math.sin(2 * Math.PI * u);
}

// ───────────── 연결 ─────────────
export const A_X = 0.1; // 어깨 A (돌림대 로컬)
export const A_Y = 0.8;
export const L_A = 1.2; // 아래 팔 A → B
export const L_B = 1.2; // 위 팔 B → C
export const P_VEC: readonly [number, number] = [-0.3, 0]; // P = A + p, Q = B + p
export const R_VEC: readonly [number, number] = [0.28 * Math.cos(80 * DEG), 0.28 * Math.sin(80 * DEG)]; // R = B + r, S = C + r
export const TOOL_DX = 0.26; // 도구의 세로축은 C 에서 +x 로
export const TURN_TO_A = 0.1; // 돌림축에서 어깨까지

export interface Pose {
  alpha: number;
  beta: number;
  bx: number;
  by: number;
  cx: number;
  cy: number;
  px: number;
  py: number;
  qx: number;
  qy: number;
  rx: number;
  ry: number;
  sx: number;
  sy: number;
}
export const newPose = (): Pose => ({ alpha: 0, beta: 0, bx: 0, by: 0, cx: 0, cy: 0, px: 0, py: 0, qx: 0, qy: 0, rx: 0, ry: 0, sx: 0, sy: 0 });

/** 두 각(수평에서 잰 α, β)에서 모든 점 */
export function poseOf(alpha: number, beta: number, o: Pose): Pose {
  o.alpha = alpha;
  o.beta = beta;
  o.bx = A_X + L_A * Math.cos(alpha);
  o.by = A_Y + L_A * Math.sin(alpha);
  o.cx = o.bx + L_B * Math.cos(beta);
  o.cy = o.by + L_B * Math.sin(beta);
  o.px = A_X + P_VEC[0];
  o.py = A_Y + P_VEC[1];
  o.qx = o.bx + P_VEC[0];
  o.qy = o.by + P_VEC[1];
  o.rx = o.bx + R_VEC[0];
  o.ry = o.by + R_VEC[1];
  o.sx = o.cx + R_VEC[0];
  o.sy = o.cy + R_VEC[1];
  return o;
}

/** 손목 높이 yC 와 돌림축에서 도구까지의 거리 D → α, β (늘 팔꿈치가 위로 간 해) */
export function anglesFor(yC: number, D: number, out: { alpha: number; beta: number }): void {
  const X = D - (TURN_TO_A + TOOL_DX);
  const Y = yC - A_Y;
  const d = Math.hypot(X, Y);
  const a = L_A;
  const alpha = Math.atan2(Y, X) + Math.acos(clamp(d / (2 * a), -1, 1));
  out.alpha = alpha;
  out.beta = Math.atan2(Y - a * Math.sin(alpha), X - a * Math.cos(alpha));
}

// ───────────── 0단계: 상자를 옮겨 쌓고 다시 내린다 ─────────────
export const Y_UP = 1.72;
export const BASE_START = 0.5; // 시작 받침 위에서 상자 밑 높이
export const BASE_END = 0.64; // 쌓은 자리(고정 상자 위)
export const GRAB_DY = 0.58; // 손목 높이 − 상자 밑 높이
export const D_REST = 1.5;
export const PHI_START = -70 * DEG;
export const PHI_END = 10 * DEG;
/** 0단계 로봇의 돌림축(세계 x, z) */
export const AXIS0: readonly [number, number] = [-0.75, -0.55];
export const START_XZ: readonly [number, number] = [AXIS0[0] + D_REST * Math.cos(PHI_START), AXIS0[1] - D_REST * Math.sin(PHI_START)];
export const END_XZ: readonly [number, number] = [AXIS0[0] + D_REST * Math.cos(PHI_END), AXIS0[1] - D_REST * Math.sin(PHI_END)];

export interface Cycle {
  c: number;
  h: number;
  u: number;
  phi: number;
  D: number;
  yC: number;
  j: number;
  /** 1.4 ≤ u < 5.8 이면 상자가 집게를 따른다 */
  held: boolean;
  /** 상자가 놓여 있을 때(잡히지 않은 때) 도착 쪽인가 */
  atEnd: boolean;
  /** 0 집으러 내려감 · 1 상자 잡기 · 2 들어 올림 · 3 돌려서 옮김 · 4 내려감 · 5 상자 놓기 · 6 집게 올리기 */
  step: number;
  alpha: number;
  beta: number;
}
export const newCycle = (): Cycle => ({ c: 0, h: 0, u: 0, phi: 0, D: 0, yC: 0, j: 0, held: false, atEnd: false, step: 0, alpha: 0, beta: 0 });
const TMPA = { alpha: 0, beta: 0 };

export function cycleAt(t: number, o: Cycle): Cycle {
  const c = mod(t, PERIOD);
  const h = c < 7.5 ? 0 : 1;
  const u = c - 7.5 * h;
  const base0 = h === 0 ? BASE_START : BASE_END; // 집는 상자의 밑 높이
  const base1 = h === 0 ? BASE_END : BASE_START; // 놓는 상자의 밑 높이
  const yA = base0 + GRAB_DY;
  const yB = base1 + GRAB_DY;
  const phiA = h === 0 ? PHI_START : PHI_END;
  const phiB = h === 0 ? PHI_END : PHI_START;
  let yC: number;
  let j: number;
  let step: number;
  if (u < 1.0) {
    yC = Y_UP + (yA - Y_UP) * S(u);
    j = 1;
    step = 0;
  } else if (u < 1.4) {
    yC = yA;
    j = 1 - S((u - 1.0) / 0.4);
    step = 1;
  } else if (u < 2.4) {
    yC = yA + (Y_UP - yA) * S(u - 1.4);
    j = 0;
    step = 2;
  } else if (u < 4.8) {
    yC = Y_UP;
    j = 0;
    step = 3;
  } else if (u < 5.8) {
    yC = Y_UP + (yB - Y_UP) * S(u - 4.8);
    j = 0;
    step = 4;
  } else if (u < 6.2) {
    yC = yB;
    j = S((u - 5.8) / 0.4);
    step = 5;
  } else {
    yC = yB + (Y_UP - yB) * S(u - 6.2);
    j = 1;
    step = 6;
  }
  const v = clamp01((u - 2.4) / 2.4);
  const sv = S(v);
  const s4 = Math.pow(Math.sin(Math.PI * v), 4);
  o.c = c;
  o.h = h;
  o.u = u;
  o.phi = phiA + (phiB - phiA) * sv;
  o.D = D_REST - 0.3 * s4;
  o.yC = yC;
  o.j = j;
  o.held = u >= 1.4 && u < 5.8;
  o.atEnd = (h === 1) !== (u >= 5.8);
  o.step = step;
  anglesFor(yC, o.D, TMPA);
  o.alpha = TMPA.alpha;
  o.beta = TMPA.beta;
  return o;
}

// ───────────── 1·2단계 자동 ─────────────
export function autoAngles(t: number, out: { alpha: number; beta: number }): void {
  const c = mod(t, PERIOD);
  out.alpha = (90 + 20 * F((c - 0.3) / 4.4) + 18 * F((c - 10.3) / 4.4)) * DEG;
  out.beta = (-10 + 25 * F((c - 5.3) / 4.4) + 22 * F((c - 10.3) / 4.4)) * DEG;
}

/** 조작의 범위 */
export const LOWER_MIN = 70;
export const LOWER_MAX = 110;
export const UPPER_MIN = -35;
export const UPPER_MAX = 15;

// ───────────── 상자의 세계 자리 ─────────────
/**
 * 손목 판(회전 θ)이 잡고 있는 상자의 밑면 중심의 세계 좌표.
 * 로봇 그룹은 세계 (rx, ry, rz) 에 놓이고 배율 s, 돌림대는 y 둘레로 φ 만큼 돈다. cx, cy 는 돌림대 로컬의 C.
 */
export function heldBoxAt(rx: number, ry: number, rz: number, s: number, phi: number, cx: number, cy: number, theta: number, out: { x: number; y: number; z: number }): void {
  const lx = cx + TOOL_DX * Math.cos(theta) + GRAB_DY * Math.sin(theta);
  const ly = cy + TOOL_DX * Math.sin(theta) - GRAB_DY * Math.cos(theta);
  out.x = rx + s * lx * Math.cos(phi);
  out.z = rz - s * lx * Math.sin(phi);
  out.y = ry + s * ly;
}
