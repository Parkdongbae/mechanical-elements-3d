// 120 창문 올림 장치 — 시각만의 닫힌 식(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/120.md.
// 올림 정도 h(0 내림 ~ 1 올림). 자동: c = t mod 10. 조작: h 에 sw·V·dt 를 더한다(update 가 맡는다).
// 유리가 오른 높이 0.88h = 줄이 통에 감긴 길이 = 통 반지름 0.12 × 통이 돈 각. 웜은 통(휠)의 12배 돈다.
export const T = 10;
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
/** 한 번 움직이는 시간과 가속 시간 */
export const D = 3.5;
export const ACC = 0.3;
/** 가운데 구간의 빠르기(h/초) */
export const V = 1 / (D - ACC);
/** 줄 자리 반지름(통·도르래) */
export const R_ROPE = 0.12;
/** 유리가 오르는 거리(검증에서 0.93 → 0.88: 도르래를 허리 띠 아래로 내리면서 받침이 도르래에 닿지 않게) */
export const TRAVEL = 0.88;
/** 웜 한 줄 나사: 웜 12바퀴에 휠 1바퀴 */
export const RATIO = 12;
/** 통의 중심 */
export const DRUM: readonly [number, number] = [0.12, 0.58];
/** 위 도르래의 중심(검증에서 2.03 → 1.97: 테 위 끝 2.11 이 허리 띠 2.14 아래로 들어가 문 위로 솟지 않게) */
export const PULLEY: readonly [number, number] = [0.12, 1.97];

export const mod = (a: number, b: number): number => a - b * Math.floor(a / b);
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const frac = (x: number): number => x - Math.floor(x);

/** 한 번 움직임의 거리(0~1): 가속 → 일정 → 감속. 시작과 끝의 빠르기 0 */
export function move(s: number): number {
  if (s <= 0) return 0;
  if (s < ACC) return (V * s * s) / (2 * ACC);
  if (s <= D - ACC) return V * (s - ACC / 2);
  if (s < D) return 1 - (V * (D - s) * (D - s)) / (2 * ACC);
  return 1;
}

/** move 의 미분(빠르기, h/초) */
export function moveV(s: number): number {
  if (s <= 0) return 0;
  if (s < ACC) return (V * s) / ACC;
  if (s <= D - ACC) return V;
  if (s < D) return (V * (D - s)) / ACC;
  return 0;
}

/** move(s) = m 인 s(0~D). move 는 늘기만 하므로 이분법 */
export function invMove(m: number): number {
  if (m <= 0) return 0;
  if (m >= 1) return D;
  let lo = 0;
  let hi = D;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (move(mid) < m) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** 자동: 올림 정도 h */
export function hAuto(t: number): number {
  const c = mod(t, T);
  if (c < 1) return 0;
  if (c < 4.5) return move(c - 1);
  if (c < 5.5) return 1;
  if (c < 9) return 1 - move(c - 5.5);
  return 0;
}

/** 자동: 스위치 +1(올림, 1~4.5) / −1(내림, 5.5~9) / 0 */
export function swAuto(t: number): number {
  const c = mod(t, T);
  if (c >= 1 && c < 4.5) return 1;
  if (c >= 5.5 && c < 9) return -1;
  return 0;
}

/** 자동: 빠르기 dh/dt */
export function vAuto(t: number): number {
  const c = mod(t, T);
  if (c >= 1 && c < 4.5) return moveV(c - 1);
  if (c >= 5.5 && c < 9) return -moveV(c - 5.5);
  return 0;
}

/** 조작: 지금 h 에서 sw(−1 · 0 · 1)로 dt 만큼 움직인 h. 끝에 닿으면 멈춘다 */
export function stepManual(h: number, sw: number, dt: number): number {
  return clamp(h + sw * V * dt, 0, 1);
}

/** 조작의 빠르기(끝에 닿아 있으면 sw 가 남아도 0) */
export function vManual(h: number, sw: number): number {
  if (sw > 0 && h >= 1) return 0;
  if (sw < 0 && h <= 0) return 0;
  return sw * V;
}

/**
 * 「자동으로 보기」로 돌아갈 때, 지금 h 와 같은 자세인 자동 시각 c(0~10).
 * dir > 0 이면 오르는 구간, dir < 0 이면 내리는 구간에서 찾는다(마지막으로 움직인 쪽을 이어 간다)
 */
export function autoTimeFor(h: number, dir: number): number {
  if (h <= 0) return 0;
  if (h >= 1) return 5.0;
  return dir >= 0 ? 1 + invMove(h) : 5.5 + invMove(1 - h);
}

// ── 줄·통·웜의 각 ──
/** 유리 아래 끝 */
export const ygbOf = (h: number): number => 0.82 + TRAVEL * h;
/** 통(과 웜 휠)의 각: 올릴 때 앞에서 보아 시계 방향 */
export const thetaD = (h: number): number => (-TRAVEL * h) / R_ROPE;
/** 웜(모터 축)의 각 */
export const psiOf = (h: number): number => -RATIO * thetaD(h);
/** 통이 맨 아래부터 돈 각(도) */
export const drumDeg = (h: number): number => (TRAVEL * h * 180) / (Math.PI * R_ROPE);

// ── 줄 ──
/** 줄 A 의 곧은 부분 길이(받침 아래 끝 ~ 통의 왼쪽 접점) */
export const lenA = (ygb: number): number => ygb - 0.04 - DRUM[1];
/** 줄 B 의 왼쪽 곧은 부분(받침 위 끝 ~ 도르래의 왼쪽 접점) */
export const lenBL = (ygb: number): number => PULLEY[1] - (ygb + 0.1);
export const ARC = Math.PI * R_ROPE;
/** 줄 B 의 오른쪽 곧은 부분(도르래 오른쪽 접점 ~ 통의 오른쪽 접점) */
export const LEN_BR = PULLEY[1] - DRUM[1];
/** 줄 B 길의 전체 길이 */
export const lenB = (ygb: number): number => lenBL(ygb) + ARC + LEN_BR;

/** 줄 위의 점이 통 접점에 이만큼 가까워지면 숨긴다 */
export const BEAD_END = 0.07;

/** 줄 B 의 길을 받침 위 끝에서 s 만큼 간 자리(x, y). 길 끝(통 접점 .07 전)을 넘으면 false */
export function ropeBPoint(ygb: number, s: number, out: [number, number]): boolean {
  const l1 = lenBL(ygb);
  if (s < l1) {
    out[0] = 0;
    out[1] = ygb + 0.1 + s;
    return true;
  }
  const s2 = s - l1;
  if (s2 < ARC) {
    const phi = s2 / R_ROPE;
    out[0] = PULLEY[0] + R_ROPE * Math.cos(Math.PI - phi);
    out[1] = PULLEY[1] + R_ROPE * Math.sin(Math.PI - phi);
    return true;
  }
  const s3 = s2 - ARC;
  // 통에 닿기 .07 전에서 끝낸다(통에 감기는 자리 위의 점이 감긴 줄과 겹치지 않게. 그 자리는 웜 휠 뒤에 가려 있다)
  if (s3 < LEN_BR - BEAD_END) {
    out[0] = PULLEY[0] + R_ROPE;
    out[1] = PULLEY[1] - s3;
    return true;
  }
  return false;
}

// ── 전선 ──
export const WIRE: readonly (readonly [number, number, number])[] = [
  [1.5, 1.13, 0.16],
  [1.5, 1.13, 0.06],
  [1.5, 0.33, 0.06],
  [1.0, 0.33, 0.06]
];
export const WIRE_LEN = 0.1 + 0.8 + 0.5;
export const WIRE_DOTS = 12;
/** 전선 위 s(0~WIRE_LEN)의 자리 */
export function wirePoint(s: number, out: [number, number, number]): void {
  let r = clamp(s, 0, WIRE_LEN);
  for (let i = 1; i < WIRE.length; i++) {
    const a = WIRE[i - 1]!;
    const b = WIRE[i]!;
    const l = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) + Math.abs(b[2] - a[2]);
    if (r <= l + 1e-9 || i === WIRE.length - 1) {
      const f = l > 0 ? r / l : 0;
      out[0] = a[0] + (b[0] - a[0]) * f;
      out[1] = a[1] + (b[1] - a[1]) * f;
      out[2] = a[2] + (b[2] - a[2]) * f;
      return;
    }
    r -= l;
  }
}
/** 전선의 흐름 점 j 의 위상(올릴 때 스위치 → 모터, 멈추면 선다) */
export const flowPhase = (j: number, h: number): number => frac(j / WIRE_DOTS + 3.0 * h);

// ── 스위치 ──
/** 단추의 기울기(도): sw = +1 이면 앞쪽이 15° 들림 */
export const TILT = 15 * DEG;
export const tiltOf = (sw: number): number => TILT * clamp(sw, -1, 1);
