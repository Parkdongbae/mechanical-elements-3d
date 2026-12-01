// 078 컨테이너 잠금쇠 — 공용 식. 설계표 docs/modern100-sheets/078.md 의 「움직임」 절.
// 시각만의 닫힌 식(T=15초). c = mod(t,15), Q = 5차 매끄러운 스텝.
export const U12 = 0.9; // 1·2단계: 빈 틀이 올라간 높이
export const H12 = 0.3; // 1·2단계: 컨테이너를 든 높이
export const G12 = 0.06; // 1·2단계: 어깨의 처음 틈
export const U0 = 0.55; // 0단계 값들(작은 부품 0.11배에 맞춤)
export const H0 = 0.75;
export const G0 = 0.0066; // 0.06 × 0.11

/** 5차 스텝 u³(10−15u+6u²), u는 0~1로 자름 */
export function Q(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * x * (10 - 15 * x + 6 * x * x);
}

export const mod15 = (t: number): number => t - Math.floor(t / 15) * 15;

/** 틀의 높이 F */
export function frameY(c: number, U: number, H: number, g: number): number {
  return (
    U * (1 - Q((c - 0.8) / 2.0)) +
    g * (Q((c - 5.2) / 0.4) - Q((c - 10.0) / 0.4)) +
    H * (Q((c - 5.6) / 1.8) - Q((c - 8.2) / 1.8)) +
    U * Q((c - 12.3) / 2.0)
  );
}

/** 컨테이너의 높이 C */
export function contY(c: number, H: number): number {
  return H * (Q((c - 5.6) / 1.8) - Q((c - 8.2) / 1.8));
}

/** 머리의 각 A(도) */
export function headDeg(c: number): number {
  return 90 * (Q((c - 3.2) / 1.2) - Q((c - 10.8) / 1.2));
}

export const DEG = Math.PI / 180;
