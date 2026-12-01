// 053 카메라 수평 유지 장치 — 식(three 없음, node 로 그대로 검산). 설계표 docs/modern100-sheets/053.md
// 좌표: 앞(카메라가 보는 쪽) +x, 위 +y, 오른쪽 +z. 라디안. 손잡이의 회전 H = Rx(b)·Rz(−a)·Ry(c) (three: Euler(b, c, −a, 'XZY')).
// 세 모터는 손잡이의 자식부터 Ry(y) → Rx(r) → Rz(p). 카메라의 방향을 늘 처음과 같게 하려면 H·Ry(y)·Rx(r)·Rz(p) = I.
export const DEG = Math.PI / 180;
export const PERIOD = 14;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

/** 손잡이의 중심 B 와 세 모터의 중심 O(손잡이 로컬 y), 팔의 치수 */
export const B_Y = 0.46;
export const O_Y = 1.6;
export const XT = 0.2;
export const ZC = -0.1;

/** 조작 범위(°) */
export const TILT_MAX = 25;

// ───────────── 자동 움직임(T = 14초) ─────────────
const KF = 1.299038105676658;
/** 0 < u < 1 에서만 값이 있는 한 번의 부드러운 오르내림(처음과 끝의 값·빠르기 0) */
export const F = (u: number): number => (u <= 0 || u >= 1 ? 0 : KF * Math.sin(Math.PI * u) * Math.sin(2 * Math.PI * u));
export const Gs = (u: number): number => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u) ** 2);

export interface Hand {
  /** 앞쪽 기울임(윗부분이 +x) */
  a: number;
  /** 옆 기울임(윗부분이 +z) */
  b: number;
  /** 제 길이 방향 축 둘레의 좌우 돌림(위에서 보아 반시계가 +) */
  c: number;
}
export function newHand(): Hand {
  return { a: 0, b: 0, c: 0 };
}
export function handAt(t: number, o: Hand): Hand {
  const c0 = mod(t, PERIOD);
  o.c = DEG * (35 * F((c0 - 0.3) / 3) + 25 * F((c0 - 9.9) / 3.8));
  o.b = DEG * (22 * F((c0 - 3.4) / 3) + 20 * Gs((c0 - 9.9) / 3.8));
  o.a = DEG * (22 * F((c0 - 6.5) / 3) + 18 * F((c0 - 9.9) / 3.8));
  return o;
}

export interface Motors {
  /** 좌우 돌림 모터 */
  y: number;
  /** 옆 기울임 모터 */
  r: number;
  /** 위아래 모터 */
  p: number;
}
export function newMotors(): Motors {
  return { y: 0, r: 0, p: 0 };
}
/** 손잡이의 a·b·c 에서 카메라의 방향을 처음과 같게 하는 세 모터의 각 */
export function motorsFor(a: number, b: number, c: number, o: Motors): Motors {
  const sa = Math.sin(a);
  const ca = Math.cos(a);
  const sb = Math.sin(b);
  const cb = Math.cos(b);
  o.y = -c + Math.atan2(-sa * sb, cb);
  o.r = -Math.asin(ca * sb);
  o.p = Math.atan2(sa, ca * cb);
  return o;
}

// ───────────── 3×3 회전행렬(검산용, 행 우선 9개) ─────────────
export type M3 = number[];
export const rotX = (t: number): M3 => [1, 0, 0, 0, Math.cos(t), -Math.sin(t), 0, Math.sin(t), Math.cos(t)];
export const rotY = (t: number): M3 => [Math.cos(t), 0, Math.sin(t), 0, 1, 0, -Math.sin(t), 0, Math.cos(t)];
export const rotZ = (t: number): M3 => [Math.cos(t), -Math.sin(t), 0, Math.sin(t), Math.cos(t), 0, 0, 0, 1];
export function mul3(p: M3, q: M3): M3 {
  const o = new Array<number>(9).fill(0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) o[i * 3 + j]! += p[i * 3 + k]! * q[k * 3 + j]!;
  return o;
}
/** 손잡이의 회전 H = Rx(b)·Rz(−a)·Ry(c) */
export const handRot = (a: number, b: number, c: number): M3 => mul3(mul3(rotX(b), rotZ(-a)), rotY(c));
/** 카메라의 세계 방향 = H·Ry(y)·Rx(r)·Rz(p) */
export const cameraRot = (a: number, b: number, c: number, m: Motors): M3 => mul3(mul3(mul3(handRot(a, b, c), rotY(m.y)), rotX(m.r)), rotZ(m.p));

export const sgn = (x: number): number => (x > 0 ? 1 : x < 0 ? -1 : 0);
