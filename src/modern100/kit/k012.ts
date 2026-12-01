// 012 지퍼 — 시각만의 닫힌 식과 이·테이프의 길, 외곽 점 목록(three 를 쓰지 않는 순수 자료). 설계표 docs/modern100-sheets/012.md.
// 좌표는 `flat` 그룹 안: X 오른쪽, Y 지퍼의 위쪽, Z 판에서 떨어진 높이. 세계 (x, y, z) = (X, 0.20 + Z, −Y).

export type V2 = [number, number];

export const T = 12;
/** 이 한 칸 */
export const PITCH = 0.28;
/** 닫힌 테이프 가장자리 */
export const EDGE = 0.2;
/** 원호 반지름 */
export const RHO = 1.0;
/** 벌어진 각 */
export const PHI = (25 * Math.PI) / 180;
export const ARC = RHO * PHI;
export const SIN_PHI = Math.sin(PHI);
export const COS_PHI = Math.cos(PHI);
/** 몸통이 가장 아래·가장 위에 있을 때의 자리 */
export const SIGMA_LO = -0.95;
export const SIGMA_HI = 0.45;
/** 재료의 호길이 범위 */
export const S_MIN = -1.6;
export const S_MAX = 1.6;
export const NSEG = 160;
export const TEETH = 10;
export const TOOTH_Z = 0.16;

export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** 0 → 1, 시작과 끝의 빠르기가 0 */
export const S = (u: number): number => {
  const v = clamp01(u);
  return v * v * (3 - 2 * v);
};

export interface Drive {
  /** 한 주기 안의 시각 */
  p: number;
  /** 몸통 자리 */
  sigma: number;
  /** +1 올림(잠금), −1 내림(열림), 0 멈춤 */
  dir: number;
  /** 손잡이 각(rad) */
  psi: number;
}

export function newDrive(): Drive {
  return { p: 0, sigma: SIGMA_LO, dir: 0, psi: (25 * Math.PI) / 180 };
}

/** 시각 t(초)만으로 정해지는 움직임. out 을 채워 돌려준다 */
export function drive(t: number, out: Drive = newDrive()): Drive {
  const p = ((t % T) + T) % T;
  const span = SIGMA_HI - SIGMA_LO; // 1.40
  let sg: number;
  if (p < 0.6) sg = SIGMA_LO;
  else if (p < 5.2) sg = SIGMA_LO + span * S((p - 0.6) / 4.6);
  else if (p < 6.6) sg = SIGMA_HI;
  else if (p < 11.2) sg = SIGMA_HI - span * S((p - 6.6) / 4.6);
  else sg = SIGMA_LO;
  let psiDeg: number;
  if (p < 5.4) psiDeg = 25;
  else if (p < 6.4) psiDeg = 25 + 130 * S(p - 5.4);
  else if (p < 11.3) psiDeg = 155;
  else if (p < 11.9) psiDeg = 155 - 130 * S((p - 11.3) / 0.6);
  else psiDeg = 25;
  out.p = p;
  out.sigma = sg;
  out.dir = p > 0.6 && p < 5.2 ? 1 : p > 6.6 && p < 11.2 ? -1 : 0;
  out.psi = (psiDeg * Math.PI) / 180;
  return out;
}

/** 몸통 자리 σ 에서 몸통 로컬 Y 기준(world Y − σ)으로 본 테이프 가장자리의 길 */
export interface PathPt {
  /** 가장자리 X */
  x: number;
  /** 가장자리 Y − σ */
  y: number;
  /** 기울기 */
  f: number;
  /** 안쪽 방향 */
  nx: number;
  ny: number;
  /** 위로 가는 접선 */
  tx: number;
  ty: number;
}

export function newPathPt(): PathPt {
  return { x: 0, y: 0, f: 0, nx: 0, ny: 0, tx: 0, ty: 0 };
}

/** side = −1(왼쪽) 또는 +1(오른쪽), l = s − σ */
export function pathRel(side: number, l: number, out: PathPt = newPathPt()): PathPt {
  let f: number;
  let d: number;
  let yr: number;
  if (l <= 0) {
    f = 0;
    d = 0;
    yr = l;
  } else if (l < ARC) {
    f = l / RHO;
    d = RHO * (1 - Math.cos(f));
    yr = RHO * Math.sin(f);
  } else {
    f = PHI;
    d = RHO * (1 - COS_PHI) + (l - ARC) * SIN_PHI;
    yr = RHO * SIN_PHI + (l - ARC) * COS_PHI;
  }
  const c = Math.cos(f);
  const s = Math.sin(f);
  out.x = side * (EDGE + d);
  out.y = yr;
  out.f = f;
  out.nx = -side * c;
  out.ny = s;
  out.tx = side * s;
  out.ty = c;
  return out;
}

const _pt = newPathPt();
/** 가장자리에서 안쪽으로 n 떨어진 점(몸통 로컬 Y 기준). n 이 음수면 옷 쪽 */
export function offsetRel(side: number, l: number, n: number): V2 {
  pathRel(side, l, _pt);
  return [_pt.x + n * _pt.nx, _pt.y + n * _pt.ny];
}

/** 이 i(0~9)의 재료 호길이. 오른쪽은 반 칸 위 */
export const toothS = (side: number, i: number): number => -1.4 + PITCH * (i + (side > 0 ? 0.5 : 0));

/** 이 그룹의 회전: 왼쪽 f, 오른쪽 π − f */
export const toothRot = (side: number, f: number): number => (side < 0 ? f : Math.PI - f);

/** 이 하나의 외곽(로컬 x = n, y = t). 닫힌 점 목록 */
export function toothOutline(): V2[] {
  const up: V2[] = [[-0.08, 0.065]];
  const a0 = Math.atan2(-0.075, -Math.sqrt(0.092 * 0.092 - 0.075 * 0.075));
  const a1 = Math.atan2(-0.14, 0.1);
  for (let i = 0; i < 9; i++) {
    const a = a0 + ((a1 - a0) * i) / 8;
    up.push([0.15 + 0.092 * Math.cos(a), 0.14 + 0.092 * Math.sin(a)]);
  }
  const b0 = Math.atan2(0.14, -0.1);
  for (let i = 1; i <= 12; i++) {
    const a = b0 * (1 - i / 12);
    up.push([0.25 + 0.08 * Math.cos(a), 0.08 * Math.sin(a)]);
  }
  const out: V2[] = [...up];
  for (let i = up.length - 2; i >= 0; i--) out.push([up[i]![0], -up[i]![1]]);
  return out;
}

/** 몸통 외곽(σ = 0 일 때의 몸통 로컬). 가운데 위쪽 두 점이 있어 쐐기 윗변이 판 안에 든다 */
export const WALL_L0 = -0.35;
export const WALL_L1 = 1.0;
export const WALL_N = 61;
export const SLIDER_TOP_Y = 0.94;

export function sliderOutline(): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < WALL_N; i++) out.push(offsetRel(-1, WALL_L0 + ((WALL_L1 - WALL_L0) * i) / (WALL_N - 1), -0.16));
  out.push([-0.16, SLIDER_TOP_Y], [0.16, SLIDER_TOP_Y]);
  for (let i = WALL_N - 1; i >= 0; i--) out.push(offsetRel(1, WALL_L0 + ((WALL_L1 - WALL_L0) * i) / (WALL_N - 1), -0.16));
  return out;
}

/** 옆벽의 위에서 본 띠(n −0.16 ~ −0.09): 바깥 줄을 위로, 안쪽 줄을 아래로 돌아 닫는다 */
export function wallStrip(side: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < WALL_N; i++) out.push(offsetRel(side, WALL_L0 + ((WALL_L1 - WALL_L0) * i) / (WALL_N - 1), -0.16));
  for (let i = WALL_N - 1; i >= 0; i--) out.push(offsetRel(side, WALL_L0 + ((WALL_L1 - WALL_L0) * i) / (WALL_N - 1), -0.09));
  return out;
}

/** 쐐기: 뾰족한 끝이 아래 */
export const WEDGE: V2[] = [
  [0, 0.5973],
  [0.1477, 0.914],
  [-0.1477, 0.914]
];

/** 쐐기가 판 안에 들어오는가를 볼 때 쓰는 점-다각형 검사 */
export function inPoly(p: V2, poly: readonly V2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/**
 * 2단계의 「볼록한 머리」「오목한 곳」 이름표는 몸통 자리를 셋으로 나눠 구간마다 몸통 가까이의 이 하나를 가리킨다.
 * (설계표는 이 번호를 σ 마다 바꾸는데, 이름표 하나는 지시선이 대상 하나에 묶여 이름표를 구간마다 따로 두어야 하고,
 *  이름표 수 선언 4~15 안에 들도록 구간을 셋으로 줄였다.) 구간 g 의 대상은 왼쪽·오른쪽 이 번호 LABEL_K[g].
 */
export const LABEL_K = [2, 4, 6] as const;
const LABEL_SPAN = (SIGMA_HI - SIGMA_LO) / 3;
export const labelGroup = (sigma: number): number => Math.max(0, Math.min(2, Math.floor((sigma - SIGMA_LO) / LABEL_SPAN)));
/** 구간 g 의 몸통 자리 범위 */
export const labelRange = (g: number): [number, number] => [SIGMA_LO + g * LABEL_SPAN, SIGMA_LO + (g + 1) * LABEL_SPAN];
