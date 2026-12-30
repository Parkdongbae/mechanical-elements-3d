// 173 자동차 경적 — 식(three 없음). 설계표 docs/modern100-sheets/173.md
// 실물은 「스스로 끊는 접점」 전자석 진동기다. 스위치를 누르면 코일이 쇠 진동판(에 박힌 쇠막대)을 당기고,
// 진동판에 달린 밀개가 접점 판 스프링을 밀어 접점을 연다. 전류가 끊기면 진동판이 탄성으로 되튕겨
// 접점이 다시 닫힌다. 화면에서는 한 번 떨림(PERIOD)을 1.6초로 아주 느리게 그린다.

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 10; //         자동 재생 한 바퀴(초)
export const PERIOD = 1.6; //   화면에서 한 번 떨리는 시간
export const AMP = 0.05; //     진동판 가운데가 코일 쪽으로 끌려가는 최대 거리(칸)
export const OPEN_D = 0.022; // 이만큼 끌려오면 밀개가 접점 판 스프링에 닿는다(그 뒤로 접점이 열린다)
export const PRESS_AT = 0.9; // 스위치를 누르기 시작
export const PRESS_DUR = 0.4;
export const START = 1.4; //    떨림 시작(누른 뒤)
export const CYCLES = 4;
export const END = START + CYCLES * PERIOD; // 7.8 — 떨림이 끝나 제자리, 이때 손을 뗀다
export const TRAVEL = 1.5; //   공기 떨림이 나팔 속 길을 지나는 시간
export const WAVE_LIFE = 1.0; //  나팔 밖으로 퍼져 사라지는 시간
export const EMIT = 0.75; //    한 떨림 가운데 판이 앞(나팔 쪽)으로 가장 빠른 때

/** 접점이 닫혀 있는 위상 반폭(0..0.5) */
export const PHI_C = Math.acos(1 - (2 * OPEN_D) / AMP) / (2 * Math.PI);

/** 떨림을 시작한 뒤 tau 초의 진동판 끌림(0..AMP) */
export const cycleD = (tau: number): number => (tau <= 0 ? 0 : (AMP / 2) * (1 - Math.cos((2 * Math.PI * tau) / PERIOD)));

/** 접점: 진동판이 OPEN_D 보다 덜 끌려 있으면 닫힘 */
export const closedAt = (d: number): boolean => d <= OPEN_D + 1e-6;

/** 떨림 시작부터 tau 초까지 접점이 닫혀 있던 시간(전류 점이 흐른 시간) */
export function cumClosed(tau: number): number {
  if (tau <= 0) return 0;
  const n = Math.floor(tau / PERIOD);
  const f = tau / PERIOD - n;
  return (n * 2 * PHI_C + Math.min(f, PHI_C) + Math.max(0, f - (1 - PHI_C))) * PERIOD;
}

/** 자동 재생의 스위치 눌림(0..1) */
export function autoPress(t: number): number {
  const c = mod(t, T);
  return smooth((c - PRESS_AT) / PRESS_DUR) - smooth((c - END) / PRESS_DUR);
}

/** 자동 재생의 진동판 끌림 */
export function autoD(t: number): number {
  const c = mod(t, T);
  return c > START && c < END ? cycleD(c - START) : 0;
}

/** 자동 재생에서 전류가 흐른 누적 시간 */
export function autoFlow(t: number): number {
  const c = mod(t, T);
  return clamp(c - (PRESS_AT + PRESS_DUR), 0, START - PRESS_AT - PRESS_DUR) + cumClosed(Math.min(c - START, CYCLES * PERIOD));
}

export const PHASES = ['쉬는 중', '스위치를 눌러요', '전자석이 판을 당겨요', '접점이 열렸어요', '판이 되튕겨 돌아와요', '손을 떼요'] as const;

/** 지금 무슨 일이 일어나는지 */
export function phaseText(pressed: boolean, tau: number, d: number): string {
  if (!pressed) return PHASES[0];
  if (closedAt(d)) return PHASES[2];
  return mod(tau / PERIOD, 1) < 0.5 ? PHASES[3] : PHASES[4];
}

// ── 접점 판 스프링(축 높이 기준 y) ──
export const LEAF_TOP = 0.72; //   고정된 위 끝
export const LEAF_LEN = 0.28; //   아래 끝 y = 0.44
export const PUSH_Y = 0.54; //     밀개가 닿는 높이
export const CONTACT_Y = 0.47; //  접점 높이
const cant = (s: number): number => (3 * s * s - s * s * s) / 2;
/** 끌림 d 일 때 높이 y 의 판 스프링이 코일 쪽으로 휜 거리 */
export function leafBend(y: number, d: number): number {
  const push = Math.max(0, d - OPEN_D);
  const s = clamp((LEAF_TOP - y) / LEAF_LEN, 0, 1);
  return (push * cant(s)) / cant((LEAF_TOP - PUSH_Y) / LEAF_LEN);
}

// ── 진동판 처짐 모양 ──
export const DIA_HUB = 0.14; //  가운데 쇠막대가 붙은 반지름(같이 움직인다)
export const DIA_EDGE = 0.73; // 이 밖은 테두리에 물려 움직이지 않는다
export function diaShape(r: number): number {
  if (r <= DIA_HUB) return 1;
  if (r >= DIA_EDGE) return 0;
  const u = (r - DIA_HUB) / (DIA_EDGE - DIA_HUB);
  return (1 - u * u) * (1 - u * u);
}
/** 진동판의 동심 주름(정지 모양) */
export const diaRipple = (r: number): number =>
  r > 0.34 && r < 0.62 ? 0.009 * Math.sin(((r - 0.34) / 0.28) * Math.PI * 4) : 0;

// ── 나팔(달팽이꼴): 벽 한 줄의 소용돌이 ──
export const spiralR = (th: number): number => 0.12 + 0.025 * th + 0.0028 * th * th;
