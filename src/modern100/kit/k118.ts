// 118 전자저울 — 시각만의 식과 7획 숫자 표(three 를 쓰지 않는 순수 자료). 설계표 docs/modern100-sheets/118.md.
// 주기 T = 12 초. 물건 A(200g, t0 1.5)·B(500g, t0 4.5) 가 나타나 내려와 실리고, 들려 사라진다.
// 휨은 무게에 정확히 비례한다(흔들림·늦음 없음 — 설계표 「줄이거나 과장한 것」).

export const T = 12;
/** 물건 A·B 가 나타나기 시작하는 시각 */
export const T0_A = 1.5;
export const T0_B = 4.5;
export const MASS_A = 200;
export const MASS_B = 500;

export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** mod(x, m) = x − m·floor(x/m) */
export const mod = (x: number, m: number): number => x - m * Math.floor(x / m);
/** S(x) = x²(3 − 2x)(0~1 로 잘라) */
export const S = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

export interface ItemState {
  /** 화면에 보이는가 */
  vis: boolean;
  /** 나타나거나 사라질 때의 크기(바닥 가운데 기준) */
  sc: number;
  /** 접시 윗면 위의 들림 */
  h: number;
  /** 실린 정도 0~1(닿기 전에는 0) */
  ell: number;
}

/** 물건 하나의 상태(시각만의 닫힌 식). t0 = 나타나기 시작하는 시각 */
export function itemAt(t: number, t0: number): ItemState {
  const c = mod(t, T);
  if (c < t0 || c > 10.3) return { vis: false, sc: 0, h: 0, ell: 0 };
  let sc = 1;
  let h = 0;
  if (c < t0 + 0.3) {
    sc = S((c - t0) / 0.3);
    h = 0.6;
  } else if (c < t0 + 1.0) {
    h = 0.6 * (1 - S((c - t0 - 0.3) / 0.7));
  } else if (c < 9.3) {
    h = 0;
  } else if (c < 10.0) {
    h = 0.6 * S((c - 9.3) / 0.7);
  } else {
    h = 0.6;
    sc = 1 - S((c - 10) / 0.3);
  }
  let ell = 0;
  if (c >= t0 + 1.0) ell = c < 9.0 ? S((c - t0 - 1.0) / 0.3) : 1 - S((c - 9.0) / 0.3);
  if (h > 0) ell = 0; // 닿기 전에는 실리지 않는다
  return { vis: true, sc, h, ell };
}

/** 접시에 실린 무게(g): L = 200ℓA + 500ℓB */
export const loadOf = (a: ItemState, b: ItemState): number => MASS_A * a.ell + MASS_B * b.ell;
/** 막대 끝이 내려간 양 δ = 0.06·L/1000 */
export const deltaOf = (L: number): number => 0.06 * (L / 1000);
/** 막대의 점 x 의 휨 비율: 왼쪽 목(x −0.75)에서 0, 오른쪽 목(x −0.05)에서 1 */
export const wOf = (x: number): number => clamp01((x + 0.75) / 0.70);
/** 게이지의 늘어남(그림) e = 0.15·L/1000 */
export const stretchOf = (L: number): number => 0.15 * (L / 1000);

/** 7획 숫자의 켜지는 획(a 윗·g 가운데·d 아랫, b/c 오른쪽 둘, f/e 왼쪽 둘) */
export const SEG_OF: Record<number, string[]> = {
  0: ['a', 'b', 'c', 'd', 'e', 'f'],
  1: ['b', 'c'],
  2: ['a', 'b', 'g', 'e', 'd'],
  3: ['a', 'b', 'g', 'c', 'd'],
  4: ['f', 'g', 'b', 'c'],
  5: ['a', 'f', 'g', 'c', 'd'],
  6: ['a', 'f', 'g', 'e', 'c', 'd'],
  7: ['a', 'b', 'c'],
  8: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  9: ['a', 'b', 'c', 'd', 'f', 'g']
};

/** 표시창 자리 가운데 x(4자리, 앞자리 0 은 끈다) */
export const DIGIT_X = [0.92, 1.05, 1.18, 1.31];
