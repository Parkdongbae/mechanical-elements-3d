// 171 주차 브레이크 손잡이 — 식(three 없음). 설계표 docs/modern100-sheets/171.md
// 손잡이를 당기면 톱니가 걸쇠에 걸려 그 자리에 멈추고 케이블이 당겨진다.
// 해제 단추를 누르면 걸쇠가 비켜 팔이 돌아온다. 소리: 톱니 딸깍.
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 6;        // 자동 주기(초)
export const MAXA = 45;    // 최대 당김 각(도)
export const PIV: [number, number] = [-0.3, 0.46]; // 팔 도는 축
export const LEN = 0.5;    // 축에서 팔 끝까지
export const TOOTH = 11.25; // 톱니 하나당 각(도)

/** 자동 당김 — c 0~1.2 당김(S) · 1.2~3 잠김 · 3~3.6 해제 복귀(S) · 3.6~6 쉼 */
export function pull(t: number): number {
  const c = mod(t, T);
  if (c < 1.2) return smooth(c / 1.2);
  if (c < 3) return 1;
  if (c < 3.6) return 1 - smooth((c - 3) / 0.6);
  return 0;
}
/** 자동 해제 단추 — c 3~3.6 누름 */
export function relAt(t: number): number {
  const c = mod(t, T);
  return c >= 3 && c < 3.6 ? 1 : 0;
}
/** 팔 각(도) — 당김 비율에 비례, 해제가 눌리면 0으로 복귀(조작용) */
export const angleDeg = (p: number, rel: number): number => MAXA * p * (1 - clamp(rel, 0, 1));
/** 자동 재생 팔 각(도) — 해제(rel=1) 구간에도 45°·pull 로 부드럽게 복귀한다(설계표 구동) */
export const autoAngleDeg = (t: number): number => MAXA * pull(t);
/** 팔 끝 자리 */
export const tipPos = (a: number): [number, number] => [PIV[0] + LEN * Math.cos(a * DEG), PIV[1] + LEN * Math.sin(a * DEG)];
/** 물림 톱니 수 */
export const teeth = (a: number): number => Math.floor(a / TOOTH);
