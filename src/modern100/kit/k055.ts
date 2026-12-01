// 055 걸음 모터 — 켜는 차례·극의 부호·걸음의 떨림·톱니 컵의 윤곽 식(three 를 쓰지 않는다. 검산 스크립트가 그대로 불러 쓴다).
// 설계표 docs/modern100-sheets/055.md. 앞에서 보아 오른쪽 0°, 시계 반대 방향이 +. 한 칸 = 20°, 한 걸음 = 5°.
// 회전자 θ(도). N컵(앞) 톱니 = θ + 10° + 20°·j, S컵(뒤) 톱니 = θ + 20°·j (j = 0~17). 극 i 의 가운데 = 45°·i, 극의 톱니 둘은 P ± 10°.

export const DEG = Math.PI / 180;
export const PERIOD = 14;
export const STEP_DEG = 5;
export const PITCH_DEG = 20;
export const TEETH = 18;
export const POLES = 8;
export const MAX_STEP = 72;
export const TOOTH_HALF = 4; // 톱니 폭 ±4°

/** 반지름(설계표) */
export const R = {
  hole: 0.12,
  root: 0.57,
  tip: 0.73,
  magOut: 0.5,
  neckIn: 0.96,
  headIn: 0.86,
  headOut: 0.97,
  poleTooth0: 0.76,
  yokeIn: 1.22,
  yokeOut: 1.42
} as const;
/** 회전자 톱니 끝과 극의 톱니 사이의 틈 */
export const GAP = R.poleTooth0 - R.tip;

// ───────────── 한 걸음의 응답 ─────────────
export const ZETA = 0.4;
export const OMEGA_N = 4 * Math.PI;
export const OMEGA_D = OMEGA_N * Math.sqrt(1 - ZETA * ZETA);
export const ZW = ZETA * OMEGA_N;

/** 걸음을 보내는 때: 앞으로 F_i, 반대로 B_i (i = 0~7) */
export const fTime = (i: number): number => 0.3 + 0.8 * i;
export const bTime = (i: number): number => 7.3 + 0.8 * i;

export const mod = (x: number, m: number): number => ((x % m) + m) % m;

/** 한 걸음의 응답: 0 에서 시작해 1 을 조금 지나쳤다가 1 로 돌아온다 */
export function G(u: number): number {
  if (u <= 0) return 0;
  return 1 - Math.exp(-ZW * u) * (Math.cos(OMEGA_D * u) + (ZW / OMEGA_D) * Math.sin(OMEGA_D * u));
}

export interface Auto {
  c: number;
  /** 보낸 신호의 알짜 수(앞으로 − 반대로) */
  n: number;
  nF: number;
  nB: number;
  /** 회전자의 각(도) */
  theta: number;
  /** 당기는 힘 sin(18·(5n − θ)°) */
  tau: number;
  /** 마지막으로 보낸 신호가 앞으로(F)인가 */
  forward: boolean;
}
export const newAuto = (): Auto => ({ c: 0, n: 0, nF: 0, nB: 0, theta: 0, tau: 0, forward: false });

/** 자동 움직임: 시각 t(초)만의 닫힌 식, 14 초마다 되풀이 */
export function autoAt(t: number, o: Auto): Auto {
  const c = mod(t, PERIOD);
  let nF = 0;
  let nB = 0;
  let sum = 0;
  for (let i = 0; i < POLES; i++) {
    const f = fTime(i);
    const b = bTime(i);
    if (c >= f) nF++;
    if (c >= b) nB++;
    sum += G(c - f) + G(c - f + PERIOD) - G(c - b) - G(c - b + PERIOD);
  }
  const n = nF - nB;
  const theta = STEP_DEG * sum;
  const lastF = nF > 0 ? fTime(nF - 1) : -Infinity;
  const lastB = nB > 0 ? bTime(nB - 1) : -Infinity;
  o.c = c;
  o.n = n;
  o.nF = nF;
  o.nB = nB;
  o.theta = theta;
  o.tau = Math.sin(18 * (STEP_DEG * n - theta) * DEG);
  o.forward = lastF > lastB;
  return o;
}

// ───────────── 켜는 차례와 극의 부호 ─────────────
/** m = ((n % 4) + 4) % 4 */
export const stepM = (n: number): number => mod(n, 4);
/** 전류의 방향(+1 처음 방향 / −1 반대): m < 2 면 +1 */
export const qOf = (n: number): number => (stepM(n) < 2 ? 1 : -1);
/** 켜진 묶음: m 이 짝수면 0(A), 홀수면 1(B) */
export const groupOn = (n: number): number => stepM(n) % 2;
/** 극 i 가 켜졌는가(짝수 극 = 코일 A, 홀수 극 = 코일 B) */
export const poleOn = (n: number, i: number): boolean => i % 2 === groupOn(n);
/** 극 i 의 부호 σ: +1 이면 안쪽 끝이 S(파랑), −1 이면 N(빨강), 꺼졌으면 0 */
export function poleSigma(n: number, i: number): number {
  if (!poleOn(n, i)) return 0;
  return qOf(n) * (Math.floor(i / 2) % 2 === 0 ? 1 : -1);
}
/** 극 i 의 가운데 각(도) */
export const poleDeg = (i: number): number => 45 * i;
/** 앞쪽(+z) 코일 가로 부분의 전류 방향(단위) = −σ·(−sin P, cos P) */
export function currentDir(P: number, sigma: number): [number, number] {
  const a = P * DEG;
  return [sigma * Math.sin(a), -sigma * Math.cos(a)];
}
/** 켜진 묶음에서 이름표가 놓일 극의 각(도): A 270°, B 225° */
export const labelPoleDeg = (n: number): number => (groupOn(n) === 0 ? 270 : 225);

// ───────────── 톱니의 자리 ─────────────
export const toothN = (theta: number, j: number): number => theta + 10 + PITCH_DEG * j;
export const toothS = (theta: number, j: number): number => theta + PITCH_DEG * j;
/** 두 각의 차를 한 칸(20°)으로 접은 값: −10 < d ≤ 10 */
export const foldPitch = (d: number): number => mod(d + 10, PITCH_DEG) - 10;

// ───────────── 1단계 컵의 벌어짐 ─────────────
const smooth = (u: number): number => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
/** 한 컵이 가운데에서 벌어진 거리 d: 1~3 초에 벌어지고 11~13 초에 다시 모인다 */
export const openD = (t: number): number => {
  const c = mod(t, PERIOD);
  return 0.68 * (smooth((c - 1) / 2) - smooth((c - 11) / 2));
};

// ───────────── 톱니 컵의 윤곽(반시계, 점 배열) ─────────────
/** 톱니 18개의 윤곽. 톱니의 가운데는 off + 20°·j, 폭 ±4°(옆면은 반지름 방향), 끝 호는 8칸 */
export function cupOutline(off: number): [number, number][] {
  const pts: [number, number][] = [];
  const P = (r: number, a: number): [number, number] => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)];
  for (let j = 0; j < TEETH; j++) {
    const a = off + PITCH_DEG * j;
    pts.push(P(R.root, a - TOOTH_HALF));
    for (let s = 0; s <= 8; s++) pts.push(P(R.tip, a - TOOTH_HALF + s));
    pts.push(P(R.root, a + TOOTH_HALF));
    // 홈(r 0.57 의 호): 다음 톱니의 옆면 직전까지
    for (let s = 1; s <= 3; s++) pts.push(P(R.root, a + TOOTH_HALF + 3 * s));
  }
  return pts;
}
