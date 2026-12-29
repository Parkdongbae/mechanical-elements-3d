// 188 알약 세는 원판 — 식(three 없음). 설계표 docs/modern100-sheets/188.md
// 구멍 원판이 깔때기 밑에서 알약 한 알을 실어 나르다 아래에서 내리는 통으로 떨어뜨린다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T = 10;                       // 자동 시연 주기(초) — 2바퀴·2알
export const SPEED = 72;                   // 자동 회전 속도(도/초)
export const DISC_C: [number, number] = [-0.1, 0.48]; // 원판 중심
export const RIDE_R = 0.12;                // 나르기 반경(구멍 자리)
export const HOLE_R = 0.022;               // 구멍 반경
export const LOAD_END = 26;                // 실는 중 끝(도)
export const REL_START = 180;              // 배출 시작(도)
export const REL_END = 230;                // 배출 끝(도)
export const PILL_SEAT: [number, number] = [-0.1, 0.675];   // 깔때기 대기 알약 자리(실음에 이 알이 떨어짐)
export const HOLE_TOP: [number, number, number] = [-0.1, 0.36, 0.02]; // 구멍 바닥(p=180)
export const R_DISC = 0.16;                // 원판 반경
export const CHUTE_A: [number, number, number] = [-0.09, 0.354, 0.05]; // 통 시작(알약 중심 = 면 + 0.02)
export const CHUTE_B: [number, number, number] = [0.22, 0.316, 0.05];  // 통 끝(알약 중심)
export const TRAY_LAND: [number, number, number] = [0.275, 0.278, 0];  // 접시 착지(쌓임 — 의도 접촉)

/** 원판 누적 각(도) */
export function discAngle(t: number): number {
  return SPEED * t;
}

/** 조작 spin(0~200)의 회전 속도(도/초) — 50 = 자동과 같은 72 */
export function speedOf(v: number): number {
  return (v / 50) * SPEED;
}

/** 구멍의 세계 위치(원판 중심 + 반경·각) */
export function holePos(thDeg: number): [number, number] {
  const a = thDeg * (Math.PI / 180);
  return [DISC_C[0] + RIDE_R * Math.sin(a), DISC_C[1] + RIDE_R * Math.cos(a)];
}

export type Phase188 = '실는 중' | '나르는 중' | '배출' | '비었음';

/** 위상 이름(p = θ mod 360) */
export function phaseOf(p: number): Phase188 {
  if (p < LOAD_END) return '실는 중';
  if (p < REL_START) return '나르는 중';
  if (p < REL_END) return '배출';
  return '비었음';
}

/** 지금까지 접시에 나온 알 수 */
export function pillCount(t: number): number {
  const th = discAngle(t);
  const p = ((th % 360) + 360) % 360;
  return Math.floor(th / 360) + (p > REL_END ? 1 : 0);
}

/** 배출 알약의 세계 자리(u 0~1: 낙하 → 통 미끄러짐 → 접시 착지) */
export function dropPos(u: number): [number, number, number] {
  const f = Math.min(1, u / 0.3);                 // 구멍 바닥 → 통 시작(낙하)
  const s = Math.max(0, Math.min(1, (u - 0.3) / 0.45)); // 통 미끄러짐
  const e = Math.max(0, (u - 0.75) / 0.25);       // 통 끝 → 접시(포물선)
  if (u < 0.3) {
    return [
      HOLE_TOP[0] + (CHUTE_A[0] - HOLE_TOP[0]) * f,
      HOLE_TOP[1] + (CHUTE_A[1] - HOLE_TOP[1]) * f,
      HOLE_TOP[2] + (CHUTE_A[2] - HOLE_TOP[2]) * f
    ];
  }
  if (u < 0.75) {
    return [
      CHUTE_A[0] + (CHUTE_B[0] - CHUTE_A[0]) * s,
      CHUTE_A[1] + (CHUTE_B[1] - CHUTE_A[1]) * s,
      CHUTE_A[2] + (CHUTE_B[2] - CHUTE_A[2]) * s
    ];
  }
  return [
    CHUTE_B[0] + (TRAY_LAND[0] - CHUTE_B[0]) * e,
    CHUTE_B[1] + (TRAY_LAND[1] - CHUTE_B[1]) * e - 0.02 * Math.sin(Math.PI * e),
    CHUTE_B[2] + (TRAY_LAND[2] - CHUTE_B[2]) * e
  ];
}

export interface Pose188 {
  thDeg: number;      // 누적 각(도)
  p: number;          // θ mod 360
  phase: Phase188;
  count: number;      // 나온 알 수
  hole: [number, number];
}

/** 자동 시연 t초 → 자세 */
export function state188(t: number): Pose188 {
  const th = discAngle(t);
  const p = ((th % 360) + 360) % 360;
  return { thDeg: th, p, phase: phaseOf(p), count: pillCount(t), hole: holePos(th) };
}
