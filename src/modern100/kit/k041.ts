// 041 원심 클러치 — 식(three 없음, node 로 그대로 검산). 설계표 docs/modern100-sheets/041.md
// 주기 16 초, 모든 값은 시각 t 만의 닫힌 식이다. 앞(+z)에서 보면 엔진 쪽 판과 바깥 통은 모두 반시계 방향이다.
// 계산에서만 거울 좌표(핀이 +x 쪽, 조각이 +φ 쪽)를 쓰고, 모델은 위쪽 핀 조각의 실제 좌표 (x, y) = (Y', X') 로 옮겨 쓴다.
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export const PERIOD = 16;
/** 빠르기 1 일 때 초당 바퀴 수 */
export const F_REV = 5 / 10.4;

// ───────────── 조각·용수철 기하(거울 좌표, 원점 O) ─────────────
export const PIN_R = 0.92;
export const PSI_C = 8 * DEG;
const GR = 0.9932099;
const GPHI = 55.75 * DEG;
export const E_R = 0.88;
export const K_R = 0.34;
export const L0 = 0.25;
export const MU = 0.3;
const AN = 0.7625511;
const AF = 0.8184784;
export const LINING_OUT = 1.2;
export const DRUM_IN = 1.2;

const GX = GR * Math.cos(GPHI);
const GY = GR * Math.sin(GPHI);

/** 조각이 ψ 만큼 벌어졌을 때 귀 E' (거울 좌표) */
function eMirX(psi: number): number {
  const d = PSI_C - psi;
  return PIN_R + -PIN_R * Math.cos(d) - E_R * Math.sin(d);
}
function eMirY(psi: number): number {
  const d = PSI_C - psi;
  return -PIN_R * Math.sin(d) + E_R * Math.cos(d);
}
function gMirY(psi: number): number {
  const d = PSI_C - psi;
  return (GX - PIN_R) * Math.sin(d) + GY * Math.cos(d);
}
/** 용수철 길이 l = |E' − K| */
export function springLen(psi: number): number {
  return Math.hypot(eMirX(psi), eMirY(psi) - K_R);
}
/** 무게 중심의 도는 효과 J = |cross(G' − P, G')| (= P·G'y) */
export function jOf(psi: number): number {
  return Math.abs(PIN_R * gMirY(psi));
}
/** 용수철이 핀에 주는 회전 효과 Ms */
export function msOf(psi: number): number {
  const ex = eMirX(psi);
  const ey = eMirY(psi);
  const l = Math.hypot(ex, ey - K_R);
  const ux = -ex / l;
  const uy = (K_R - ey) / l;
  const cr = (ex - PIN_R) * uy - ey * ux;
  return Math.abs(cr) * (l - L0);
}
export const J_C = jOf(PSI_C);
export const MS_C = msOf(PSI_C);
export const KS = (0.25 * J_C) / MS_C;
/** 열려 있지만 닿기 전의 평형 빠르기 Ωe(ψ) */
export const omegaE = (psi: number): number => Math.sqrt((KS * msOf(psi)) / jOf(psi));
export const OM_MOVE = omegaE(0);
export const OM_TOUCH = 0.5;
export const L_MIN = springLen(0);
export const L_MAX = springLen(PSI_C);

/** 판의 빠르기 Ω 에 맞는 벌어짐 ψ(0 ~ ψc). 이분법 40 번 */
export function psiOf(om: number): number {
  if (om <= OM_MOVE) return 0;
  if (om >= OM_TOUCH) return PSI_C;
  let lo = 0;
  let hi = PSI_C;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (omegaE(mid) < om) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** 위쪽 핀 조각의 실제 좌표(O 기준)로 옮긴 귀 E'. out = [x, y] */
export function earReal(psi: number, out: [number, number]): [number, number] {
  out[0] = eMirY(psi);
  out[1] = eMirX(psi);
  return out;
}
/** 위쪽 핀 조각의 실제 좌표로 옮긴 판의 기둥 K' = (0.34, 0) */
export const K_REAL: readonly [number, number] = [K_R, 0];
/** 위쪽 핀 조각의 핀 자리(실제 좌표) */
export const PIN_REAL: readonly [number, number] = [0, PIN_R];

// ───────────── 마찰의 힘 ─────────────
export const MU_AN_AF = AN + MU * AF;
/** 최대(Ω = 1) 마찰 F — 마찰의 크기를 1 로 바꾸는 기준 */
export const F_MAX = (MU * J_C * 0.75) / MU_AN_AF;
export const TAU_L = 0.32;
const S = 0.14;
const G3 = (w: number): number => (w * w * w / 3 - 0.25 * w) / 0.75;
/** 닿은 뒤 미끄러질 때 마찰의 크기(최대를 1 로 본 값) */
export const tauOf = (om: number): number => Math.max(0, (om * om - 0.25) / 0.75);

// ───────────── 엔진 쪽 판의 빠르기 Ω(p) ─────────────
export function omegaIn(p: number): number {
  if (p < 1) return 0.3;
  if (p < 6) return 0.3 + S * (p - 1);
  if (p < 9) return 1;
  if (p < 14) return 1 - S * (p - 9);
  return 0.3;
}
export const P_CONTACT = 1 + 0.2 / S; // Ω = 0.5
export const T1 = 1 + 0.4 / S; // Ω = 0.7: 통이 돌기 시작

// ───────────── 통의 빠르기 ω(p) — 통의 관성 I 는 통이 한 주기에 정확히 3바퀴 돌도록 정한다 ─────────────
interface DrumLaw {
  I: number;
  W6: number;
  TJ: number;
  WR: number;
  TR: number;
  TO: number;
  WO: number;
  TE: number;
  w: (p: number) => number;
}
function lawOf(I: number): DrumLaw {
  const W6 = ((G3(1) - G3(0.7)) / S - TAU_L * (6 - T1)) / I;
  const TJ = 6 + ((1 - W6) * I) / (1 - TAU_L);
  const WR = Math.sqrt(0.25 + 0.75 * (TAU_L - I * S));
  const TR = 9 + (1 - WR) / S;
  const TO = 9 + 0.5 / S;
  const mid = (p: number): number => WR + ((G3(WR) - G3(omegaIn(p))) / S - TAU_L * (p - TR)) / I;
  const WO = mid(TO);
  const TE = TO + (WO * I) / TAU_L;
  const w = (p: number): number => {
    if (p < T1) return 0;
    if (p < 6) return ((G3(omegaIn(p)) - G3(0.7)) / S - TAU_L * (p - T1)) / I;
    if (p < TJ) return W6 + ((1 - TAU_L) * (p - 6)) / I;
    if (p < TR) return omegaIn(p);
    if (p < TO) return mid(p);
    if (p < TE) return WO - (TAU_L * (p - TO)) / I;
    return 0;
  };
  return { I, W6, TJ, WR, TR, TO, WO, TE, w };
}

/** 구간마다 Simpson(삼차식까지 정확)으로 적분한 값 */
function integral(fn: (p: number) => number, b: number[], upto: number): number {
  let sum = 0;
  for (let i = 0; i + 1 < b.length; i++) {
    const a = b[i]!;
    const e = Math.min(b[i + 1]!, upto);
    if (e <= a) break;
    sum += ((e - a) / 6) * (fn(a) + 4 * fn((a + e) / 2) + fn(e));
  }
  return sum;
}
const breaksOf = (l: DrumLaw): number[] => [0, 1, T1, 6, l.TJ, 9, l.TR, l.TO, 14, l.TE, 16];
/** 한 주기에 통이 정확히 3 바퀴(∫ω = 6.24)가 되는 I */
function solveI(): number {
  let lo = 1.2;
  let hi = 1.5;
  for (let k = 0; k < 80; k++) {
    const mid = (lo + hi) / 2;
    const l = lawOf(mid);
    // 이음매에서 한쪽 값이 달라지지 않게 구간 끝은 안쪽 값으로 적분한다(Simpson 의 양 끝은 구간 안쪽)
    const total = integral(l.w, breaksOf(l), 16);
    if (total > 6.24) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export const LAW = lawOf(solveI());
export const I_DRUM = LAW.I;
export const { W6, TJ, WR, TR, TO, WO, TE } = LAW;
export const omegaDr = (p: number): number => LAW.w(p);

const BR = breaksOf(LAW);
// 구간 끝값이 다음 구간의 처음값과 같게 만들기 위해, 적분은 구간 안쪽에서만 식을 부른다(경계에서 정확히 같은 식을 쓰는 점 p 는 구간의 시작)
const cumIn: number[] = [0];
const cumDr: number[] = [0];
for (let i = 0; i + 1 < BR.length; i++) {
  cumIn.push(cumIn[i]! + integral(omegaIn, [BR[i]!, BR[i + 1]!], BR[i + 1]!));
  cumDr.push(cumDr[i]! + integral(omegaDr, [BR[i]!, BR[i + 1]!], BR[i + 1]!));
}
function angleOf(fn: (p: number) => number, cum: number[], p: number): number {
  let i = 0;
  while (i + 2 < BR.length && p >= BR[i + 1]!) i++;
  const a = BR[i]!;
  const e = Math.max(a, p);
  const part = ((e - a) / 6) * (fn(a) + 4 * fn((a + e) / 2) + fn(e));
  return TAU * F_REV * (cum[i]! + part);
}
/** 엔진 쪽 판이 한 주기 안에서 돈 각(rad, 반시계가 +). p = 16 에서 10π */
export const angleIn = (p: number): number => angleOf(omegaIn, cumIn, p);
/** 통이 돈 각. p = 16 에서 6π */
export const angleDr = (p: number): number => angleOf(omegaDr, cumDr, p);

// ───────────── 지금 상태 ─────────────
export interface Drive {
  t: number;
  p: number;
  /** 엔진 쪽 판의 빠르기 Ω */
  om: number;
  /** 통의 빠르기 ω */
  w: number;
  /** 조각이 벌어진 정도 ψ(rad) */
  psi: number;
  theta: number;
  vartheta: number;
  /** 0 떨어짐 · 1 떨어진 통이 느려지는 중 · 2 닿았지만 통은 멈춤 · 3 미끄러지며 돌기 시작 · 4 함께 도는 중 · 5 다시 미끄러지는 중 */
  phase: number;
  contact: boolean;
  slipping: boolean;
  /** 통이 안쪽으로 미는 힘 N, 마찰 F(조각 하나) */
  N: number;
  F: number;
  /** 열이 나는 정도 P = τ(Ω)·(Ω − ω)(미끄러질 때만) */
  heat: number;
  /** 열 표시의 불투명도 */
  glow: number;
  /** 용수철 길이 */
  len: number;
}
export const newDrive = (): Drive => ({
  t: 0, p: 0, om: 0.3, w: 0, psi: 0, theta: 0, vartheta: 0, phase: 0, contact: false, slipping: false, N: 0, F: 0, heat: 0, glow: 0, len: L_MIN
});

export function drive(t: number, o: Drive): Drive {
  const p = ((t % PERIOD) + PERIOD) % PERIOD;
  o.t = t;
  o.p = p;
  const om = omegaIn(p);
  o.om = om;
  o.w = omegaDr(p);
  o.psi = psiOf(om);
  o.len = springLen(o.psi);
  o.theta = angleIn(p);
  o.vartheta = angleDr(p);
  let phase = 0;
  if (p < P_CONTACT) phase = 0;
  else if (p < T1) phase = 2;
  else if (p < TJ) phase = 3;
  else if (p < TR) phase = 4;
  else if (p < TO) phase = 5;
  else if (p < TE) phase = 1;
  o.phase = phase;
  o.contact = phase >= 2 && phase <= 5;
  o.slipping = phase === 2 || phase === 3 || phase === 5;
  o.N = 0;
  o.F = 0;
  o.heat = 0;
  o.glow = 0;
  if (o.contact) {
    const M = J_C * (om * om - 0.25);
    if (o.slipping) {
      o.N = M / MU_AN_AF;
      o.F = MU * o.N;
      o.heat = tauOf(om) * (om - o.w);
    } else {
      // 함께 돌 때: 통이 판과 같은 빠르기로 가는 데 필요한 만큼만 마찰이 생긴다
      const ts = p < 9 ? TAU_L : TAU_L - I_DRUM * S;
      o.F = ts * F_MAX;
      o.N = (M - AF * o.F) / AN;
    }
    o.glow = o.heat < 0.01 ? 0 : Math.min(1, o.heat / 0.5);
  }
  return o;
}

// ───────────── 조작(가속 레버): 같은 식을 시간 걸음으로 이어서 푼다 ─────────────
// 레버를 당긴 정도 0~100% → 엔진 쪽 판의 목표 빠르기 Ω 0.3(공회전) ~ 1. Ω 는 자동 움직임과 같은 빠르기(1 초에 0.14)로만 바뀐다.
// 통의 빠르기 ω 는 자동 움직임과 같은 식(미끄러질 때 I·dω/dt = τ(Ω) − τL, 함께 돌 때는 필요한 마찰 τs = τL + I·dΩ/dt 가 최대 마찰 τ(Ω) 이하)을 그대로 쓴다.
export const OM_IDLE = 0.3;
export const leverOm = (pct: number): number => OM_IDLE + ((1 - OM_IDLE) * Math.max(0, Math.min(100, pct))) / 100;
export interface Man {
  /** 엔진 쪽 판의 빠르기, 목표 */
  om: number;
  tgt: number;
  /** 통의 빠르기 */
  w: number;
  /** 지금 Ω 가 바뀌는 빠르기(1/초) */
  rate: number;
  /** 통이 판과 함께 도는 중 */
  locked: boolean;
  /** 함께 돌다가 미끄러지기 시작했는가(「다시 미끄러지는 중」 구별) */
  was: boolean;
  theta: number;
  vartheta: number;
}
export const newMan = (): Man => ({ om: OM_IDLE, tgt: OM_IDLE, w: 0, rate: 0, locked: false, was: false, theta: 0, vartheta: 0 });
const wrapTau = (a: number): number => a - TAU * Math.floor(a / TAU);
/** 지금 자동 상태에서 이어서 시작 */
export function startMan(d: Drive, m: Man): Man {
  m.om = d.om;
  m.tgt = d.om;
  m.w = d.w;
  m.rate = 0;
  m.locked = d.phase === 4;
  m.was = d.phase === 4 || d.phase === 5;
  m.theta = wrapTau(d.theta);
  m.vartheta = wrapTau(d.vartheta);
  return m;
}
/** h 초(작게)만큼 한 걸음 */
export function stepMan(m: Man, h: number): void {
  if (h <= 0) return;
  const om0 = m.om;
  const lim = S * h;
  const om1 = Math.abs(m.tgt - om0) <= lim ? m.tgt : om0 + Math.sign(m.tgt - om0) * lim;
  m.rate = (om1 - om0) / h;
  m.om = om1;
  const w0 = m.w;
  let w = w0;
  if (om1 < OM_TOUCH) {
    // 조각이 통에서 떨어져 있다: 통은 저항 때문에 일정하게 느려진다
    m.locked = false;
    m.was = false;
    w = Math.max(0, w0 - (TAU_L * h) / I_DRUM);
  } else {
    const tmax = tauOf(om1);
    const ts = TAU_L + I_DRUM * m.rate;
    if (m.locked && !(ts <= tmax + 1e-12)) m.locked = false;
    if (m.locked) {
      w = om1;
      m.was = true;
    } else {
      let nw: number;
      if (w0 <= 0 && tmax <= TAU_L) nw = 0;
      else nw = w0 + (h * (tauOf((om0 + om1) / 2) - TAU_L)) / I_DRUM;
      if (nw < 0) nw = 0;
      if (nw >= om1) {
        nw = om1;
        if (ts <= tmax + 1e-12) m.locked = true;
      }
      w = nw;
      if (w <= 0) m.was = false;
    }
  }
  m.w = w;
  m.theta = wrapTau(m.theta + TAU * F_REV * ((om0 + om1) / 2) * h);
  m.vartheta = wrapTau(m.vartheta + TAU * F_REV * ((w0 + w) / 2) * h);
}
/** 조작 중의 상태를 Drive 로 옮긴다(힘·열은 자동 움직임과 같은 식) */
export function fillMan(m: Man, t: number, o: Drive): Drive {
  o.t = t;
  o.p = ((t % PERIOD) + PERIOD) % PERIOD;
  o.om = m.om;
  o.w = m.w;
  o.psi = psiOf(m.om);
  o.len = springLen(o.psi);
  o.theta = m.theta;
  o.vartheta = m.vartheta;
  const contact = m.om >= OM_TOUCH;
  let phase = 0;
  if (!contact) phase = m.w < 0.001 ? 0 : 1;
  else if (m.locked) phase = 4;
  else if (m.w < 0.001) phase = 2;
  else phase = m.was ? 5 : 3;
  o.phase = phase;
  o.contact = contact;
  o.slipping = contact && !m.locked;
  o.N = 0;
  o.F = 0;
  o.heat = 0;
  o.glow = 0;
  if (contact) {
    const M = J_C * (m.om * m.om - 0.25);
    if (o.slipping) {
      o.N = M / MU_AN_AF;
      o.F = MU * o.N;
      o.heat = tauOf(m.om) * (m.om - m.w);
    } else {
      o.F = (TAU_L + I_DRUM * m.rate) * F_MAX;
      o.N = (M - AF * o.F) / AN;
    }
    o.glow = o.heat < 0.01 ? 0 : Math.min(1, o.heat / 0.5);
  }
  return o;
}

/** notes 의 「상태」 */
export function doing(phase: number): string {
  switch (phase) {
    case 1:
      return '떨어진 통이 느려지는 중';
    case 2:
      return '닿았지만 통은 멈춤';
    case 3:
      return '미끄러지며 함께 돌기 시작';
    case 4:
      return '함께 도는 중';
    case 5:
      return '다시 미끄러지는 중';
    default:
      return '떨어져 있음';
  }
}
