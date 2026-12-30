// 160 벌어지는 스패너 — 식(three 없음). 설계표 docs/modern100-sheets/160.md
// 머리 좌표 (u, v): u = 입 바깥쪽, v = 턱이 미끄러지는 방향(+v 가 위턱 쪽). 위턱 면 v = +NUT_AF/2 는 고정,
// 아래턱 면 v = −NUT_AF/2 − slide. 엄지 나사(축이 v 와 나란한 웜, 피치 PITCH)가 아래턱 자루의 톱니를 문다:
// 나사가 한 바퀴 돌면 아래턱이 나사산 한 칸(PITCH)만큼 미끄러진다. slide = PITCH·θ/360°.
export const T = 6;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const PITCH = 0.06;            // 나사 피치 = 아래턱 톱니 간격
export const SLIDE_MAX = 2 * PITCH;   // 아래턱 미끄럼(나사 두 바퀴)
export const NUT_AF = 0.3;            // 너트 낀폭(v 방향) — u=1 턱 사이와 같다
export const WORM_R = 0.085;          // 나사산 바깥 반지름
export const WORM_DEPTH = 0.03;       // 나사산 높이
export const WORM_HALF = 0.12;        // 엄지 나사 반길이
export const WORM_U = -0.369;         // 엄지 나사 축 u
export const WORM_V = -0.1;           // 엄지 나사 가운데 v
export const HEAD_TILT = 22.5;        // 턱 면이 손잡이와 이루는 각(도)

/** 자동 시간표: c 0~1.5 조여짐 · 1.5~3.5 조인 상태 · 3.5~5 풀림 · 5~6 열림 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 1.5) return smooth(c / 1.5);
  if (c < 3.5) return 1;
  if (c < 5) return 1 - smooth((c - 3.5) / 1.5);
  return 0;
}

/** 아래턱 슬라이드: u=1 조임 0 · u=0 열림 SLIDE_MAX (−v 로 물러나 벌어진다) */
export const slide = (u: number): number => SLIDE_MAX * (1 - clamp(u, 0, 1));

/** 엄지 나사 각(도) — 나사 물림: slide = PITCH·θ/360 */
export const wormAngle = (u: number): number => (slide(u) / PITCH) * 360;

/** 턱 사이(두 턱의 나란한 면 사이 거리) */
export const jawGap = (u: number): number => NUT_AF + slide(u);
