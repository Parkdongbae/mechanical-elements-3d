// 179 배의 흔들림 줄이는 지느러미 — 식(three 없음). 설계표 docs/modern100-sheets/179.md 「업그레이드 결과」
// 옆에서 오는 파도가 배를 좌우로 흔든다. 센서가 기울기와 기우는 빠르기를 재면 유압 실린더가 팔을 밀어
// 지느러미를 「날개 길이 방향의 축」 둘레로 돌리고, 앞에서 뒤로 흐르던 물이 비스듬한 지느러미에 꺾이며 위·아래로 민다.
export const RAD = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 14; //        자동 되풀이(초) = 파도 넷
export const WAVE_T = 3.5; //  파도 하나(초)
export const OM = (2 * Math.PI) / WAVE_T;
export const WAVE_K = (2 * Math.PI) / 3.6; // 파도의 물결 수(파장 3.6)
export const WAVE_A = 0.16; // 가장 큰 파도의 높이(위아래로 각각)
export const HEAVE = 0.55; //  배가 물결을 따라 오르내리는 정도
export const ROLL_OFF = 24; // 가장 큰 파도에서 지느러미가 없을 때 기울기(도)
export const FIN_MAX = 25; //  지느러미가 가장 많이 도는 각(도)
export const W_SAT = 0.7; //   파도가 이보다 크면 지느러미가 끝까지 돌아 더 막지 못한다
export const GAIN = 0.43; //   지느러미 1° 가 줄이는 기울기(도)
export const LEAD = Math.PI / 4; // 기우는 빠르기를 함께 재므로 기울기보다 앞서 돈다

// ── 팔과 유압 실린더(지느러미 축 로컬: Y 지느러미에 수직, Z 뱃머리) ──
export const ARM = 0.115; // 축에서 팔 끝 핀까지
export const CYL_Y = 0.27; //  실린더 위 핀 높이
export const CYL_L0 = CYL_Y; // 지느러미가 곧을 때 두 핀 사이

/** 지느러미가 쓰이는 정도(자동): 첫 파도는 멈춤 → 켬 → 마지막에 다시 멈춤 */
export function finUse(t: number): number {
  const x = mod(t, T);
  return smooth((x - 3.5) / 0.8) * (1 - smooth((x - 12.4) / 0.8));
}
/** 흔들림이 줄어든 정도(자동): 지느러미보다 늦게 따라온다 */
export function calm(t: number): number {
  const x = mod(t, T);
  return smooth((x - 3.9) / 2.9) * (1 - smooth((x - 12.7) / 1.3));
}
/** 지느러미가 도는 폭(도) — 파도 w(0~1) */
export const finAmp = (w: number): number => FIN_MAX * Math.min(1, w / W_SAT);
/** 배가 기우는 폭(도) — c: 줄어든 정도 */
export const rollAmp = (w: number, c: number): number => ROLL_OFF * w - GAIN * finAmp(w) * c;
/** 배의 기울기(도, + = 화면 왼쪽으로 기움). 파도 비탈보다 1/4 물결 늦다 */
export const rollOf = (t: number, w: number, c: number): number => rollAmp(w, c) * Math.sin(OM * t);
/** 기우는 중(+1)인가 되돌아오는 중(−1)인가 */
export const leaning = (t: number): number => (Math.sin(2 * OM * t) >= 0 ? 1 : -1);
/** 화면 왼쪽 지느러미의 각(도, + = 앞 모서리가 위). 오른쪽은 부호가 반대 */
export const finOf = (t: number, w: number, e: number): number => finAmp(w) * e * Math.sin(OM * t + LEAD);
/** 물 높이(평균에서) */
export function waveY(x: number, z: number, t: number, w: number): number {
  const a = WAVE_A * w;
  return (
    a * Math.sin(WAVE_K * x + OM * t) +
    (0.004 + 0.06 * a) * Math.sin(5.3 * x + 2.1 * z + 2 * OM * t) +
    (0.003 + 0.04 * a) * Math.sin(3.7 * z - 6.1 * x - 2 * OM * t)
  );
}
/** 배가 오르내린 높이 */
export const heaveOf = (t: number, w: number): number => HEAVE * WAVE_A * w * Math.sin(OM * t);

/** 실린더: 지느러미 각(도) → 두 핀 사이 길이와 기울기(rad, 로컬 X 둘레) */
export function cylinder(finDeg: number): { len: number; tilt: number } {
  const a = finDeg * RAD;
  const dy = ARM * Math.sin(a) - CYL_Y;
  const dz = ARM * Math.cos(a) - ARM;
  return { len: Math.hypot(dy, dz), tilt: Math.atan2(-dz, -dy) };
}

/** 지느러미 둘레 물길의 휨: 앞뒤 자리 z 에서 (tan 각)에 곱할 값 */
export function bend(z: number): number {
  if (z > 0.09) return 0.09 * (1 - smooth((z - 0.09) / 0.35));
  if (z >= -0.17) return z;
  return -0.17 + (z + 0.17) * 0.6;
}
