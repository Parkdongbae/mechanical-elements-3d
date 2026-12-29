// 155 문 닫힘 장치 — 식(three 없음). 설계표 docs/modern100-sheets/155.md
// 평면 좌표 [x, z](바닥 평면, z + 는 시청자 쪽), 높이는 y(전시대 면 0.18).
// 문짝이 경첩 축 둘레로 돌면 팔꿈치가 따라 오고, 피스톤이 오일 저항을 받으며 들어간다.
export const T = 6;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const H: [number, number] = [-1.5, 0.75];  // 문 경첩 축(평면)
export const PHI = 70;                            // 열림 각(도)
export const LEAF = 1.98;                         // 문짝 길이(닫힘 때 끝단이 스톱면 0.48 에 닿음)
export const F: [number, number] = [0.7, 0.95];   // 문틀 팔 핀
export const ARM = 1.2;                           // 팔 둘의 길이(각각)
export const STUD: [number, number] = [1.52, 0.09]; // 본체 위 팔 핀(문 로컬)
export const PISTON0 = 0.98;                      // 닫힘 때 피스톤 왼면(본체 로컬 x)
export const PISTON_STROKE = 0.35;                // 피스톤 스트로크(열 때 팔 쪽으로)
export const SPR0 = 0.51;                         // 닫힘 때 용수철 길이
export const OIL0 = 0.51;                         // 닫힘 때 오일 기둥 길이

/** 자동 시간표(T = 6 초): 3초 열림(단추를 누름) · 3초 닫힘(용수철+오일) */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 3) return smooth(c / 3);
  return 1 - smooth((c - 3) / 3);
}

/** 두 원의 교점(c1→c2 방향의 왼쪽 해) */
export function circleIntersect(c1: [number, number], r1: number, c2: [number, number], r2: number, up: boolean): [number, number] | null {
  const dx = c2[0] - c1[0], dy = c2[1] - c1[1];
  const d = Math.hypot(dx, dy);
  if (d < 1e-9 || d > r1 + r2 || d < Math.abs(r1 - r2)) return null;
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const ux = dx / d, uy = dy / d;
  const s = up ? 1 : -1;
  return [c1[0] + ux * a - uy * h * s, c1[1] + uy * a + ux * h * s];
}

export interface Pose {
  u: number;
  phi: number;                     // 문 각(도, − = 시청자 쪽으로 열림)
  tip: [number, number];           // 문 끝단(평면)
  stud: [number, number];          // 본체 팔 핀(평면)
  piston: number;                  // 피스톤 왼면(본체 로컬 x)
  springLen: number;               // 용수철 길이
  oilLen: number;                  // 오일 기둥 길이
  E: [number, number] | null;      // 팔꿈치(평면)
}

/** 열림 정도 u(0 닫힘 ~ 1 열림)에서의 모든 자세 */
export function poseOf(u: number): Pose {
  const x = clamp(u, 0, 1);
  const phi = -PHI * smooth(x);                  // − = 시청자 쪽으로 열림
  const cos = Math.cos(phi * DEG), sin = Math.sin(phi * DEG);
  const rot = (p: [number, number]): [number, number] => [H[0] + p[0] * cos - p[1] * sin, H[1] + p[0] * sin + p[1] * cos];
  const tip = rot([LEAF, 0]);
  const stud = rot(STUD);
  const piston = PISTON0 + PISTON_STROKE * smooth(x);
  const springLen = SPR0 - PISTON_STROKE * smooth(x);
  const oilLen = OIL0 - PISTON_STROKE * smooth(x);
  const E = circleIntersect(F, ARM, stud, ARM, true);
  return { u: x, phi, tip, stud, piston, springLen, oilLen, E };
}

export const poseAt = (t: number): Pose => poseOf(uAt(t));
