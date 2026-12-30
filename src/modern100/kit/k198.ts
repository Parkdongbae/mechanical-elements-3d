// 198 박자기 — 식(three 없음). 설계표 docs/modern100-sheets/198.md 「업그레이드 결과」
// 길이는 실물 1cm = 0.12. 흔들이 각 θ = A·sin φ, 톱니바퀴가 나아간 이 수는 φ 만의 함수라 둘이 어긋나지 않는다.
export const RAD = Math.PI / 180;
export const CM = 0.12;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

// ───────────── 추 자리 ↔ 빠르기: 축 아래에 무거운 추(M, 거리 L)가 있고 축 위에 작은 추(m, 거리 d)가 있는 흔들이 ─────────────
// ω² = g(L − μd)/(L² + μd²), 한 번 똑딱(반 왕복) = π/ω. L·μ 는 눈금 208(d 3cm)과 40(d 12cm)에 맞춘 값
const G = 981; // cm/s²
export const L_CM = 5.66;
export const MU = 0.4366;
export const D_LO = 3;
export const D_HI = 12;

/** 추 거리(cm) → 1분에 똑딱 */
export function bpmOf(d: number): number {
  const w2 = (G * (L_CM - MU * d)) / (L_CM * L_CM + MU * d * d);
  return (60 * Math.sqrt(w2)) / Math.PI;
}

/** 1분에 똑딱 → 추 거리(cm) */
export function dOf(bpm: number): number {
  let lo = 0.5;
  let hi = 12.6;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (bpmOf(m) > bpm) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** 눈금판에 적는 수(아래가 빠름) */
export const MARKS = [40, 50, 60, 72, 84, 100, 120, 144, 168, 208];

// ───────────── 흔들이와 톱니바퀴 ─────────────
export const AMP = 26; //       흔들이 최대 각(도)
export const N_ESC = 8; //      톱니바퀴 한 줄의 이 수(두 줄이 반 칸 어긋남)
export const STEP = 180 / N_ESC; // 한 번 똑딱에 도는 각(도)
export const R_ESC = 0.2; //    이 끝 반지름
export const RHO = 0.16; //     홈 파인 원판 반지름
export const DIP = 0.04; //     이가 원판에 겹치는 깊이
export const RC = 0.14; //      이가 닿는 자리의 반지름(원판)
export const TH1 = 9; //        홈 모서리가 이를 놓는 각
export const TH2 = 19; //       비탈 날개 끝을 벗어나는 각
export const TH3 = 23; //       다음 이가 원판에 걸리는 각
export const TOOTH_W = 0.018;
export const NOTCH_E = 0.041; // 홈 반폭(RC 에서)
export const FLAP_F = RC * (Math.sin(TH2 * RAD) - Math.sin(TH1 * RAD)); // 날개가 홈 안으로 들어온 길이
export const FLAP_H = 0.045; //  날개 길이(축 방향)
export const ROW_X = NOTCH_E + RC * Math.sin(TH1 * RAD) - TOOTH_W / 2; // 두 줄의 x

// 큰 기어(태엽 통) 48 : 작은 기어 16
export const M = 0.012;
export const Z_BIG = 48;
export const Z_SMALL = 16;
export const CD = (M * (Z_BIG + Z_SMALL)) / 2;

const U1 = Math.asin(TH1 / AMP) / Math.PI;
const U2 = Math.asin(TH2 / AMP) / Math.PI;
const U3 = Math.asin(TH3 / AMP) / Math.PI;
const BETA2 = Math.asin(FLAP_H / (R_ESC - 0.02)) / RAD;

export const thetaDeg = (phi: number): number => AMP * Math.sin(phi);

/** 톱니바퀴가 돈 각(도). 쉬는 동안은 원판에 걸려 멈추고, 홈이 오면 날개를 밀며 지나가 다음 이가 걸린다 */
export function escDeg(phi: number): number {
  const x = phi / Math.PI;
  const k = Math.floor(x + 1e-9);
  const u = Math.max(0, x - k);
  let b = 0;
  if (u >= U3) b = STEP;
  else if (u >= U2) b = BETA2 + (STEP - BETA2) * ((u - U2) / (U3 - U2)) ** 2;
  else if (u > U1) {
    const s = Math.sin(AMP * Math.sin(Math.PI * u) * RAD) - Math.sin(TH1 * RAD);
    b = Math.asin(((FLAP_H * RC * s) / FLAP_F) / (R_ESC - 0.02)) / RAD;
  }
  return k * STEP + b;
}
/** 지금까지 난 똑딱 수(이가 원판에 부딪힌 횟수) */
export const ticks = (phi: number): number => Math.floor(phi / Math.PI + 1 - U3);

// ───────────── 자동 시연(한 바퀴 14.5초) ─────────────
export const T = 14.5;
export const KEY_TURN = 120; //    한 바퀴에 감는 각 = 16번 똑딱 동안 풀리는 각(16 × 22.5 / 3)
const WIND = [0.2, 1.7] as const;
const RAMP = 0.5; //                손으로 밀거나 잡는 동안
export const BPM_SLOW = 60;
export const BPM_FAST = 168;
const N1 = 5;
const N2 = 11;
const A0 = 2.0;
const A1 = A0 + (N1 * 60) / BPM_SLOW + RAMP; // 7.5
const B0 = 8.9;
const B1 = B0 + (N2 * 60) / BPM_FAST + RAMP; // 13.33
const SLIDE1 = [7.7, 8.6] as const;
const SLIDE2 = [13.5, 14.3] as const;
export const N_CYCLE = N1 + N2;
const dS = dOf(BPM_SLOW);
const dF = dOf(BPM_FAST);

const smooth = (x: number): number => {
  const c = clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
};
/** smoothstep 의 적분(0~x) */
const iSmooth = (x: number): number => {
  const c = clamp(x, 0, 1);
  return c * c * c - (c * c * c * c) / 2 + Math.max(0, x - 1);
};
/** 한 번 흔드는 구간의 똑딱 수(소수) */
function beats(t: number, t0: number, t1: number, bpm: number): number {
  const c = clamp(t, t0, t1);
  const f = bpm / 60;
  return f * RAMP * (iSmooth((c - t0) / RAMP) - iSmooth((c - (t1 - RAMP)) / RAMP));
}

export interface Pose198 {
  phi: number;
  d: number;
  /** 태엽 키가 돈 각(도, 감는 쪽 +) */
  key: number;
}

const cyc = (t: number): [number, number] => {
  const k = Math.floor(t / T);
  return [k, t - k * T];
};

export function state198(t: number): Pose198 {
  const [k, p] = cyc(t);
  const down = smooth((p - SLIDE1[0]) / (SLIDE1[1] - SLIDE1[0])) - smooth((p - SLIDE2[0]) / (SLIDE2[1] - SLIDE2[0]));
  return {
    phi: Math.PI * (k * N_CYCLE + beats(p, A0, A1, BPM_SLOW) + beats(p, B0, B1, BPM_FAST)),
    d: dS + (dF - dS) * down,
    key: KEY_TURN * (k + smooth((p - WIND[0]) / (WIND[1] - WIND[0])))
  };
}

/** 느린 구간 안에서 φ 와 같은 자세가 되는 시각(조작 → 자동으로 이을 때) */
export function rejoin(phi: number): { t: number; phi: number } {
  const ph = ((phi / Math.PI) % 2 + 2) % 2; // 0~2 똑딱
  const b = ph < 0.3 ? ph + 2 : ph;
  const t = A0 + RAMP / 2 + (b * 60) / BPM_SLOW;
  return { t, phi: state198(t).phi };
}

export const winding = (t: number): boolean => {
  const p = cyc(t)[1];
  return p > WIND[0] && p < WIND[1];
};
/** 추를 옮기는 중: −1 아래로, +1 위로 */
export const sliding = (t: number): number => {
  const p = cyc(t)[1];
  if (p > SLIDE1[0] && p < SLIDE1[1]) return -1;
  return p > SLIDE2[0] && p < SLIDE2[1] ? 1 : 0;
};
/** 손이 흔들이에 닿은 때: 1 밀기, −1 잡기 */
export const hand = (t: number): number => {
  const p = cyc(t)[1];
  if ((p > A0 && p < A0 + RAMP) || (p > B0 && p < B0 + RAMP)) return 1;
  return (p > A1 - RAMP && p < A1) || (p > B1 - RAMP && p < B1) ? -1 : 0;
};
export const phaseOf = (t: number): string => {
  const p = cyc(t)[1];
  if (p < WIND[1]) return '태엽 감기';
  if (p < A0) return '흔들이 밀기';
  if (p < A1) return '느리게 똑딱';
  if (p < SLIDE1[1]) return '추 내리기';
  if (p < B0) return '흔들이 밀기';
  return p < B1 ? '빠르게 똑딱' : '추 올리기';
};
