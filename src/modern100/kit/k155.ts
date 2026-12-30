// 155 문 닫힘 장치 — 식(three 없음). 설계표 docs/modern100-sheets/155.md
// 길이 단위는 cm(실물 치수 그대로). 모델은 1칸 = 40 cm 로 옮긴다(d155.ts).
// 평면 좌표 [a, b]: a = 경첩에서 문짝을 따라, b = 문 앞면에서 앞(당기는 쪽)으로. 문이 열리면 a 축이 +b 쪽으로 돈다.
// 손이 문을 당기면 팔이 톱니바퀴 축을 돌리고, 톱니바퀴가 톱니 피스톤을 경첩 쪽으로 밀어 용수철을 누른다.
export const T = 10;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const OPEN_DEG = 80;                         // 활짝 연 각
export const SPINDLE: [number, number] = [22, 3.4]; // 톱니바퀴 축(문 로컬)
export const F: [number, number] = [39, 4];         // 문틀 받침의 핀(고정)
export const ARM_MAIN = 27.5;                       // 큰 팔(톱니바퀴 축에 고정)
export const ARM_FORE = 21;                         // 잇는 팔(팔꿈치 → 받침)
export const PINION_R = 1.5;                        // 톱니바퀴 피치 반지름
export const TEETH = 14;
export const AC0 = 23.7;                            // 닫힘 때 피스톤 가운데(a)
export const HALF = 5.5;                            // 피스톤 반길이
export const HEAD = 1.2;                            // 피스톤 머리 두께
export const SPRING_A = 8;                          // 용수철 쪽 끝 마개 안면
export const OIL_END = 32.5;                        // 오일 쪽 끝 마개 안면
export const LATCH_U = 0.15;                        // 마지막 구간(약 12°)
export const PORT_LATCH = 31.8;                     // 마지막 구간 구멍(좁음)

/** 자동 시간표(초): 손이 와서 쥠 → 당겨 엶 → 잠깐 → 놓음 → 천천히 닫힘 → 마지막은 더 느리게 → 쉼 */
export const TIME = { reach: 0.1, grip: 1.0, pull: 1.3, full: 3.8, letgo: 4.0, free: 4.3, close: 4.6, latch: 7.6, shut: 9.0 };

export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < TIME.pull) return 0;
  if (c < TIME.full) return smooth((c - TIME.pull) / (TIME.full - TIME.pull));
  if (c < TIME.close) return 1;
  if (c < TIME.latch) {
    const x = (c - TIME.close) / (TIME.latch - TIME.close);
    const k = 0.15; // 처음만 부드럽게 붙고 그다음은 고른 빠르기
    const e = x < k ? (x * x) / (2 * k * (1 - k / 2)) : (x - k / 2) / (1 - k / 2);
    return 1 - (1 - LATCH_U) * e;
  }
  if (c < TIME.shut) {
    const y = (c - TIME.latch) / (TIME.shut - TIME.latch);
    const p = y < 0.8 ? y / 0.9 : 1 - (1 - y) * (1 - y) * (25 / 9);
    return LATCH_U * (1 - p);
  }
  return 0;
}

/** 자동 시간표에서 손: away 0 = 손잡이 자리, 1 = 아래로 내린 자리 · curl 0 = 편 손가락, 1 = 감아쥠 */
export function handAt(t: number): { away: number; curl: number } {
  const c = mod(t, T);
  if (c < TIME.reach) return { away: 1, curl: 0 };
  if (c < TIME.grip) return { away: 1 - smooth((c - TIME.reach) / (TIME.grip - TIME.reach)), curl: 0 };
  if (c < TIME.pull) return { away: 0, curl: smooth((c - TIME.grip) / (TIME.pull - TIME.grip)) };
  if (c < TIME.letgo) return { away: 0, curl: 1 };
  if (c < TIME.free) return { away: 0, curl: 1 - smooth((c - TIME.letgo) / (TIME.free - TIME.letgo)) };
  return { away: smooth((c - TIME.free) / 0.9), curl: 0 };
}

/** 여는 구간에서 열림 정도가 u 인 시각(조작 → 자동 이어 가기) */
export function openingTime(u: number): number {
  if (u <= 0.001) return 0;
  let lo = TIME.pull, hi = TIME.full;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (uAt(m) < u) lo = m;
    else hi = m;
  }
  return lo;
}

/** 두 원의 교점(c1→c2 방향의 왼쪽 해) */
export function circleIntersect(c1: [number, number], r1: number, c2: [number, number], r2: number): [number, number] {
  const dx = c2[0] - c1[0], dy = c2[1] - c1[1];
  const d = Math.hypot(dx, dy);
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const ux = dx / d, uy = dy / d;
  return [c1[0] + ux * a - uy * h, c1[1] + uy * a + ux * h];
}

/** 문 각 th(rad)에서 문 로컬 [a, b] 를 경첩 기준 평면 좌표로 */
export function doorPoint(a: number, b: number, th: number): [number, number] {
  const c = Math.cos(th), s = Math.sin(th);
  return [a * c - b * s, a * s + b * c];
}

function linkAt(th: number): { S: [number, number]; E: [number, number]; psi: number } {
  const S = doorPoint(SPINDLE[0], SPINDLE[1], th);
  const E = circleIntersect(S, ARM_MAIN, F, ARM_FORE);
  const dx = E[0] - S[0], dz = E[1] - S[1];
  const c = Math.cos(th), s = Math.sin(th);
  // 문에 대한 큰 팔의 각(+a 에서 +b 쪽) = 톱니바퀴 축의 각
  const psi = Math.atan2(-dx * s + dz * c, dx * c + dz * s);
  return { S, E, psi };
}

export const PSI0 = linkAt(0).psi;

export interface Pose {
  u: number;
  phi: number;        // 문 각(도)
  S: [number, number]; // 톱니바퀴 축(경첩 기준)
  E: [number, number]; // 팔꿈치(경첩 기준)
  psi: number;        // 문에 대한 큰 팔 각(rad)
  turn: number;       // 톱니바퀴가 닫힘에서 돈 각(rad, − = 여는 쪽)
  travel: number;     // 피스톤이 경첩 쪽으로 간 거리
  piston: number;     // 피스톤 가운데(a)
  springLen: number;  // 용수철 길이
  oilLen: number;     // 오일 칸 길이
}

/** 열림 정도 u(0 닫힘 ~ 1 활짝)에서의 모든 자세 */
export function poseOf(u: number): Pose {
  const x = clamp(u, 0, 1);
  const phi = OPEN_DEG * x;
  const { S, E, psi } = linkAt(phi * DEG);
  const turn = psi - PSI0;
  const travel = -turn * PINION_R; // 톱니바퀴와 톱니 피스톤이 미끄러지지 않고 맞물린다
  const piston = AC0 - travel;
  return { u: x, phi, S, E, psi, turn, travel, piston, springLen: piston - HALF - SPRING_A, oilLen: OIL_END - (piston + HALF) };
}

/** 첫째(빠른) 구멍: 마지막 구간에 들어설 때 피스톤 머리가 막 지나쳐 버리는 자리 */
export const PORT_SWEEP = poseOf(LATCH_U).piston + HALF - 0.45;
