// 184 뱀 로봇 — 식(three 없음). 설계표 docs/modern100-sheets/184.md 「업그레이드 결과」
// 마디 여덟을 핀으로 이은 사슬. 마디 i 의 방향 θ_i = α·sin(ψ − 45°·i − 22.5°): 앞 마디가 한 동작을 다음 마디가 45° 늦게 한다.
// 이음 핀은 모두 땅에 고정된 한 곡선 P(ψ) 위를 지난다 — P(ψ+45°) − P(ψ) = ℓ·(cosθ, sinθ) 를 정확히 만족하는 곡선(푸리에 급수).
// 그래서 바퀴는 옆으로 미끄러지지 않고 앞뒤로만 구른다. 좌표: x = 앞, z = −(곡선의 옆 방향).
export const RAD = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
const smooth = (a: number, b: number, v: number): number => {
  const u = clamp((v - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

export const N = 8; //        마디 수
export const L = 0.26; //     이음 핀 사이 거리(마디 하나)
export const DELAY = 45; //   다음 마디가 늦는 각(도)
export const H = DELAY * RAD;
export const ALPHA_MAX = 60; // 물결 100% 의 몸통 기울기(도)
export const WAVE0 = 70; //   처음 물결(%)

// ───────── 이음 치수(이음 핀에서 잰 거리) ─────────
export const M = 0.0036; //   기어 모듈
export const Z_GEAR = 24; //  이음쇠에 붙은 큰 기어
export const Z_PIN = 10; //   모터 축의 작은 기어
export const MOTOR_D = (M * (Z_GEAR + Z_PIN)) / 2; // 핀 → 모터 축
export const R_WHEEL = 0.06;
export const Z_WHEEL = 0.1; // 바퀴 가운데의 옆 자리

// ───────── 시간 ─────────
export const T = 14;
export const T_GO = 1; //    앞으로 가기 시작
export const T_RUN = 5.5; // 한 번 가는 데 걸리는 시간
export const T_BACK = 7.7; // 뒤로 가기 시작
export const PSI_MAX = 2 * Math.PI; // 물결 하나

/** 천천히 출발 → 고르게 → 천천히 멈춤(0~1) */
function ramp(u: number): number {
  const a = 0.14; // 빨라지는 구간
  const x = clamp(u, 0, 1);
  const v = 1 / (1 - a);
  if (x < a) return (v * x * x) / (2 * a);
  if (x > 1 - a) return 1 - (v * (1 - x) * (1 - x)) / (2 * a);
  return v * (x - a / 2);
}

/** 시각 → 물결의 위상 ψ(0~2π) */
export function psiOf(t: number): number {
  const s = mod(t, T);
  if (s < T_BACK) return PSI_MAX * ramp((s - T_GO) / T_RUN);
  return PSI_MAX * (1 - ramp((s - T_BACK) / T_RUN));
}

/** 가는 쪽: +1 앞으로, −1 뒤로, 0 멈춤 */
export function dirOf(t: number): number {
  const s = mod(t, T);
  if (s > T_GO && s < T_GO + T_RUN) return 1;
  if (s > T_BACK && s < T_BACK + T_RUN) return -1;
  return 0;
}

/** 물결 크기(%) → 몸통 기울기 α(라디안) */
export const alphaOf = (wave: number): number => ((ALPHA_MAX * clamp(wave, 0, 100)) / 100) * RAD;

/** 바퀴가 바닥을 옆으로 버티는 정도(0~1). 몸이 거의 곧으면 밀 데가 없어 제자리, 40% 부터는 미끄러지지 않는다 */
export const gripOf = (wave: number): number => smooth(0, 40, wave);

/** 베셀 함수 J_n(x) — 작은 x 의 급수 */
function besselJ(n: number, x: number): number {
  let term = 1;
  for (let k = 1; k <= n; k++) term *= x / 2 / k;
  let sum = term;
  for (let k = 1; k < 14; k++) {
    term *= -(x * x) / 4 / (k * (k + n));
    sum += term;
  }
  return sum;
}

const NH = 7; // 급수의 항 수
/** α 가 정한 곡선의 계수. co[0] = 앞으로 가는 비율, co[n] = J_n / sin(n·22.5°) */
export function coef(alpha: number, out: number[]): number[] {
  out[0] = (L * besselJ(0, alpha)) / H;
  for (let n = 1; n <= NH; n++) out[n] = (L * besselJ(n, alpha)) / Math.sin((n * H) / 2);
  return out;
}

/** 땅 위의 곡선: 위상 0 이 가운데(x 0)의 +z 쪽 꼭짓점. 몸이 지나는 범위는 위상 −2π ~ 2π */
export function pathX(co: number[], psi: number): number {
  return co[0]! * psi + co[2]! * Math.sin(2 * psi) + co[4]! * Math.sin(4 * psi) + co[6]! * Math.sin(6 * psi);
}
export function pathZ(co: number[], psi: number): number {
  return co[1]! * Math.cos(psi) + co[3]! * Math.cos(3 * psi) + co[5]! * Math.cos(5 * psi) + co[7]! * Math.cos(7 * psi);
}

export interface Pose184 {
  /** 이음 핀 자리 N+1 개(0 = 머리 앞, N = 꼬리 끝) */
  jx: number[];
  jz: number[];
  /** 마디의 방향(rotation.y) */
  th: number[];
  /** 몸 가운데 x */
  xc: number;
  /** 바퀴가 굴러간 거리 */
  roll: number;
  /** 물결 꼭짓점의 자리 */
  cx: number;
  cz: number;
  cth: number;
  /** 꼭짓점이 있는 마디(1~8) */
  ci: number;
}

export function newPose(): Pose184 {
  return { jx: Array<number>(N + 1).fill(0), jz: Array<number>(N + 1).fill(0), th: Array<number>(N).fill(0), xc: 0, roll: 0, cx: 0, cz: 0, cth: 0, ci: 1 };
}

/** 위상 ψ·기울기 α·버팀 g → 자세 */
export function state184(psi: number, alpha: number, g: number, co: number[], p: Pose184): Pose184 {
  const slip = (1 - g) * co[0]! * (psi - Math.PI); // 미끄러져 못 간 만큼
  for (let j = 0; j <= N; j++) {
    p.jx[j] = pathX(co, psi - H * j) - slip;
    p.jz[j] = pathZ(co, psi - H * j);
  }
  for (let i = 0; i < N; i++) p.th[i] = alpha * Math.sin(psi - H * i - H / 2);
  p.xc = g * co[0]! * (psi - Math.PI);
  p.roll = (g * L * psi) / H;
  const s = clamp(psi / H, 0, N);
  const i0 = Math.min(N - 1, Math.floor(s));
  const f = s - i0;
  p.cx = p.jx[i0]! + f * (p.jx[i0 + 1]! - p.jx[i0]!);
  p.cz = p.jz[i0]! + f * (p.jz[i0 + 1]! - p.jz[i0]!);
  p.cth = p.th[i0]!;
  p.ci = clamp(s + 0.5, 1, N);
  return p;
}
