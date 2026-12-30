// 175 날개 각을 바꾸는 프로펠러 — 식(three 없음). 설계표 docs/modern100-sheets/175.md
// 길이 단위는 실물 cm(지름 190 cm 프로펠러). +x 가 비행기가 나아가는 쪽, y 가 위 날개 쪽.
// 기름이 피스톤을 뒤로(−x) 밀면 밀대의 가로 홈이 날개 밑동의 핀을 같이 밀어 날개 각이 커진다.
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 12; // 자동 주기(초)
export const SPINS = 3; // 한 주기에 도는 바퀴 수
export const BETA0 = 12; // 가장 잘게(도)
export const BETA1 = 44; // 가장 굵게(도)
export const BETAM = (BETA0 + BETA1) / 2;
export const E = 3.6; // 핀이 날개 도는 축에서 떨어진 거리(cm)
/** 밀대가 가운데 자리에서 앞뒤로 움직이는 거리(cm) */
export const HALF = E * Math.sin(((BETA1 - BETA0) / 2) * DEG);
export const TRAVEL = 2 * HALF;

// 자동 이야기: 0~2 잘게 둠 → 2~5 기름이 들어가 굵게 → 5~7.5 굵게 둠 → 7.5~10.5 용수철이 되밀어 잘게 → 12
const A0 = 2;
const A1 = 5;
const B0 = 7.5;
const B1 = 10.5;
export function autoU(t: number): number {
  const c = mod(t, T);
  if (c < B0) return smooth((c - A0) / (A1 - A0));
  return 1 - smooth((c - B0) / (B1 - B0));
}
/** 움직이는 빠르기 −1~1 (+ 굵게 가는 중) */
export function autoRate(t: number): number {
  const c = mod(t, T);
  const bump = (x: number): number => (x <= 0 || x >= 1 ? 0 : 4 * x * (1 - x));
  return bump((c - A0) / (A1 - A0)) - bump((c - B0) / (B1 - B0));
}
export type Phase = 'fine' | 'up' | 'coarse' | 'down';
export function autoPhase(t: number): Phase {
  const c = mod(t, T);
  if (c < A0 || c >= B1) return 'fine';
  if (c < A1) return 'up';
  return c < B0 ? 'coarse' : 'down';
}

/** 밀대 자리 x(cm) — 잘게 +HALF(앞), 굵게 −HALF(뒤) */
export const rodX = (u: number): number => HALF * (1 - 2 * clamp(u, 0, 1));
/** 핀이 가로 홈 안에 있을 조건 −E·sin φ = rodX 의 해: 가운데 각에서 더 돈 각 φ(라디안) */
export const phiOf = (u: number): number => Math.asin(-rodX(u) / E);
/** 날개 각(도, 날개 길이의 4분의 3 자리) */
export const betaOf = (u: number): number => BETAM + phiOf(u) / DEG;

// 맞바람 줄기: 빠르기 = WV0 + WDV·u (cm/초). 한 주기 거리 = WR 의 5배라 이어진다
export const WR = 170;
export const WV0 = 30;
export const WDV = (5 * WR - WV0 * T) / (1.5 + (B0 - A1) + 1.5);
const intS = (x0: number): number => {
  const x = clamp(x0, 0, 1);
  return x * x * x - (x * x * x * x) / 2;
};
export function windDist(t: number): number {
  const c = mod(t, T);
  const up = A1 - A0;
  const dn = B1 - B0;
  let U = up * intS((c - A0) / up);
  U += clamp(c - A1, 0, B0 - A1);
  if (c > B0) U += Math.min(c - B0, dn) - dn * intS((c - B0) / dn);
  return WV0 * c + WDV * U;
}

/** 용수철이 되미는 힘(그림용 크기) — 눌릴수록 크다 */
export const springF = (u: number): number => 0.62 + 0.38 * u;
/** 기름이 미는 힘: 굵게 갈 때는 용수철보다 크고, 서 있으면 같고, 잘게 갈 때는 작다. 맨 앞 멈춤 자리에서는 0 */
export const oilF = (u: number, rate: number): number => Math.max(0, springF(u) * Math.min(1, u / 0.06) + 0.3 * rate);
