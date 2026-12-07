// 114 전동 칫솔 — 식(three 없이). 모터 각 φ 가 정해지면 핀의 자리와 솔 축 묶음이 기운 각 α 가 하나로 정해진다.
// 설계표 docs/modern100-sheets/114.md · 솔 축 (x 0, z 0), 모터 축 (x 0, z −0.35), 핀은 모터 축에서 0.12.

/** 핀이 모터 축에서 떨어진 거리 */
export const R_PIN = 0.12;
/** 두 축(솔 축·모터 축) 사이 거리 */
export const D_AXES = 0.35;
/** 모터 축의 z */
export const MOTOR_Z = -0.35;
/** 모터가 1초에 반 바퀴 — 주기 2초 */
export const OMEGA = Math.PI;
export const DEG = Math.PI / 180;
/** 흔들림의 가장 큰 각 = asin(0.12 / 0.35) */
export const ALPHA_MAX = Math.asin(R_PIN / D_AXES);

/** 자동 움직임의 모터 각(시각만의 식) */
export function motorAngle(t: number): number {
  return OMEGA * t;
}

/** 핀의 세계 자리 (x, z) */
export function pinXZ(phi: number): [number, number] {
  return [R_PIN * Math.sin(phi), MOTOR_Z + R_PIN * Math.cos(phi)];
}

/** 솔 축 묶음이 기운 각 α(왼쪽 +). 솔 축 묶음의 rotation.y = −α */
export function swingAngle(phi: number): number {
  return Math.atan2(R_PIN * Math.sin(phi), D_AXES - R_PIN * Math.cos(phi));
}

/** dα/dφ */
export function swingRate(phi: number): number {
  const a = R_PIN;
  const b = D_AXES;
  return (a * b * Math.cos(phi) - a * a) / (b * b - 2 * a * b * Math.cos(phi) + a * a);
}

/** 솔 축에서 핀까지의 거리(홈 속의 자리) */
export function pinReach(phi: number): number {
  const x = R_PIN * Math.sin(phi);
  const z = D_AXES - R_PIN * Math.cos(phi);
  return Math.hypot(x, z);
}

/** 각(라디안)을 0~360 도로 */
export function deg360(rad: number): number {
  const d = (rad / DEG) % 360;
  return d < 0 ? d + 360 : d;
}
