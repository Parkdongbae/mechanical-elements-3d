// 037 드럼 브레이크 — 식(three 없음, node 로 그대로 검산). 설계표 docs/modern100-sheets/037.md
// 주기 12초, 모든 값은 시각 t 만의 닫힌 식이다. 통은 시계 방향(앞에서 보아 차는 +x 로 간다)이라 화면의 회전은 −θ.
export const DEG = Math.PI / 180;
export const PERIOD = 12;

/** S(x) = x²(3 − 2x), x 는 0~1 로 자른다 */
export const S = (x: number): number => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

/** 한 주기에 정확히 3바퀴(6π) 돌도록 정한 처음 빠르기(rad/초). 아래 각 구간의 θ 를 모두 더한 값이 6π */
export const OMEGA0 = (6 * Math.PI) / (2.5 + 0.5 - 0.125 / 3 / 3.25 + 4.5 / 3.25 + 1.4 + 0.6);
/** 느려지는 정도(rad/초²): 일정하게 느려지는 구간에서 ω = A0·(6 − c) */
export const A0 = OMEGA0 / 3.25;
const TH1 = 2.5 * OMEGA0; // c = 2.5 까지 돈 각
const TH2 = TH1 + 0.5 * OMEGA0 - (A0 * 0.125) / 3; // c = 3.0 까지
const TH3 = TH2 + 4.5 * A0; // c = 6.0 까지(정지)

/** 풀린 정도 g(1 풀림, 0 닿음) */
export function releaseG(c: number): number {
  if (c < 1.5) return 1;
  if (c < 2.5) return 1 - S(c - 1.5);
  if (c < 7.5) return 0;
  if (c < 8.3) return S((c - 7.5) / 0.8);
  return 1;
}

/** 통의 빠르기 ω(rad/초) */
export function omegaOf(c: number): number {
  if (c < 2.5) return OMEGA0;
  if (c < 3.0) {
    const d = c - 2.5;
    return OMEGA0 - A0 * d * d;
  }
  if (c < 6.0) return A0 * (6 - c);
  if (c < 8.6) return 0;
  if (c < 11.4) return OMEGA0 * S((c - 8.6) / 2.8);
  return OMEGA0;
}

/** 한 주기 안에서 돈 각 θ(rad, 시계 방향이 +). 주기 끝(c = 12)에서 6π */
export function thetaOf(c: number): number {
  if (c < 2.5) return OMEGA0 * c;
  if (c < 3.0) {
    const d = c - 2.5;
    return TH1 + OMEGA0 * d - (A0 * d * d * d) / 3;
  }
  if (c < 6.0) return TH2 + (A0 * (9 - (6 - c) * (6 - c))) / 2;
  if (c < 8.6) return TH3;
  if (c < 11.4) {
    const u = (c - 8.6) / 2.8;
    return TH3 + 2.8 * OMEGA0 * (u * u * u - (u * u * u * u) / 2);
  }
  return TH3 + 1.4 * OMEGA0 + OMEGA0 * (c - 11.4);
}

/** 막는 정도 f(0~1) — 조각이 통을 누르는 마찰이 느려짐을 만드는 비율 */
export function fOf(c: number): number {
  if (c >= 2.5 && c < 3.0) return 2 * (c - 2.5);
  if (c >= 3.0 && c < 6.0) return 1;
  return 0;
}

/** 지금 에너지가 열로 바뀌는 빠르기의 비율 f·ω/ω0 */
export function heatOf(c: number): number {
  return (fOf(c) * omegaOf(c)) / OMEGA0;
}

export interface Drive {
  c: number;
  g: number;
  beta: number;
  omega: number;
  theta: number;
  f: number;
  heat: number;
  /** 발이 누르고 있는 시간(1.5 < c < 7.5) */
  pressing: boolean;
}

export const newDrive = (): Drive => ({ c: 0, g: 1, beta: 5 * DEG, omega: OMEGA0, theta: 0, f: 0, heat: 0, pressing: false });

export function drive(t: number, o: Drive): Drive {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  o.c = c;
  o.g = releaseG(c);
  o.beta = 5 * DEG * o.g;
  o.omega = omegaOf(c);
  o.theta = thetaOf(c);
  o.f = fOf(c);
  o.heat = heatOf(c);
  o.pressing = c > 1.5 && c < 7.5;
  return o;
}

// ───────────── 조각·피스톤·용수철 (brake 로컬 좌표) ─────────────
export const PR_X = 0.13;
export const PR_Y = -0.66;
/** 오른쪽 조각 윗 끝의 둥근 부분 중심(닿은 자세), 반지름 0.06 */
export const TOP_X = 0.34;
export const TOP_Y = 0.66;
export const TOP_R = 0.06;
export const DRUM_IN = 0.95;
export const ARC_DEG = 50;

/** 오른쪽 조각을 받침 핀 PR 둘레로 β 만큼(반시계가 +) 돌렸을 때, 닿은 자세의 점 (x, y) 의 자리 */
export function turnAboutPR(x: number, y: number, beta: number): [number, number] {
  const dx = x - PR_X;
  const dy = y - PR_Y;
  const c = Math.cos(beta);
  const s = Math.sin(beta);
  return [PR_X + dx * c - dy * s, PR_Y + dx * s + dy * c];
}

/** 피스톤 바깥면 xf = 0.13 + 0.21cosβ − 1.32sinβ − 0.06 */
export const pistonFace = (beta: number): number => 0.13 + 0.21 * Math.cos(beta) - 1.32 * Math.sin(beta) - 0.06;
/** 다 풀렸을 때(β = 5°)의 xf */
export const XF_REL = pistonFace(5 * DEG);
export const PISTON_LEN = 0.15;
/** 피스톤이 풀린 자리에서 나온 길이(브레이크 로컬) */
export const pistonShift = (beta: number): number => pistonFace(beta) - XF_REL;

/** 되돌림 용수철이 걸리는 핀 자리(오른쪽 조각). 왼쪽은 x 부호만 반대 */
export function springPinAt(beta: number): { xa: number; ya: number } {
  const c = Math.cos(beta);
  const s = Math.sin(beta);
  return { xa: 0.13 + 0.43 * c - 1.04 * s, ya: -0.66 + 0.43 * s + 1.04 * c };
}

/** 주 피스톤 아랫면 높이(세계). 바퀴 쪽 두 피스톤이 밀려난 부피와 같다 */
export const masterY = (beta: number): number => 2.82 - 1.28 * pistonShift(beta) * 1.2;
/** 관 안 브레이크액 점이 풀린 자리에서 나아간 길이(세계) */
export const dotShift = (beta: number): number => 11.52 * 1.2 * pistonShift(beta);

// 브레이크액 점이 가는 길(세계): 주 실린더 바닥의 액 → 관 → 바퀴 실린더 안의 액
export const FLUID_PATH: ReadonlyArray<readonly [number, number, number]> = [
  [-1.62, 2.5, -0.08],
  [-1.62, 2.342, -0.08],
  [-1.62, 2.342, -0.21],
  [0.42, 2.342, -0.21],
  [0.42, 2.342, 0.125]
];
export const PATH_CUM: number[] = (() => {
  const a = [0];
  for (let i = 1; i < FLUID_PATH.length; i++) {
    const p = FLUID_PATH[i - 1]!;
    const q = FLUID_PATH[i]!;
    a.push(a[i - 1]! + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]));
  }
  return a;
})();
export const PATH_LEN = PATH_CUM[PATH_CUM.length - 1]!;
export const DOT_GAP = 0.16;
export const DOT_K0 = -11;
export const DOT_K1 = 16;

/** 길이 d 지점의 점 자리(out) */
export function pathAt(d: number, out: [number, number, number]): void {
  let i = 0;
  while (i < PATH_CUM.length - 2 && PATH_CUM[i + 1]! < d) i++;
  const l = PATH_CUM[i + 1]! - PATH_CUM[i]!;
  const f = l > 1e-9 ? (d - PATH_CUM[i]!) / l : 0;
  const p = FLUID_PATH[i]!;
  const q = FLUID_PATH[i + 1]!;
  out[0] = p[0] + (q[0] - p[0]) * f;
  out[1] = p[1] + (q[1] - p[1]) * f;
  out[2] = p[2] + (q[2] - p[2]) * f;
}

/** 점의 크기 배율: 길 끝 0.04 안쪽에서 줄어든다. 길 밖이면 0 */
export function dotScale(d: number): number {
  if (d < 0 || d > PATH_LEN) return 0;
  const e = Math.min(d, PATH_LEN - d);
  return Math.min(1, e / 0.04);
}

/** 오른쪽 조각의 호(닿은 자세에서 반지름 0.95, 각 a 도)가 β 만큼 풀렸을 때 통 안쪽(0.95)과의 틈. 양수 = 떨어짐 */
export function gapAt(beta: number, aDeg: number): number {
  const a = aDeg * DEG;
  const [x, y] = turnAboutPR(DRUM_IN * Math.cos(a), DRUM_IN * Math.sin(a), beta);
  return DRUM_IN - Math.hypot(x, y);
}

// ───────────── 조작: 브레이크 페달(주 실린더를 미는 정도 0~100%) ─────────────
/** 이 값에서 조각이 통에 닿는다. 0 ~ 이 값은 조각이 통 쪽으로 다가오는 구간(통은 안 느려짐), 그 위는 닿은 채 누르는 세기가 커지는 구간 */
export const PEDAL_TOUCH = 60;
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
/** 풀린 정도 g(1 풀림 ~ 0 닿음) — 자동 움직임과 같은 β = 5°·g */
export const pedalG = (p: number): number => 1 - clamp01(p / PEDAL_TOUCH);
/** 막는 정도 f(0~1): 닿은 뒤에만 생기고 더 세게 밟을수록 커진다(자동 움직임의 f 와 같은 뜻, 100% 에서 1) */
export const pedalF = (p: number): number => clamp01((p - PEDAL_TOUCH) / (100 - PEDAL_TOUCH));
/** 엔진이 통을 다시 돌리는 가속(rad/초²): 멈춘 통이 2.8 초 만에 처음 빠르기로 */
export const ENGINE_ACC = OMEGA0 / 2.8;
/** 화살표 길이 배율: 페달을 더 세게 밟을수록 길다(100% 에서 1 = 자동 움직임의 길이) */
export const pedalArrowK = (p: number): number => 0.35 + 0.65 * clamp01(p / 100);

export interface Manual {
  /** 페달을 밟은 정도(%) */
  ped: number;
  /** 통의 빠르기 ω(rad/초) */
  omega: number;
  /** 통이 돈 각 θ(rad, 0 ~ 2π 로 접음) */
  theta: number;
}

/** 조작 중 dt 초가 흐른 뒤의 통(닫힌 식으로 한 걸음). 누르는 중에는 ω̇ = −a0·f, 떼면 엔진이 ω0 까지 되돌린다(떼는 동안 f = 0) */
export function stepManual(m: Manual, dt: number): void {
  if (!(dt > 0)) return;
  const f = pedalF(m.ped);
  if (f > 0) {
    const a = A0 * f;
    const tau = Math.min(dt, m.omega / a);
    m.theta += m.omega * tau - 0.5 * a * tau * tau;
    m.omega = Math.max(0, m.omega - a * dt);
  } else if (m.omega < OMEGA0) {
    const tau = Math.min(dt, (OMEGA0 - m.omega) / ENGINE_ACC);
    m.theta += m.omega * tau + 0.5 * ENGINE_ACC * tau * tau + OMEGA0 * (dt - tau);
    m.omega = Math.min(OMEGA0, m.omega + ENGINE_ACC * dt);
  } else {
    m.theta += m.omega * dt;
  }
  m.theta %= 2 * Math.PI;
}

/** 조작 중 notes 의 「하는 일」 */
export function doingManual(m: Manual): string {
  const f = pedalF(m.ped);
  if (f > 0) return m.omega > 1e-6 ? '통이 느려지는 중' : '멈춤';
  if (m.omega < OMEGA0 - 1e-6) return '엔진이 다시 돌림';
  if (m.ped >= PEDAL_TOUCH) return '조각이 통에 닿음';
  if (m.ped > 0) return '조각이 벌어지는 중';
  return '통이 돌고 있음';
}

/** notes 의 「하는 일」 */
export function doing(c: number): string {
  if (c < 1.5) return '통이 돌고 있음';
  if (c < 2.5) return '조각이 벌어지는 중';
  if (c < 6) return '통이 느려지는 중';
  if (c < 7.5) return '멈춤';
  if (c < 8.3) return '조각을 되돌리는 중';
  if (c < 8.6) return '조각이 떨어져 있음';
  if (c < 11.4) return '엔진이 다시 돌림';
  return '통이 돌고 있음';
}
