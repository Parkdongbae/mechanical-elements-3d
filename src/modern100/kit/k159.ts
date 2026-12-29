// 159 쥐어서 켜는 손전등 — 식(three 없음). 설계표 docs/modern100-sheets/159.md
// 옆모습. 손잡이(레버)를 쥐면 부채꼴 이가 핀기어를 물어 발전기 날개를 4배 빨리 돌리고,
// 빛(세기 0~1)이 밝아진다. 손을 떼면 날개는 관성으로 서서히 늦게 돈다(빛도 어두워진다).
// 발전기 속도·누적각은 조각식(시간만의 닫힌 식) — 누적각의 이음(c 0.8/2.4/3.6)이 연속이어야 한다.
export const T = 4;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const P: [number, number] = [-0.15, 0.62];  // 받침점(세계 x, y)
export const A_REST = -35;            // 레버 쉼 각(도) — 그립이 위
export const A_PRESS = -5;            // 끝까지 쥔 각(도)
export const SECTOR_R = 0.2;          // 부채꼴 이 피치 반지름
export const PINION_R = 0.05;         // 핀기어 피치 반지름
export const RATIO = SECTOR_R / PINION_R; // 4
export const W_MAX = 720;             // 발전기 최고 각속도(도/초) = 2 회전/초

/** 자동 시간표: c 0~0.8 쥐어짐 · 0.8~1.6 쥔 상태 · 1.6~2.4 복귀 · 2.4~4 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 0.8) return smooth(c / 0.8);
  if (c < 1.6) return 1;
  if (c < 2.4) return 1 - smooth((c - 1.6) / 0.8);
  return 0;
}

/** 레버 각(도) — 쉼 −35° → 쥠 −5° 직선 보관 */
export const leverAngleAt = (u: number): number => A_REST + (A_PRESS - A_REST) * clamp(u, 0, 1);

/** 발전기 속도의 크기(도/초) — 쥐는 동안 상승, 손을 뗀 뒤 감쇠(빛 세기·수치 패널용 크기).
 *  도는 방향은 d159 의 렌더에서 정한다: 바퀴는 시계 방향(−누적각) — 부채꼴 이와 맞물려 반대(glm-PRD 6절). */
export function genSpeed(t: number): number {
  const c = mod(t, T);
  if (c < 0.8) return W_MAX * smooth(c / 0.8);
  if (c < 2.4) return W_MAX;
  if (c < 3.6) return W_MAX * (1 - smooth((c - 2.4) / 1.2));
  return 0;
}

/** 발전기 누적 속도의 크기(도/초, 양수 — 조작 중 적분용). 도는 방향(−)은 d159 렌더가 붙인다 */
export const genSpeedFromU = (u: number): number => W_MAX * clamp(u, 0, 1);

/** 발전기 누적각의 크기(도) — 조각식의 적분(주기마다 0으로 되돌아오는 닫힌 자세).
 *  크기만 담는다(양수). d159 가 렌더에서 −를 붙여 시계 방향으로 돌린다:
 *  부채꼴 이는 쥐면서 반시계(+30°)로 돌아 물리므로 맞물린 핀기어는 반대로 돌아야 한다. */
export function genAngle(t: number): number {
  const c = mod(t, T);
  const I = (x: number) => {
    const v = clamp(x, 0, 1);
    return v * v * v - (v * v * v * v) / 2;
  };
  if (c < 0.8) return W_MAX * 0.8 * I(c / 0.8);
  if (c < 2.4) return W_MAX * (0.4 + (c - 0.8));
  if (c < 3.6) return W_MAX * (2 + (c - 2.4) - 1.2 * I((c - 2.4) / 1.2));
  return W_MAX * 2.6;
}

/** 빛 세기(0~1) — 발전기 속도 비율 */
export const light = (t: number): number => genSpeed(t) / W_MAX;
/** 핀기어 각(도) = 발전기 각(같은 축 한 몸) */
export const pinionAngle = (t: number): number => genAngle(t);
