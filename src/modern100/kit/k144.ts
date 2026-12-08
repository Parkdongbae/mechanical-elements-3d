// 144 기울여 여는 창 — 식(three 없음). 설계표 docs/modern100-sheets/144.md
// 손잡이 h(°, 0 아래 잠금 · 90 옆 열기 · 180 위 기울이기), 옆 열림 ω(°), 기울임 τ(°), 막대 이동 s = .08·h/90.
export const DEG = Math.PI / 180;
export const PERIOD = 16;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** S(u) = u²(3 − 2u), u 는 0~1 로 자른다 */
export const S = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};

/** 옆 열기 최대 각, 기울임 최대 각 */
export const OMEGA_MAX = 35;
export const TAU_MAX = 10;
/** 막대가 손잡이 90° 마다 움직이는 거리 */
export const ROD_PER_90 = 0.08;

/** 옆 축(x, z), 가로 축(y, z), 모서리 경첩 점 */
export const AXIS_X = -0.9;
export const AXIS_Y = 0.605;
export const AXIS_Z = 0.045;

/** 손잡이 축 자리와 손잡이대 길이 */
export const HANDLE_X = 0.8;
export const HANDLE_Y = 1.75;
export const HANDLE_LEN = 0.28;

export const rodOf = (h: number): number => (ROD_PER_90 * h) / 90;

export type Phase = 'locked' | 'turnHandle' | 'opening' | 'closing' | 'tilting' | 'tiltClosing';

export interface Pose {
  h: number;
  omega: number;
  tau: number;
  /** 손잡이가 도는 쪽(+1 커짐 · −1 작아짐 · 0) */
  dh: number;
  /** 창이 열리는 쪽(+1 열림 · −1 닫힘 · 0) */
  dOpen: number;
  phase: Phase;
}

/** 자동 시간표(T = 16초) */
export function autoAt(t: number): Pose {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  if (c < 1) return { h: 0, omega: 0, tau: 0, dh: 0, dOpen: 0, phase: 'locked' };
  if (c < 2) return { h: 90 * S(c - 1), omega: 0, tau: 0, dh: 1, dOpen: 0, phase: 'turnHandle' };
  if (c < 4.5) return { h: 90, omega: OMEGA_MAX * S((c - 2) / 2.5), tau: 0, dh: 0, dOpen: 1, phase: 'opening' };
  if (c < 6.5) return { h: 90, omega: OMEGA_MAX * (1 - S((c - 4.5) / 2)), tau: 0, dh: 0, dOpen: -1, phase: 'closing' };
  if (c < 7.5) return { h: 90 + 90 * S(c - 6.5), omega: 0, tau: 0, dh: 1, dOpen: 0, phase: 'turnHandle' };
  if (c < 9.5) return { h: 180, omega: 0, tau: TAU_MAX * S((c - 7.5) / 2), dh: 0, dOpen: 1, phase: 'tilting' };
  if (c < 11.5) return { h: 180, omega: 0, tau: TAU_MAX * (1 - S((c - 9.5) / 2)), dh: 0, dOpen: -1, phase: 'tiltClosing' };
  if (c < 13) return { h: 180 * (1 - S((c - 11.5) / 1.5)), omega: 0, tau: 0, dh: -1, dOpen: 0, phase: 'turnHandle' };
  return { h: 0, omega: 0, tau: 0, dh: 0, dOpen: 0, phase: 'locked' };
}

/** 핀 상태(머리 r .02 기준, 설계표 검산 1) */
export const sideLocked = (s: number): boolean => s < 0.04;
export const bottomEngaged = (s: number): boolean => s > 0.12;
export const topEngaged = (s: number): boolean => s < 0.12;

// ───────────── 위 팔 ─────────────
export const STAY_F: [number, number, number] = [-0.9, 3.12, 0.045];
export const STAY_LEN = 0.6;
/** 창짝 위 면 높이(위 팔 미끄럼쇠가 닿는 높이) 와 가로 축에서의 거리 */
export const STAY_R = 3.12 - AXIS_Y; // 2.515

/** 기울임 τ(°) 에서 미끄럼쇠의 창짝 x */
export function sliderX(tau: number): number {
  const a = tau * DEG;
  const y = AXIS_Y + STAY_R * Math.cos(a);
  const z = AXIS_Z + STAY_R * Math.sin(a);
  const dy = y - STAY_F[1];
  const dz = z - STAY_F[2];
  return STAY_F[0] + Math.sqrt(Math.max(0, STAY_LEN * STAY_LEN - dy * dy - dz * dz));
}

/** 창짝 좌표의 점 → 세계(옆 열림 ω, 기울임 τ 를 함께 적용: turnG(−ω, y) · tiltG(τ, x)) */
export function sashToWorld(p: [number, number, number], omega: number, tau: number): [number, number, number] {
  // tiltG: 가로 축(y .605, z .045) 둘레로 +τ
  const a = tau * DEG;
  const ry = p[1] - AXIS_Y;
  const rz = p[2] - AXIS_Z;
  const y1 = ry * Math.cos(a) - rz * Math.sin(a);
  const z1 = ry * Math.sin(a) + rz * Math.cos(a);
  // turnG: 옆 축(x −.90, z .045) 둘레로 rotation.y = −ω
  const w = omega * DEG;
  const rx = p[0] - AXIS_X;
  const x2 = rx * Math.cos(w) - z1 * Math.sin(w);
  const z2 = rx * Math.sin(w) + z1 * Math.cos(w);
  return [AXIS_X + x2, AXIS_Y + y1, AXIS_Z + z2];
}

/** 손잡이 끝(창짝 좌표 x, y) */
export function handleTip(h: number): [number, number] {
  const a = h * DEG;
  return [HANDLE_X - HANDLE_LEN * Math.sin(a), HANDLE_Y - HANDLE_LEN * Math.cos(a)];
}

// ───────────── 조작 규칙 ─────────────
/** 손잡이가 정확히 이 자리일 때만 그 방식으로 열린다 */
export const isTurnPos = (h: number): boolean => Math.abs(h - 90) < 1e-3;
export const isTiltPos = (h: number): boolean => Math.abs(h - 180) < 1e-3;
/** 창이 열려 있음(손잡이를 돌리면 안 됨) */
export const OPEN_EPS = 1e-3;
export const isOpen = (omega: number, tau: number): boolean => omega > OPEN_EPS || tau > OPEN_EPS;

export interface ManState {
  h: number;
  omega: number;
  tau: number;
}

/** 손잡이 h 에서 여는 정도 open(0~100 %) 이 주는 목표 각 */
export function openTarget(h: number, open: number): { omega: number; tau: number } {
  if (isTurnPos(h)) return { omega: (OMEGA_MAX * open) / 100, tau: 0 };
  if (isTiltPos(h)) return { omega: 0, tau: (TAU_MAX * open) / 100 };
  return { omega: 0, tau: 0 };
}

/**
 * 정지 중 조작: 곧장 마지막 자세(손잡이 hReq, 그 손잡이에서 open 이 주는 각)를 낸다.
 * 재생 중이라면 「창 닫기 → 손잡이 돌리기 → 다시 열기」 차례를 거쳐 닿을 같은 자세다.
 */
export function settle(hReq: number, open: number): ManState {
  const t = openTarget(hReq, open);
  return { h: hReq, omega: t.omega, tau: t.tau };
}

/** 조작 중 지금 하는 일: 먼저 창을 닫음 · 손잡이를 돌림 · 엶 · 닫음 · 그대로 */
export type ManAct = 'closeFirst' | 'turn' | 'open' | 'close' | 'hold';

/** 한 값을 목표로 부드럽게(지수 접근 + 빠르기 한계). dt 는 |dt| */
export function approach(v: number, tgt: number, dt: number, k: number, rate: number): number {
  const d = tgt - v;
  if (Math.abs(d) < 1e-3) return tgt;
  const step = clamp(d * (1 - Math.exp(-k * dt)), -rate * dt, rate * dt);
  // 아주 가까우면 한계 빠르기로 마저 닿게 한다(끝없이 다가가기만 하지 않게)
  if (Math.abs(d) < rate * dt * 0.15) return tgt;
  return v + step;
}

export const H_RATE = 180; // 손잡이 °/초 한계
export const W_RATE = 60; // 옆 열림 °/초 한계
export const T_RATE = 15; // 기울임 °/초 한계

/**
 * 재생 중 조작: 지금 자세를 한 걸음 옮긴다. 열린 채로는 손잡이가 돌지 않으므로(실물의 잘못 조작 막는 장치)
 * 손잡이를 바꿔야 하면 ① 창을 먼저 닫고 ② 손잡이를 돌린 뒤 ③ 그 손잡이에서 open 이 주는 각까지 다시 연다.
 * tgtOverride 는 「자동으로 보기」로 돌아갈 때 자동 시간표의 각. dt 는 부호와 관계없이 |dt| 만큼 나아간다.
 */
export function stepMan(cur: ManState, hReq: number, open: number, dt: number, tgtOverride?: { omega: number; tau: number }): ManState & { act: ManAct } {
  const ad = Math.abs(dt);
  let { h, omega, tau } = cur;
  let act: ManAct = 'hold';
  if (Math.abs(hReq - h) > 1e-3) {
    if (!isOpen(omega, tau)) {
      h = approach(h, hReq, ad, 7, H_RATE);
      omega = 0;
      tau = 0;
      act = 'turn';
    } else {
      omega = approach(omega, 0, ad, 6, W_RATE);
      tau = approach(tau, 0, ad, 6, T_RATE);
      act = 'closeFirst';
    }
  } else {
    h = hReq;
    const t = tgtOverride ?? openTarget(h, open);
    const o0 = omega + tau;
    omega = approach(omega, t.omega, ad, 6, W_RATE);
    tau = approach(tau, t.tau, ad, 6, T_RATE);
    const o1 = omega + tau;
    act = o1 > o0 + 1e-6 ? 'open' : o1 < o0 - 1e-6 ? 'close' : 'hold';
  }
  return { h: clamp(h, 0, 180), omega: clamp(omega, 0, OMEGA_MAX), tau: clamp(tau, 0, TAU_MAX), act };
}

/** 지금 자세가 조작의 마지막 자세에 닿았는가 */
export function atTarget(cur: ManState, hReq: number, open: number): boolean {
  const t = settle(hReq, open);
  return Math.abs(cur.h - t.h) < 1e-3 && Math.abs(cur.omega - t.omega) < 1e-3 && Math.abs(cur.tau - t.tau) < 1e-3;
}
