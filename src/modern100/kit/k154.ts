// 154 현관 도어락의 빗장 — 식(three 없음). 설계표 docs/modern100-sheets/154.md
// 좌표: 실내에서 문 안쪽 면을 본다. x(오른쪽 +x = 문틀 쪽)·y(위), z 는 실내 쪽이 +z.
// 스카치 요크: 큰 기어 면의 캠 핀이 빗장 판의 세로 홈을 밀면 빗장이 x 로 미끄러진다.
export const T = 8;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const MOD = 0.02;             // 기어 모듈
export const Z1 = 12;                // 핀기어 잇수
export const Z2 = 36;                // 큰 기어 잇수 — 잇수비 3:1
export const MR = (Z1 * MOD) / 2;    // 핀기어 피치 반지름 0.12
export const GR = (Z2 * MOD) / 2;    // 큰 기어 피치 반지름 0.36
export const G: [number, number] = [-0.3, 2.1];        // 큰 기어(캠) 중심
export const M_ANG = (225 * Math.PI) / 180;            // 큰 기어에서 본 핀기어 방향(왼쪽 아래)
export const M_C: [number, number] = [G[0] + (MR + GR) * Math.cos(M_ANG), G[1] + (MR + GR) * Math.sin(M_ANG)];
export const PIN_R = 0.18;           // 캠 핀 자리 반지름 — 빗장 이동 = 2 × 0.18 = 0.36
export const PIN_D = 0.035;          // 캠 핀 반지름
export const BOLT_L = 1.145;         // 홈 중심 → 빗장 끝
export const TIP0 = G[0] - PIN_R + BOLT_L; // 열림에서 빗장 끝 x 0.665(본체 옆면과 거의 같은 면)
export const STRIKE_X = 0.8;         // 걸쇠 상자 입구 x

/** 핀기어 위상 상수 — kit meshAngle(G, Z2, 0, M_C, Z1) 과 같은 식 */
export const PINION0: number = (() => {
  const s1 = (Math.PI * 2) / Z2;
  const s2 = (Math.PI * 2) / Z1;
  return M_ANG + Math.PI - s2 - (s2 / s1) * (s1 / 2 - M_ANG);
})();

export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const BTN: [number, number] = [-1.2, 1.7]; // 단추 가운데(회로판의 스위치 바로 앞)
export const BTN_TRAVEL = 0.065;     // 단추가 들어가는 깊이

/** 자동 시간표(T = 8 초, 앞 4초 잠금 · 뒤 4초 열기):
 *  0.4~0.8 단추가 들어감 → 1.0 모터가 돌기 시작 → 1.4~1.7 단추가 나옴 → 3.2 빗장 끝까지 → 멈춤 */
export const RUN0 = 1;
export const RUN1 = 3.2;
export function uAt(t: number): number {
  const c = mod(t, T);
  const s = smooth(((c < T / 2 ? c : c - T / 2) - RUN0) / (RUN1 - RUN0));
  return c < T / 2 ? s : 1 - s;
}

/** 단추가 눌린 정도(0~1) */
export function pressAt(t: number): number {
  const c = mod(t, T / 2);
  return smooth((c - 0.4) / 0.4) * (1 - smooth((c - 1.4) / 0.3));
}

/** 손으로 막대를 옮길 때: 빗장이 움직이는 사이에는 단추를 누르고 있다(양 끝에서는 뗀다) */
export function pressOf(u: number): number {
  return smooth(u / 0.04) * smooth((1 - u) / 0.04);
}

export interface Pose {
  u: number;
  th: number;      // 큰 기어 각(도): 180° 열림 → 0° 잠김
  pinX: number;    // 캠 핀 x(세계)
  pinY: number;    // 캠 핀 y
  boltX: number;   // 빗장 원점 x(= 홈 중심)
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
  const boltX = pinX;                             // 스카치 요크: 홈 중심이 핀을 따라간다
  const tip = boltX + BOLT_L;
  return { u: x, th, pinX, pinY, boltX, tip, gearTh: th, pinionTh: (-Z2 / Z1) * th + (PINION0 * 180) / Math.PI };
}

export const poseAt = (t: number): Pose => poseOf(uAt(t));
