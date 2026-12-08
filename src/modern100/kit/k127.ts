// 127 자기 부상 열차 — 식(three 없음). 설계표 docs/modern100-sheets/127.md
// 좌표: x = 궤도 방향, y = 위, z = 앞(카메라 쪽). 차 그룹 position = (Xv, dy, 0).
// 검증(2026-12-08)에서 바꿈: ① 차가 양 끝에 1.6초 서서 사람이 타고 내린 뒤 달린다(달리는 중에 타지 않게)
// ② 틈은 되먹임 식을 실제로 풀어 얻는다 — 사람이 타면 무게가 당기는 힘보다 커져 차가 내려가고(틈이 커짐),
//    조절기가 전류를 늘려 당기는 힘이 무게보다 커지면 다시 올라온다(뉴턴 법칙과 같은 차례).
export const PERIOD = 10;
/** 끝에 서 있는 시간(사람이 타고 내림) · 달리는 시간 */
export const DWELL = 1.6;
export const TRAVEL = 3.4;
/** 극 간격 */
export const TAU_P = 0.3;
export const XAMP = 0.75;
/** 달릴 때 자리 = −XAMP + 2·XAMP·Q(s), Q = 6s⁵ − 15s⁴ + 10s³ (양 끝에서 빠르기·가속 0) */
export const V_MAX = (2 * XAMP * 1.875) / TRAVEL;
export const A_MAX = (2 * XAMP * (10 / Math.sqrt(3))) / (TRAVEL * TRAVEL);
/** 정해진 틈 */
export const G0 = 0.06;
export const DELTA_K = 0.075;
/** 사람이 타고 내리는 데 걸리는 시간 */
export const W_RAMP = 0.8;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** 매끄러운 0→1 */
export const smooth = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};
export const mod = (a: number, n: number): number => ((a % n) + n) % n;

const Q = (s: number): number => {
  const u = clamp(s, 0, 1);
  return u * u * u * (u * (6 * u - 15) + 10);
};
const Q1 = (s: number): number => (s <= 0 || s >= 1 ? 0 : 30 * s * s * (1 - s) * (1 - s));
const Q2 = (s: number): number => (s <= 0 || s >= 1 ? 0 : 60 * s * (1 - s) * (1 - 2 * s));

/** 이 자리(주기 안 시각 c)가 달리는 구간인가 */
export function isTravel(c: number): boolean {
  const m = mod(c, PERIOD);
  return (m >= DWELL && m < 5) || m >= 5 + DWELL;
}

/** 차의 자리 x, dx/dc(u), d²x/dc²(a) — c 는 차의 시계(자동이면 시각과 같다) */
export function motion(c: number): { x: number; u: number; a: number } {
  const m = mod(c, PERIOD);
  if (m < DWELL) return { x: -XAMP, u: 0, a: 0 };
  if (m < 5) {
    const s = (m - DWELL) / TRAVEL;
    return { x: -XAMP + 2 * XAMP * Q(s), u: (2 * XAMP * Q1(s)) / TRAVEL, a: (2 * XAMP * Q2(s)) / (TRAVEL * TRAVEL) };
  }
  if (m < 5 + DWELL) return { x: XAMP, u: 0, a: 0 };
  const s = (m - 5 - DWELL) / TRAVEL;
  return { x: XAMP - 2 * XAMP * Q(s), u: (-2 * XAMP * Q1(s)) / TRAVEL, a: (-2 * XAMP * Q2(s)) / (TRAVEL * TRAVEL) };
}

/**
 * 차의 시계를 d 만큼 옮긴다. 서 있는 구간은 제 빠르기(1), 달리는 구간은 빠르기 비율 sc 로.
 * d < 0(되감기)도 같은 규칙. sc = 0 이면 달리는 구간에서 멈춰 떠 있다.
 */
export function advance(c: number, d: number, sc: number): number {
  if (sc >= 1 - 1e-9) return mod(c + d, PERIOD);
  let m = mod(c, PERIOD);
  let left = Math.abs(d);
  const dir = d < 0 ? -1 : 1;
  const bounds = [0, DWELL, 5, 5 + DWELL, PERIOD];
  for (let it = 0; it < 64 && left > 1e-12; it++) {
    if (dir < 0 && m <= 1e-12) m = PERIOD;
    if (dir > 0 && m >= PERIOD - 1e-12) m = 0;
    // 가는 쪽 바로 앞의 구간으로 빠르기를 정한다
    const rate = isTravel(m + dir * 1e-9) ? sc : 1;
    if (rate <= 1e-9) break;
    let edge = dir > 0 ? PERIOD : 0;
    if (dir > 0) {
      for (const b of bounds) if (b > m + 1e-12) { edge = b; break; }
    } else {
      for (let i = bounds.length - 1; i >= 0; i--) if (bounds[i]! < m - 1e-12) { edge = bounds[i]!; break; }
    }
    const need = Math.abs(edge - m) / rate;
    if (need >= left) {
      m += dir * left * rate;
      left = 0;
    } else {
      m = edge;
      left -= need;
    }
  }
  return mod(m, PERIOD);
}

/** 탄 사람 무게(%) — 자동: 왼쪽 끝에 서면 타고, 오른쪽 끝에 서면 내린다 */
export function weightAuto(c: number): number {
  const m = mod(c, PERIOD);
  return m < 5 ? 20 + 60 * smooth(m / W_RAMP) : 80 - 60 * smooth((m - 5) / W_RAMP);
}

/** 질량 비(빈 차 = 1) */
export const massOf = (W: number): number => 1 + (0.4 * W) / 100;
/** 정해진 전류(%) — 틈이 맞고 멈춰 있을 때 무게를 꼭 받치는 전류 */
export const issOf = (W: number): number => 100 * Math.sqrt(massOf(W) / massOf(50));

// ───────────── 틈 되먹임 ─────────────
// 틈의 어긋남 x(커지면 +): x'' = LG·(1 − F/무게), F/무게 = (I/Iss(W))²·(G0/(G0 + x))²
// 조절기: I = Ib·(1 + (KP·x + KD·x')/G0) — 틈이 커지거나 커지는 중이면 전류를 늘린다
//         Ib' = Ib·KI·x/G0 — 틈이 남아 있으면 바탕 전류를 천천히 옮겨 새 무게에 맞춘다
export const LG = 3;
export const KP = 1.5;
export const KD = 0.08;
export const KI = 1.5;
export interface Lev {
  x: number;
  xd: number;
  ib: number;
}
export const levSteady = (W: number): Lev => ({ x: 0, xd: 0, ib: issOf(W) });
/** 전류(%)와 당기는 힘 ÷ 무게 */
export function levOut(s: Lev, W: number): { I: number; fm: number } {
  const I = Math.max(0, s.ib * (1 + (KP * s.x + KD * s.xd) / G0));
  const q = (I / issOf(W)) * (G0 / (G0 + s.x));
  return { I, fm: q * q };
}
/** 되먹임을 dt 만큼 앞으로 푼다(dt ≥ 0). 무게 W 는 이 동안 고정 */
export function levStep(s: Lev, W: number, dt: number): void {
  let left = Math.min(dt, 1);
  while (left > 1e-12) {
    const h = Math.min(0.001, left);
    const { fm } = levOut(s, W);
    s.xd += LG * (1 - fm) * h;
    s.x += s.xd * h;
    s.ib += s.ib * KI * (s.x / G0) * h;
    left -= h;
  }
}
// 자동(시각만의 식): 한 주기를 미리 풀어 표로 둔다(같은 식이라 어느 시각으로 건너뛰어도 같은 값)
const TAB_DT = 0.005;
const TAB_N = Math.round(PERIOD / TAB_DT);
const TX = new Float64Array(TAB_N + 1);
const TXD = new Float64Array(TAB_N + 1);
const TIB = new Float64Array(TAB_N + 1);
{
  const s = levSteady(20);
  const h = 0.0005;
  const per = Math.round(TAB_DT / h);
  for (let cyc = 0; cyc < 4; cyc++) {
    for (let i = 0; i < TAB_N; i++) {
      if (cyc === 3) {
        TX[i] = s.x;
        TXD[i] = s.xd;
        TIB[i] = s.ib;
      }
      for (let k = 0; k < per; k++) {
        const W = weightAuto((i * per + k) * h);
        const { fm } = levOut(s, W);
        s.xd += LG * (1 - fm) * h;
        s.x += s.xd * h;
        s.ib += s.ib * KI * (s.x / G0) * h;
      }
    }
  }
  TX[TAB_N] = TX[0]!;
  TXD[TAB_N] = TXD[0]!;
  TIB[TAB_N] = TIB[0]!;
}
/** 자동일 때의 되먹임 상태(새 객체를 만들지 않고 out 에 쓴다) */
export function levAuto(c: number, out: Lev): Lev {
  const p = mod(c, PERIOD) / TAB_DT;
  const i = Math.min(TAB_N - 1, Math.floor(p));
  const f = p - i;
  out.x = TX[i]! + (TX[i + 1]! - TX[i]!) * f;
  out.xd = TXD[i]! + (TXD[i + 1]! - TXD[i]!) * f;
  out.ib = TIB[i]! + (TIB[i + 1]! - TIB[i]!) * f;
  return out;
}

// ───────────── 미는 쪽: 움직이는 자기장 ─────────────
/**
 * 궤도 자기장이 차 극보다 앞서는 양(sc = 빠르기 비율 0~1).
 * 미는 힘 ∝ 앞섬: 가속하는 힘(0.8) + 공기 저항을 이기는 힘(0.2). 실제 가속·저항이 sc² 에 비례하므로 sc² 를 곱한다.
 */
export function deltaOf(c: number, sc: number): number {
  const m = motion(c);
  const u = m.u / V_MAX;
  return DELTA_K * sc * sc * ((0.8 * m.a) / A_MAX + 0.2 * u * Math.abs(u));
}
export const DELTA_MAX = 0.0634;
/** 자기장 무늬 기준점 */
export const xfOf = (c: number, sc: number): number => motion(c).x + TAU_P + deltaOf(c, sc);
/** 궤도 코일 조각(가운데 x)의 자기장 세기, +N −S */
export const fieldAt = (x: number, xf: number): number => Math.cos((Math.PI * (x - xf)) / TAU_P);
/** 차 빠르기(1 = 최고) 부호 있음 */
export const speedRatio = (c: number, sc: number): number => (sc * motion(c).u) / V_MAX;
/** 자기장 무늬가 옮겨 가는 빠르기(+x 쪽이 +) — 달리는 구간에서 차의 시계가 sc 빠르기로 가므로 sc 를 곱한다 */
export function fieldVel(c: number, sc: number): number {
  if (!isTravel(c)) return 0;
  const e = 1e-3;
  return (sc * (xfOf(c + e, sc) - xfOf(c - e, sc))) / (2 * e);
}

/** 궤도 코일 */
export const NCOIL = 84;
export const coilX = (i: number): number => -2.075 + 0.05 * i;
