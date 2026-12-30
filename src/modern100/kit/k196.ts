// 196 큰북 발판 — 식(three 없음). 설계표 docs/modern100-sheets/196.md
// 옆에서 본 평면: x 오른쪽 = 연주자 쪽, y 바닥에서 위, 길이는 모두 cm. 각은 도.
// 발판 끝이 내려간다 → 사슬이 축의 사슬 바퀴(캠)를 반시계로 돌린다 → 같은 축의 채가 북면으로 넘어간다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const RAD = Math.PI / 180;

export const T = 6; //            한 번 치는 시간(초)
export const HINGE = { x: 19.9, y: 2 }; // 뒤꿈치 경첩
export const BOARD_L = 25; //     경첩 → 사슬 거는 핀
export const A_REST = 15; //      밟지 않은 발판 각
export const A_TRAVEL = 10; //    끝까지 밟으면 줄어드는 각
export const AXLE = { x: 0, y: 16 };
export const CAM_R = 4.2; //      사슬 중심선 반지름
export const ANCHOR0 = 60; //     사슬 끝을 건 자리(바퀴 위, 밟기 전)
export const BEATER_L = 14; //    축 → 채머리 가운데
export const HEAD_X = -6; //      북면(치는 면) 자리
export const FELT_D = 2.1; //     채머리 반 두께
/** 채가 북면에 닿는 각(세로에서 연주자 쪽이 +) — 채머리 앞면 = 북면 */
export const STRIKE = Math.asin((HEAD_X + FELT_D) / BEATER_L) / RAD;
export const CRANK_R = 3.5;
export const CRANK0 = 300; //     스프링 크랭크 핀 각(밟기 전)
export const SPRING_FIX = { x: 1, y: 3 };

export function boardDeg(q: number): number {
  return A_REST - A_TRAVEL * q;
}

/** 발판 끝의 사슬 핀 */
export function toePin(q: number): [number, number] {
  const a = boardDeg(q) * RAD;
  return [HINGE.x - BOARD_L * Math.cos(a), HINGE.y + BOARD_L * Math.sin(a)];
}

/** 핀에서 바퀴로 올라온 사슬이 바퀴에 처음 닿는 각(β)과 곧은 길이 */
export function tangent(q: number): { beta: number; len: number } {
  const [px, py] = toePin(q);
  const dx = px - AXLE.x;
  const dy = py - AXLE.y;
  const d = Math.hypot(dx, dy);
  const beta = (Math.atan2(dy, dx) - Math.acos(CAM_R / d)) / RAD;
  return { beta: ((beta % 360) + 360) % 360, len: Math.sqrt(d * d - CAM_R * CAM_R) };
}

const T0 = tangent(0);
/** 사슬 전체 길이(바퀴에 감긴 호 + 곧은 부분) — 늘 같다 */
export const CHAIN_LEN = CAM_R * (T0.beta - ANCHOR0) * RAD + T0.len;

/** 바퀴·축·채가 돈 각(반시계 +) — 사슬 길이가 변하지 않는 조건 */
export function camDeg(q: number): number {
  const t = tangent(q);
  return (t.len - T0.len) / CAM_R / RAD + (t.beta - T0.beta);
}

/** 채 각(세로에서 연주자 쪽 +) */
export function beaterDeg(q: number): number {
  return STRIKE + camDeg(1) - camDeg(q);
}

/** 발판 끝이 끌어당긴 사슬 길이(cm) */
export function chainPull(q: number): number {
  return tangent(q).len - T0.len;
}

/** 사슬을 따라 s(바퀴에 건 끝에서 잰 길이) 위치 */
export function chainPoint(q: number, s: number, out: { x: number; y: number }): { x: number; y: number } {
  const t = tangent(q);
  const alpha = ANCHOR0 + camDeg(q);
  const arc = CAM_R * (t.beta - alpha) * RAD;
  if (s <= arc) {
    const a = alpha * RAD + s / CAM_R;
    out.x = AXLE.x + CAM_R * Math.cos(a);
    out.y = AXLE.y + CAM_R * Math.sin(a);
    return out;
  }
  const bx = AXLE.x + CAM_R * Math.cos(t.beta * RAD);
  const by = AXLE.y + CAM_R * Math.sin(t.beta * RAD);
  const [px, py] = toePin(q);
  const u = (s - arc) / t.len;
  out.x = bx + (px - bx) * u;
  out.y = by + (py - by) * u;
  return out;
}

export function crankPin(q: number): [number, number] {
  const a = (CRANK0 + camDeg(q)) * RAD;
  return [AXLE.x + CRANK_R * Math.cos(a), AXLE.y + CRANK_R * Math.sin(a)];
}

export function springLen(q: number): number {
  const [x, y] = crankPin(q);
  return Math.hypot(x - SPRING_FIX.x, y - SPRING_FIX.y);
}

const smooth = (s: number): number => s * s * (3 - 2 * s);
const phase = (t: number): number => ((t % T) + T) % T;

export const HIT_AT = 2; // 채가 북면에 닿는 시각

/** 자동 시연의 밟음 깊이: 쉼 → 점점 빠르게 밟기(닿는 순간 멈춤) → 누르고 있기 → 떼기(스프링) → 쉼 */
export function qOf(t: number): number {
  const p = phase(t);
  if (p < 0.8 || p >= 4.2) return 0;
  if (p < HIT_AT) {
    const s = (p - 0.8) / (HIT_AT - 0.8);
    return s * s;
  }
  if (p < 3) return 1;
  return 1 - smooth((p - 3) / 1.2);
}

/** 마지막으로 친 뒤 흐른 시간(초) */
export function sinceHit(t: number): number {
  return phase(t - HIT_AT);
}

export function phaseOf(t: number): '밟는 중' | '돌아오는 중' | '기다림' {
  const p = phase(t);
  if (p >= 0.8 && p < 3) return '밟는 중';
  if (p >= 3 && p < 4.2) return '돌아오는 중';
  return '기다림';
}

/** 북면이 안쪽으로 떨리는 깊이(cm, 과장) — 채 쪽(+x)으로는 나오지 않는다 */
export function headDent(age: number): number {
  if (age < 0 || age > 1.6) return 0;
  return 1.1 * Math.exp(-age / 0.4) * Math.abs(Math.sin(2 * Math.PI * 3.5 * age));
}
