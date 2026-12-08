// 134 선반 드는 창고 로봇 — 식(three 없음). 설계표 docs/modern100-sheets/134.md
// 좌표: 로봇 길은 z = 0, 앞이 +x. 각은 three 의 rotation.y 와 같은 쪽(위에서 보아 반시계가 +).
// 상태는 (x, g, w) 셋이다 — x: 로봇 자리, g = φg: 올림 판이 몸에 대해 돈 각(0~2π), w: 돌림 방법(0 몸이 반대로 · 1 판만).
// 나머지(몸의 각 ψb, 판의 바닥 기준 각 ψp = ψb + φg, 판 높이, 선반, 바퀴 이동)는 모두 이 셋에서 나온다(poseOf).
// 자동 움직임은 시각 t 만의 닫힌 식(T = 16 초).
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export type Way = 0 | 1;

export const T = 16;
/** 로봇 밖 자리, 선반 밑(선반이 서 있는 자리), 일하는 자리 */
export const XS = -1.75;
export const X0 = -0.55;
export const X1 = 0.95;
/** 세 줄 나사의 리드: 판이 몸에 대해 한 바퀴 돌면 오르는 높이 */
export const LEAD = 0.09;
/** 판 윗면이 선반 밑판에 닿는 판 높이 */
export const H_TOUCH = 0.03;
/** 그때의 φg */
export const PHI_TOUCH = (TAU * H_TOUCH) / LEAD;
/** 바퀴: 몸 가운데에서 떨어진 거리, 반지름 */
export const WHEEL_Z = 0.27;
export const WHEEL_R = 0.07;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, n: number): number => ((a % n) + n) % n;
/** S(u) = u²(3 − 2u), 0~1 로 자름 */
export const S = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};

// ───────────── 상태 → 자세 ─────────────
export interface Drive {
  x: number;
  g: number;
  w: Way;
}

export interface Pose {
  x: number;
  g: number;
  w: Way;
  /** 몸의 각 */
  psib: number;
  /** 판의 바닥 기준 각 */
  psip: number;
  /** 판 높이(오른나사: 판이 몸에 대해 반시계로 돌면 오름) */
  h: number;
  /** 선반 들린 높이 */
  lift: number;
  /** 선반을 들었나(판이 밑판에 닿았나) */
  carrying: boolean;
  shelfX: number;
  shelfAng: number;
  /** 바퀴가 구른 거리: 왼쪽(z −.27)·오른쪽(z +.27) */
  travL: number;
  travR: number;
}

export function poseOf(x: number, g: number, w: Way): Pose {
  const psib = w === 0 ? -g : 0;
  const psip = psib + g;
  const h = (LEAD * g) / TAU;
  const carrying = h >= H_TOUCH - 1e-9;
  const s = x - XS;
  return {
    x,
    g,
    w,
    psib,
    psip,
    h,
    lift: Math.max(0, h - H_TOUCH),
    carrying,
    shelfX: carrying ? x : X0,
    shelfAng: w === 0 ? 0 : Math.max(0, psip - PHI_TOUCH),
    travL: s - WHEEL_Z * psib,
    travR: s + WHEEL_Z * psib
  };
}

// ───────────── 자동 움직임(T = 16 초) ─────────────
export type PhaseId = 'enter' | 'raise' | 'carry' | 'station' | 'back' | 'lower' | 'leave' | 'wait';

export interface Auto {
  c: number;
  x: number;
  g: number;
  phase: PhaseId;
  /** 일하는 자리의 등이 켜진 때 */
  lamp: boolean;
}

export function autoAt(t: number): Auto {
  const c = mod(t, T);
  let x: number;
  let g: number;
  let phase: PhaseId;
  if (c < 2.5) {
    x = XS + 1.2 * S(c / 2.5);
    g = 0;
    phase = 'enter';
  } else if (c < 4.5) {
    x = X0;
    g = TAU * S((c - 2.5) / 2);
    phase = 'raise';
  } else if (c < 7) {
    x = X0 + 1.5 * S((c - 4.5) / 2.5);
    g = TAU;
    phase = 'carry';
  } else if (c < 8.5) {
    x = X1;
    g = TAU;
    phase = 'station';
  } else if (c < 11) {
    x = X1 - 1.5 * S((c - 8.5) / 2.5);
    g = TAU;
    phase = 'back';
  } else if (c < 13) {
    x = X0;
    g = TAU * (1 - S((c - 11) / 2));
    phase = 'lower';
  } else if (c < 15.5) {
    x = X0 - 1.2 * S((c - 13) / 2.5);
    g = 0;
    phase = 'leave';
  } else {
    x = XS;
    g = 0;
    phase = 'wait';
  }
  return { c, x, g, phase, lamp: c >= 7 && c < 8.5 };
}

/** 몸이 도는 빠르기(rad/s, 자동). 중심 차분 */
export function psibRateAt(t: number): number {
  const h = 1e-3;
  return (poseOf(0, autoAt(t + h).g, 0).psib - poseOf(0, autoAt(t - h).g, 0).psib) / (2 * h);
}

// ───────────── 손으로 조작: 찾아가는 순서 ─────────────
/** 달리는 빠르기 한계(자동의 가장 빠른 때와 비슷), 판이 도는 빠르기 한계 */
export const MAN_VX = 0.9;
export const MAN_VG = TAU / 2.2;
export type ManAct = 'hold' | 'drive' | 'raise' | 'lower';

/** 값 v 를 목표 goal 쪽으로: 거리에 비례해 빠르고(감속), 한계와 바닥 빠르기 사이. dt ≥ 0 */
export function ease(v: number, goal: number, vmax: number, dt: number): number {
  const diff = goal - v;
  const ad = Math.abs(diff);
  if (ad < 1e-9) return goal;
  const sp = clamp(ad * 5, vmax * 0.12, vmax);
  return ad <= sp * dt ? goal : v + Math.sign(diff) * sp * dt;
}

export const sameDrive = (a: Drive, b: Drive): boolean => Math.abs(a.x - b.x) < 1e-7 && Math.abs(a.g - b.g) < 1e-7 && a.w === b.w;

/**
 * 목표 (x, g, w) 로 한 걸음. 실물의 차례를 지킨다: 판을 올리고 내리는 일은 늘 선반 밑(X0)에서 한다.
 * ① 돌림 방법이 다르면 옛 방법으로 판을 0 까지 내린다(선반 밑에서) → 방법을 바꾼다 ② 판을 목표 높이로 ③ 목표 자리로 달린다.
 * 돌려주는 값은 이번 걸음에 한 일.
 */
export function manStep(m: Drive, tgt: Drive, dt: number): ManAct {
  const dtt = Math.abs(dt);
  if (m.w !== tgt.w && m.g < 1e-7) m.w = tgt.w;
  const gGoal = m.w !== tgt.w ? 0 : tgt.g;
  if (Math.abs(m.g - gGoal) > 1e-7) {
    if (Math.abs(m.x - X0) > 1e-7) {
      m.x = ease(m.x, X0, MAN_VX, dtt);
      return 'drive';
    }
    const up = gGoal > m.g;
    m.g = ease(m.g, gGoal, MAN_VG, dtt);
    if (m.w !== tgt.w && m.g < 1e-7) m.w = tgt.w;
    return up ? 'raise' : 'lower';
  }
  if (Math.abs(m.x - tgt.x) > 1e-7) {
    m.x = ease(m.x, tgt.x, MAN_VX, dtt);
    return 'drive';
  }
  m.x = tgt.x;
  m.g = gGoal;
  return 'hold';
}

/** 정지 중에 조작하면 바로 이 자세 */
export const manFinal = (tgt: Drive): Drive => ({ x: tgt.x, g: tgt.g, w: tgt.w });

/** 조작 칸 「올림 높이」 0~100 % → φg */
export const gOfLift = (pct: number): number => (TAU * clamp(pct, 0, 100)) / 100;
