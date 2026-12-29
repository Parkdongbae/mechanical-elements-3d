// 180 턱 넘는 여섯 바퀴 로봇 — 식(three 없음). 설계표 docs/modern100-sheets/180.md
// 로커-보기: 여섯 바퀴가 턱을 넘어도 흔들 팔과 바퀴 틀이 접촉을 유지한다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const T = 12;          // 자동 주기(초)
export const R = 0.07;        // 바퀴 반지름
export const D_MAX = 0.62;    // 주행 거리(왕복)
export const CORNER_X = 0.40; // 턱 앞 모서리 x
export const CORNER_Y = 0.31; // 턱 윗면
export const WIN = 0.069282;  // 모서리 접촉 창(√(r² − (r − 0.06)²))
export const REST_Y = 0.32;   // 바닥 위 축 높이

/** 축 세계 x가 있어야 하는 지면 높이(바닥/턱 모서리 호/턱 위) */
export function groundAt(x: number): number {
  if (x < CORNER_X - WIN) return REST_Y;
  if (x > CORNER_X) return CORNER_Y + R;
  return CORNER_Y + Math.sqrt(R * R - (x - CORNER_X) * (x - CORNER_X));
}

/** 주행 거리 — 자동 왕복(0 → 0.62 → 0, 양끝에서 천천히) */
export function driveOf(t: number): number {
  return (D_MAX * (1 - Math.cos((2 * Math.PI * mod(t, T)) / T))) / 2;
}

export interface Pose180 {
  yF: number; yM: number; yR: number; // 세 축의 높이(지면 따름)
  dy: number;                          // 몸체 뜸(뒤 바퀴 상승분)
  thF: number;                         // 흔들 팔 각(받침→앞 축)
  pB: [number, number];                // 팔 끝(보기 받침) 로컬 좌표
}

/** 주행 d → 자세(로컬 좌표 — 로봇 묶음 x = d) */
export function state180(d: number): Pose180 {
  const yF = groundAt(d + 0.20);
  const yM = groundAt(d);
  const yR = groundAt(d - 0.20);
  const dy = yR - REST_Y;
  const thF = Math.atan2(yF - 0.55 - dy, 0.14);
  const phi = thF + 1.0237; // 쉼 각 보정(쉼에서 뒤팔은 (−0.26, −0.03))
  const pB: [number, number] = [
    0.06 - 0.26 * Math.cos(phi) + 0.03 * Math.sin(phi),
    0.55 + dy - 0.26 * Math.sin(phi) - 0.03 * Math.cos(phi),
  ];
  return { yF, yM, yR, dy, thF, pB };
}
