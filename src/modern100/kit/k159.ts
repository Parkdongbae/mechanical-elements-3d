// 159 쥐어서 켜는 손전등 — 식(three 없음). 설계표 docs/modern100-sheets/159.md 「업그레이드 결과」
// 손전등 로컬 좌표: x 빛이 나가는 쪽, y 손바닥 쪽(손잡이 반대), z 두께. 눕혀 놓으면 로컬 z 가 세계 위쪽이 된다.
// 손잡이(부채꼴 기어 60이 가운데 6이) → 작은 기어 12 · 큰 기어 40(한 몸) → 발전기 작은 기어 10 → 한방향 걸쇠 → 자석 바퀴.
// 자석 바퀴는 걸쇠가 밀 때만 끌려 돌고, 손잡이가 멈추거나 되돌아오면 관성으로 혼자 돌며 일정하게 느려진다.
export const T = 7.2;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

// ───────────── 기어 ─────────────
export const TRAVEL = 20; //  손잡이가 움직이는 각(도)
export const M1 = 0.025; //   첫째 단 모듈
export const Z_SEC = 60;
export const Z_P1 = 12;
export const M2 = 0.02; //    둘째 단 모듈
export const Z_BIG = 40;
export const Z_P2 = 10;
export const R_SEC = (M1 * Z_SEC) / 2; // 0.75
export const R_P1 = (M1 * Z_P1) / 2; //   0.15
export const R_BIG = (M2 * Z_BIG) / 2; // 0.40
export const R_P2 = (M2 * Z_P2) / 2; //   0.10
export const RATIO1 = Z_SEC / Z_P1; //    5
export const RATIO2 = Z_BIG / Z_P2; //    4
export const RATIO = RATIO1 * RATIO2; //  20
export const GEN_TRAVEL = TRAVEL * RATIO; // 한 번 쥘 때 발전기 작은 기어가 도는 각 400°

/** 손잡이 축(받침점) */
export const P: [number, number] = [0.62, -0.3];
/** 손잡이 축 → 중간 축 방향(도) */
export const DIR1 = 155;
/** 중간 축 → 발전기 축 방향(도) */
export const DIR2 = 180;
export const C1: [number, number] = [
  P[0] + (R_SEC + R_P1) * Math.cos(DIR1 * DEG),
  P[1] + (R_SEC + R_P1) * Math.sin(DIR1 * DEG)
];
export const C2: [number, number] = [C1[0] + (R_BIG + R_P2) * Math.cos(DIR2 * DEG), C1[1] + (R_BIG + R_P2) * Math.sin(DIR2 * DEG)];

/** 손잡이 회전(도, 끝까지 쥔 자세가 0): 놓으면 +20(끝이 벌어짐) */
export const leverDeg = (u: number): number => TRAVEL * (1 - clamp(u, 0, 1));
/** 중간 축(작은 기어 + 큰 기어) — 손잡이와 반대쪽(반시계) */
export const idlerDeg = (u: number): number => TRAVEL * RATIO1 * clamp(u, 0, 1);
/** 발전기 작은 기어 — 크기(시계 쪽) */
export const pinionDeg = (u: number): number => GEN_TRAVEL * clamp(u, 0, 1);

// ───────────── 자동 시간표: 세 번 쥐고, 마지막에는 저절로 멈출 때까지 기다린다 ─────────────
export const PRESS = 0.8;
export const HOLD = 0.15;
export const BACK = 0.55;
export const STARTS = [0.4, 1.94, 3.48];

export function uAt(t: number): number {
  const c = mod(t, T);
  for (const s of STARTS) {
    const x = c - s;
    if (x < 0 || x >= PRESS + HOLD + BACK) continue;
    if (x < PRESS) return smooth(x / PRESS);
    if (x < PRESS + HOLD) return 1;
    return 1 - smooth((x - PRESS - HOLD) / BACK);
  }
  return 0;
}
/** 지금 손가락이 쥐고 있는가(쥐는 중 + 머묾) */
export function squeezing(t: number): boolean {
  const c = mod(t, T);
  return STARTS.some((s) => c >= s && c < s + PRESS + HOLD);
}

// ───────────── 자석 바퀴: 한방향 걸쇠 + 관성 ─────────────
export const TEETH_R = 18; //            걸쇠 톱니 수
export const PITCH = 360 / TEETH_R; //   20°
/** 화면의 가장 빠른 속도(도/초) = 쥐는 가운데의 작은 기어 속도 */
export const W_MAX = (1.5 * GEN_TRAVEL) / PRESS;

export interface Wheel {
  /** 자석 바퀴가 돈 각의 크기(도, 시계 쪽) */
  th: number;
  /** 속도(도/초) */
  w: number;
  /** 걸쇠가 앉은 톱니 번호 */
  k: number;
}

/** dt 동안 한 걸음: 손잡이가 u0 → u1 로 움직였다. decel 은 느려지는 정도(도/초²) */
export function stepWheel(s: Wheel, u0: number, u1: number, dt: number, decel: number): void {
  const pin = pinionDeg(u1);
  const wPin = dt > 0 ? (pin - pinionDeg(u0)) / dt : 0;
  const w1 = Math.max(0, s.w - decel * dt);
  s.th += 0.5 * (s.w + w1) * dt;
  s.w = w1;
  while (s.th - pin >= (s.k + 1) * PITCH - 1e-9) s.k++;
  const seat = pin + s.k * PITCH;
  if (s.th < seat) {
    s.th = seat;
    s.w = Math.max(s.w, wPin);
  }
}

const N = 7200;
function run(decel: number): { th: Float64Array; w: Float64Array; end: number } {
  const th = new Float64Array(N + 1);
  const w = new Float64Array(N + 1);
  const s: Wheel = { th: 0, w: 0, k: 0 };
  let u = 0;
  for (let i = 1; i <= N; i++) {
    const un = i === N ? 0 : uAt((i * T) / N);
    stepWheel(s, u, un, T / N, decel);
    u = un;
    th[i] = s.th;
    w[i] = s.w;
  }
  return { th, w, end: s.th };
}
/** 한 주기에 자석 바퀴가 꼭 여덟 바퀴 돌아 처음 자세로 이어지도록 느려지는 정도를 푼다 */
export const TURNS = 8;
function solve(): number {
  let lo = 150;
  let hi = 700;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (run(m).end > TURNS * 360) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
export const DECEL = solve();
const TABLE = run(DECEL);

function look(a: Float64Array, t: number): number {
  const x = (mod(t, T) / T) * N;
  const i = Math.min(N - 1, Math.floor(x));
  return a[i]! + (a[i + 1]! - a[i]!) * (x - i);
}
/** 자석 바퀴가 돈 각의 크기(도) — 시각만의 값 */
export const wheelDeg = (t: number): number => look(TABLE.th, t);
/** 자석 바퀴 속도(도/초) */
export const wheelSpeed = (t: number): number => look(TABLE.w, t);
/** 빛 세기 0~1: 자석 바퀴 속도에 비례(모형 값) */
export const lightOf = (w: number): number => clamp(w / W_MAX, 0, 1);

/** 걸쇠 끝이 톱니 비탈의 어디에 있는가: 0 = 턱에 걸림, 1 직전 = 다음 턱을 넘기 직전 */
export const pawlPhase = (wheel: number, u: number): number => {
  const x = mod(wheel - pinionDeg(u), PITCH) / PITCH;
  return x > 0.9995 ? 0 : x;
};
