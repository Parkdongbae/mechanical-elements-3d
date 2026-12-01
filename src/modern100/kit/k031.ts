// 031 마우스 휠 — 시각만의 닫힌 식(주기 12초)·두 센서·걸림 구슬 높이 표(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/031.md
// 각도는 도로 쓴다. θ 는 앞에서(+z 쪽에서) 본 시계 반대 방향, θ = 0 에서 틈의 한가운데가 +x(두 센서 모두 켜짐).
export const T = 12;
export const DEG = Math.PI / 180;

/** 나머지(0 이상) */
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
/** 부드러운 걸음 S(x) = x²(3 − 2x), 0~1 로 자른다 */
export const S = (x: number): number => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

/** 휠 각 θ(도): 앞으로 세 칸(+45·3) → 쉼 → 몸 쪽으로 세 칸(−45·3) → 쉼 */
export function thetaOf(p: number): number {
  return (
    45 * (S((p - 0.4) / 1.5) + S((p - 2.2) / 1.5) + S((p - 4.0) / 1.5)) -
    45 * (S((p - 6.4) / 1.5) + S((p - 8.2) / 1.5) + S((p - 10.0) / 1.5))
  );
}

/** 굴리는 방향: +1 앞으로(θ 늘어남) / −1 몸 쪽 / 0 쉼(걸린 자리) */
export function rollDir(p: number): number {
  if ((p >= 0.4 && p < 1.9) || (p >= 2.2 && p < 3.7) || (p >= 4.0 && p < 5.5)) return 1;
  if ((p >= 6.4 && p < 7.9) || (p >= 8.2 && p < 9.7) || (p >= 10.0 && p < 11.5)) return -1;
  return 0;
}

/** 두 센서의 각: 가 = −5.625(아래), 나 = +5.625(위). 살 간격 45° 의 1/4 만큼 어긋남 */
export const A_ANGLE = -5.625;
export const B_ANGLE = 5.625;

/** 센서 켜짐: w(α) = ((α − θ + 22.5) mod 45) − 22.5 의 절댓값이 11.25 미만이면 틈이 앞에 있어 켜진다 */
export function sensorOn(alphaDeg: number, thetaDeg: number): boolean {
  const w = mod(alphaDeg - thetaDeg + 22.5, 45) - 22.5;
  return Math.abs(w) < 11.25;
}

// ── 걸림 구슬: 골 바퀴 윤곽과 맞닿는 높이(간단한 cos 식이 아니라 접촉 표를 쓴다) ──
export const BALL_R = 0.045;
export const AXLE_Y = 1.42;
/** 골 바퀴 윤곽 ρ(φ) = 0.25 − 0.012·cos 8φ (φ 도) */
export const notchRho = (phiDeg: number): number => 0.25 - 0.012 * Math.cos(8 * phiDeg * DEG);

export const E_STEP = 0.25; // 표 간격(도)
export const E_N = 181; // f 0~45°
/** e 표: e(f) = max(y + √(rb² − x²)). a 는 −15°~15° 0.1° 간격, |x| < rb 인 곳만 */
export function makeETable(): Float64Array {
  const tab = new Float64Array(E_N);
  for (let i = 0; i < E_N; i++) {
    const f = i * E_STEP;
    let best = 0;
    for (let a = -15; a <= 15.001; a += 0.1) {
      const R = notchRho(f + a);
      const x = R * Math.sin(a * DEG);
      if (Math.abs(x) >= BALL_R) continue;
      const y = R * Math.cos(a * DEG);
      const e = y + Math.sqrt(BALL_R * BALL_R - x * x);
      if (e > best) best = e;
    }
    tab[i] = best;
  }
  return tab;
}
/** 표 읽기: f = θ mod 45 로 두 값 사이를 곧게 잇는다 */
export function eOf(tab: Float64Array, thetaDeg: number): number {
  const u = mod(thetaDeg, 45) / E_STEP;
  const i = Math.min(E_N - 2, Math.floor(u));
  const k = u - i;
  return tab[i]! * (1 - k) + tab[i + 1]! * k;
}

// ── 빛의 자리(세계 좌표): 빛이 지나는 반지름 r 0.69, 가 아래 · 나 위 ──
export const LIGHT_R = 0.69;
export const LIGHT_X = LIGHT_R * Math.cos(5.625 * DEG); // 0.6867
export const LIGHT_DY = LIGHT_R * Math.sin(5.625 * DEG); // 0.06763
export const Y_A = AXLE_Y - LIGHT_DY; // 가(아래) 1.3524
export const Y_B = AXLE_Y + LIGHT_DY; // 나(위) 1.4876

// ── 적외선 점선(한 줄 6개, 두 줄) ──
export const IR_LINE = 6;
export const IR_Z0 = 0.68;
export const IR_SPAN = 0.68;
/** 줄의 k 번째 점선 중심 z: (10/12)·p 만큼 흘러 한 주기에 10번 지나간다 */
export const irZ = (k: number, p: number): number => IR_Z0 + IR_SPAN * mod(k / IR_LINE + (10 / 12) * p, 1);

// ── 파형(신호 그림판): 오른쪽이 지금, 왼쪽이 과거(4초) ──
export const WAVE_N = 160;
export const WAVE_DT = 0.025; // 칸 i 는 0.025·i 초 전의 값
export const WAVE_X0 = 0.5;
export const WAVE_DX = 0.00625;
export const WAVE_H = 0.022; // 기본 세로 크기
export const WAVE_EDGE = 0.222; // 상태가 바뀌는 칸의 세로(세로 선)
export const WAVE_STRETCH = WAVE_EDGE / WAVE_H;
/** 칸의 높이: 가 1 → 0.33 · 0 → 0.13, 나 1 → −0.13 · 0 → −0.33 */
export const waveY = (on: boolean, isB: boolean): number => (isB ? (on ? -0.13 : -0.33) : on ? 0.33 : 0.13);
/** 상태가 바뀌는 칸의 가운데 높이: 가 0.23 · 나 −0.23 */
export const waveMid = (isB: boolean): number => (isB ? -0.23 : 0.23);

/** notes 용 굴린 칸: 앞으로는 1.9·3.7·5.5, 몸 쪽은 7.9·9.7·11.5 에 끝난 구간을 센다 */
export function cellsNote(p: number): string {
  if (p < 6.4) {
    const n = (p >= 1.9 ? 1 : 0) + (p >= 3.7 ? 1 : 0) + (p >= 5.5 ? 1 : 0);
    return `앞으로 ${n}칸`;
  }
  const n = (p >= 7.9 ? 1 : 0) + (p >= 9.7 ? 1 : 0) + (p >= 11.5 ? 1 : 0);
  return `몸 쪽으로 ${n}칸`;
}
