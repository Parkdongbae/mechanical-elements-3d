// 151 발판 쓰레기통 — 식(three 없음). 설계표 docs/modern100-sheets/151.md
// 좌표: 옆모습 x(앞쪽 +x)·y(위), z 는 앞뒤(앞 +z). 각은 +x 에서 +y 쪽으로 잰다.
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const T = 6;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

/** 발판 받침점 · 발끝·꼬리 팔 길이 · 최대 기울임(13°) */
export const P: V2 = [1.30, 0.30];
export const TOE = 0.32;
export const TAIL = 1.15;
export const ALPHA = 13 * DEG;
export const PLATE_HALF = 0.016; // 발판 판 반두께
export const LINK_T = 0.03; // 연결대 두께
export const ROD_X = -0.77; // 밀대 x(통 속 뒤쪽)
export const ROD_R = 0.02;
export const HINGE: V2 = [-1.07, 1.775]; // 뚜껑 경첩 핀
export const CD: V2 = [0.30, -0.025]; // 받이 통 천장 접점(경첩 로컬)
export const R_C = Math.hypot(CD[0], CD[1]);
export const BETA = Math.atan2(CD[1], CD[0]);
export const SOCKET_X: V2 = [0.24, 0.44]; // 받이 통 홈(경첩 로컬 x)
export const RISE_MAX = TAIL * Math.sin(ALPHA);
const ROD_LEN = 1.374; // 밀대 몸통(꼭대기가 롤러 중심에 닿고, 접점 = 1.750 + rise)
const ROLLER_R = 0.03; // 롤러 바깥 반지름(제작에서 0.02→0.03, 구멍 0.021 이 들어가게)

export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

/** 자동 시간표(T = 6 초): 1.2 누름 · 1.5 누른 채 · 1.2 놓음 · 2.1 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 1.2) return smooth(c / 1.2);
  if (c < 2.7) return 1;
  if (c < 3.9) return 1 - smooth((c - 2.7) / 1.2);
  return 0;
}

export interface Pose {
  u: number;
  alpha: number; // 발판 각(− = 발끝이 내려감)
  toe: V2;
  tail: V2;
  rise: number; // 꼬리 끝이 오른 높이 = 밀대·연결대가 오른 높이
  linkY: number; // 연결대 아랫면
  rodBottom: number;
  rodTop: number; // 롤러 접점(받이 통 천장이 눌린 높이)
  rollerY: number; // 롤러 중심
  phi: number; // 뚜껑 각(라디안, 0 = 닫힘)
}

/** 누름 정도 u(0~1)에서의 모든 자세 */
export function poseOf(u: number): Pose {
  const x = clamp(u, 0, 1);
  const alpha = -ALPHA * x;
  const toe: V2 = [P[0] + TOE * Math.cos(alpha), P[1] + TOE * Math.sin(alpha)];
  const tail: V2 = [P[0] - TAIL * Math.cos(alpha), P[1] - TAIL * Math.sin(alpha)];
  const rise = -TAIL * Math.sin(alpha);
  const linkY = P[1] + PLATE_HALF + rise;
  const rodBottom = linkY + LINK_T;
  const rodTop = rodBottom + ROD_LEN + 0.03; // 접점 = 몸통 꼭대기 + 롤러 반지름
  const L = rodTop - HINGE[1];
  const phi = Math.asin(clamp(L / R_C, -1, 1)) - BETA;
  return { u: x, alpha, toe, tail, rise, linkY, rodBottom, rodTop, rollerY: rodTop - ROLLER_R, phi };
}

export const poseAt = (t: number): Pose => poseOf(uAt(t));
