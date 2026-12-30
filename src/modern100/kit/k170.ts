// 170 연료 분사기 — 식(three 없음). 설계표 docs/modern100-sheets/170.md
// 코일 전류가 0.7을 넘으면 전자석(쇠심)이 아마추어를 끌어 바늘을 들어 올리고, 그동안 연료가 노즐로 뿜어진다.
// 전류가 끊기면 용수철이 바늘을 눌러 구멍을 막는다. 소리 없음.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 4; //        자동 주기(초)
export const LIFT = 0.06; //  바늘 최대 들림(모형 길이). 실물은 0.1mm 안팎
export const OPEN = 0.7; //   바늘이 들기 시작하는 전류 문턱
export const ON = 0.8; //     전류를 켜기 시작하는 때
export const OFF = 2.7; //    전류를 끊기 시작하는 때
export const RAMP = 0.4; //   전류가 켜지고 꺼지는 데 걸리는 시간
export const SPRING = 0.44; // 용수철 쉼 길이

/** 코일 전류 p — 쉼 → 켜짐(S) → 켠 채 → 꺼짐(S) → 쉼 */
export function cur(t: number): number {
  const c = mod(t, T);
  if (c < ON) return 0;
  if (c < ON + RAMP) return smooth((c - ON) / RAMP);
  if (c < OFF) return 1;
  if (c < OFF + RAMP) return 1 - smooth((c - OFF) / RAMP);
  return 0;
}
/** 바늘 들림 — 전류가 OPEN 을 넘은 뒤 S 곡선(그 아래에서는 용수철이 이긴다) */
export const lift = (p: number): number => LIFT * smooth((clamp(p, 0, 1) - OPEN) / (1 - OPEN));
/** 물방울이 나오는 동안인가 */
export const spraying = (h: number): boolean => h > 0.005;
/** 자동 주기의 단계 이름 */
export function phaseOf(t: number): string {
  const c = mod(t, T);
  if (c < ON) return '쉼';
  if (c < ON + RAMP) return '켜지는 중';
  if (c < OFF) return '분사 중';
  if (c < OFF + RAMP) return '꺼지는 중';
  return '쉼';
}
