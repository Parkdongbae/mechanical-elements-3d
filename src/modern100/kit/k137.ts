// 137 세 발 물림 척 — 시각만의 닫힌 식(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/137.md.
// 핸들을 돌린 바퀴 τ(0 열림 ~ 7 물림)가 모든 것을 정한다: 판 β = 2π·τ/4, 피니언·핸들 κ = 2π·τ, 발 안쪽 면 g = .5575 − .0225τ.
// 자동: c = t mod 16. 조작: τ 가 지금 값에서 목표까지 S 식으로 간다(모델이 시계를 맡는다).
export const T = 16;
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const mod = (a: number, b: number): number => a - b * Math.floor(a / b);
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** S(u) = u²(3 − 2u), 0~1 로 자른다 */
export function S(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

// ───────────── 자동 움직임 ─────────────
/** 핸들 돌린 바퀴 */
export function tauAuto(c: number): number {
  return 7 * S((c - 0.8) / 3.2) - 7 * S((c - 11.4) / 3.2);
}
/** 핸들이 뽑힌 높이(꽂힌 채는 0) */
export function ellAuto(c: number): number {
  if (c < 0.8) return 0.18 * (1 - S(c / 0.8));
  if (c >= 4.0 && c < 4.6) return 0.18 * S((c - 4.0) / 0.6);
  if (c >= 10.6 && c < 11.4) return 0.18 * (1 - S((c - 10.6) / 0.8));
  if (c >= 14.6 && c < 15.2) return 0.18 * S((c - 14.6) / 0.6);
  return 0;
}
/** 핸들이 보이는가(4.6~10.6 과 15.2~16 은 숨긴다) */
export const keyShownAuto = (c: number): boolean => c < 4.6 || (c >= 10.6 && c < 15.2);
/** 주축이 돈 바퀴 수(시작과 끝에서 빠르기 0, 5바퀴라 처음 자세로 돌아온다) */
export const spinAuto = (c: number): number => 5 * S((c - 4.6) / 6);

// ───────────── τ 에서 나오는 값 ─────────────
export const G_OPEN = 0.5575;
export const G_STEP = 0.0225;
export const R_BAR = 0.4;
export const gOf = (tau: number): number => G_OPEN - G_STEP * tau;
export const dOf = (tau: number): number => gOf(tau) - R_BAR;
/** 소용돌이 판이 돈 각(척 앞에서 보아 반시계가 +) */
export const betaOf = (tau: number): number => (TAU * tau) / 4;
/** 피니언·핸들이 돈 양(바깥에서 보아 시계 방향이 +). 모델은 자기 축 rotation 에 −κ 를 쓴다 */
export const kappaOf = (tau: number): number => TAU * tau;

/** 조작: τA → τT 를 시작한 뒤 m 초(걸리는 시간 ts)의 τ */
export const manTau = (tauA: number, tauT: number, m: number, ts: number): number => tauA + (tauT - tauA) * S(ts <= 0 ? 1 : m / ts);
/** 조작에서 걸리는 시간 */
export const manTime = (dTau: number): number => 0.4 + 0.25 * Math.abs(dTau);

/** 자동 τ 에서 S 를 거꾸로: τ = 7S(u) 인 u(0~1) */
function invS(y: number): number {
  const v = clamp(y, 0, 1);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (S(mid) < v) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
/**
 * 「자동으로 보기」로 돌아갈 때, 지금 τ 와 같은 자세인 자동 시각 c(0~16).
 * dir ≥ 0 이면 조이는 구간(0.8~4.0), dir < 0 이면 푸는 구간(11.4~14.6)에서 찾는다. 두 곳 모두 핸들이 꽂혀 있고 주축은 서 있다.
 */
export function autoTimeFor(tau: number, dir: number): number {
  const u = invS(tau / 7);
  return dir >= 0 ? 0.8 + 3.2 * u : 11.4 + 3.2 * (1 - u);
}

// ───────────── 소용돌이 · 발의 이 (척 로컬 평면 x·y, 각은 +x 에서 +y 쪽) ─────────────
export const PITCH = 0.09;
export const R_SCROLL0 = 0.26;
/** 소용돌이 산 가운데 선의 감긴 각(라디안): 7.333 바퀴 */
export const PHI_MAX = TAU * (0.66 / PITCH);
/** 소용돌이 산 가운데 선의 반지름 */
export const ridgeR = (phi: number): number => R_SCROLL0 + (PITCH * phi) / TAU;

/** 발의 각(도) 과 발마다 이의 자리 c(안쪽 면에서 이 가운데까지, g = .47875 일 때) */
export const JAW_ANG = [30, 150, 270] as const;
export const TOOTH_C: readonly (readonly number[])[] = [
  [0.115, 0.205, 0.295],
  [0.145, 0.235, 0.325],
  [0.085, 0.175, 0.265]
];
export const G_TOOTH = 0.47875;
export const TOOTH_W = 0.03;
export const TOOTH_T_MAX = 0.11;

/** 이 곡선 ρ(ψ) = G_TOOTH + c + .09ψ/2π 가 |ρ sinψ| ≤ .11 인 ψ 의 범위 [lo, hi] */
export function toothPsiRange(c: number): [number, number] {
  const rho = (psi: number): number => G_TOOTH + c + (PITCH * psi) / TAU;
  const f = (psi: number): number => Math.abs(rho(psi) * Math.sin(psi)) - TOOTH_T_MAX;
  const solve = (sgn: number): number => {
    let lo = 0;
    let hi = sgn * 0.6;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (f(mid) < 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  return [solve(-1), solve(1)];
}

/** 이 하나의 폭 .03 띠를 발 로컬 (u', t) 다각형 두 줄(안쪽 가장자리 · 바깥쪽 가장자리)로 */
export function toothEdges(c: number, n = 20): { inner: V2[]; outer: V2[] } {
  const [lo, hi] = toothPsiRange(c);
  const inner: V2[] = [];
  const outer: V2[] = [];
  for (let k = 0; k <= n; k++) {
    const psi = lo + ((hi - lo) * k) / n;
    const rho = G_TOOTH + c + (PITCH * psi) / TAU;
    const ca = Math.cos(psi);
    const sa = Math.sin(psi);
    inner.push([(rho - TOOTH_W / 2) * ca - G_TOOTH, (rho - TOOTH_W / 2) * sa]);
    outer.push([(rho + TOOTH_W / 2) * ca - G_TOOTH, (rho + TOOTH_W / 2) * sa]);
  }
  return { inner, outer };
}

// ───────────── 판 기어 (뒷면, 이 48개) · 피니언 ─────────────
export const CROWN_N = 48;
// 판 기어 이 폭(반지름 방향)은 .75~.89. 곧은 이 피니언과 반지름 방향 이는 r .82 에서만 피치가 꼭 맞으므로, 폭을 줄이고 이를 얇게 해 양 끝에서도 서로 파고들지 않게 한다
// (2026-12-10 사용자 지적 고침: 전에는 r .74~.90·백래시 0 이라 양 끝에서 최대 .0065 파고들었다. 지금 최소 틈 .0022 — scratchpad d137\mesh.mjs)
export const CROWN_R0 = 0.75;
export const CROWN_R1 = 0.89;
/** 판 기어 이 반두께를 줄이는 양(백래시의 절반) */
export const CROWN_BACKLASH_HALF = 0.0085;
export const CROWN_RP = 0.82;
export const CROWN_Z_TIP = 0.4231;
export const CROWN_Z_ROOT = 0.5;
/** 피니언 축의 높이 z · 판 기어 피치면 z */
export const PIN_Z = 0.2521;
export const PIN_RA = 0.2394;
export const PIN_RF = 0.1624;
export const PIN_TEETH = 12;
export const PIN_RP = PIN_RA - (PIN_RA - PIN_RF) / 2.25;
export const CROWN_Z_PITCH = PIN_Z + PIN_RP;
export const PIN_ANG = [90, 210, 330] as const;
const TAN20 = Math.tan(20 * DEG);
/** 높이 z 에서 이의 반 두께(피치에서 .0537/2 − 백래시 반, 압력각 20°, 아래 끝이 이끝) */
export const crownHalf = (z: number): number => 0.5 * 0.0537 - CROWN_BACKLASH_HALF + TAN20 * (z - CROWN_Z_PITCH);
/** 이 k 의 가운데 각(β = 0 일 때 이골 하나가 90° 를 가운데로 함) */
export const crownCenter = (k: number): number => 90 * DEG + (TAU / CROWN_N) * (k + 0.5);

/** 이 k 의 여덟 꼭짓점(척 로컬 x, y, z) — 아래(이끝 z) 네 개 · 위(이뿌리 z) 네 개, 각 층은 안쪽-오른쪽 순 */
export function crownTooth(k: number): number[][] {
  const th = crownCenter(k);
  const out: number[][] = [];
  for (const z of [CROWN_Z_TIP, CROWN_Z_ROOT]) {
    const ph = crownHalf(z) / CROWN_RP;
    for (const [r, s] of [
      [CROWN_R0, -1],
      [CROWN_R1, -1],
      [CROWN_R1, 1],
      [CROWN_R0, 1]
    ] as const) {
      const a = th + s * ph;
      out.push([r * Math.cos(a), r * Math.sin(a), z]);
    }
  }
  return out;
}

// ───────────── 몸통 구멍 (피니언 구멍의 가로 단면 (t, z)) ─────────────
export const HOLE_R = 0.245;
export const HOLE_W = 0.3;
export const FLOOR_TOP = 0.4;
export const BODY_R = 1.0;
export const WALL_R_IN = 0.955;

/** 둥근 테의 안쪽 반지름 r 에서 옆으로 t 만큼 간 곳의 반지름 방향 거리 */
export const uOnCircle = (r: number, t: number): number => Math.sqrt(Math.max(0, r * r - t * t));
