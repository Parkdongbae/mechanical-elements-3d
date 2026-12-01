// 080 승강기의 균형추 — 움직임의 식(three 없음). 설계표 docs/modern100-sheets/080.md
// 모든 식은 시각 t 만으로 정해진다(T = 15 초). h = 탈것이 올라간 높이, 균형추는 −h.
// 줄의 길: 탈것 (−0.48, 1.12+h) → 위 A(−0.18, 2.86) 의 180° → 접점 TA → TB → B(0.50, 2.42) 의 0° → 아래 균형추 (0.66, 1.96−h). 모두 시계 방향으로 감는다.

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export const T = 15;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
const clamp01 = (u: number): number => (u < 0 ? 0 : u > 1 ? 1 : u);
/** 매끈한 0→1 (5차) */
export const Q = (u: number): number => {
  const v = clamp01(u);
  return v * v * v * (10 - 15 * v + 6 * v * v);
};
/** c 가 a 에서 b 로 가는 동안 0→1 */
export const Z = (c: number, a: number, b: number): number => Q((c - a) / (b - a));

// ───────────── 탈것의 높이와 방향 ─────────────
export const H_MAX = 0.92;
export const hOf = (t: number): number => {
  const c = mod(t, T);
  return H_MAX * (Z(c, 2.2, 6.2) - Z(c, 9.2, 13.2));
};
/** 빠르기(높이의 시간 변화) — ±1e-3 초의 차이 */
export const hvOf = (t: number): number => (hOf(t + 1e-3) - hOf(t - 1e-3)) / 2e-3;
/** 위 +1, 아래 −1, 멈춤 0 */
export const dirOf = (t: number): number => {
  const c = mod(t, T);
  if (c > 2.2 && c < 6.2) return 1;
  if (c > 9.2 && c < 13.2) return -1;
  return 0;
};

// ───────────── 문과 브레이크 ─────────────
/** 아래층 문의 열림 0~1 */
export const oBOf = (c: number): number => 1 - Z(c, 1.3, 1.9) + Z(c, 13.5, 14.0);
/** 위층 문의 열림 0~1 */
export const oTOf = (c: number): number => Z(c, 6.5, 7.0) - Z(c, 8.4, 8.9);
/** 탈것 문: 아래에 있으면 아래층 값, 위에 있으면 위층 값 */
export const carDoorOf = (h: number, c: number): number => (h < 0.46 ? oBOf(c) : oTOf(c));
/** 브레이크의 풀림 0(잡음)~1(완전히 풂) */
export const brakeOf = (c: number): number => Z(c, 1.95, 2.18) - Z(c, 6.25, 6.45) + Z(c, 8.95, 9.15) - Z(c, 13.25, 13.45);
/** 풀릴 때 신발이 움직이는 거리 */
export const SHOE_TRAVEL = 0.015;

// ───────────── 타고 내리는 사람 ─────────────
export const in1Of = (c: number): number => Z(c, 0.1, 1.2) - Z(c, 14, 15);
export const inTOf = (c: number): number => Z(c, 7.1, 8.2);
export const outOf = (c: number): number => Z(c, 14, 15);
export const PERSON_Z = [0.12, -0.14, 0.12, -0.14] as const;
export interface PersonPose {
  x: number;
  y: number;
  /** 크기 0~1(0 이면 숨김) */
  s: number;
}
/** 자동 장면의 사람 i(0~3 = P1~P4) 의 자리. 세계 좌표 */
export function personPose(i: number, c: number, h: number, out: PersonPose): PersonPose {
  if (i < 2) {
    out.x = -1.45 + 1.13 * in1Of(c);
    out.y = 0.26 + h;
    out.s = 1;
    return out;
  }
  if (c < 0.5) {
    // 지난 주기에 아래층에서 내린 사람이 서서히 사라진다
    out.x = -1.75;
    out.y = 0.26;
    out.s = 1 - Z(c, 0, 0.5);
  } else if (c < 5.9) {
    out.x = -1.6;
    out.y = 1.18;
    out.s = 0;
  } else if (c < 14) {
    out.x = -1.6 + 0.96 * inTOf(c);
    out.y = c < 7.1 ? 1.18 : 0.26 + h;
    out.s = Z(c, 5.9, 6.4);
  } else {
    out.x = -0.64 - 1.11 * outOf(c);
    out.y = 0.26 + h;
    out.s = 1;
  }
  return out;
}
/** 자동 장면에서 탄 사람 수 */
export const nAuto = (c: number): number => (c < 0.65 ? 0 : c < 7.65 ? 2 : c < 14.5 ? 4 : 0);

// ───────────── 무게와 모터의 힘 ─────────────
export const M_EMPTY = 900;
export const M_PERSON = 70;
export const M_COUNTER = 1250;
export const mCarOf = (n: number): number => M_EMPTY + M_PERSON * n;
export const diffOf = (n: number): number => mCarOf(n) - M_COUNTER;
/** 모터가 돌리려는 쪽: diff > 0 시계(+1), diff < 0 반시계(−1), 0 이면 0 */
export const torqueSign = (diff: number): number => (diff > 0 ? 1 : diff < 0 ? -1 : 0);
/** 모터가 하는 일: 0 멈춤(브레이크) / 1 차이 없음 / 2 끌어올림 / 3 잡아 줌 */
export function motorMode(diff: number, dir: number): 0 | 1 | 2 | 3 {
  if (dir === 0) return 0;
  if (diff === 0) return 1;
  return diff * dir > 0 ? 2 : 3;
}
/** 질량 → 막대 길이 */
export const BAR_PER_KG = 0.00046;
/** 질량 → 줄의 힘 화살표 길이 */
export const ARROW_PER_KG = 0.00022;

// ───────────── 바퀴와 줄 ─────────────
export const AX = -0.18;
export const AY = 2.86;
export const RA = 0.3;
export const BX = 0.5;
export const BY = 2.42;
export const RB = 0.16;
export const ROPE_XL = AX - RA; // −0.48
export const ROPE_XR = BX + RB; // 0.66
export const ROPE_Z = [-0.028, 0, 0.028] as const;
export const ROPE_R = 0.008;
/** 탈것 쪽 줄의 아래 끝(탈것 그룹 로컬 y)과 균형추 쪽 줄의 아래 끝(균형추 그룹 로컬 y) */
export const CAR_TIE_Y = 1.12;
export const CW_TOP_Y = 1.96;
/** A 에서 B 로 가는 바깥 접선의 법선 각(rad). d·n = RA − RB */
export const PHI = Math.acos((RA - RB) / Math.hypot(BX - AX, BY - AY)) - Math.atan2(AY - BY, BX - AX);
export const TA: [number, number] = [AX + RA * Math.cos(PHI), AY + RA * Math.sin(PHI)];
export const TB: [number, number] = [BX + RB * Math.cos(PHI), BY + RB * Math.sin(PHI)];
export const L_A = RA * (Math.PI - PHI);
export const L_S = Math.hypot(TB[0] - TA[0], TB[1] - TA[1]);
export const L_B = RB * PHI;
/** 바퀴에 감긴 고정 부분(A 호 + 곧은 줄 + B 호)의 길이 */
export const L_FIX = L_A + L_S + L_B;
/** 탈것 쪽 세로 줄의 길이 */
export const leftLen = (h: number): number => AY - (CAR_TIE_Y + h);
/** 균형추 쪽 세로 줄의 길이 */
export const rightLen = (h: number): number => BY - (CW_TOP_Y - h);
/** 줄 전체 길이(늘 같다) */
export const L_TOTAL = leftLen(0) + L_FIX + rightLen(0);
/** 시계 방향으로 도는 각(rad, 음수 = 시계) */
export const rotA = (h: number): number => -h / RA;
export const rotB = (h: number): number => -h / RB;
/** 줄 위의 점 — s 는 탈것 쪽 줄 끝에서 잰 길이. out = [x, y, 호 위이면 1 아니면 0] */
export function ropeAt(s: number, h: number, out: number[]): number[] {
  const L1 = leftLen(h);
  if (s <= L1) {
    out[0] = ROPE_XL;
    out[1] = CAR_TIE_Y + h + s;
    out[2] = 0;
    return out;
  }
  const s1 = s - L1;
  if (s1 <= L_A) {
    const a = Math.PI - s1 / RA;
    out[0] = AX + RA * Math.cos(a);
    out[1] = AY + RA * Math.sin(a);
    out[2] = 1;
    return out;
  }
  const s2 = s1 - L_A;
  if (s2 <= L_S) {
    const f = s2 / L_S;
    out[0] = TA[0] + (TB[0] - TA[0]) * f;
    out[1] = TA[1] + (TB[1] - TA[1]) * f;
    out[2] = 0;
    return out;
  }
  const s3 = s2 - L_S;
  if (s3 <= L_B) {
    const a = PHI - s3 / RB;
    out[0] = BX + RB * Math.cos(a);
    out[1] = BY + RB * Math.sin(a);
    out[2] = 1;
    return out;
  }
  out[0] = ROPE_XR;
  out[1] = BY - (s3 - L_B);
  out[2] = 0;
  return out;
}
/** 점 표시: 탈것 쪽 끝에서 0.10, 0.18 간격 21개 */
export const MARK_N = 21;
export const MARK_S: number[] = Array.from({ length: MARK_N }, (_, i) => 0.1 + 0.18 * i);
/** 호 위에서는 줄 중심에서 앞쪽으로 조금 내민다(호 가장자리 0.05 에서 부드럽게) */
export const MARK_Z_ARC = 0.01;
const RAMP = 0.05;
export function markZ(s: number, h: number): number {
  const a0 = leftLen(h);
  const a1 = a0 + L_A;
  const b0 = a1 + L_S;
  const b1 = b0 + L_B;
  const bump = (lo: number, hi: number): number => Q((s - (lo - RAMP)) / RAMP) * (1 - Q((s - hi) / RAMP));
  return MARK_Z_ARC * Math.min(1, bump(a0, a1) + bump(b0, b1));
}

// ───────────── 마찰의 한계 ─────────────
export const MU = 0.2;
/** A 에 감은 각(rad) */
export const ALPHA = Math.PI - PHI;
export const LIMIT = Math.exp(MU * ALPHA);
export const ratioOf = (mCar: number): number => Math.max(mCar, M_COUNTER) / Math.min(mCar, M_COUNTER);
