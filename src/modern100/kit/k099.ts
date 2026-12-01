// 099 트럼펫의 누름 밸브 — 식과 표(three 없음). 설계표 docs/modern100-sheets/099.md
// 좌표는 1단계 밸브 그룹의 로컬(본 관이 만나는 높이가 y 0, 오른쪽이 입 쪽)이다.

export const T = 15;
export const S = (x: number): number => {
  const v = x < 0 ? 0 : x > 1 ? 1 : x;
  return v * v * (3 - 2 * v);
};
export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** mod(x, m) = x − m·floor(x/m) */
export const mod = (x: number, m: number): number => x - m * Math.floor(x / m);

// ───────────── 밸브와 덧관의 길이 ─────────────
/** 첫째·둘째·셋째가 내리는 반음 수 */
export const SEMI = [2, 1, 3] as const;
/** 덧관을 더했을 때 본 관 길이에 대한 늘어난 비율 2^(반음/12) − 1 */
export const RATIO = [2 ** (2 / 12) - 1, 2 ** (1 / 12) - 1, 2 ** (3 / 12) - 1] as const;
export const RATIO_SUM = RATIO[0] + RATIO[1] + RATIO[2];
/** 본 관 길이 148cm */
export const L0_CM = 148;

/** 조합 번호 n (0 안 누름 · 1 둘째 · 2 첫째 · 3 첫째+둘째 · 4 셋째 · 5 둘째+셋째 · 6 첫째+셋째 · 7 셋 모두)에서 밸브 v(0 첫째 · 1 둘째 · 2 셋째)를 눌렀나 */
export const hasV = (n: number, v: number): boolean => (v === 0 ? (n & 2) !== 0 : v === 1 ? (n & 1) !== 0 : (n & 4) !== 0);
export const COMBO_NAMES = ['안 누름', '둘째', '첫째', '첫째+둘째', '셋째', '둘째+셋째', '첫째+셋째', '셋 모두'] as const;
/** 눌린 밸브가 둘 이상인가 */
export const isMulti = (n: number): boolean => (hasV(n, 0) ? 1 : 0) + (hasV(n, 1) ? 1 : 0) + (hasV(n, 2) ? 1 : 0) >= 2;

// ───────────── 0·2단계 자동 누름 (3초마다 안 누름 → 둘째 → 첫째 → 셋째 → 셋 모두) ─────────────
const SEQ = [0, 1, 2, 4, 7] as const;
export function seqIndex(c: number): number {
  return Math.min(4, Math.max(0, Math.floor(c / 3)));
}
/** 구간의 처음 0.6초에 앞 조합에서 다음 조합으로 S(q/0.6). 0초에도 앞 조합이 「셋 모두」라 이어진다 */
export function autoE(c: number, out: number[]): void {
  const seg = seqIndex(c);
  const q = c - 3 * seg;
  const cur = SEQ[seg]!;
  const prev = SEQ[(seg + 4) % 5]!;
  const s = S(q / 0.6);
  for (let v = 0; v < 3; v++) {
    const a = hasV(prev, v) ? 1 : 0;
    const b = hasV(cur, v) ? 1 : 0;
    out[v] = a + (b - a) * s;
  }
}
/** 지금 구간에서 누르려는 조합(손가락이 누르는 중이거나 누르고 있는 밸브) */
export const autoTarget = (c: number): number => SEQ[seqIndex(c)]!;

// ───────────── 1단계 피스톤의 내려간 거리와 구멍의 폭 ─────────────
export const SIG = 0.38; // 누르는 거리
export const HW = 0.18; // 통로와 구멍의 폭
export const sigmaAuto = (c: number): number => SIG * (S((c - 4) / 1.2) - S((c - 10.5) / 1.2));
/** h₀ = max(0, .18 − σ) (바로 가는 길), h₁ = max(0, .18 − (.38 − σ)) (덧관을 도는 길) */
export const h0Of = (sigma: number): number => Math.max(0, HW - sigma);
export const h1Of = (sigma: number): number => Math.max(0, HW - (SIG - sigma));
/** 열린 폭이 절반 아래이면 0, 다 열리면 1 */
export const fOf = (w: number): number => clamp01((w - 0.5) / 0.5);

// ───────────── 느린 숨의 흐름: 누적 거리 Q ─────────────
/** 점 간격 */
export const SP = 0.15;
/** 한 주기에 흐르는 거리(30칸) */
export const QPER = 30 * SP;
const NJ = 15000;
const JCUM = new Float64Array(NJ + 1);
{
  const dt = T / NJ;
  for (let i = 0; i < NJ; i++) {
    const s = sigmaAuto((i + 0.5) * dt);
    JCUM[i + 1] = JCUM[i]! + (h0Of(s) / HW + h1Of(s) / HW) * dt;
  }
}
/** 열린 정도의 적분 J(15) */
export const JTOT = JCUM[NJ]!;
/** 다 열린 때의 속도 */
export const VQ = QPER / JTOT;
/** 한 주기 안의 누적 거리(칸 가운데의 값을 더한 표를 보간) */
export function qInCycle(c: number): number {
  const x = (clamp01(c / T) * NJ);
  const i = Math.min(NJ - 1, Math.floor(x));
  const f = x - i;
  const a = JCUM[i]!;
  return (QPER * (a + (JCUM[i + 1]! - a) * f)) / JTOT;
}
/** Q(t) = 4.5·floor(t/15) + Q(c) */
export function qAuto(t: number): number {
  return QPER * Math.floor(t / T) + qInCycle(mod(t, T));
}

// ───────────── 통로의 중심선(길이와 모양) ─────────────
const PI = Math.PI;
export const P0_LEN = 1;
export const P1_LEN = 1.4 + 0.2 * PI; // 2.028319
export const P2_LEN = 0.3 * PI; // 0.942478
/** 덧관의 끝 중심 x */
export const XE = -((34 * SP + 1 - P1_LEN - P2_LEN - 0.3 * PI) / 2 + 0.5);
export const SUB_D1 = -0.5 - XE; // 곧은 길 하나
export const SUB_LEN = 2 * SUB_D1 + 0.3 * PI;
export const U_IN = 2.1; // 입 쪽 본 관 x 2.60 → .50
export const U_P1 = U_IN; // 통로 1 시작
export const U_SUB = U_P1 + P1_LEN;
export const U_P2 = U_SUB + SUB_LEN;
export const U_EXIT = U_P2 + P2_LEN; // 나팔 쪽 본 관 시작 (= 통로 0 이후보다 34칸 뒤)
export const U_END = U_EXIT + 2.1;

export interface Pt {
  x: number;
  y: number;
}
/** 통로 1: 피스톤 로컬(쉬는 자세) 중심선, d = 0 ~ P1_LEN */
export function p1At(d: number, o: Pt): void {
  const a = 0.15;
  const arc = (PI / 2) * 0.2;
  if (d <= a) {
    o.x = 0.5 - d;
    o.y = 0.38;
  } else if (d <= a + arc) {
    const th = -PI / 2 - (d - a) / 0.2;
    o.x = 0.35 + 0.2 * Math.cos(th);
    o.y = 0.58 + 0.2 * Math.sin(th);
  } else if (d <= a + arc + 0.8) {
    o.x = 0.15;
    o.y = 0.58 + (d - a - arc);
  } else if (d <= a + 2 * arc + 0.8) {
    const th = (d - a - arc - 0.8) / 0.2;
    o.x = -0.05 + 0.2 * Math.cos(th);
    o.y = 1.38 + 0.2 * Math.sin(th);
  } else {
    o.x = -0.05 - (d - a - 2 * arc - 0.8);
    o.y = 1.58;
  }
}
/** 통로 2: 오른쪽 반원, d = 0 ~ P2_LEN. (−.5,.98) → (−.5,.38) */
export function p2At(d: number, o: Pt): void {
  const th = PI / 2 - d / 0.3;
  o.x = -0.5 + 0.3 * Math.cos(th);
  o.y = 0.68 + 0.3 * Math.sin(th);
}
/** 덧관: 밸브 통에 고정, d = 0 ~ SUB_LEN. (−.5,1.20) → 왼쪽 반원 → (−.5,.60) */
export function subAt(d: number, o: Pt): void {
  if (d <= SUB_D1) {
    o.x = -0.5 - d;
    o.y = 1.2;
  } else if (d <= SUB_D1 + 0.3 * PI) {
    const th = PI / 2 + (d - SUB_D1) / 0.3;
    o.x = XE + 0.3 * Math.cos(th);
    o.y = 0.9 + 0.3 * Math.sin(th);
  } else {
    o.x = XE + (d - SUB_D1 - 0.3 * PI);
    o.y = 0.6;
  }
}

// ───────────── 2단계 막대 ─────────────
export const BAR_X0 = -2.0;
export const BAR_L = 2.8;
/** 밸브 눌림 E(0~1)가 막대에 보이는 정도 (.526316 아래 0, .473684 폭으로 1까지) */
export const gOf = (e: number): number => clamp01((e - 0.526316) / 0.473684);
/** 지금 길이 비(1 + Σ비율·g) */
export function lenRatio(g0: number, g1: number, g2: number): number {
  return 1 + RATIO[0] * g0 + RATIO[1] * g1 + RATIO[2] * g2;
}
/** 음이 딱 맞는 길이 비 2^(N/12) */
export function idealRatio(g0: number, g1: number, g2: number): number {
  return 2 ** ((SEMI[0] * g0 + SEMI[1] * g1 + SEMI[2] * g2) / 12);
}

// ───────────── 3단계 떨림 ─────────────
export const TUBE_X0 = -1.95;
export const TUBE_L = 2.9;
const A = (c: number, a: number, b: number): number => S((c - a) / 0.5) - S((c - (b - 0.5)) / 0.5);
export const envAt = (c: number): number => A(c, 0.3, 4.6) + A(c, 5.4, 9.8) + A(c, 10.2, 14.3);
/** 지금 구간의 시작 b₀ */
export const b0At = (c: number): number => (c < 5.4 ? 0.3 : c < 10.2 ? 5.4 : 10.2);
/** 입술의 떨림: c < 10 이면 둘째(느린 떨림) 아니면 셋째 */
export const mAt = (c: number): number => (c < 10 ? 2 : 3);
/** 자동의 누름 e (셋을 모두 누른 정도) */
export const eAuto = (c: number): number => S((c - 4.7) / 0.6) - S((c - 14.4) / 0.5);
export const lenAuto = (e: number): number => TUBE_L * (1 + RATIO_SUM * e);
/** 조합 n 의 관 길이 */
export function lenOfCombo(n: number): number {
  let r = 1;
  for (let v = 0; v < 3; v++) if (hasV(n, v)) r += RATIO[v]!;
  return TUBE_L * r;
}
/** k = (2m − 1)π / (2 관의 길이) */
export const kOf = (m: number, len: number): number => ((2 * m - 1) * PI) / (2 * len);
/** φ = 2π·0.8·(m/2)·(2.90/관의 길이)·Δ */
export const phiOf = (m: number, len: number, delta: number): number => 2 * PI * 0.8 * (m / 2) * (TUBE_L / len) * delta;
