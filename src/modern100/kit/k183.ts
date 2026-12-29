// 183 관절 각도 읽는 구멍 원판 — 식(three 없음). 설계표 docs/modern100-sheets/183.md
// 팔이 돌면 구멍 원판이 함께 돌고, 구멍으로 빛이 내려올 때마다 두 센서가 빛을 센다(겹슬릿).
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const T = 8;            // 자동 주기(초)
export const TH_MAX = 30;      // 관절 왕복 각(도)
export const LIGHT_WIN = 4;    // 구멍이 빛 아래 있는 판정 창(절반 폭, 도)
export const A_OFF = 10;       // 빛 A(자리 200°)의 켬 각: rotation.y=+θ는 구멍 각을 줄이므로 θ ≡ −200° ≡ 10° (mod 30°)
export const B_OFF = 25;       // 빛 B(자리 215°)의 켬 각: θ ≡ −215° ≡ 25° — A보다 반 구멍(15°) 늦게 켬

/** 진행 변수 u(−1~1) — 시간 또는 조작 */
export function cosOf(t: number): number {
  return Math.cos((2 * Math.PI * mod(t, T)) / T);
}

/** 관절 각(도) — 조작이면 −30~30 고정, 아니면 sin 왕복 */
export function thetaOf(u: number): number {
  return TH_MAX * u;
}

/** 구멍이 빛 아래를 지나고 있는지(30° 주기, 창 ±4°) */
export function lightOn(thetaDeg: number, offDeg: number): boolean {
  const m = mod(thetaDeg - offDeg, 30);
  return m < LIGHT_WIN || m > 30 - LIGHT_WIN;
}

export interface Pose183 {
  th: number;      // 관절 각(도)
  onA: boolean;    // 빛 A(200°)
  onB: boolean;    // 빛 B(215° — A보다 15° 늦게 켬)
  dir: string;     // 방향(반시계/시계/멈춤) — 꾸미는 쪽에서 증감을 넘긴다
}

/** u(−1~1, 조작 or 시간의 cos) → 자세. dirSign: 커지는 중이면 +1 */
export function state183(u: number, dirSign: number): Pose183 {
  const th = thetaOf(u);
  return {
    th,
    onA: lightOn(th, A_OFF),
    onB: lightOn(th, B_OFF),
    dir: Math.abs(dirSign) < 0.05 ? '멈춤' : dirSign > 0 ? '반시계' : '시계',
  };
}
