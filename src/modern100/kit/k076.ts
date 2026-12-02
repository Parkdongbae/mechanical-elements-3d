// 076 어긋난 축 이음 — 움직임의 식(three 없음). 설계표 docs/modern100-sheets/076.md
// 좌표: drive 로컬, +z 가 입력 쪽(앞), 축은 z 방향. 앞에서 보아 반시계가 +. A = (0, 0) 입력축 중심, B = (0, −d) 출력축 중심.
// θ = 2πt/8. 가로 돌기 쪽 방향 u = (cos θ, sin θ), 세로 돌기 쪽 방향 v = (−sin θ, cos θ).
// 가운데 원판의 중심 C = (d/2)(−sin 2θ, cos 2θ − 1), 회전은 θ(2θ 가 아니다). 모든 식은 시각과 d 만으로 정해진다.

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
/** 한 바퀴 8초 */
export const T = 8;
/** 0·1단계의 어긋난 거리(단위, 모형에서 4 mm) */
export const D_AUTO = 0.2;
/** 조작 값 1 mm 의 거리 */
export const D_PER_MM = 0.05;
/** 1 단위 = 2 cm = 20 mm */
export const MM_PER_UNIT = 20;
export const R = 0.9;
export const HUB_R0 = 0.13;
/** 홈의 반폭과 돌기의 반폭 */
export const GW = 0.11;
export const TW = 0.109;
/** 입력·출력 쪽 돌기의 반길이 */
export const TL = 0.6;
/** 1단계에서 떼어 놓는 거리 */
export const SPLIT = 1.05;
/** drive 의 높이 */
export const DRIVE_Y = 1.45;
/** 단계별 drive 의 회전(rotation.y, 라디안) */
export const DRIVE_ROT = [-90 * DEG, -58 * DEG, 0] as const;

export type P3 = [number, number, number];

export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const thetaOf = (t: number): number => (TAU * mod(t, T)) / T;
export const sOf = (th: number, d: number): number => -d * Math.sin(th);
export const qOf = (th: number, d: number): number => d * Math.cos(th);
export const cxOf = (th: number, d: number): number => (d / 2) * -Math.sin(2 * th);
export const cyOf = (th: number, d: number): number => (d / 2) * (Math.cos(2 * th) - 1);
/** 조작 값(mm 눈금) → d */
export const dOfValue = (v: number): number => v * D_PER_MM;
/** 모든 단계 같은 d: 조작 값(처음 값 4 mm 는 D_AUTO 0.20 과 같다). stage 는 쓰지 않는다 */
export const dFor = (_stage: number, value: number): number => dOfValue(value);

/** 방향 a 의 양 끝(a, a + 180°) 가운데 방향 b 에 가까운 끝의 각 */
export const pickAngle = (a: number, b: number): number => (Math.cos(a - b) >= 0 ? a : a + Math.PI);
/** 같은 선택의 부호(+1: a 쪽, −1: 반대쪽) */
export const pickSign = (a: number, b: number): number => (Math.cos(a - b) >= 0 ? 1 : -1);
/** θ + 45° + 90°k 네 방향 가운데 방향 b 에 가장 가까운 것 */
export function nearestMark(th: number, b: number): number {
  let best = th + 45 * DEG;
  let bc = -2;
  for (let k = 0; k < 4; k++) {
    const a = th + 45 * DEG + k * 90 * DEG;
    const c = Math.cos(a - b);
    if (c > bc) {
      bc = c;
      best = a;
    }
  }
  return best;
}

/** 이름표의 점(drive 로컬). 단계마다 떼어 놓은 거리가 이미 들어 있다. stage 0: 6개, 1: 7개, 2: 6개 */
export const PROBE_COUNT = [6, 7, 6] as const;
export function probe(stage: number, k: number, th: number, d: number, o: P3): void {
  const cx = cxOf(th, d);
  const cy = cyOf(th, d);
  const ux = Math.cos(th);
  const uy = Math.sin(th);
  const vx = -uy;
  const vy = ux;
  if (stage === 0) {
    if (k === 0) o[0] = 0.297, o[1] = 0.297, o[2] = 1.55;
    else if (k === 1) o[0] = 0.45, o[1] = 0.779, o[2] = 0.22;
    else if (k === 2) o[0] = cx + 0.45, o[1] = cy + 0.779, o[2] = 0;
    else if (k === 3) o[0] = 0.45, o[1] = -d + 0.779, o[2] = -0.22;
    else if (k === 4) o[0] = 0.35, o[1] = -d + 0.357, o[2] = -1.36;
    else o[0] = 0.321, o[1] = -1.23, o[2] = -0.9;
  } else if (stage === 1) {
    if (k === 0) o[0] = 0.1, o[1] = 0.083, o[2] = 1.7;
    else if (k === 1) {
      const a = pickAngle(th, -60 * DEG);
      o[0] = 0.42 * Math.cos(a), o[1] = 0.42 * Math.sin(a), o[2] = 1.262;
    } else if (k === 2) {
      const g = pickSign(th, 126 * DEG);
      o[0] = cx + g * (0.75 * ux + 0.125 * vx), o[1] = cy + g * (0.75 * uy + 0.125 * vy), o[2] = 0.202;
    } else if (k === 3) {
      const h = pickSign(th + 90 * DEG, 69 * DEG);
      o[0] = cx + h * (0.5 * vx + 0.125 * ux), o[1] = cy + h * (0.5 * vy + 0.125 * uy), o[2] = 0.206;
    } else if (k === 4) {
      const a = nearestMark(th, -60 * DEG);
      o[0] = cx + 0.7 * Math.cos(a), o[1] = cy + 0.7 * Math.sin(a), o[2] = 0.202;
    } else if (k === 5) {
      const a = pickAngle(th + 90 * DEG, 0);
      o[0] = 0.42 * Math.cos(a), o[1] = -d + 0.42 * Math.sin(a), o[2] = -1.108;
    } else o[0] = 0.75, o[1] = -d, o[2] = -1.258;
  } else {
    if (k === 0) o[0] = 0, o[1] = 0, o[2] = 0.502;
    else if (k === 1) o[0] = 0, o[1] = -d, o[2] = 0.502;
    else if (k === 2) o[0] = cx, o[1] = cy, o[2] = 0.502;
    else if (k === 3) {
      const a = pickAngle(th, 40 * DEG);
      o[0] = 0.42 * Math.cos(a), o[1] = 0.42 * Math.sin(a), o[2] = 0.212;
    } else if (k === 4) {
      const g = pickSign(th + 90 * DEG, -40 * DEG);
      const p = Math.min(0.42, 0.57 - g * qOf(th, d));
      o[0] = cx + g * p * vx, o[1] = cy + g * p * vy, o[2] = -0.058;
    } else {
      const a = nearestMark(th, 135 * DEG);
      o[0] = cx + 0.7 * Math.cos(a), o[1] = cy + 0.7 * Math.sin(a), o[2] = 0.202;
    }
  }
}

/** 2단계 중심 점의 반지름: d 가 0.01 보다 작으면 겹치므로 크기를 달리해 모두 보이게(파랑 > 빨강 > 검정), 아니면 모두 0.024 */
export function dotRadius(which: 0 | 1 | 2, d: number): number {
  if (d >= 0.01) return 0.024;
  return which === 0 ? 0.03 : which === 1 ? 0.023 : 0.015;
}
