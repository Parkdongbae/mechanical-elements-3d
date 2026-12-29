// 154 현관 도어락의 빗장 — 식(three 없음). 설계표 docs/modern100-sheets/154.md
// 좌표: 정면(실내에서 문 안쪽 면을 봄) x(오른쪽 +x = 문틀 쪽)·y(위), z 는 실내 쪽이 +z.
// 스카치 요크: 큰 기어 면의 캠 핀이 빗장의 세로 홈을 통과하면 빗장이 x 로 미끄러진다.
export const T = 6;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const G: [number, number] = [-0.05, 1.5];       // 큰 기어(캠) 중심
export const PIN_R = 0.13;           // 캠 핀 자리 반지름
export const PIN_D = 0.02;           // 캠 핀 반지름
export const M_C: [number, number] = [-0.2313, 1.4155];// 모터·핀기어 중심(거리 0.20 = 0.05+0.15 맞물림)
export const MR = 0.05;              // 핀기어 피치 반지름(10니)
export const GR = 0.15;              // 큰 기어 피치 반지름(30니) — 잇수비 3:1
export const SLOT_C = 0.17;          // 빗장 홈 중심(빗장 로컬 x)
export const BOLT_L = 0.65;          // 빗장 판 길이
export const TIP0 = 0.3;             // u=0 빗장 끝단 x(문 끝면과 같은 면)
export const BOLT_Z0 = -0.2;         // 빗장 판 뒷면
export const BOLT_Z1 = -0.17;        // 빗장 판 앞면
export const TIP_Z0 = -0.24;         // 끝단 블록 뒷면
export const TIP_Z1 = -0.16;         // 끝단 블록 앞면

/** 핀기어 위상 상수 — kit meshAngle(G,30,0,M_C,10) 과 같은 식(three 없이). −3θ 만은 이가 어긋나 물리지 않는다 */
export const PINION0: number = (() => {
  const a = Math.atan2(M_C[1] - G[1], M_C[0] - G[0]);
  const s1 = (Math.PI * 2) / 30;
  const s2 = (Math.PI * 2) / 10;
  return a + Math.PI - s2 - (s2 / s1) * (s1 / 2 - a);
})();

export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

/** 자동 시간표(T = 6 초): 3초 잠금(빗장 나감) · 3초 열기(빗장 들어옴) 되풀이 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 3) return smooth(c / 3);
  return 1 - smooth((c - 3) / 3);
}

export interface Pose {
  u: number;
  th: number;      // 큰 기어 각(도): 180° 열림 → 0° 잠김
  pinX: number;    // 캠 핀 x(세계)
  pinY: number;    // 캠 핀 y
  boltX: number;   // 빗장 원점 x
  tip: number;     // 빗장 끝단 x
  gearTh: number;  // 큰 기어 rotation.z(도)
  pinionTh: number;// 핀기어 rotation.z(도, −3배 반대 방향)
}

/** 잠금 정도 u(0 열림 ~ 1 잠김)에서의 모든 자세 */
export function poseOf(u: number): Pose {
  const x = clamp(u, 0, 1);
  const th = 180 - 180 * x;                       // 도
  const rad = th * (Math.PI / 180);
  const pinX = G[0] + PIN_R * Math.cos(rad);
  const pinY = G[1] + PIN_R * Math.sin(rad);
  const boltX = pinX - SLOT_C;                    // 스카치 요크: 홈 중심이 핀을 따라간다
  const tip = boltX + BOLT_L;
  return { u: x, th, pinX, pinY, boltX, tip, gearTh: th, pinionTh: -3 * th + (PINION0 * 180) / Math.PI };
}

export const poseAt = (t: number): Pose => poseOf(uAt(t));
