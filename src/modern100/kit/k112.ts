// 112 날개 달린 병마개 따개 — 식(three 없이). 상태는 n(송곳 돌린 바퀴 0~4)과 q(날개 내린 정도 0~1) 둘뿐이다.
// 설계표 docs/modern100-sheets/112.md · p = 송곳이 코르크에 들어간 깊이, s = 막대가 내려간 양, c = 코르크가 오른 양.
// 날개 각은 s 하나로 정해진다(막대의 고리 톱니와 날개 끝 기어가 맞물리므로 s 가 .24 만큼 변하면 날개가 1 라디안 돈다).

export const DEG = Math.PI / 180;
/** 자동 움직임의 주기(초) */
export const T = 14;

/** 날개 끝 기어: 피치 반지름, 모듈, 이 수 */
export const RP = 0.24;
export const MODULE = 0.04;
export const TEETH = 12;
/** 이 간격(피치) = 2π·Rp/12 */
export const PITCH = (2 * Math.PI * RP) / TEETH;
/** 날개 각: 내린 자세(A0)와 들린 자세(A1) */
export const A0 = 240 * DEG;
export const A1 = 115 * DEG;
/** 막대 행정 = Rp·(A0 − A1) */
export const S_MAX = RP * (A0 - A1);
/** 송곳의 피치(한 바퀴에 들어가는 깊이) — 4바퀴에 막대 행정만큼 */
export const PW = S_MAX / 4;
/** 코르크 길이 */
export const CORK_LEN = 0.7;
/** 핀 자리 */
export const PIN_X = 0.34;
export const PIN_Y = 2.05;
/** 이 가운데 지나는 높이 가운데 가장 아래 줄(s = 0) */
export const RACK_REF_Y = PIN_Y;

/** 0~1 로 자른 부드러운 계단 */
export function smooth(x: number): number {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
}

/** 자동 움직임의 두 상태: 시각 t(초) → n, q */
export function autoNQ(t: number): { n: number; q: number } {
  const c14 = ((t % T) + T) % T;
  const b = smooth((c14 - 12.4) / 1.5);
  return { n: 4 * smooth((c14 - 0.5) / 6) * (1 - b), q: smooth((c14 - 7.5) / 4) * (1 - b) };
}

/** 되돌리는 장면(12.4~13.9초)인가 */
export function isRewinding(t: number): boolean {
  const c14 = ((t % T) + T) % T;
  return c14 > 12.4 && c14 < 13.9;
}

/** n, q → p(들어간 깊이), s(막대가 내려간 양), c(코르크가 오른 양) */
export function slide(n: number, q: number): { p: number; s: number; c: number } {
  const p = PW * n;
  return { p, s: p * (1 - q), c: p * q };
}

/** 왼쪽 날개의 rotation.z (라디안). 오른쪽은 π − 이 값 */
export function wingAngle(s: number): number {
  return A0 - s / RP;
}

/** 날개를 내린 자세에서 얼마나 들렸는가(도) — 처음 0°, 다 들면 125° */
export function wingLiftDeg(s: number): number {
  return s / RP / DEG;
}

/** 날개 끝 원판(로컬 x 1.00)의 세계 자리. side −1 = 왼쪽, +1 = 오른쪽 */
export function wingTip(s: number, side: -1 | 1): [number, number] {
  const phi = wingAngle(s);
  const a = side < 0 ? phi : Math.PI - phi;
  return [side * PIN_X + Math.cos(a) * 1.0, PIN_Y + Math.sin(a) * 1.0];
}

/** 막대 고리 이의 가운데 높이(s = 0 일 때): 2.05 + (k + ½)·피치, k = −1…4 */
export function rackToothY(k: number): number {
  return RACK_REF_Y + (k + 0.5) * PITCH;
}
