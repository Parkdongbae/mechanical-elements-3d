// 194 주사기 밀대 펌프 — 식(three 없음). 설계표 docs/modern100-sheets/194.md 「업그레이드 결과」.
// 쓰는 순서 한 바퀴: 천천히 밀어 넣기 → 다 넣음(알림) → 단추로 앞나사를 떼고 밀개를 손으로 되돌림
// → 죔쇠를 열고 주사기·약병을 새것으로 → 죔쇠를 닫고 앞나사를 물림 → 시작 단추.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const smooth = (x: number): number => {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};
/** a~b 초 사이에 0→1 */
const ramp = (u: number, a: number, b: number): number => smooth((u - a) / (b - a));

export const T = 16; //            한 바퀴(초)
export const PUSH_END = 8; //      밀어 넣기 끝
export const STROKE = 0.38; //     밀대가 움직이는 거리
export const PITCH = 0.038; //     나사산 한 칸(한 바퀴에 앞나사가 가는 거리) — 실물보다 크게
export const TURNS = STROKE / PITCH; // 10바퀴
export const F_FULL = -0.47; //    가득 찼을 때 밀대 누름판 x
export const GEAR_RATIO = 3; //    모터 톱니 12 : 나사 톱니 36
export const DOSE_ML = 50;
export const DROPS = 10;
export const NUT_DROP = 0.03; //   단추를 누르면 반쪽 앞나사가 내려가는 거리
export const LIFT = 1.3; //        새것으로 바꿀 때 화면 밖으로 드는 높이

export type Phase194 = '밀어 넣는 중' | '대기' | '밀개를 되돌리는 중' | '주사기를 바꾸는 중' | '닫힘';

export interface Pose194 {
  u: number;
  /** 지금 주사기의 밀대가 들어간 정도(0 가득 ~ 1 다 넣음) */
  s: number;
  /** 나사가 돈 각(도) */
  thDeg: number;
  /** 밀대 누름판 x */
  flange: number;
  /** 밀개(와 앞나사 틀) x */
  pusher: number;
  /** 단추 누름 = 앞나사 떼기·집게 벌림 0~1 */
  release: number;
  /** 죔쇠 열림 0~1 */
  clampOpen: number;
  /** 주사기를 왼쪽으로 뺀 거리와 든 높이 */
  syrSlide: number;
  syrUp: number;
  /** 약병을 앞으로 뺀 거리와 든 높이 */
  vialOut: number;
  vialUp: number;
  /** 약병에 받은 양 0~1 */
  fill: number;
  /** 시작 단추 누름 0~1 */
  start: number;
  drops: number;
  phase: Phase194;
}

export function wrap(u: number): number {
  return ((u % T) + T) % T;
}

/** 한 바퀴 안의 시각 u(초) → 자세 */
export function state194(time: number): Pose194 {
  const u = wrap(time);
  const swapped = u >= 12.6;
  const push = clamp(u / PUSH_END, 0, 1);
  const s = swapped ? 0 : push;
  const flange = F_FULL + STROKE * s;
  const back = ramp(u, 9.8, 10.8);
  // 주사기 끝을 관에서 뽑을 때 왼쪽으로 0.01 움직이므로, 밀개는 0.012 더 물러나 있다가 앞나사를 물리기 전에 돌아온다
  const extra = 0.012 * ramp(u, 10.5, 10.8) * (1 - ramp(u, 13.8, 14.0));
  const pusher = u < 9.8 ? F_FULL + STROKE * push : F_FULL + STROKE * (1 - back) - extra;
  const release = ramp(u, 9.1, 9.6) * (1 - ramp(u, 14.0, 14.4));
  const clampOpen = ramp(u, 10.8, 11.4) * (1 - ramp(u, 13.8, 14.4));
  const syrSlide = 0.01 * ramp(u, 11.4, 11.55) * (1 - ramp(u, 13.65, 13.8));
  const syrUp = LIFT * ramp(u, 11.55, 12.6) * (1 - ramp(u, 12.6, 13.65));
  const vialOut = 0.26 * ramp(u, 11.4, 11.9) * (1 - ramp(u, 13.3, 13.8));
  const vialUp = LIFT * ramp(u, 11.9, 12.6) * (1 - ramp(u, 12.6, 13.3));
  // 나사는 밀어 넣는 동안만 돈다(되돌릴 때는 앞나사가 떨어져 있어 나사는 서 있다). 10바퀴라 처음 모습과 같다.
  const thDeg = 360 * TURNS * push;
  const start = ramp(u, 14.7, 14.95) * (1 - ramp(u, 15.2, 15.45));
  const phase: Phase194 =
    u < PUSH_END ? '밀어 넣는 중' : u < 9.1 ? '대기' : u < 10.8 ? '밀개를 되돌리는 중' : u < 13.8 ? '주사기를 바꾸는 중' : '닫힘';
  return {
    u,
    s,
    thDeg,
    flange,
    pusher,
    release,
    clampOpen,
    syrSlide,
    syrUp,
    vialOut,
    vialUp,
    fill: s,
    start,
    drops: Math.floor(s * DROPS + 1e-6),
    phase
  };
}

/** dt 초 뒤의 시각. 조작 「회전」(rate 배, 0 = 모터 정지)은 모터가 도는 구간에만 걸린다. 손으로 하는 일은 늘 같은 빠르기 */
export function advance(u: number, dt: number, rate: number): number {
  let cur = wrap(u);
  let left = Math.max(0, dt % (T * 64));
  for (let i = 0; i < 400 && left > 1e-9; i++) {
    const pushing = cur < PUSH_END;
    const r = pushing ? rate : 1;
    if (r <= 0) break;
    const end = pushing ? PUSH_END : T;
    const need = (end - cur) / r;
    if (left < need) {
      cur += left * r;
      left = 0;
    } else {
      cur = wrap(end);
      left -= need;
    }
  }
  return cur;
}
