// 113 하드디스크의 읽기 팔 — 식(three 없음). 설계표 docs/modern100-sheets/113.md
// 좌표: 평면 x·z, 각 δ 는 +x 에서 +z 쪽으로 잰다(도 → 라디안은 DEG). 팔 그룹 rotation.y = −δ.
export const DEG = Math.PI / 180;
export type V2 = [number, number];

/** 원판 중심 */
export const C: V2 = [-0.6, 0];
/** 받침 축: 원판 중심에서 1.45, 25° */
export const CP = 1.45;
export const P: V2 = [C[0] + CP * Math.cos(25 * DEG), C[1] + CP * Math.sin(25 * DEG)];
/** 팔 길이(축 → 머리) */
export const LA = 1.2;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** 트랙 자리 tr(0 안쪽 ~ 100 바깥) → 머리의 원판 반지름 */
export const rOfTr = (tr: number): number => 0.45 + (0.65 * tr) / 100;
/** 머리 반지름 → 트랙 자리 */
export const trOfR = (r: number): number => ((r - 0.45) / 0.65) * 100;

/** 트랙 자리 → 팔의 각 δ(라디안) */
export function deltaOfTr(tr: number): number {
  const r = rOfTr(tr);
  const g = Math.acos(clamp((CP * CP + LA * LA - r * r) / (2 * CP * LA), -1, 1));
  return -155 * DEG - g;
}

/** 팔의 각 δ → 머리의 세계 자리 (x, z) */
export function headAt(delta: number): V2 {
  return [P[0] + LA * Math.cos(delta), P[1] + LA * Math.sin(delta)];
}

/** 팔의 각 δ → 머리의 원판 반지름 */
export function rOfDelta(delta: number): number {
  const h = headAt(delta);
  return Math.hypot(h[0] - C[0], h[1] - C[1]);
}

/** 찾는 시간 */
export const seekTime = (dTr: number): number => 0.2 + 0.6 * Math.sqrt(Math.abs(dTr) / 100);

/** 뱅뱅: 일정한 힘으로 가속(앞 절반), 일정한 힘으로 멈춤(뒤 절반). u 0~1 */
export function bang(u: number): number {
  return u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
}

/** 전류의 흐름이 쌓인 양: 전류를 시간에 걸쳐 더한 삼각 모양(앞 절반 +, 뒤 절반 −라 끝에서 0) */
export function tri(tau: number, ts: number): number {
  if (tau <= 0 || tau >= ts) return 0;
  return tau < ts / 2 ? tau : ts - tau;
}

/** 전류 점이 도는 빠르기(1초에 둘레의 이만큼) */
export const DOT_SPEED = 0.8;

export interface Seek {
  /** 팔의 각(라디안) */
  delta: number;
  /** 코일 전류(+1 은 δ 가 커지는 쪽 = 안쪽 트랙 쪽, 0 이면 없음) */
  i: number;
  /** 찾는 중인가(u < 1) */
  seeking: boolean;
  /** 지금 가속하는 중(출발)인가, 멈추는 중인가 — 찾는 중에만 뜻이 있다 */
  accel: boolean;
  /** 전류 점 무리가 쌓은 돈 양(둘레에 대한 비율, 부호 있음) — 시작 때를 0 으로 */
  dots: number;
}

/** da → db 를 시작한 뒤 tau 초의 상태 */
export function seekAt(da: number, db: number, tau: number, ts: number): Seek {
  const sgn = db >= da ? 1 : -1;
  if (tau >= ts || ts <= 0) return { delta: db, i: 0, seeking: false, accel: false, dots: 0 };
  const u = clamp(tau / ts, 0, 1);
  const acc = u < 0.5;
  return { delta: da + (db - da) * bang(u), i: sgn * (acc ? 1 : -1), seeking: true, accel: acc, dots: DOT_SPEED * sgn * tri(tau, ts) };
}

/** 자동 찾기 차례(2초마다) */
export const TARGETS = [20, 85, 40, 95, 10, 60] as const;
export const PERIOD = 12;

export interface Auto extends Seek {
  /** 지금(또는 마지막으로 정한) 목표 트랙 자리 */
  tgt: number;
  /** 2초마다 1씩 늘어나는 번호(되풀이 가로질러 이어짐) */
  id: number;
}

export function autoAt(t: number): Auto {
  const id = Math.floor(t / 2);
  const k = ((id % 6) + 6) % 6;
  const tgt = TARGETS[k]!;
  const prev = TARGETS[(k + 5) % 6]!;
  const ts = seekTime(tgt - prev);
  const s = seekAt(deltaOfTr(prev), deltaOfTr(tgt), t - 2 * id, ts);
  return { ...s, tgt, id };
}

// ───────────── 코일 (팔 로컬 x·z, 로컬 각 φ 는 +x 에서 +z 쪽) ─────────────
export const LEG_A = 154 * DEG;
export const LEG_B = 206 * DEG;
export const COIL_R_IN = 0.3;
export const COIL_R_OUT = 0.72;
export const COIL_HALF = 0.035;

/** 다리(중심선 각 phi)에서 옆으로 off 만큼(각이 커지는 쪽이 +) 비킨 직선 위, 원점에서 반지름 r 인 점 */
export function legPoint(phi: number, off: number, r: number): V2 {
  const s = Math.sqrt(Math.max(0, r * r - off * off));
  return [s * Math.cos(phi) - off * Math.sin(phi), s * Math.sin(phi) + off * Math.cos(phi)];
}

/** 호 위의 점들(반지름 r, 각 a0 → a1) */
export function arcPts(r: number, a0: number, a1: number, n: number): V2[] {
  const out: V2[] = [];
  for (let k = 0; k <= n; k++) {
    const a = a0 + ((a1 - a0) * k) / n;
    out.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return out;
}

const angOf = (p: V2): number => Math.atan2(p[1], p[0]);
const norm2pi = (a: number): number => (a < 0 ? a + 2 * Math.PI : a);

/** 코일 바깥 테두리 점열(감은 폭 .07 의 바깥 가장자리) */
export function coilOuter(): V2[] {
  const ro = COIL_R_OUT + COIL_HALF;
  const ri = COIL_R_IN - COIL_HALF;
  const a = legPoint(LEG_A, -COIL_HALF, ro);
  const b = legPoint(LEG_B, COIL_HALF, ro);
  const c = legPoint(LEG_B, COIL_HALF, ri);
  const d = legPoint(LEG_A, -COIL_HALF, ri);
  return [...arcPts(ro, norm2pi(angOf(a)), norm2pi(angOf(b)), 24), ...arcPts(ri, norm2pi(angOf(c)), norm2pi(angOf(d)), 12)];
}

/** 코일 안쪽 구멍 점열 */
export function coilHole(): V2[] {
  const ro = COIL_R_OUT - COIL_HALF;
  const ri = COIL_R_IN + COIL_HALF;
  const a = legPoint(LEG_A, COIL_HALF, ro);
  const b = legPoint(LEG_B, -COIL_HALF, ro);
  const c = legPoint(LEG_B, -COIL_HALF, ri);
  const d = legPoint(LEG_A, COIL_HALF, ri);
  return [...arcPts(ro, norm2pi(angOf(a)), norm2pi(angOf(b)), 24), ...arcPts(ri, norm2pi(angOf(c)), norm2pi(angOf(d)), 12)];
}

// ───────────── 전류 점이 따라가는 닫힌 길(코일 중심선) ─────────────
const DPHI = LEG_B - LEG_A;
const LEG_LEN = COIL_R_OUT - COIL_R_IN;
const ARC_OUT = COIL_R_OUT * DPHI;
const ARC_IN = COIL_R_IN * DPHI;
export const LOOP_LEN = 2 * LEG_LEN + ARC_OUT + ARC_IN;

/** 길 위 s(0 ≤ s < LOOP_LEN) 의 점. 순서: 다리 154° 바깥으로 → 바깥 호 → 다리 206° 안쪽으로 → 안쪽 호 */
export function loopPoint(s: number): V2 {
  let q = ((s % LOOP_LEN) + LOOP_LEN) % LOOP_LEN;
  if (q < LEG_LEN) {
    const r = COIL_R_IN + q;
    return [r * Math.cos(LEG_A), r * Math.sin(LEG_A)];
  }
  q -= LEG_LEN;
  if (q < ARC_OUT) {
    const a = LEG_A + q / COIL_R_OUT;
    return [COIL_R_OUT * Math.cos(a), COIL_R_OUT * Math.sin(a)];
  }
  q -= ARC_OUT;
  if (q < LEG_LEN) {
    const r = COIL_R_OUT - q;
    return [r * Math.cos(LEG_B), r * Math.sin(LEG_B)];
  }
  q -= LEG_LEN;
  const a = LEG_B - q / COIL_R_IN;
  return [COIL_R_IN * Math.cos(a), COIL_R_IN * Math.sin(a)];
}

// ───────────── 자석 ─────────────
/** 두 극의 경계 방향(세계 각): 가운데 자세(tr 50)에서 코일의 두 다리 사이 가운데 */
export const BETA = deltaOfTr(50) + Math.PI;
/** 자석 한 쪽의 각 폭 */
export const MAG_HALF = 52 * DEG;
/** 기둥 */
export const POST_ANG = 58 * DEG;
export const POST_R = 0.51;
