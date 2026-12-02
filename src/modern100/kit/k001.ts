// 001 로봇 청소기 — 식만 모은 파일(three 를 쓰지 않아 검산 스크립트가 그대로 불러 쓴다).
// 설계표 docs/modern100-sheets/001.md 의 좌표·식 그대로.
//   로봇 로컬: +x 앞, +y 위, +z 오른쪽(앞을 볼 때). 방향 θ 는 위에서 보아 반시계 +, rotation.y = θ, 앞 방향 = (cos θ, 0, −sin θ).
//   왼쪽 바퀴(−z)와 오른쪽 바퀴(+z): v = (vL + vR)/2, ω = (vR − vL)/L. 오른쪽이 빠르면 왼쪽으로 돈다.

export const L = 0.9; // 두 구동 바퀴 중심 사이
export const HALF = L / 2;
export const WR = 0.13; // 구동 바퀴 반지름
export const T = 14; // 자동 시나리오 주기
export const SCALE = 26; // 1 단위 ≈ 26 cm — 조작 칸 cm/초 → 모델 빠르기
export const FOLLOW_V = 0.4; // 따라가는 화면의 빠르기
export const TWO_PI = Math.PI * 2;

// ───────────── 자동 시나리오 ─────────────
const SEG = {
  m1End: 8.2,
  p1End: 8.7,
  m2End: 9.7,
  r1Start: 9.8,
  r1End: 10.9,
  m3Start: 11.0,
  m3End: 12.7,
  r2Start: 12.8,
  r2End: 13.9
};
const ARC_R = 0.5;
const STRAIGHT1 = 2.0;
const ARC_LEN = Math.PI * ARC_R;
const STRAIGHT2 = 2.28;
/** 첫 이동(M1) 길이 5.8508 */
export const LEN1 = STRAIGHT1 + ARC_LEN + STRAIGHT2;
const VMAX1 = LEN1 / 7.7;
const BACK = 0.28;
const M3_LEN = 1.0;
/** 한 주기 동안 몸통 중심이 간 거리(앞이 +) */
export const S_PER = LEN1 - BACK + M3_LEN;
/** 벽 안쪽 면, 범퍼 앞 끝(로컬), 눌림 한도 */
export const WALL_X = 2.08;
export const BUMPER_TIP = 0.67;
export const PRESS_MAX = 0.02;

/** 0 → 1 로 부드럽게 가고 끝에서 속력 0 (g' = 1 − cos 2πs) */
export function g(s: number): number {
  return s - Math.sin(TWO_PI * s) / TWO_PI;
}
export function dg(s: number): number {
  return 1 - Math.cos(TWO_PI * s);
}

/** M1: 처음·끝 0.5 초 사다리꼴 — 간 거리 s(m) 와 빠르기 */
function trap(m: number): { s: number; v: number } {
  if (m <= 0) return { s: 0, v: 0 };
  if (m < 0.5) return { s: VMAX1 * m * m, v: 2 * VMAX1 * m };
  if (m < 7.7) return { s: VMAX1 * (0.25 + (m - 0.5)), v: VMAX1 };
  if (m < 8.2) {
    const u = 8.2 - m;
    return { s: LEN1 - VMAX1 * u * u, v: 2 * VMAX1 * u };
  }
  return { s: LEN1, v: 0 };
}

/** M1 길의 s 에서 자세 (x, z, θ) — 서쪽 곧게 → 왼쪽 반원 → 동쪽 곧게. 반원 안이면 arc = true */
function m1Pose(s: number): { x: number; z: number; th: number; arc: boolean } {
  if (s < STRAIGHT1) return { x: 1.15 - s, z: -0.5, th: Math.PI, arc: false };
  if (s < STRAIGHT1 + ARC_LEN) {
    const phi = (s - STRAIGHT1) / ARC_R;
    return { x: -0.85 - ARC_R * Math.sin(phi), z: -0.5 + ARC_R * (1 - Math.cos(phi)), th: Math.PI + phi, arc: true };
  }
  return { x: -0.85 + (s - STRAIGHT1 - ARC_LEN), z: 0.5, th: TWO_PI, arc: false };
}

/** 0 구간 안 어디쯤인지(표시 문구용) */
export type Phase = 'straight' | 'arc' | 'wall' | 'back' | 'turn' | 'idle';

export interface Pose {
  x: number;
  z: number;
  /** 방향(주기마다 +2π 로 이어지는 값, rad) */
  th: number;
  /** 몸통 중심 빠르기(앞이 +) */
  v: number;
  /** 도는 빠르기(왼쪽이 +) */
  w: number;
  /** 몸통 중심이 간 거리(앞이 +, 이어지는 값) */
  S: number;
  phase: Phase;
}

/** 한 주기 안(0 ≤ m < T)의 자세. th 는 π ~ 3π, S 는 0 ~ S_PER */
function periodPose(m: number): Pose {
  if (m < SEG.m1End) {
    const { s, v } = trap(m);
    const p = m1Pose(s);
    return { x: p.x, z: p.z, th: p.th, v, w: p.arc ? v / ARC_R : 0, S: s, phase: p.arc ? 'arc' : 'straight' };
  }
  const endM1 = m1Pose(LEN1);
  if (m < SEG.p1End) return { x: endM1.x, z: endM1.z, th: TWO_PI, v: 0, w: 0, S: LEN1, phase: 'wall' };
  if (m < SEG.m2End) {
    const f = (m - SEG.p1End) / (SEG.m2End - SEG.p1End);
    const d = BACK * g(f);
    return { x: endM1.x - d, z: endM1.z, th: TWO_PI, v: (-BACK * dg(f)) / (SEG.m2End - SEG.p1End), w: 0, S: LEN1 - d, phase: 'back' };
  }
  const x2 = endM1.x - BACK;
  const S2 = LEN1 - BACK;
  if (m < SEG.r1Start) return { x: x2, z: endM1.z, th: TWO_PI, v: 0, w: 0, S: S2, phase: 'idle' };
  if (m < SEG.r1End) {
    const f = (m - SEG.r1Start) / (SEG.r1End - SEG.r1Start);
    return { x: x2, z: endM1.z, th: TWO_PI + (Math.PI / 2) * g(f), v: 0, w: ((Math.PI / 2) * dg(f)) / (SEG.r1End - SEG.r1Start), S: S2, phase: 'turn' };
  }
  const th3 = TWO_PI + Math.PI / 2;
  if (m < SEG.m3Start) return { x: x2, z: endM1.z, th: th3, v: 0, w: 0, S: S2, phase: 'idle' };
  if (m < SEG.m3End) {
    const f = (m - SEG.m3Start) / (SEG.m3End - SEG.m3Start);
    const d = M3_LEN * g(f);
    return { x: x2, z: endM1.z - d, th: th3, v: (M3_LEN * dg(f)) / (SEG.m3End - SEG.m3Start), w: 0, S: S2 + d, phase: 'straight' };
  }
  const z3 = endM1.z - M3_LEN;
  const S3 = S_PER;
  if (m < SEG.r2Start) return { x: x2, z: z3, th: th3, v: 0, w: 0, S: S3, phase: 'idle' };
  if (m < SEG.r2End) {
    const f = (m - SEG.r2Start) / (SEG.r2End - SEG.r2Start);
    return { x: x2, z: z3, th: th3 + (Math.PI / 2) * g(f), v: 0, w: ((Math.PI / 2) * dg(f)) / (SEG.r2End - SEG.r2Start), S: S3, phase: 'turn' };
  }
  return { x: x2, z: z3, th: 3 * Math.PI, v: 0, w: 0, S: S3, phase: 'idle' };
}

/** 어느 시각 t(음수도 됨)의 자세. 주기마다 th 에 2π, S 에 S_PER 가 더해진다 */
export function autoPose(t: number): Pose {
  const k = Math.floor(t / T);
  const p = periodPose(t - k * T);
  p.th += k * TWO_PI;
  p.S += k * S_PER;
  return p;
}

/** 왼쪽·오른쪽 바퀴가 구른 거리(미끄러짐 없음): 중심 거리 ∓ 반 폭 × 돈 각 */
export function wheelRoll(S: number, th: number): { sL: number; sR: number } {
  const dth = th - Math.PI; // 시작 방향 π 에서 돈 각
  return { sL: S - HALF * dth, sR: S + HALF * dth };
}

export function wheelSpeeds(v: number, w: number): { vL: number; vR: number } {
  return { vL: v - HALF * w, vR: v + HALF * w };
}

/** 범퍼 눌림(0 ~ 0.02) — 범퍼 앞 끝이 벽 안쪽 면 2.08 에 닿은 만큼 */
export function bumperPress(x: number): number {
  return Math.min(PRESS_MAX, Math.max(0, x + BUMPER_TIP - WALL_X));
}

// ───────────── 받침 바퀴(캐스터) ─────────────
/** 받침 바퀴 피벗의 로컬 x, 트레일(피벗에서 바퀴 중심까지, 구르는 방향의 뒤쪽) */
export const CASTER_X = 0.5;
export const CASTER_E = 0.06;
export const CASTER_R = 0.045;
/**
 * 바닥에서 잘 맞지 않는 정도(구른 거리에 비례해 바퀴 방향이 조금씩 틀어짐).
 * 이것이 없으면 후진할 때 불안정한 균형(α = 0)에서 영원히 안 뒤집힌다 — 실제 받침 바퀴는 작은 틈과 마찰로 뒤집힌다.
 */
const CASTER_SEED = 0.5;

/**
 * 세로축 각 α(구르는 방향이 앞에서 왼쪽으로 α) 변화율과 구르는 속력.
 * 피벗의 몸통 안 속도 (vx, vy) = (v, ω·0.5)(vy 는 왼쪽이 +). 바퀴 중심 C = P − e·d, d = (cos α, sin α).
 * 옆으로 미끄러지지 않을 조건에서 방향각 φ = θ + α 의 변화율은 (vy cos α − vx sin α)/e 이고, α' = φ' − ω.
 */
export function casterRate(a: number, v: number, w: number): { da: number; u: number } {
  const vx = v;
  const vy = w * CASTER_X;
  const sa = Math.sin(a);
  const ca = Math.cos(a);
  const u = vx * ca + vy * sa;
  return { da: (vy * ca - vx * sa) / CASTER_E - w + CASTER_SEED * Math.hypot(vx, vy), u };
}

export interface CasterState {
  a: number;
  /** 구른 거리(구르는 방향이 + — 앞으로 갈 때 +) */
  sc: number;
}

/** 한 걸음(어림 2차): v, ω 는 그 걸음 동안 일정하다고 본다 */
export function casterStep(c: CasterState, v: number, w: number, h: number): void {
  const r1 = casterRate(c.a, v, w);
  const r2 = casterRate(c.a + r1.da * h, v, w);
  c.a += ((r1.da + r2.da) / 2) * h;
  c.sc += ((r1.u + r2.u) / 2) * h;
}

const TAB_N = 240; // 1/240 초 간격 표
const TAB_PERIODS = 6; // 앞의 다섯 주기는 수렴용으로 풀고 마지막 주기를 표로 쓴다
let tabA: Float64Array | null = null;
let tabS: Float64Array | null = null;
let tabSc = 0;
let tabWrap = 0;

function buildTable(): void {
  const n = T * TAB_N;
  const h = 1 / TAB_N;
  const c: CasterState = { a: 0.05, sc: 0 };
  const A = new Float64Array(n + 1);
  const S = new Float64Array(n + 1);
  const total = TAB_PERIODS * n;
  for (let i = 0; i < total; i++) {
    const m = i % n;
    if (i >= (TAB_PERIODS - 1) * n) {
      if (m === 0) c.sc = 0;
      A[m] = c.a;
      S[m] = c.sc;
    }
    // 걸음 가운데 시각의 빠르기(어림)
    const p = periodPose((m + 0.5) * h);
    casterStep(c, p.v, p.w, h);
  }
  A[n] = c.a;
  S[n] = c.sc;
  tabA = A;
  tabS = S;
  tabSc = S[n]!;
  // 주기 끝과 처음의 α 어긋남(2π 의 배수 빼고) — 이어 쓸 때 고르게 나눠 없앤다
  let d = A[n]! - A[0]!;
  d -= Math.round(d / TWO_PI) * TWO_PI;
  tabWrap = d;
}

/** 자동 시나리오의 받침 바퀴 상태(결정적) */
export function autoCaster(t: number): CasterState {
  if (tabA === null || tabS === null) buildTable();
  const A = tabA!;
  const S = tabS!;
  const k = Math.floor(t / T);
  const m = t - k * T;
  const f = m * TAB_N;
  let i = Math.floor(f);
  if (i >= T * TAB_N) i = T * TAB_N - 1;
  const r = f - i;
  const a0 = A[i]!;
  const a1 = A[i + 1]!;
  const raw = a0 + (a1 - a0) * r;
  return { a: raw - tabWrap * (m / T), sc: S[i]! + (S[i + 1]! - S[i]!) * r + k * tabSc };
}

/** 검산용: 표 끝과 처음 α 의 어긋남(rad) */
export function casterWrapError(): number {
  if (tabA === null) buildTable();
  return tabWrap;
}

// ───────────── 학생 조작(2단계) ─────────────
export interface Manual {
  x: number;
  z: number;
  th: number;
  sL: number;
  sR: number;
  caster: CasterState;
}

export const EDGE_X = 1.35;
export const EDGE_Z = 1.25;

export function newManual(): Manual {
  return { x: 0, z: 0, th: Math.PI / 2, sL: 0, sR: 0, caster: { a: 0.05, sc: 0 } };
}

/** 한 걸음 h(≤ 1/120 초): 두 바퀴의 빠르기 vL, vR(모델 단위/초) → 일정한 v·ω 의 원호로 자세를 옮긴다 */
export function manualStep(m: Manual, vL: number, vR: number, h: number): void {
  const v = (vL + vR) / 2;
  const w = (vR - vL) / L;
  const th0 = m.th;
  const dth = w * h;
  if (Math.abs(dth) < 1e-9) {
    m.x += v * Math.cos(th0) * h;
    m.z -= v * Math.sin(th0) * h;
  } else {
    const R = v / w;
    m.x += R * (Math.sin(th0 + dth) - Math.sin(th0));
    m.z += R * (Math.cos(th0 + dth) - Math.cos(th0));
  }
  m.th = th0 + dth;
  m.sL += vL * h;
  m.sR += vR * h;
  casterStep(m.caster, v, w, h);
}

/** 가장자리를 넘었는가(넘으면 호출한 쪽이 (0,0)·90° 로 되돌린다) */
export function manualOut(m: Manual): boolean {
  return Math.abs(m.x) > EDGE_X || Math.abs(m.z) > EDGE_Z;
}

/** 도는 반지름 R = v/ω (몸통 중심 기준, 왼쪽이 +). ω ≈ 0 이면 null(곧게) */
export function turnRadius(vL: number, vR: number): number | null {
  const w = (vR - vL) / L;
  if (Math.abs(w) < 1e-6) return null;
  return ((vL + vR) / 2) / w;
}

// ───────────── 0 단계 바닥 먼지(로봇이 쓸어 담는 때 τ) ─────────────
export interface FloorDust {
  x: number;
  z: number;
  /** 로봇이 쓸어 담는 때(주기 안 초) */
  tau: number;
  /** 모양 */
  size: number;
  rx: number;
  ry: number;
  rz: number;
  /** 크기 비 */
  sx: number;
  sy: number;
  sz: number;
}

const frac = (x: number): number => x - Math.floor(x);
/** 결정적 어림 난수 */
export function hash(i: number, k: number): number {
  return frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
}

/** 로컬 (lx, lz) 를 세계로 */
export function localToWorld(p: { x: number; z: number; th: number }, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(p.th);
  const s = Math.sin(p.th);
  return { x: p.x + c * lx + s * lz, z: p.z - s * lx + c * lz };
}

/** 세계 (wx, wz) 를 로봇 로컬로 */
export function worldToLocal(p: { x: number; z: number; th: number }, wx: number, wz: number): { lx: number; lz: number } {
  const c = Math.cos(p.th);
  const s = Math.sin(p.th);
  const dx = wx - p.x;
  const dz = wz - p.z;
  return { lx: c * dx - s * dz, lz: s * dx + c * dz };
}

let floorDustCache: FloorDust[] | null = null;
export const DUST_N = 70;
/** 먼지를 쓸어 담는 앞선(로컬 x)과 옆 폭 */
export const SWEEP_X = 0.3;
export const SWEEP_HALF = 0.6;

/** 70 개: M1·M3 의 길에서 옆으로 ±0.55 안에 황금비로 흩는다. 쓸려 담기는 때를 1/250 초 간격으로 찾는다 */
export function floorDust(): FloorDust[] {
  if (floorDustCache !== null) return floorDustCache;
  const PHI = 0.6180339887498949;
  const total = LEN1 + M3_LEN;
  // 한 주기의 자세 표(쓸어 담기 검사용)
  const dt = 0.004;
  const N = Math.round(13.9 / dt);
  const px = new Float64Array(N + 1);
  const pz = new Float64Array(N + 1);
  const pth = new Float64Array(N + 1);
  for (let i = 0; i <= N; i++) {
    const p = autoPose(i * dt);
    px[i] = p.x;
    pz[i] = p.z;
    pth[i] = p.th;
  }
  const out: FloorDust[] = [];
  for (let j = 0; out.length < DUST_N && j < 4000; j++) {
    const u = frac(0.137 + j * PHI);
    const lat = (frac(0.5 + j * 0.7548776662466927) * 2 - 1) * 0.55;
    const d = u * total;
    // 길 위 점과 그 점에서 로봇의 왼쪽(= 옆)
    let cx: number;
    let cz: number;
    let th: number;
    if (d < LEN1) {
      const p = m1Pose(d);
      cx = p.x;
      cz = p.z;
      th = p.th;
    } else {
      cx = 1.15;
      cz = 0.5 - (d - LEN1);
      th = TWO_PI + Math.PI / 2;
    }
    // 로봇 오른쪽(+z 로컬)이 lat > 0 : 오른쪽 방향 = (sin θ, cos θ)
    const wx = cx + Math.sin(th) * lat;
    const wz = cz + Math.cos(th) * lat;
    if (wx > 1.95 || wx < -1.9 || Math.abs(wz) > 1.7) continue;
    // 처음 자리에서 이미 앞선 뒤에 있는 먼지는 쓰지 않는다
    const l0 = worldToLocal({ x: px[0]!, z: pz[0]!, th: pth[0]! }, wx, wz);
    if (l0.lx < SWEEP_X + 0.05 && Math.abs(l0.lz) < 0.7) continue;
    let tau = -1;
    let prev = l0.lx;
    for (let i = 1; i <= N; i++) {
      const l = worldToLocal({ x: px[i]!, z: pz[i]!, th: pth[i]! }, wx, wz);
      if (prev > SWEEP_X && l.lx <= SWEEP_X && Math.abs(l.lz) < SWEEP_HALF) {
        tau = (i - 1 + (prev - SWEEP_X) / (prev - l.lx)) * dt;
        break;
      }
      prev = l.lx;
    }
    if (tau < 0 || tau > 13.4) continue;
    const k = out.length;
    out.push({
      x: wx,
      z: wz,
      tau,
      size: 0.016 + 0.014 * hash(k, 1),
      rx: hash(k, 2) * TWO_PI,
      ry: hash(k, 3) * TWO_PI,
      rz: hash(k, 4) * TWO_PI,
      sx: 0.8 + 0.6 * hash(k, 5),
      sy: 0.5 + 0.5 * hash(k, 6),
      sz: 0.8 + 0.6 * hash(k, 7)
    });
  }
  floorDustCache = out;
  return out;
}

/** 먼지가 끌려 들어오는 데 걸리는 시간 · 되돌아오는 때 */
export const DUST_PULL = 0.35;
export const DUST_BACK = 13.9;

// ───────────── 3 단계 먼지·공기 길(로봇 로컬, 따라가는 화면) ─────────────
/** 먼지통과 필터와 팬의 자리(설계표) */
export const BIN = { x0: -0.42, x1: -0.12, y0: 0.078, y1: 0.32, zh: 0.24, floorTop: 0.092 };
export const FILTER = { x0: -0.455, x1: -0.42 };
export const FAN = { x: -0.515, y: 0.205, rOut: 0.1, rIn: 0.045 };
/** 쌓인 먼지 둔덕(타원): 중심 x, 반지름 x·z */
export const PILE = { cx: -0.28, rx: 0.125, rz: 0.215 };
/** 비탈 윗면의 선: 입술 (0.08, 0.012) → (−0.02, 0.15) */
export const RAMP = { x0: 0.08, y0: 0.012, x1: -0.02, y1: 0.15 };

/** 쌓인 먼지 높이: t mod 14 로 0.012 → 0.09 로 자라다 13.9~14 에 비운다 */
export function pileHeight(t: number): number {
  const m = ((t % T) + T) % T;
  if (m < DUST_BACK) return 0.012 + 0.078 * (m / DUST_BACK);
  return 0.09 - 0.078 * ((m - DUST_BACK) / (T - DUST_BACK));
}

/** 둔덕 모양(0 ~ 1): 타원 안 반구 */
export function heapShape(x: number, z: number): number {
  const a = (x - PILE.cx) / PILE.rx;
  const b = z / PILE.rz;
  const q = 1 - a * a - b * b;
  return q > 0 ? Math.sqrt(q) : 0;
}

/** 비탈 선 위 f(0 ~ 1) 의 점과 윗면 바깥 법선 */
function rampPt(f: number, off: number): [number, number] {
  const dx = RAMP.x1 - RAMP.x0;
  const dy = RAMP.y1 - RAMP.y0;
  const len = Math.hypot(dx, dy);
  // 진행 방향 (dx, dy)/len 에서 위·앞쪽(+x) 법선 = (dy, −dx)/len 의 부호를 윗면으로
  const nx = dy / len;
  const ny = -dx / len;
  return [RAMP.x0 + dx * f + nx * off, RAMP.y0 + dy * f + ny * off];
}

export interface Poly {
  /** 점 (x, y, z) 이어 붙임 */
  p: number[];
  /** 각 점에 닿는 때(누적 초) */
  t: number[];
}

function poly(): { poly: Poly; add: (x: number, y: number, z: number, dt: number) => void } {
  const P: Poly = { p: [], t: [] };
  return {
    poly: P,
    add(x, y, z, dt) {
      const prev = P.t.length ? P.t[P.t.length - 1]! : 0;
      P.p.push(x, y, z);
      P.t.push(prev + (P.t.length ? dt : 0));
    }
  };
}

/** 점 목록 위 때 s 의 자리(구간 안 직선) */
export function polyAt(P: Poly, s: number, out: number[]): void {
  const n = P.t.length;
  if (s <= 0) {
    out[0] = P.p[0]!;
    out[1] = P.p[1]!;
    out[2] = P.p[2]!;
    return;
  }
  if (s >= P.t[n - 1]!) {
    out[0] = P.p[(n - 1) * 3]!;
    out[1] = P.p[(n - 1) * 3 + 1]!;
    out[2] = P.p[(n - 1) * 3 + 2]!;
    return;
  }
  let i = 1;
  while (P.t[i]! < s) i++;
  const t0 = P.t[i - 1]!;
  const f = (s - t0) / (P.t[i]! - t0);
  for (let k = 0; k < 3; k++) {
    const a = P.p[(i - 1) * 3 + k]!;
    const b = P.p[i * 3 + k]!;
    out[k] = a + (b - a) * f;
  }
}

export interface DustDot {
  pre: Poly;
  /** 던지는 자리(포물선 시작) */
  tl: number;
  xl: number;
  yl: number;
  zl: number;
  /** 떨어지는 자리 */
  xL: number;
  zL: number;
  /** 나는 시간 */
  tf: number;
  off: number;
  size: number;
}

export const DUST3_N = 40;
export const DUST3_CYC = 5.4;
/** 던져진 먼지가 쌓인 먼지 위에서 작아져 사라지는 데 걸리는 시간 */
export const DUST3_REST = 0.7;
const SMOOTH = (f: number): number => f * f * (3 - 2 * f);
/** 포물선 중력(보기용) */
const GV = 4.5;
/** 떨어져 쌓인 먼지 위에서 작아지는 시간 */
const REST = DUST3_REST;

export function makeDust3(): DustDot[] {
  const out: DustDot[] = [];
  for (let i = 0; i < DUST3_N; i++) {
    const h1 = hash(i, 11);
    const h2 = hash(i, 12);
    const h3 = hash(i, 13);
    const h4 = hash(i, 14);
    const z0 = -0.02 - 0.53 * h1; // −0.55 ~ −0.02
    const zin = -0.035 - 0.065 * h2; // 옆 솔이 모아 오는 안쪽 z
    const b = poly();
    b.add(1.05, 0.012, z0, 0);
    if (z0 < -0.28) {
      // 옆 솔 앞쪽에서 안쪽으로 쓸려 들어옴
      b.add(0.78, 0.012, z0, 0.27 / FOLLOW_V);
      for (let k = 1; k <= 4; k++) {
        const f = k / 4;
        b.add(0.78 - 0.38 * f, 0.013, z0 + (zin - z0) * SMOOTH(f), 0.175);
      }
      b.add(0.3, 0.015, zin, 0.25);
    } else {
      b.add(0.62, 0.012, z0, 0.43 / FOLLOW_V);
      b.add(0.3, 0.015, z0 * 0.35 + zin * 0.65, 0.32 / FOLLOW_V);
    }
    const zz = zin * (0.9 + 0.1 * h3);
    // 가운데 솔 아래를 따라 뒤로
    b.add(0.2, 0.014, zz * 0.85, 0.3);
    b.add(0.1, 0.015, zz * 0.7, 0.3);
    // 비탈을 타고 위로
    {
      const [x, y] = rampPt(0, 0.014);
      b.add(x, y + 0.004, zz * 0.6, 0.1);
    }
    for (let k = 1; k <= 4; k++) {
      const [x, y] = rampPt(k / 4, 0.014);
      b.add(x, y, zz * 0.6 + (-0.05 - zz * 0.6) * (k / 4) * 0.5, 0.12);
    }
    // 통로 바닥을 따라 입구로
    b.add(-0.07, 0.172, -0.05, 0.12);
    b.add(-0.118, 0.19, -0.05, 0.12);
    const xl = -0.125;
    const yl = 0.2;
    const zl = -0.05;
    b.add(xl, yl, zl, 0.06);
    const tl = b.poly.t[b.poly.t.length - 1]!;
    const xL = -0.2 - 0.19 * h3; // −0.39 ~ −0.20 : 필터(−0.42) 앞에서 멈춘다
    const zL = -0.02 - 0.17 * h4;
    out.push({ pre: b.poly, tl, xl, yl, zl, xL, zL, tf: 0.28 + 0.2 * h3, off: (i / DUST3_N) * DUST3_CYC, size: 0.014 + 0.008 * hash(i, 15) });
  }
  return out;
}

/** 먼지 점 i 가 때 tm 에 있는 자리 [x, y, z] 와 크기 비를 out[0..3] 에 */
export function dust3At(d: DustDot, tm: number, out: number[]): void {
  const s = (((tm + d.off) % DUST3_CYC) + DUST3_CYC) % DUST3_CYC;
  dust3AtS(d, s, pileHeight(tm), out);
}

/** 한 번 도는 안의 때 s(0 ~ 먼지가 사라질 때)의 자리 — 조작 중에는 s 를 따로 쌓아 쓴다 */
export function dust3AtS(d: DustDot, s: number, pileH: number, out: number[]): void {
  if (s < d.tl) {
    polyAt(d.pre, s, out);
    out[3] = Math.min(1, s / 0.2);
    return;
  }
  const tau = s - d.tl;
  const yTop = BIN.floorTop + heapShape(d.xL, d.zL) * pileH + 0.01;
  if (tau < d.tf) {
    const f = tau / d.tf;
    // 던지는 세기: 떨어지는 자리의 높이를 맞춘다
    const vy = (yTop - d.yl + 0.5 * GV * d.tf * d.tf) / d.tf;
    out[0] = d.xl + (d.xL - d.xl) * f;
    out[1] = d.yl + vy * tau - 0.5 * GV * tau * tau;
    out[2] = d.zl + (d.zL - d.zl) * f;
    out[3] = 1;
    return;
  }
  const r = (tau - d.tf) / REST;
  out[0] = d.xL;
  out[1] = yTop;
  out[2] = d.zL;
  out[3] = r >= 1 ? 0 : 1 - r;
}

export interface AirDot {
  path: Poly;
  off: number;
  total: number;
}

export const AIR_N = 110;
/** 배기구 틈 가운데 z(여섯) — 설계표: 뒤쪽 180° ± 20° 에 세로 틈 여섯 */
export const VENT_Z = [-0.189, -0.113, -0.038, 0.038, 0.113, 0.189];
export const AIR_END_X = -0.95;

export function makeAir(): AirDot[] {
  const out: AirDot[] = [];
  const total = 7.4;
  for (let i = 0; i < AIR_N; i++) {
    const h1 = hash(i, 21);
    const h2 = hash(i, 22);
    const h3 = hash(i, 23);
    const h4 = hash(i, 24);
    const b = poly();
    const zA = -0.02 - 0.12 * h1;
    const zin = -0.03 - 0.07 * h2;
    if (i % 5 < 3) {
      // 앞쪽 몸통 아래 틈으로
      b.add(0.98, 0.03, zA, 0);
      b.add(0.7, 0.03, zA, 0.6);
      b.add(0.45, 0.026, (zA + zin) / 2, 0.5);
      b.add(0.3, 0.022, zin, 0.3);
    } else {
      // 옆 틈에서 솔 틀 아래로
      b.add(0.22, 0.03, -0.82, 0);
      b.add(0.22, 0.028, -0.6, 0.45);
      b.add(0.26, 0.025, -0.3, 0.5);
      b.add(0.3, 0.022, zin, 0.4);
    }
    const zz = zin * (0.9 + 0.1 * h3);
    b.add(0.2, 0.024, zz * 0.85, 0.22);
    b.add(0.1, 0.03, zz * 0.7, 0.2);
    {
      const [x, y] = rampPt(0, 0.04);
      b.add(x, y, zz * 0.6, 0.12);
    }
    for (let k = 1; k <= 4; k++) {
      const [x, y] = rampPt(k / 4, 0.04);
      b.add(x, y, zz * 0.6 + (-0.05 - zz * 0.6) * (k / 4) * 0.5, 0.1);
    }
    b.add(-0.07, 0.188, -0.06, 0.1);
    // 먼지통 입구(앞벽 x −0.12, y 0.16 ~ 0.26): 통을 가로질러
    const zi = -0.03 - 0.17 * h4;
    b.add(-0.118, 0.215, -0.07 + (zi + 0.07) * 0.4, 0.08);
    b.add(-0.2, 0.225, zi, 0.3);
    b.add(-0.3, 0.22 + 0.04 * (h1 - 0.5), zi * 1.05, 0.35);
    // 필터로: 필터 앞면 x −0.42, 필터 뒤 −0.455 (필터 주름은 공기만 지난다)
    const yf = 0.13 + 0.15 * h3;
    const zf = zi;
    b.add(-0.405, yf, zf, 0.3);
    b.add(-0.438, yf, zf, 0.2);
    b.add(-0.46, yf, zf, 0.12);
    // 팬 앞 틈에서 흡입구(r < 0.04)로 모인다
    const ph0 = h2 * TWO_PI;
    const rIn = 0.02 + 0.016 * h1;
    b.add(-0.467, FAN.y + (yf - FAN.y) * 0.55, zf * 0.55, 0.1);
    b.add(-0.477, FAN.y + rIn * Math.cos(ph0), rIn * Math.sin(ph0), 0.1);
    // 날개를 따라 바깥으로 돌며(팬이 돌아가는 쪽 — +x 축 둘레 반시계)
    const NS = 6;
    let ang = ph0;
    let r = rIn;
    for (let k = 1; k <= NS; k++) {
      const f = k / NS;
      r = rIn + (0.097 - rIn) * f;
      ang = ph0 + 2.0 * f;
      b.add(-0.5 - 0.02 * f, FAN.y + r * Math.cos(ang), r * Math.sin(ang), 0.07);
    }
    // 팬 통 벽을 따라 뒤로, 팬 모터 둘레 틈(r > 0.06)을 지나
    const rr = 0.088;
    const ya = FAN.y + rr * Math.cos(ang);
    const za = rr * Math.sin(ang);
    b.add(-0.545, ya, za, 0.09);
    b.add(-0.576, ya, za, 0.09);
    // 가장 가까운 배기구 틈으로
    let best = VENT_Z[0]!;
    for (const vz of VENT_Z) if (Math.abs(vz - za) < Math.abs(best - za)) best = vz;
    const ys = Math.min(0.27, Math.max(0.15, ya));
    b.add(-0.6, ys, best, 0.1);
    b.add(-0.68, ys, best, 0.1);
    b.add(AIR_END_X, ys, best, 0.9);
    const tt = b.poly.t[b.poly.t.length - 1]!;
    out.push({ path: b.poly, off: (i / AIR_N) * total, total: Math.max(total, tt) });
  }
  return out;
}

/** 공기 점 자리와 크기 비(처음 0.25 초 커지고, 마지막 1 초 옅어짐) */
export function airAt(a: AirDot, tm: number, out: number[]): void {
  const tt = a.path.t[a.path.t.length - 1]!;
  const s = (((tm + a.off) % a.total) + a.total) % a.total;
  if (s >= tt) {
    polyAt(a.path, tt, out);
    out[3] = 0;
    return;
  }
  polyAt(a.path, s, out);
  const fin = Math.min(1, s / 0.25);
  const fout = Math.min(1, (tt - s) / 0.5);
  out[3] = Math.max(0, Math.min(fin, fout));
}

// ───────────── 바닥 줄눈 ─────────────
export const LINE_N = 8;
export const LINE_X0 = -2.194;
export const LINE_SPAN = 4.388;
/** 줄눈 i 의 x(따라가는 화면에서는 −x 로 흐르며 바닥 안에서 감긴다) */
export function lineX(i: number, follow: boolean, t: number): number {
  const base = i * (LINE_SPAN / LINE_N);
  if (!follow) return LINE_X0 + base;
  const u = (((base - FOLLOW_V * t) % LINE_SPAN) + LINE_SPAN) % LINE_SPAN;
  return LINE_X0 + u;
}
