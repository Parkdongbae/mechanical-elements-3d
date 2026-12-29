// 189 찍어 누르는 프레스 — 식(three 없음). 설계표 docs/modern100-sheets/189.md
// 무거운 바퀴의 θ가 크랭크 핀 → 연결봉(0.28 고정) → 누름대 왕복으로 이어진다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const SPEED = 72;                   // 자동 회전 속도(도/초) — 10초에 2바퀴
export const T = 10;                       // 자동 시연 주기(초)
export const CRANK_C: [number, number] = [0.06, 0.72]; // 크랭크축 중심
export const RC = 0.045;                   // 크랭크 반경
export const ROD = 0.28;                   // 연결봉 길이
export const RAM_TOP_TO_BOTTOM = 0.04;     // 누름대 핀 ↔ 아래면
export const WP_TOP = 0.36;                // 물건 눌리기 전 윗면
export const WP_MIN_H = 0.025;             // 물건 최소 높이
export const PIN_Z = 0.038;                // 크랭크 핀 z(연결봉 자리)

/** 크랭크 핀의 세계 위치 */
export function pinPos(thDeg: number): [number, number, number] {
  const a = thDeg * (Math.PI / 180);
  return [CRANK_C[0] + RC * Math.sin(a), CRANK_C[1] + RC * Math.cos(a), PIN_Z];
}

/** 누름대 핀 높이(연결봉 길이 고정) */
export function yRam(thDeg: number): number {
  const a = thDeg * (Math.PI / 180);
  const s = RC * Math.sin(a);
  return CRANK_C[1] + RC * Math.cos(a) - Math.sqrt(ROD * ROD - s * s);
}

/** 누름대 아래면 높이 */
export function ramBottom(thDeg: number): number {
  return yRam(thDeg) - RAM_TOP_TO_BOTTOM;
}

/** 물건의 눌린 높이 */
export function workH(thDeg: number): number {
  return Math.max(WP_MIN_H, Math.min(WP_TOP, ramBottom(thDeg)) - 0.33);
}

/** 연결봉 자세: 중앙 위치 + 기움(라디안, 로컬 +y가 핀→누름대 방향이 되도록) */
export function rodPose(thDeg: number): { x: number; y: number; z: number; rot: number } {
  const p = pinPos(thDeg);
  const top: [number, number, number] = [CRANK_C[0], yRam(thDeg), PIN_Z];
  const dx = top[0] - p[0];
  const dy = top[1] - p[1];
  return {
    x: (p[0] + top[0]) / 2,
    y: (p[1] + top[1]) / 2,
    z: (p[2] + top[2]) / 2,
    rot: Math.atan2(dy, dx) - Math.PI / 2
  };
}

/** 프레스 위상 이름 — sin θ > 0이면 내려찍는 중 */
export function phaseOf(thDeg: number): '내려찍는 중' | '올라오는 중' {
  const a = thDeg * (Math.PI / 180);
  return Math.sin(a) > 0 ? '내려찍는 중' : '올라오는 중';
}

/** 조작 spin(0~200)의 회전 속도(도/초) — 50 = 자동과 같은 72 */
export function speedOf(v: number): number {
  return (v / 50) * SPEED;
}

export interface Pose189 {
  thDeg: number;
  pin: [number, number, number];
  yRam: number;
  phase: '내려찍는 중' | '올라오는 중';
  workH: number;
}

/** 자동 시연 t초 → 자세 */
export function state189(t: number): Pose189 {
  const th = SPEED * t;
  return { thDeg: th, pin: pinPos(th), yRam: yRam(th), phase: phaseOf(th), workH: workH(th) };
}
