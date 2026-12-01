// 071 타워 크레인의 균형 — 식(three 없음). 모형 1 단위 = 20 m. 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초).
// 좌표: 머리(head) 로컬 +x 가 긴 팔, y 가 위. 돌림축은 세계 x −1.0, z 0. 설계표 docs/modern100-sheets/071.md

export const DEG = Math.PI / 180;
export const PI = Math.PI;
export const T = 15;
export const AXIS_X = -1.0;

export const cl = (x: number): number => Math.max(0, Math.min(1, x));
/** 0~1 을 부드럽게 잇는 5 차 곡선 */
export const Q = (u: number): number => {
  const v = cl(u);
  return v * v * v * (10 - 15 * v + 6 * v * v);
};
export const mod = (x: number, m: number): number => ((x % m) + m) % m;
/** Z(a,b) = Q((c−a)/(b−a)) */
const Z = (c: number, a: number, b: number): number => Q((c - a) / (b - a));

/** 허용 무게(톤): 8 톤과 160 톤·m 중 작은 쪽 */
export const cap = (r: number): number => Math.min(8, 160 / r);
export const BACK_M = 170;
export const FRONT0_M = 90;
export const R_MIN = 15;
export const R_MAX = 50;

export interface Pose {
  /** 머리가 도는 각(rad) */
  ph: number;
  /** 수레의 머리 로컬 x */
  xt: number;
  /** 갈고리 바퀴의 높이 */
  yh: number;
  /** 줄에 실린 무게(톤) */
  W: number;
}
export function newPose(): Pose {
  return { ph: 0, xt: 1, yh: 1, W: 0 };
}

/** 0 단계: 들고 돌려 놓기. 같은 값을 u(반 주기 안의 시각)로도 돌려준다 */
export function pose0(t: number, o: Pose): number {
  const c = mod(t, T);
  const h = c < 7.5 ? 0 : 1;
  const u = c - 7.5 * h;
  const lift = Z(u, 0.6, 2.0) - Z(u, 5.3, 6.7);
  let w = Z(u, 2.1, 5.2);
  if (h === 1) w = 1 - w;
  o.ph = (-35 + 70 * w) * DEG;
  o.xt = 1.05 + 0.85 * w;
  o.yh = 0.88 + 0.62 * lift;
  o.W = 3;
  return u;
}

/** 1 단계: 같은 높이의 갈고리 */
export function pose1(t: number, o: Pose): void {
  const c = mod(t, T);
  o.ph = 0;
  o.xt = 0.9 + 1.55 * (Z(c, 0.8, 5) - Z(c, 8.2, 12.4));
  o.yh = 1.45 - 0.45 * (Z(c, 5.6, 7.6) - Z(c, 12.8, 14.8));
  o.W = 0;
}

/** 2 단계 자동: 거리 r(m)와 무게 W(톤) */
export function pose2(t: number, o: Pose): number {
  const c = mod(t, T);
  const W = 4 * (Z(c, 2, 4) - Z(c, 12.6, 14.4));
  const r = 15 + 25 * (Z(c, 4.6, 8.4) - Z(c, 9.4, 12.2));
  o.ph = 0;
  o.xt = r / 20;
  o.yh = 0.82 + 0.12 * (Z(c, 4, 4.5) - Z(c, 12.3, 12.6));
  o.W = W;
  return r;
}

/** 조작: 거리 r(m)와 고른 무게 Wsel(톤)에서 들어 올린 무게와 갈고리 높이 */
export function manualPose(r: number, Wsel: number, o: Pose): void {
  const lifted = Wsel > 0 && Wsel <= cap(r) + 1e-9;
  o.ph = 0;
  o.xt = r / 20;
  o.W = lifted ? Wsel : 0;
  o.yh = lifted ? 0.94 : 0.82;
}

/** 앞쪽 − 뒤쪽 돌림힘(톤·m). 음수 = 뒤로, 양수 = 앞으로 남는다 */
export const frontMoment = (W: number, r: number): number => FRONT0_M + W * r;
export const diffMoment = (W: number, r: number): number => frontMoment(W, r) - BACK_M;
/** 한계에 닿았나(0.5 톤·m 이내) */
export const nearLimit = (W: number, r: number): boolean => W > 0 && W >= cap(r) - 0.5 / r - 1e-9;

// ───────────── 짐 줄의 정확한 길 ─────────────
export const XE = 2.8;
export const YE = 2.28;
export const Y_WHEEL = 2.22;
export const R_S = 0.06;
export const R_H = 0.05;
export const HA = [0.3, 2.51] as const;
export const HB = [0.42, 2.34] as const;
export const WINCH = [-0.45, 2.5] as const;
export const WINCH_R = 0.07;
export const YT = 2.28;

/** 줄의 11 조각 길이(고정 끝 E 부터) */
export function ropeLens(xt: number, yh: number, out: number[]): number {
  const xA = xt - 0.11;
  const xB = xt + 0.11;
  const D = Y_WHEEL - yh;
  out[0] = XE - xB;
  out[1] = (PI / 2) * R_S;
  out[2] = D;
  out[3] = PI * R_H;
  out[4] = D;
  out[5] = (PI / 2) * R_S;
  out[6] = xA - 0.42;
  out[7] = (PI / 2) * R_S;
  out[8] = 0.17;
  out[9] = (PI / 2) * R_S;
  out[10] = 0.75;
  let s = 0;
  for (let i = 0; i < 11; i++) s += out[i]!;
  return s;
}

/** E 에서 줄을 따라 s 만큼 간 점(머리 로컬 x, y)을 pt 에 쓴다. 전체 길이보다 길면 false */
export function ropeAt(s: number, xt: number, yh: number, lens: number[], pt: number[]): boolean {
  const L = ropeLens(xt, yh, lens);
  if (s > L) return false;
  const xA = xt - 0.11;
  const xB = xt + 0.11;
  let i = 0;
  let r = s;
  while (i < 10 && r > lens[i]!) r -= lens[i++]!;
  const a = r / R_S;
  const ah = r / R_H;
  switch (i) {
    case 0:
      pt[0] = XE - r;
      pt[1] = YT;
      break;
    case 1:
      pt[0] = xB - R_S * Math.sin(a);
      pt[1] = Y_WHEEL + R_S * Math.cos(a);
      break;
    case 2:
      pt[0] = xB - R_S;
      pt[1] = Y_WHEEL - r;
      break;
    case 3:
      pt[0] = xt + R_H * Math.cos(ah);
      pt[1] = yh - R_H * Math.sin(ah);
      break;
    case 4:
      pt[0] = xt - R_H;
      pt[1] = yh + r;
      break;
    case 5:
      pt[0] = xA + R_S * Math.cos(a);
      pt[1] = Y_WHEEL + R_S * Math.sin(a);
      break;
    case 6:
      pt[0] = xA - r;
      pt[1] = YT;
      break;
    case 7:
      pt[0] = HB[0] - R_S * Math.sin(a);
      pt[1] = HB[1] - R_S * Math.cos(a);
      break;
    case 8:
      pt[0] = 0.36;
      pt[1] = HB[1] + r;
      break;
    case 9:
      pt[0] = HA[0] + R_S * Math.cos(a);
      pt[1] = HA[1] + R_S * Math.sin(a);
      break;
    default:
      pt[0] = 0.3 - r;
      pt[1] = 2.57;
  }
  return true;
}

/** 줄 바퀴의 돌림각(rad). q = 2(1.45 − yh) 는 줄이 풀린 길이 */
export function wheelAngles(xt: number, yh: number, o: { ha: number; hb: number; wa: number; wb: number; hook: number; winch: number; roll: number; drive: number }): void {
  const q = 2 * (1.45 - yh);
  const dx = xt - 0.9;
  o.ha = -q / 0.06;
  o.hb = q / 0.06;
  o.wa = -(q - dx) / 0.06;
  o.wb = dx / 0.06;
  o.hook = (q / 2 - dx) / 0.05;
  o.winch = (2 * (yh - 1.45)) / 0.07;
  o.roll = -dx / 0.03;
  o.drive = dx / 0.03;
}
