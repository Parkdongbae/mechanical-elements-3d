// 017 번호 자물쇠 — 시각만의 식과 상수(three 를 쓰지 않는 순수 자료). 설계표 docs/modern100-sheets/017.md.
// 각 θ 는 앞(+z)이 0°, 위(+y)가 90°, 뒤(−z)가 180°. 점 = (x, r sin θ, r cos θ) (축 높이를 0 으로 한 그룹 안).
// 모든 값은 시각 t 만으로 정해진다(T = 15 초).

export const T = 15;
export const DEG = Math.PI / 180;

/** 정답(왼쪽부터 바퀴 1~4)과 처음 숫자 */
export const A = [2, 7, 4, 9] as const;
export const B = [4, 5, 1, 7] as const;
/** 맞추기 시작·흩뜨리기 시작 시각(바퀴 1~4) */
export const ON = [5.6, 3.5, 2.6, 1.7] as const;
export const OFF = [11.3, 11.95, 12.6, 13.25] as const;
export const ON_LEN = 0.8;
export const OFF_LEN = 0.6;

/** 바퀴 x 시작과 폭, 돌기 x 시작(끼웠을 때)과 폭 */
export const WX0 = [-1.52, -1.16, -0.8, -0.44] as const;
export const WW = 0.22;
export const TX0 = [-1.645, -1.285, -0.925, -0.565] as const;
export const TW = 0.08;
/** 오른쪽 고리 x 범위 */
export const RING_X0 = -0.216;
export const RING_X1 = -0.06;
/** 바퀴 로컬 홈 각 ν = 90° − 36°A */
export const NU = [18, -162, -54, -234] as const;
export const GROOVE_HALF = 17;
export const TOOTH_LO = 76;
export const TOOTH_HI = 104;
export const GUIDE_HALF = 15.5;

export const TRY = 0.045;
export const PULL_MAX = 1.62;

export const clamp01 = (u: number): number => (u < 0 ? 0 : u > 1 ? 1 : u);
export const S = (u: number): number => {
  const v = clamp01(u);
  return v * v * (3 - 2 * v);
};
export const mod = (a: number, n: number): number => ((a % n) + n) % n;
export const frac = (a: number): number => a - Math.floor(a);

/** 시각 c(0~15)의 바퀴 i(0~3)의 숫자 D(소수, 돌고 있는 동안은 중간값) */
export function digit(i: number, c: number): number {
  const a = A[i]!;
  const b = B[i]!;
  return b + (a - b) * (S((c - ON[i]!) / ON_LEN) - S((c - OFF[i]!) / OFF_LEN));
}

/** 당겨 보기: a ~ a+1 초에 0.045 만큼 움직였다 돌아옴(a+0.3~a+0.7 은 막혀 있음) */
export function tryPull(c: number, a: number): number {
  if (c < a || c >= a + 1) return 0;
  if (c < a + 0.3) return TRY * S((c - a) / 0.3);
  if (c < a + 0.7) return TRY;
  return TRY * (1 - S((c - a - 0.7) / 0.3));
}

/** 막대가 나온 거리 */
export function pullX(c: number): number {
  return tryPull(c, 0.5) + tryPull(c, 4.5) + PULL_MAX * (S((c - 6.6) / 2.0) - S((c - 9.2) / 1.8));
}

/** 바퀴 i 의 홈 가운데 세계 각(도) */
export const grooveDeg = (i: number, c: number): number => NU[i]! + 36 * digit(i, c);

/** 홈 가운데가 위(90°)에서 벗어난 각(도, −180~180) */
export function grooveOff(i: number, c: number): number {
  const d = mod(grooveDeg(i, c) - 90 + 180, 360) - 180;
  return d;
}

/** 돌기가 홈으로 지나갈 수 있는 여유(도). 0 이상이면 지나가고, 늘 3 이면 정확히 맞은 것 */
export const passMargin = (off: number): number => GROOVE_HALF - (TOOTH_HI - 90) - Math.abs(off);

/** 시각 c 에 돌고 있는 바퀴(없으면 −1)와 방향(+1 = 숫자가 커짐) */
export function turning(c: number, out: { i: number; dir: number }): void {
  out.i = -1;
  out.dir = 0;
  for (let i = 0; i < 4; i++) {
    const u = (c - ON[i]!) / ON_LEN;
    const v = (c - OFF[i]!) / OFF_LEN;
    const d = A[i]! - B[i]!;
    if (u > 0 && u < 1) {
      out.i = i;
      out.dir = Math.sign(d);
    } else if (v > 0 && v < 1) {
      out.i = i;
      out.dir = -Math.sign(d);
    }
  }
}

const SCR_A = new Float64Array(8);
const SCR_B = new Float64Array(8);

/**
 * 잘라 낸 바퀴(θ 90~360°)의 홈 고리에서 홈 [g − 17°, g + 17°] 를 뺀 조각. out 에 [θ0, θ1, θ0, θ1] 을 채우고 조각 수(0~2)를 돌려준다.
 * 폭 1° 미만인 조각은 버린다.
 */
export function cutPieces(g: number, out: Float64Array | number[]): number {
  let cur = SCR_A;
  let nxt = SCR_B;
  let n = 1;
  cur[0] = 90;
  cur[1] = 360;
  for (let k = -1; k <= 1; k++) {
    const lo = g + 360 * k - GROOVE_HALF;
    const hi = g + 360 * k + GROOVE_HALF;
    let m = 0;
    for (let j = 0; j < n; j++) {
      const a = cur[2 * j]!;
      const b = cur[2 * j + 1]!;
      if (hi <= a || lo >= b) {
        nxt[2 * m] = a;
        nxt[2 * m + 1] = b;
        m++;
        continue;
      }
      if (lo > a) {
        nxt[2 * m] = a;
        nxt[2 * m + 1] = lo;
        m++;
      }
      if (hi < b) {
        nxt[2 * m] = hi;
        nxt[2 * m + 1] = b;
        m++;
      }
    }
    n = m;
    const t = cur;
    cur = nxt;
    nxt = t;
  }
  let w = 0;
  for (let j = 0; j < n; j++) {
    const a = cur[2 * j]!;
    const b = cur[2 * j + 1]!;
    if (b - a < 1) continue;
    out[2 * w] = a;
    out[2 * w + 1] = b;
    w++;
  }
  return w;
}

/** 원의 위쪽 단면(θ 90°)에서 홈이 열려 있는가: 홈 가운데가 90° 에서 17° 이내 */
export const topOpen = (g: number): boolean => Math.abs(mod(g - 90 + 180, 360) - 180) <= GROOVE_HALF;
/** 앞쪽 단면(θ 0°=360°)에서 홈이 열려 있는가 */
export const frontOpen = (g: number): boolean => Math.abs(mod(g + 180, 360) - 180) <= GROOVE_HALF;

/** 글자 띠 텍스처 offset.x: 숫자 가운데가 −20° 에 오게 하는 값 */
export const texOffset = (rhoDeg: number): number => -frac(rhoDeg / 360);

/** 맞춤 선에 가장 가까운 정수 숫자 */
export const nearDigit = (d: number): number => ((Math.round(d) % 10) + 10) % 10;

/** 손이 당기는 힘 화살표를 보이는 때 */
export const pullArrowOn = (c: number): boolean => (c > 0.4 && c < 1.2) || (c > 4.4 && c < 5.2) || (c > 6.5 && c < 8.6);
/** 손이 미는 힘 화살표를 보이는 때(끼울 때와, 막혀 있던 막대가 되돌아갈 때) */
export const pushArrowOn = (c: number): boolean => (c > 9.1 && c < 11.0) || (c > 1.2 && c < 1.5) || (c > 5.2 && c < 5.5);

export type Phase = 'locked' | 'try' | 'set' | 'pulling' | 'open' | 'inserting' | 'scramble';

/** 시간표의 이름 */
export function phase(c: number): Phase {
  if (c < 0.5) return 'locked';
  if (c < 1.5) return 'try';
  if (c < 1.7) return 'locked';
  if (c < 4.5) return 'set';
  if (c < 5.5) return 'try';
  if (c < 6.6) return 'set';
  if (c < 8.6) return 'pulling';
  if (c < 9.2) return 'open';
  if (c < 11.0) return 'inserting';
  if (c < 11.3) return 'open';
  if (c < 13.85) return 'scramble';
  return 'locked';
}
