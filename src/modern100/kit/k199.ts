// 199 무게 쌓기 운동 기구 — 식(three 없음). 설계표 docs/modern100-sheets/199.md
// 줄 하나가 「추 머리판 → 뒤 도르래 → 앞 도르래 → 손잡이」로 이어져, 손잡이가 L 내려가면 핀 위의 추판도 L 올라간다(줄 길이 일정).
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const N_PLATE = 10;                 // 추판 수
export const PLATE_H = 0.07;               // 추판 두께(모형)
export const PITCH = 0.072;                // 추판 간격
export const BASE_Y = 0.32;                // 맨 아래 추판 바닥
export const HEAD_Y0 = BASE_Y + N_PLATE * PITCH;   // 머리판 바닥(1.04)
export const EYE_Y = HEAD_Y0 + 0.13;       // 줄 시작(머리판 고리)
export const LIFT = 0.5;                   // 다 당겼을 때 들어 올림(모형) = 손잡이 내려감
export const LIFT_CM = 45;                 // 화면 수치용(모형 0.5 ≈ 45cm)

export const SX = 0.45;                    // 추 가운데 x
export const PUL_Y = 2.3;                  // 도르래 축 높이
export const PUL_R = 0.109;                // 줄 가운데선이 도는 반지름
export const T_X = SX - PUL_R;             // 뒤(추 위) 도르래 축
export const F_X = -0.55;                  // 앞 도르래 축
export const HX = F_X - PUL_R;             // 손잡이 줄 x
export const BAR_Y0 = 1.85;                // 손잡이 봉 제자리 높이
export const END_Y0 = BAR_Y0 + 0.14;       // 줄 끝(손잡이 고리)

export const T = 18;                       // 자동 시연 한 바퀴(초)
export const N_LIGHT = 3;
export const N_HEAVY = 7;

export type Phase = '당기는 중' | '유지' | '놓는 중' | '기다림' | '핀 옮기는 중';

/** 자세: s 당긴 정도 0~1, n 핀 자리(위에서 몇 장, 옮기는 중에는 소수), out 핀을 뽑은 정도 0~1 */
export interface Pose199 {
  s: number;
  n: number;
  out: number;
  phase: Phase;
}

const smooth = (x: number): number => {
  const c = clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
};
const seg = (p: number, a: number, b: number): number => smooth((p - a) / (b - a));

/** 자동 시연: 가볍게 한 번 → 핀을 아래로 옮겨 꽂기 → 무겁게 한 번 → 핀을 제자리로. 핀은 추가 내려앉아 있을 때만 움직인다 */
export function state199(t: number): Pose199 {
  const p = ((t % T) + T) % T;
  let s = 0;
  let n = N_LIGHT;
  let out = 0;
  let phase: Phase = '기다림';
  if (p >= 1 && p < 3) { s = seg(p, 1, 3); phase = '당기는 중'; }
  else if (p >= 3 && p < 3.8) { s = 1; phase = '유지'; }
  else if (p >= 3.8 && p < 5.8) { s = 1 - seg(p, 3.8, 5.8); phase = '놓는 중'; }
  else if (p >= 9 && p < 11.8) { s = seg(p, 9, 11.8); phase = '당기는 중'; }
  else if (p >= 11.8 && p < 12.6) { s = 1; phase = '유지'; }
  else if (p >= 12.6 && p < 15) { s = 1 - seg(p, 12.6, 15); phase = '놓는 중'; }
  if (p >= 6.4 && p < 8.6) {
    phase = '핀 옮기는 중';
    out = seg(p, 6.4, 7) - seg(p, 8, 8.6);
  }
  if (p >= 15.6 && p < 17.8) {
    phase = '핀 옮기는 중';
    out = seg(p, 15.6, 16.2) - seg(p, 17.2, 17.8);
  }
  n = N_LIGHT + (N_HEAVY - N_LIGHT) * (seg(p, 7, 8) - seg(p, 16.2, 17.2));
  return { s, n, out, phase };
}

/**
 * 조작: 지금 자세 cur 를 목표(당김 sT, 핀 자리 nT)로 dt 초만큼 옮긴다.
 * 핀을 옮기려면 먼저 추를 다 내려놓고 → 핀을 뽑고 → 자리를 옮기고 → 끝까지 꽂은 뒤에 다시 당긴다.
 */
export function step199(cur: Pose199, sT: number, nT: number, dt: number): void {
  const to = (v: number, goal: number, rate: number): number => (v < goal ? Math.min(goal, v + rate * dt) : Math.max(goal, v - rate * dt));
  if (Math.abs(cur.n - nT) > 1e-4) {
    if (cur.s > 1e-4) { cur.s = to(cur.s, 0, 0.9); cur.phase = '놓는 중'; }
    else if (cur.out < 1) { cur.out = to(cur.out, 1, 2.2); cur.phase = '핀 옮기는 중'; }
    else { cur.n = to(cur.n, nT, 6); cur.phase = '핀 옮기는 중'; }
  } else if (cur.out > 1e-4) {
    cur.out = to(cur.out, 0, 2.2);
    cur.phase = '핀 옮기는 중';
  } else {
    cur.phase = Math.abs(cur.s - sT) < 1e-4 ? (cur.s > 1e-4 ? '유지' : '기다림') : cur.s < sT ? '당기는 중' : '놓는 중';
    cur.s = to(cur.s, sT, 0.7);
  }
}

/** 위에서 n 번째 자리(1 = 맨 위 추판)의 추판 번호(0 = 맨 아래) */
export const plateOfN = (n: number): number => N_PLATE - n;
/** 핀 높이(추가 내려앉았을 때). n 은 소수도 된다(옮기는 중) */
export const pinY = (n: number): number => BASE_Y + plateOfN(n) * PITCH + PLATE_H / 2;
