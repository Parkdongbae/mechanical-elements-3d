// 186 유압 잭(병 모양 잭) — 식(three 없음). 설계표 docs/modern100-sheets/186.md
// 손잡이를 올리면 작은 피스톤이 기름 통의 기름을 빨아들이고(들어오는 밸브 열림),
// 누르면 그 기름이 큰 실린더 밑으로 밀려 들어가(나가는 밸브 열림) 큰 피스톤이 부피만큼 오른다.
// 릴리스 밸브를 열면 큰 실린더의 기름이 통으로 돌아가며 큰 피스톤이 내려온다.

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const smooth = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};

// ── 치수(모형 1 = 실물 약 10 cm) ──
export const R_RAM = 0.17; // 큰 실린더 안쪽 반지름
export const R_PUMP = 0.068; // 작은 실린더 안쪽 반지름
export const STROKE = 0.2; // 작은 피스톤 행정
export const RISE = (STROKE * R_PUMP * R_PUMP) / (R_RAM * R_RAM); // 한 번에 큰 피스톤이 오르는 높이(부피 보존) 0.032
export const N_PUMP = 8;
export const H_TOP = RISE * N_PUMP; // 0.256
export const AREA_RATIO = (R_RAM * R_RAM) / (R_PUMP * R_PUMP); // 6.25
export const R_RES_IN = 0.22; // 기름 통 안쪽(큰 실린더 바깥)
export const R_RES_OUT = 0.34;
export const RES_LEVEL = 1.2; // h = 0 일 때 기름 통 기름 높이
export const RES_DROP = (R_RAM * R_RAM) / (R_RES_OUT * R_RES_OUT - R_RES_IN * R_RES_IN); // 통 기름이 내려가는 비

// ── 손잡이 링크: 받침 핀 B(고정) — 짧은 연결판 — 손잡이 끝 핀 F, 작은 피스톤 핀 P ──
export const PUMP_X = 0.6;
export const PIN_B: [number, number] = [0.43, 0.68];
export const FP = 0.18; // F → P
export const LINK = 0.23; // B → F
export const pinY = (q: number): number => 0.81 + STROKE * q;

export interface Lever186 {
  P: [number, number];
  F: [number, number];
  /** 손잡이 각(rad, F → P 방향) */
  th: number;
}

/** q(0 = 다 누름, 1 = 다 올림) → 손잡이 자세. 원(P, FP)과 원(B, LINK)의 교점 */
export function lever(q: number): Lever186 {
  const P: [number, number] = [PUMP_X, pinY(q)];
  const dx = P[0] - PIN_B[0];
  const dy = P[1] - PIN_B[1];
  const d = Math.hypot(dx, dy);
  const a = (LINK * LINK - FP * FP + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, LINK * LINK - a * a));
  const mx = PIN_B[0] + (a * dx) / d;
  const my = PIN_B[1] + (a * dy) / d;
  // 왼쪽(−x) 교점을 고른다
  const F: [number, number] = [mx - (h * dy) / d, my + (h * dx) / d];
  return { P, F, th: Math.atan2(P[1] - F[1], P[0] - F[0]) };
}

// ── 자동 시연 ──
export const T_STROKE = 1.2;
export const T_PUMP = T_STROKE * N_PUMP; // 9.6
export const T_OPEN = 10.8; // 릴리스 밸브를 열기 시작
export const T_DOWN = 11.3; // 내려오기 시작
export const T_LOW = 13.8; // 다 내려옴
export const T_CLOSE = 14.3; // 밸브 닫힘
export const T = 15.6;

export interface Pose186 {
  q: number; // 작은 피스톤 높이(0~1)
  h: number; // 큰 피스톤 오른 높이
  open: number; // 릴리스 열림(0~1)
  inlet: number; // 들어오는 밸브 열림(0~1)
  outlet: number; // 나가는 밸브 열림(0~1)
  ret: number; // 돌아가는 흐름(0~1)
  /** 흐름 점의 누적 위상(들어옴·나감·돌아감) */
  cIn: number;
  cOut: number;
  cRet: number;
  phase: 'pump' | 'hold' | 'open' | 'down' | 'close' | 'rest';
}

export const mod = (a: number, n: number): number => ((a % n) + n) % n;

export function state186(t: number): Pose186 {
  const c = mod(t, T);
  if (c < T_PUMP) {
    const n = Math.floor(c / T_STROKE);
    const u = c / T_STROKE - n;
    const q = 0.5 - 0.5 * Math.cos(2 * Math.PI * u);
    const up = u < 0.5;
    const flow = Math.min(1, Math.abs(Math.sin(2 * Math.PI * u)) * 3);
    return {
      q,
      h: RISE * (n + (up ? 0 : 1 - q)),
      open: 0,
      inlet: up ? flow : 0,
      outlet: up ? 0 : flow,
      ret: 0,
      cIn: n + (up ? q : 1),
      cOut: n + (up ? 0 : 1 - q),
      cRet: 0,
      phase: 'pump'
    };
  }
  const base = { q: 0, inlet: 0, outlet: 0, cIn: N_PUMP, cOut: N_PUMP };
  const k = smooth((c - T_DOWN) / (T_LOW - T_DOWN));
  const open = c < T_OPEN ? 0 : c < T_DOWN ? smooth((c - T_OPEN) / (T_DOWN - T_OPEN)) : c < T_LOW ? 1 : 1 - smooth((c - T_LOW) / (T_CLOSE - T_LOW));
  const flowing = c > T_DOWN && c < T_LOW ? Math.min(1, ((c - T_DOWN) / 0.3), (T_LOW - c) / 0.3) : 0;
  const phase = c < T_OPEN ? 'hold' : c < T_DOWN ? 'open' : c < T_LOW ? 'down' : c < T_CLOSE ? 'close' : 'rest';
  return { ...base, h: H_TOP * (1 - k), open, ret: flowing, cRet: k, phase };
}

/** 자동 시연에서 내려오는 구간 중 높이가 h 인 시각 — 손 조작에서 자동으로 돌아갈 때 쓴다 */
export function timeOfDescent(h: number): number {
  const want = clamp(1 - h / H_TOP, 0, 1);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (smooth(m) < want) lo = m;
    else hi = m;
  }
  return T_DOWN + (T_LOW - T_DOWN) * lo;
}
