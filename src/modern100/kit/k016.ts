// 016 끼움 버클 — 시각만의 식과 상자 목록(three 를 쓰지 않는 순수 자료). 설계표 docs/modern100-sheets/016.md.
// 평면은 x(끼우는 방향), z(양옆), y 는 높이. 끼우는 쪽 그룹은 세계 x = s, 팔의 길이방향 좌표는 ξ(그룹 로컬 x).

export type Box = readonly [number, number, number, number, number, number];

export const T = 13;
/** 팔 휨의 기준 길이(외팔보: 뿌리의 자리·기울기 0) */
export const L = 1.12;
/** 벽이 요구하는 가장 큰 휨(걸림면이 입구 벽에 닿을 때) */
export const DELTA_MAX = 0.1749325915;
/** 손이 양옆을 가장 많이 누를 때의 휨(걸림면 바깥이 0.652, 안쪽 벽과 틈 0.008) */
export const DELTA_PRESS = 0.1849287396;
/** 걸림면이 입구 벽 끝(x 0.95)을 지나는 때(s = −0.02) */
export const tS = 3.0213601637;
/** 뺄 때 손가락을 놓는 때(s = −0.10) */
export const tR = 9.0261193947;
/** 팔의 높이와 가느다란 부분의 η */
export const ARM_Y0 = 0.4;
export const ARM_Y1 = 0.58;
export const SLIM_IN = 0.38;
export const SLIM_OUT = 0.5;

export const clamp01 = (u: number): number => Math.max(0, Math.min(1, u));
/** 시작과 끝이 부드러운 0 → 1 */
export const S = (u: number): number => {
  const c = clamp01(u);
  return c * c * (3 - 2 * c);
};

/** 끼우는 쪽의 자리 s(p) */
export function sOf(p: number): number {
  if (p < 0.6) return -1.48;
  if (p < 3.2) return -1.48 + 1.48 * S((p - 0.6) / 2.6);
  if (p < 4.4) return 0;
  if (p < 4.7) return -0.02 * S((p - 4.4) / 0.3);
  if (p < 8.6) return -0.02;
  if (p < 11.6) return -0.02 - 1.46 * S((p - 8.6) / 3);
  return -1.48;
}

/** 팔이 휘는 곡선 h(ξ): 0 ≤ u ≤ 1 에서 (3u²−u³)/2, 그 밖에서 1 + 1.5(u−1) */
export function bendH(xi: number): number {
  const u = xi / L;
  if (u <= 1) return (3 * u * u - u * u * u) / 2;
  return 1 + 1.5 * (u - 1);
}

/** 머리의 바깥면: 누르는 자리 0.80, 비스듬한 앞면 */
export function outZ(xi: number): number {
  if (xi <= 1.12) return 0.8;
  return 0.8 - (0.3 * (xi - 1.12)) / 0.33;
}

/** 머리의 안쪽면 */
export function innerZ(xi: number): number {
  if (xi <= 0.97) return SLIM_IN;
  return SLIM_IN + (0.04 * (xi - 0.97)) / 0.48;
}

/** 받는 쪽 안의 벽(±z 의 절댓값). x 0.95 는 창에 포함, 입구 x 0 과 0.10 은 벽의 값을 쓴다 */
export function wallZ(x: number): number {
  if (x < 0 || x > 1.72) return 9;
  if (x >= 0.95 && x < 1.5) return 9; // 옆 창(0.95 포함)
  if (x <= 0.1) return 0.71 - (0.05 * x) / 0.1; // 입구 안내면
  return 0.66; // 두 벽
}

/** contactDelta(s): 머리의 모든 바깥면에서 벽이 요구하는 휨의 최댓값 */
export function contactDelta(s: number): number {
  let d = 0;
  const need = (xi: number): number => (outZ(xi) - wallZ(s + xi)) / bendH(xi);
  for (let i = 0; i <= 97; i++) {
    const req = need(0.97 + (0.48 * i) / 97);
    if (req > d) d = req;
  }
  const extra = [1.12, -s, 0.1 - s, 0.95 - s - 1e-8];
  for (const xi of extra) {
    if (xi < 0.97 || xi > 1.45) continue;
    const req = need(xi);
    if (req > d) d = req;
  }
  return d > 0 ? d : 0;
}

/** 양옆 누름의 세기(7.2~8.0 이 누르고, tR 뒤로 0.3 초에 놓는다) */
export function pressOf(p: number): number {
  if (p < 7.2 || p >= tR + 0.3) return 0;
  if (p < 8.0) return DELTA_PRESS * S((p - 7.2) / 0.8);
  if (p < tR) return DELTA_PRESS;
  return DELTA_PRESS * (1 - S((p - tR) / 0.3));
}

export interface Buckle {
  /** 한 주기 안의 시각 */
  p: number;
  /** 끼우는 쪽의 자리 */
  s: number;
  /** 팔의 휨 */
  delta: number;
}

/** 한 시각의 상태. out 을 채워 돌려준다(매 프레임 새 객체를 만들지 않는다) */
export function stateAt(t: number, out: Buckle = { p: 0, s: -1.48, delta: 0 }): Buckle {
  const p = ((t % T) + T) % T;
  const s = sOf(p);
  let delta: number;
  if (p < tS) delta = contactDelta(s);
  else if (p < 4.4) delta = DELTA_MAX * (1 - S((p - tS) / 0.12));
  else if (p < 7.2) delta = 0;
  else if (p < 8.6) delta = pressOf(p);
  else delta = Math.max(pressOf(p), contactDelta(s)); // 손을 놓으면 벽이 휜 모양을 이어서 잡는다
  out.p = p;
  out.s = s;
  out.delta = delta;
  return out;
}

/** 팔의 길이방향 칸: 가느다란 부분 32칸 + 머리 24칸(ξ 1.12 를 꼭 넣음) */
export function armColumns(): { slim: number[]; head: number[] } {
  const slim: number[] = [];
  for (let i = 0; i <= 32; i++) slim.push((0.97 * i) / 32);
  const head: number[] = [0.97];
  for (let j = 1; j <= 12; j++) head.push(0.97 + (0.15 * j) / 12);
  for (let k = 1; k <= 12; k++) head.push(1.12 + (0.33 * k) / 12);
  return { slim, head };
}

// ── 상자 목록 [x0, x1, y0, y1, z0, z1] ──

/** 파란 회색 판. 세계 한도 x ±2.2 에 맞춘다(설계표 ±2.25 을 0.05 줄임, 끈은 ±2.18 까지) */
export const PLATE_BOX: Box[] = [[-2.2, 2.2, 0.18, 0.2, -1.35, 1.35]];

// 받는 쪽(파랑)
export const FEMALE_PLATE: Box[] = [[0, 1.72, 0.2, 0.28, -0.74, 0.74]];
export const REAR_WALLS: Box[] = [
  [1.5, 1.72, 0.28, 0.66, 0.66, 0.74],
  [1.5, 1.72, 0.28, 0.66, -0.74, -0.66]
];
export const FEMALE_END: Box[] = [[1.64, 1.72, 0.28, 0.66, -0.66, 0.66]];
export const FEMALE_COVER: Box[] = [[0, 1.72, 0.66, 0.74, -0.74, 0.74]];
export const GUIDE_RIBS: Box[] = [
  [0.8, 1.3, 0.28, 0.38, 0.085, 0.125],
  [0.8, 1.3, 0.28, 0.38, -0.125, -0.085]
];
export const FEMALE_HOLDER: Box[] = [
  [1.72, 1.98, 0.28, 0.66, 0.6, 0.74],
  [1.72, 1.98, 0.28, 0.66, -0.74, -0.6],
  [1.9, 1.98, 0.28, 0.66, -0.6, 0.6]
];
export const FEMALE_STRAP: Box[] = [[1.98, 2.18, 0.44, 0.5, -0.5, 0.5]];
/** 잘린 면: 앞벽·뒤벽·끝벽의 윗모양(y 0.66~0.664). 앞벽은 다각형이라 wallGeo 로 따로 */
export const REAR_END_CUTS: Box[] = [
  [1.5, 1.72, 0.66, 0.664, 0.66, 0.74],
  [1.5, 1.72, 0.66, 0.664, -0.74, -0.66],
  [1.64, 1.72, 0.66, 0.664, -0.66, 0.66]
];

/** 입구 벽의 xz 다각형(+z 쪽). 창 쪽 면 x 0.95 는 곧다 */
export const WALL_PTS: readonly (readonly [number, number])[] = [
  [0, 0.74],
  [0, 0.71],
  [0.1, 0.66],
  [0.95, 0.66],
  [0.95, 0.74]
];

// 끼우는 쪽(주황)
export const MALE_BASE: Box[] = [[-0.16, 0, 0.2, 0.74, -0.74, 0.74]];
export const MALE_HOLDER: Box[] = [
  [-0.42, -0.16, 0.2, 0.74, 0.6, 0.74],
  [-0.42, -0.16, 0.2, 0.74, -0.74, -0.6],
  [-0.42, -0.34, 0.2, 0.74, -0.6, 0.6]
];
export const MALE_STRAP: Box[] = [[-0.7, -0.42, 0.44, 0.5, -0.5, 0.5]];
/** 가운데 안내 막대: 밑판과 0.02, 갈비와 양옆으로 0.010 떨어진다 */
export const CENTER_GUIDE: Box[] = [[0, 1.3, 0.3, 0.6, -0.075, 0.075]];
