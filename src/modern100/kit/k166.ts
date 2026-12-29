// 166 마이크 — 식(three 없음). 설계표 docs/modern100-sheets/166.md
// 소리가 진동판을 x로 ±0.01 흔들면 뒤에 붙은 코일이 N(위)·S(아래) 극 사이에서 같이 움직이고 전기 신호가 생긴다.
// 소리 0이면 진동판이 멈추고 소리 막·신호 점이 사라진다.
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 4;       // 소리 크기의 주기(초)
export const AMP = 0.01;  // 진동판 떨림 진폭(칸)
export const FREQ = 3;    // 떨림 빠르기(회/초) — 실물보다 훨씬 느린 모형 값

/** 소리 크기 e — c 0~1.2 커짐(S) · 1.2~2 큰 소리 · 2~3.2 작아짐(S) · 3.2~4 쉼 */
export function env(t: number): number {
  const c = mod(t, T);
  if (c < 1.2) return smooth(c / 1.2);
  if (c < 2) return 1;
  if (c < 3.2) return 1 - smooth((c - 2) / 1.2);
  return 0;
}
/** 진동판·코일의 x 떨림 — 소리 크기 e에 비례한 좌우 진동 */
export const vibX = (e: number, t: number): number => AMP * clamp(e, 0, 1) * Math.sin(2 * Math.PI * FREQ * t);
/** 신호 점·소리 막이 보이는 문턱 */
export const signalOn = (e: number): boolean => e > 0.05;

// ─ 소리 막(표시): 왼쪽 끝 BAR_X0 에서 생겨 진동판 앞 BAR_X1 까지 오른쪽으로 흐른다 ─
export const BAR_X0 = -0.5;
export const BAR_X1 = -0.148;
export const BAR_SPAN = BAR_X1 - BAR_X0;          // 0.352
export const BAR_GAP = 0.12;                       // 막 사이 간격
export const BAR_H = [0.14, 0.08, 0.11];           // 막 높이(셋)
export const BAR_Y = 0.4;
// ─ 신호 점(표시): 코일 → 몸통 속 전선 → 출력 전선 → 증폭기 앞면 DOT_X1 ─
export const DOT_X0 = -0.095;
export const DOT_X1 = 0.3;
export const DOT_N = 4;
export const DOT_Y = 0.4;
export const DOT_Z = 0.08;

export interface S166 {
  e: number;        // 소리 크기 0~1
  x: number;        // 진동판·코일의 x 떨림
  on: boolean;      // 신호 점·소리 막 표시
  barX: number[];   // 소리 막 셋의 x 중심(왼→오)
  dotX: number[];   // 신호 점 넷의 x(코일→증폭기)
}

/** t 초, 소리 크기 e 일 때의 모든 움직임 — e 는 자동 env(t) 또는 조작 sound/100(이어지기 포함) */
export function state166(t: number, e: number): S166 {
  const ec = clamp(e, 0, 1);
  const on = signalOn(ec);
  const barX: number[] = [];
  const dotX: number[] = [];
  for (let i = 0; i < 3; i++) barX.push(BAR_X0 + mod(t * (0.1 + 0.25 * ec) + i * BAR_GAP, BAR_SPAN));
  for (let i = 0; i < DOT_N; i++) {
    const u = mod(t * (0.2 + 0.5 * ec) + i / DOT_N, 1);
    dotX.push(DOT_X0 + (DOT_X1 - DOT_X0) * u);
  }
  return { e: ec, x: vibX(ec, t), on, barX, dotX };
}
