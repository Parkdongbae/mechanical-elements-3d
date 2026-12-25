// ★ 손으로 돌리는 발전기의 체험용 셈. 숫자는 모두 체험용(값 표의 값이 아니다).
// 만들 수 있는 전기 E = 빠르기(0~4) × 코일(1·2) × 자석(1·2). 전구 하나가 밝게 켜지는 데 4.
// 전구가 쓰는 만큼만 손이 일한다: 실제로 오간 전기 P = min(E, 4 × 전구 수). 그래서 전구를 더 켜면 손잡이가 무거워진다.
// 손이 한 일 = P = 빛 + 열(빛 2 : 열 3 으로 나눔 — 체험용).

export const NEED = 4;
export const MAX_SPEED = 4;
export const LIGHT_SHARE = 0.4;

export interface GenIn {
  speed: number;
  /** 0 적게·약한 것, 1 많이·센 것 */
  coil: 0 | 1;
  magnet: 0 | 1;
  bulbs: number;
}

export interface GenOut {
  /** 실제로 오간 전기 */
  power: number;
  need: number;
  /** 전구 밝기 0~1 */
  bright: number;
  light: number;
  heat: number;
  /** 손잡이의 무거움 0~1 */
  heavy: number;
}

export function gen(i: GenIn): GenOut {
  const make = i.speed * (i.coil + 1) * (i.magnet + 1);
  const need = NEED * i.bulbs;
  const power = Math.min(make, need);
  return {
    power,
    need,
    bright: need ? power / need : 0,
    light: power * LIGHT_SHARE,
    heat: power * (1 - LIGHT_SHARE),
    heavy: i.speed > 0 ? Math.min(1, power / i.speed / 4) : 0
  };
}
