// 197 줄 당기는 팽이 발사기 — 식(three 없음). 설계표 docs/modern100-sheets/197.md
// 톱니 줄을 당기면(s) 작은 기어가 물려 팽이가 764°까지 빨라지고, 발사 후 감쇠하며 빙빙 돈다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const T = 10;          // 한 사이클(초): 당김 0.5~1.7 → 발사 1.7~2.3 → 빙빙 2.3~8 → 되감기 8~9.5 → 기다림
export const RIB_OUT = 0.4;   // 줄이 나오는 길이(칸)
export const SPIN_OUT = 764;  // 줄을 다 당겼을 때 팽이(=작은 기어) 각(도) — 모형 값
export const W0 = 636;        // 발사 순간 팽이 각속도(도/초)
export const DECAY = 0.35;    // 자유 회전 감쇠(1/초)
export const HOP = 0.08;      // 발사로 팽이가 뜨는 높이(칸)

/** 당김 깊이 s(0~1) — 당기는 중 매끈보간, 유지 1, 되감는 중 감소 */
export function sOf(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 0.5 || p >= 9.5) return 0;
  if (p < 1.7) return smooth((p - 0.5) / 1.2);
  if (p < 8) return 1;
  if (p < 9.5) return 1 - smooth((p - 8) / 1.5);
  return 0;
}

function smooth(s: number): number {
  return s * s * (3 - 2 * s);
}

/** 줄 나온 길이(칸) */
export function ribbonOut(s: number): number {
  return RIB_OUT * s;
}

/** 작은 기어 각(도) — 당기는 동안만 물리고 래칫으로 멈춤 */
export function gearDeg(s: number): number {
  return SPIN_OUT * s;
}

/** 팽이 각(도, 누적) — 당김 가속 → 발사 유지 → 감쇠 자유 회전 */
export function spinDeg(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 1.7) return SPIN_OUT * sOf(t);
  if (p < 2.3) return SPIN_OUT + W0 * (p - 1.7);
  const d = Math.max(0, p - 2.3);
  return SPIN_OUT + W0 * 0.6 + (W0 / DECAY) * (1 - Math.exp(-DECAY * d));
}

/** 팽이 각속도(도/초) */
export function spinW(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 1.7) return W0 * sOf(t) * 1.9;
  if (p < 2.3) return W0;
  const d = Math.max(0, p - 2.3);
  return W0 * Math.exp(-DECAY * d);
}

/** 발사로 팽이가 뜨는 높이(칸) — 발사 구간에서만 */
export function hopY(t: number): number {
  const p = ((t % T) + T) % T;
  if (p < 1.7 || p >= 2.3) return 0;
  return HOP * Math.sin((Math.PI * (p - 1.7)) / 0.6);
}

/** 단계 이름 */
export function phaseOf(t: number): '당기는 중' | '발사' | '빙빙' | '되감는 중' | '기다림' {
  const p = ((t % T) + T) % T;
  if (p >= 0.5 && p < 1.7) return '당기는 중';
  if (p >= 1.7 && p < 2.3) return '발사';
  if (p >= 2.3 && p < 8) return '빙빙';
  if (p >= 8 && p < 9.5) return '되감는 중';
  return '기다림';
}

export interface Pose197 {
  s: number;
  ribbon: number;
  gearDeg: number;
  spinDeg: number;
  spinW: number;
  hop: number;
  phase: '당기는 중' | '발사' | '빙빙' | '되감는 중' | '기다림';
}

/** 자동 시연 t초 → 자세 */
export function state197(t: number): Pose197 {
  const s = sOf(t);
  return { s, ribbon: ribbonOut(s), gearDeg: gearDeg(s), spinDeg: spinDeg(t), spinW: spinW(t), hop: hopY(t), phase: phaseOf(t) };
}
