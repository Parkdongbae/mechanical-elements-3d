// 010 서랍의 구슬 레일 — 시각만의 식과 상자 목록(three 를 쓰지 않는 순수 자료). 설계표 docs/modern100-sheets/010.md.
// 상자 [x0, x1, y0, y1, z0, z1]. 1단계 크기(레일 높이의 가운데 y 0, 벽 쪽 z −, 서랍 쪽 z +, 구슬 중심은 z 0).

export type Box = readonly [number, number, number, number, number, number];

export const T = 12;
export const BALL_R = 0.08;
export const ROLL_R = 0.24;

export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** 시작과 끝이 부드러운 0 → 1 */
export const S = (u: number): number => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI);

export interface Drive {
  /** 한 주기 안의 시각 */
  c: number;
  /** 서랍 레일이 간 거리 0 ~ 2 */
  d: number;
  /** 서랍 레일과 가운데 레일이 어긋난 거리 0 ~ 1 */
  r: number;
  /** 가운데 레일이 간 거리 0 ~ 1 */
  m: number;
  /** d / 2 */
  e: number;
  /** +1 당김, −1 밂, 0 멈춤 */
  dir: number;
}

export function newDrive(): Drive {
  return { c: 0, d: 0, r: 0, m: 0, e: 0, dir: 0 };
}

/** 시각 t(초)만으로 정해지는 움직임. out 을 채워 돌려준다 */
export function drive(t: number, out: Drive = newDrive()): Drive {
  const c = ((t % T) + T) % T;
  let d: number;
  let r: number;
  let m: number;
  if (c < 6) {
    d = 2 * S(clamp01((c - 0.8) / 4.4));
    r = Math.min(1, d);
    m = Math.max(0, d - 1);
  } else {
    d = 2 * (1 - S(clamp01((c - 6.8) / 4.4)));
    r = Math.max(0, d - 1);
    m = Math.min(1, d);
  }
  out.c = c;
  out.d = d;
  out.r = r;
  out.m = m;
  out.e = d / 2;
  out.dir = c > 0.8 && c < 5.2 ? 1 : c > 6.8 && c < 11.2 ? -1 : 0;
  return out;
}

/** 구슬 틀 그룹의 x(레일 로컬): 바깥 틀은 가운데 레일 움직임의 절반, 안쪽 틀은 m + r/2 */
export const cageOuterX = (m: number): number => -1 + m / 2;
export const cageInnerX = (m: number, r: number): number => -1 + m + r / 2;

// ── 상자 도우미 ──
const mirY = (b: Box): Box[] => [b, [b[0], b[1], -b[3], -b[2], b[4], b[5]]];
const mirAll = (list: Box[]): Box[] => list.flatMap(mirY);
/** 홈 턱 둘(구슬 자리 양옆) */
const lipPair = (x0: number, x1: number, y0: number, y1: number, za: number, zb: number): Box[] => [
  [x0, x1, y0, y1, -zb, -za],
  [x0, x1, y0, y1, za, zb]
];

// ── 1단계 레일 상자(닫힌 자세, 앞 끝 x 0) ──
export const FIXED_BOXES: Box[] = [
  [-2.04, 0, -0.61, 0.61, -0.36, -0.3], // 등판
  ...mirAll([[-2.04, 0, 0.55, 0.61, -0.36, 0.1]]), // 날개
  ...mirAll(lipPair(-2.04, 0, 0.53, 0.55, 0.065, 0.1)), // 홈 턱
  [-2.08, -2.04, -0.61, 0.61, -0.36, 0.1], // 뒤 끝판
  ...mirAll([[-0.05, 0, 0.44, 0.61, 0.09, 0.14]]) // 앞 턱
];

export const MID_BODY_BOXES: Box[] = [
  [-2.0, 0, -0.39, 0.39, -0.22, -0.16],
  ...mirAll([[-2.0, 0, 0.33, 0.39, -0.22, 0.1]]),
  ...mirAll(lipPair(-2.0, 0, 0.39, 0.41, 0.065, 0.1)), // 바깥 홈 턱
  ...mirAll(lipPair(-2.0, 0, 0.31, 0.33, 0.065, 0.1)), // 안쪽 홈 턱
  [-2.04, -2.0, -0.39, 0.39, -0.22, 0.1], // 뒤 끝판
  [-1.1, -1.05, 0.33, 0.5, 0.09, 0.14], // 바깥 턱(위쪽)
  ...mirAll([[-0.05, 0, 0.22, 0.39, 0.09, 0.14]]) // 안쪽 앞 턱
];
/** 가운데 레일의 아래쪽 바깥 턱(이름표 대상으로 따로 메시) */
export const MID_STOP_BOXES: Box[] = [[-1.1, -1.05, -0.5, -0.33, 0.09, 0.14]];

export const DRAWER_RAIL_BOXES: Box[] = [
  [-2.0, 0, -0.17, 0.17, 0.16, 0.24],
  ...mirAll([[-2.0, 0, 0.11, 0.17, -0.09, 0.24]]),
  ...mirAll([[-2.0, 0, 0.17, 0.19, -0.09, -0.065]]), // 홈 턱 둘: z −0.09~−0.065 와 0.065~0.10
  ...mirAll([[-2.0, 0, 0.17, 0.19, 0.065, 0.1]]),
  ...mirAll([[-1.1, -1.05, 0.11, 0.28, 0.09, 0.14]]) // 바깥 턱
];

/** 구슬 틀의 손가락 가운데 x */
export const FINGER_X = [-0.44, -0.22, 0, 0.22, 0.44];
export const BALL_X = [-0.33, -0.11, 0.11, 0.33];

function cageBoxes(y0: number, y1: number, barZ0: number, barZ1: number): Box[] {
  const out: Box[] = [...mirAll([[-0.462, 0.462, y0, y1, barZ0, barZ1]])];
  for (const x of FINGER_X) out.push(...mirAll([[x - 0.022, x + 0.022, y0, y1, -0.1, 0.06]]));
  return out;
}
export const CAGE_OUTER_BOXES: Box[] = cageBoxes(0.44, 0.5, -0.28, -0.1);
export const CAGE_INNER_BOXES: Box[] = cageBoxes(0.22, 0.28, -0.14, -0.1);
/** 구슬 줄의 높이: 바깥 ±0.47, 안쪽 ±0.25 */
export const OUTER_Y = 0.47;
export const INNER_Y = 0.25;

// ── 0단계 작은 레일(음수 scale 없이 상자 자체를 바꾼다) ──
/** 1단계 상자를 0단계 크기로: x' = −0.05 + 0.9x, y' = 0.95 + 0.2y, z' = side·(0.618 − 0.2z) */
export function smallBox(b: Box, side: 1 | -1): Box {
  const za = side * (0.618 - 0.2 * b[4]);
  const zb = side * (0.618 - 0.2 * b[5]);
  return [-0.05 + 0.9 * b[0], -0.05 + 0.9 * b[1], 0.95 + 0.2 * b[2], 0.95 + 0.2 * b[3], Math.min(za, zb), Math.max(za, zb)];
}

/** 0단계 구슬 틀(긴 막대만) — 막대의 z 는 1단계 값을 같은 식으로 옮긴 것(구슬과 틈 0.004) */
export const SMALL_BAR_HX = 0.9 * 0.462;
export const SMALL_BALL_R = 0.016;
export const SMALL_BALL_DX = [-0.35, -0.21, -0.07, 0.07, 0.21, 0.35];
export const SMALL_OUTER_DY = 0.094;
export const SMALL_INNER_DY = 0.05;
export const SMALL_BALL_Z = 0.618;
