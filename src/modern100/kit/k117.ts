// 117 영사기의 작은 거울 칩 — 식(three 없음). 설계표 docs/modern100-sheets/117.md
// 좌표: 세계 좌표. 빛은 모두 z 둘레의 x-y 면에서 오간다(거울은 가로 축 z 로 기운다).
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** x²(3 − 2x) (0~1 로 자름) */
export const S = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};
export const frac = (x: number): number => x - Math.floor(x);

export const PERIOD = 8;
/** 거울이 기우는 각(±) */
export const TILT = 12 * DEG;
/** 들어오는 빛이 칩의 수직선에서 기운 각 */
export const LIGHT = 24 * DEG;
/** 램프에서 칩 쪽으로 가는 빛의 방향이 아니라, 램프 창이 향한 반대(램프 쪽) 방향 u */
export const U: V2 = [Math.cos(LIGHT), Math.sin(LIGHT)];
/** 들어오는 빛의 방향 */
export const DIN: V2 = [-U[0], -U[1]];

export const N = 6;
export const PITCH = 0.15;
export const MIR = 0.135;
export const THICK = 0.012;
export const HINGE_X = -1.495;
export const mirrorY = (r: number): number => 1.7 + (2.5 - r) * PITCH;
export const mirrorZ = (c: number): number => (c - 2.5) * PITCH;

/** 고른 거울 (r, c) ↔ 화면 점 (R, C) = (5 − r, 5 − c) */
export const SEL: [number, number] = [4, 4];

/** 그림(화면에서 본 줄 R = 0 위 ~ 5 아래, 칸 C = 0 왼쪽 ~ 5 오른쪽). X 켜짐 */
export const PICS: string[][] = [
  ['...X..', '...XX.', 'XXXXXX', 'XXXXXX', '...XX.', '...X..'],
  ['..XX..', '.XXXX.', 'XXXXXX', '..XX..', '..XX..', '..XX..'],
  ['.X..X.', 'XXXXXX', 'XXXXXX', '.XXXX.', '..XX..', '......'],
  ['XXXXXX', 'X....X', 'X.XX.X', 'X.XX.X', 'X....X', 'XXXXXX']
];

/** 그림 k 에서 거울 (r, c) 가 켜져 있는가(1/0) */
export const on = (k: number, r: number, c: number): number => (PICS[k]![5 - r]![5 - c] === 'X' ? 1 : 0);

/** 자동: 2초마다 그림이 바뀌고, 바뀐 뒤 0.12초 동안 넘어간다. 거울의 켜짐 정도 w(0 꺼짐 ~ 1 켜짐) */
export function wAuto(t: number, r: number, c: number): number {
  const q = Math.floor(t / 2);
  const k = (((q % 4) + 4) % 4) | 0;
  const tau = t - 2 * q;
  const prev = (k + 3) % 4;
  const a = on(prev, r, c);
  const b = on(k, r, c);
  return a + (b - a) * S(tau / 0.12);
}

/** 조작: 고른 거울의 깜빡임(1초 주기). D = 켜 둔 시간의 비율(0~1) */
export function wDuty(t: number, d: number): number {
  if (d <= 0) return 0;
  if (d >= 1) return 1;
  const p = t - Math.floor(t);
  return S(p / 0.1) * (1 - S((p - d) / 0.1));
}

/** 거울 (r, c) 의 지금 w. 조작 중이면 고른 거울만 깜빡이고 나머지 35개는 그림 3 에 고정 */
export function wAt(t: number, r: number, c: number, manual: boolean, d: number): number {
  if (!manual) return wAuto(t, r, c);
  if (r === SEL[0] && c === SEL[1]) return wDuty(t, d);
  return on(3, r, c);
}

/** 켜짐 정도 → 기운 각 α = 12°(2w − 1) */
export const alphaOf = (w: number): number => TILT * (2 * w - 1);

/** 거울 법선 n = (cos α, sin α) 에 반사된 방향 r = din − 2(din·n)n */
export function reflect(alpha: number): V2 {
  const nx = Math.cos(alpha);
  const ny = Math.sin(alpha);
  const d = DIN[0] * nx + DIN[1] * ny;
  return [DIN[0] - 2 * d * nx, DIN[1] - 2 * d * ny];
}

/** 거울 앞면 가운데(경첩 기준 x = THICK 인 점)의 세계 자리 */
export function frontCenter(alpha: number, r: number): V2 {
  return [HINGE_X + THICK * Math.cos(alpha), mirrorY(r) + THICK * Math.sin(alpha)];
}

/** 램프 창 가운데 */
export const LAMP_C: V2 = [0.572, 2.615];
/** 점 M 에서 램프 쪽(u)으로 간 선이 창의 면(창 가운데를 지나고 u 에 수직)과 만나는 점 */
export function windowStart(m: V2): V2 {
  const s = (LAMP_C[0] - m[0]) * U[0] + (LAMP_C[1] - m[1]) * U[1];
  return [m[0] + s * U[0], m[1] + s * U[1]];
}

/** 빛 흡수판: 앞면 가운데와 칩 쪽 법선 */
export const ABS_C: V2 = [-0.713, 0.845];
export const ABS_N: V2 = [-Math.sin(48 * DEG), Math.cos(48 * DEG)];
/** 점 M 에서 방향 r 로 간 빛이 흡수판 면과 만나는 점(r 이 면에 수직이면 곧게) */
export function absorberHit(m: V2, r: V2): V2 {
  const dist = (m[0] - ABS_C[0]) * ABS_N[0] + (m[1] - ABS_C[1]) * ABS_N[1];
  const rn = r[0] * ABS_N[0] + r[1] * ABS_N[1];
  const s = rn >= -1e-9 ? 0 : -dist / rn;
  return [m[0] + s * r[0], m[1] + s * r[1]];
}

/** 투사 렌즈: 가운데, 반지름, 가운데 두께의 반(0.07)과 가장자리 두께의 반(0.02) */
export const LENS: V2 = [1.3, 1.7];
export const LENS_R = 0.55;
export const LENS_HC = 0.07;
export const LENS_HE = 0.02;
/** 렌즈 앞면(램프 칩 쪽)의 x — 가운데에서 h 떨어진 곳 */
export const lensFront = (h: number): number => LENS[0] - LENS_HC + (LENS_HC - LENS_HE) * (h / LENS_R) ** 2;
export const lensBack = (h: number): number => 2 * LENS[0] - lensFront(h);

/** 화면 판: 가운데, 가로 방향 U3(x, z), 법선 N3 */
export const SCR_C: [number, number, number] = [1.92, 1.7, 0];
export const SCR_ROT = -55 * DEG;
export const SCR_U: [number, number, number] = [Math.cos(SCR_ROT), 0, -Math.sin(SCR_ROT)];
export const SCR_NRM: [number, number, number] = [Math.sin(SCR_ROT), 0, Math.cos(SCR_ROT)];
export const SCR_PITCH = 0.13;
/** 화면 점 (R, C) 앞면 가운데(앞면은 판 앞 0.0225) */
export function pixelFront(R: number, C: number): [number, number, number] {
  const u = (C - 2.5) * SCR_PITCH;
  const v = (2.5 - R) * SCR_PITCH;
  const f = 0.0225;
  return [SCR_C[0] + u * SCR_U[0] + f * SCR_NRM[0], SCR_C[1] + v, SCR_C[2] + u * SCR_U[2] + f * SCR_NRM[2]];
}

/** 2단계 확대 거울의 경첩 O 와 거울 앞면 가운데 */
export const O: [number, number] = [-0.6, 1.7];
export const CELL_FRONT = 0.19;
export const cellFront = (alpha: number): V2 => [O[0] + CELL_FRONT * Math.cos(alpha), O[1] + CELL_FRONT * Math.sin(alpha)];
/** 확대 거울 뒷면(dx 0.15) 위 s 점의 세계 자리 */
export function cellBack(alpha: number, s: number): V2 {
  const c = Math.cos(alpha);
  const sn = Math.sin(alpha);
  return [O[0] + 0.15 * c - s * sn, O[1] + 0.15 * sn + s * c];
}

/** 점의 구간 위 자리: j 번째 점 (n 개 중), 시각 t */
export const dotAt = (t: number, j: number, n: number): number => frac(0.5 * t + j / n);
