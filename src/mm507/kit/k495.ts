// 495 엔트위슬 유성 기어 — 공용 수치와 시간 t 만의 닫힌 식 (설계표 docs/mm507-sheets/495.md)
export const K495 = {
  /** 틀(축 D) 가로 중심선 */
  Y: 1.1,
  Z: 0.275,
  /** 입력 축 각속도(rad/s) */
  W: 0.6,
  TEETH: 20,
  MOD: 0.035
};

export interface State495 {
  /** D 의 각 */
  delta: number;
  /** B 의 틀 안 각(자전) */
  bRot: number;
  /** C 묶음 각 */
  cRot: number;
  /** A 의 각(고정) */
  aRot: number;
}

export function state495(t: number): State495 {
  const delta = K495.W * t;
  return {
    delta,
    bRot: delta + Math.PI - Math.PI / 20,
    cRot: 2 * delta + Math.PI / 2,
    aRot: -Math.PI / 2
  };
}
