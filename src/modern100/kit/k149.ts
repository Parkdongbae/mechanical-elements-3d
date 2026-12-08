// 149 도르래 활 — 식(three 없음). 설계표 docs/modern100-sheets/149.md
// 좌표는 그림 좌표(x 오른쪽, y 위, 활은 z 0 평면). 화살은 −x 쪽으로 당긴다. 각은 +x 에서 +y 쪽(반시계)으로 잰다.
// 검증(2026-12-08)에서 고침: 캠이 돈 각을 줄 길이가, 활 팔이 굽은 양을 케이블 길이가 지키도록 풀어 표로 만든다.
// 손에 드는 힘은 이 캠·케이블 모양과 미리 굽은 활 팔(곧은 용수철)로 계산한다(U = ½(w + 미리 굽힘)², F = dU/ds).
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** 부드러운 걸음 S(u) = u²(3 − 2u) */
export const S = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};
const ang = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

// ───────────── 시각만의 움직임(T = 10 초) ─────────────
export const PERIOD = 10;
/** 다 당긴 거리(오늬가 움직이는 거리) */
export const SMAX = 1.2;

/** 시각 t(음수도 된다)의 당긴 거리 s */
export function sAt(t: number): number {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  if (c < 0.5) return 0;
  if (c < 3.5) return SMAX * S((c - 0.5) / 3);
  if (c < 6) return SMAX;
  if (c < 9) return SMAX * (1 - S((c - 6) / 3));
  return 0;
}

// ───────────── 캠·케이블 치수 ─────────────
export const NOCK_Y = 1.72;
export const MIRROR_Y = 3.44; // 위·아래는 y = 1.72 를 사이에 둔 거울
export const mirrorY = (p: V2): V2 => [p[0], MIRROR_Y - p[1]];
/** 캠 뒤 테 반지름 / 캠 몸(줄 홈 바닥) 반지름 / 줄 중심이 지나는 반지름 */
export const CAM_R = 0.18;
export const CAM_BODY = 0.165;
export const RS = 0.173;
/** 굴대에서 캠 중심까지(치우침)와 그 처음 방향 */
export const CAM_OFF = 0.08;
export const CAM_PHI0 = -20 * DEG;
/** 처음에 캠 홈에 감긴 줄의 각 */
export const WRAP0 = 225 * DEG;
/** 케이블 감는 판: 몸 반지름 / 케이블 중심이 지나는 반지름 / 굴대에서 판 중심까지와 처음 방향 / 처음 감긴 각 */
export const DISC_BODY = 0.053;
export const RC = 0.058;
export const DISC_OFF = 0.04;
export const DISC_PHI0 = 10 * DEG;
export const WRAPC0 = 30 * DEG;
/** 위 굴대 높이, 활 팔이 굽을 때 굴대가 움직이는 방향(w = 1 당) */
export const AXLE_Y = 2.65;
export const DAX: V2 = [-0.06, -0.07];
/** 활 팔이 처음부터 굽어 있는 몫(다 당긴 굽음의 배수) */
export const PRELOAD = 5;

export function tangentFrom(p: V2, c: V2, r: number, smallX: boolean): { T: V2; L: number; alpha: number } {
  const dx = c[0] - p[0];
  const dy = c[1] - p[1];
  const d = Math.hypot(dx, dy);
  const phi = Math.atan2(dy, dx);
  const half = Math.asin(Math.min(1, r / d));
  const L = Math.sqrt(Math.max(0, d * d - r * r));
  const a1: V2 = [p[0] + L * Math.cos(phi + half), p[1] + L * Math.sin(phi + half)];
  const a2: V2 = [p[0] + L * Math.cos(phi - half), p[1] + L * Math.sin(phi - half)];
  const T = smallX === a1[0] < a2[0] ? a1 : a2;
  return { T, L, alpha: Math.atan2(T[1] - c[1], T[0] - c[0]) };
}
/** 점 q 에서 직선 a→b 에 내린 수선의 발 */
export function footOn(q: V2, a: V2, b: V2): V2 {
  const vx = b[0] - a[0];
  const vy = b[1] - a[1];
  const t = ((q[0] - a[0]) * vx + (q[1] - a[1]) * vy) / (vx * vx + vy * vy);
  return [a[0] + t * vx, a[1] + t * vy];
}
const dist = (a: V2, b: V2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** 놓았을 때 줄이 곧게 서도록(접점 x = 0) 고른 굴대 x */
export const AXLE_X = ((): number => {
  let lo = -0.3;
  let hi = 0.8;
  for (let k = 0; k < 60; k++) {
    const m = (lo + hi) / 2;
    const t = tangentFrom([0, NOCK_Y], [m + CAM_OFF * Math.cos(CAM_PHI0), AXLE_Y + CAM_OFF * Math.sin(CAM_PHI0)], RS, true);
    if (t.T[0] > 0) hi = m;
    else lo = m;
  }
  return (lo + hi) / 2;
})();

/** 위 굴대 자리(w = 활 팔이 굽은 양, 케이블 길이로 정해짐) */
export const axleUpper = (w: number): V2 => [AXLE_X + DAX[0] * w, AXLE_Y + DAX[1] * w];
/** 위 캠 중심 */
export const camCenterUpper = (th: number, w: number): V2 => {
  const a = axleUpper(w);
  return [a[0] + CAM_OFF * Math.cos(CAM_PHI0 + th), a[1] + CAM_OFF * Math.sin(CAM_PHI0 + th)];
};
/** 위 케이블 감는 판 중심 */
export const discCenterUpper = (th: number, w: number): V2 => {
  const a = axleUpper(w);
  return [a[0] + DISC_OFF * Math.cos(DISC_PHI0 + th), a[1] + DISC_OFF * Math.sin(DISC_PHI0 + th)];
};

export interface StringPose {
  nock: V2;
  /** 위 캠에 닿는 곳 */
  tangent: V2;
  /** 캠 중심에서 본 접점의 각 */
  alpha: number;
  /** 접점에서 못까지 감긴 각(라디안, 접점에서 시계 방향) */
  wrap: number;
  center: V2;
  axle: V2;
  /** 줄 쪽 팔: 굴대에서 줄 곧은 선까지 거리와 수선의 발 */
  arm: number;
  foot: V2;
}
export interface CablePose {
  /** 반대쪽 굴대(케이블 끝이 매인 곳) */
  end: V2;
  tangent: V2;
  alpha: number;
  /** 접점에서 못까지 감긴 각(라디안, 접점에서 반시계 방향) */
  wrap: number;
  center: V2;
  axle: V2;
  arm: number;
  foot: V2;
}

const S0 = tangentFrom([0, NOCK_Y], camCenterUpper(0, 0), RS, true);
/** 캠과 함께 도는 줄 끝 못의 자리(캠 중심 기준 각, θ = 0 일 때) */
export const STRING_PEG = S0.alpha - WRAP0;

/** 위 활줄: 오늬 N 에서 캠에 그은 접선 중 x 가 작은 쪽 접점과 남은 감김 */
export function stringUpper(s: number, th: number, w: number): StringPose {
  const c = camCenterUpper(th, w);
  const N: V2 = [-s, NOCK_Y];
  const t = tangentFrom(N, c, RS, true);
  const ax = axleUpper(w);
  const foot = footOn(ax, N, t.T);
  return { nock: N, tangent: t.T, alpha: t.alpha, wrap: WRAP0 + ang(t.alpha - S0.alpha) - th, center: c, axle: ax, arm: dist(ax, foot), foot };
}
const C0 = tangentFrom(mirrorY(axleUpper(0)), discCenterUpper(0, 0), RC, false);
/** 케이블 끝 못의 자리(판 중심 기준 각, θ = 0 일 때) */
export const CABLE_PEG = C0.alpha + WRAPC0;

/** 위 케이블: 위 감는 판의 +x 쪽 접점 → 아래 굴대 */
export function cableUpper(th: number, w: number): CablePose {
  const D = discCenterUpper(th, w);
  const ax = axleUpper(w);
  const end = mirrorY(ax);
  const t = tangentFrom(end, D, RC, false);
  const foot = footOn(ax, end, t.T);
  return { end, tangent: t.T, alpha: t.alpha, wrap: WRAPC0 + th - ang(t.alpha - C0.alpha), center: D, axle: ax, arm: dist(ax, foot), foot };
}

/** 줄 감긴 호 위의 점(f 0 = 접점, 1 = 못). 접점에서 시계 방향으로 감긴다 */
export function arcPoint(sp: StringPose, f: number): V2 {
  const a = sp.alpha - f * sp.wrap;
  return [sp.center[0] + RS * Math.cos(a), sp.center[1] + RS * Math.sin(a)];
}
/** 케이블 감긴 호 위의 점(f 0 = 접점, 1 = 못). 접점에서 반시계 방향으로 감긴다 */
export function cableArcPoint(cp: CablePose, f: number): V2 {
  const a = cp.alpha + f * cp.wrap;
  return [cp.center[0] + RC * Math.cos(a), cp.center[1] + RC * Math.sin(a)];
}

const L_STRING = S0.L + RS * WRAP0;
const L_CABLE = C0.L + RC * WRAPC0;
/** 캠 각 θ 에서 케이블 길이를 지키는 굽음 w */
function wOfTheta(th: number): number {
  let lo = -0.5;
  let hi = 3;
  for (let k = 0; k < 50; k++) {
    const m = (lo + hi) / 2;
    const cp = cableUpper(th, m);
    if (dist(cp.end, cp.tangent) + RC * cp.wrap - L_CABLE > 0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

// ───────────── 표: 당긴 거리 → 캠 각·굽음·힘·에너지 ─────────────
const NT = 240;
const thTab: number[] = [];
const wTab: number[] = [];
{
  let th = 0;
  for (let i = 0; i <= NT; i++) {
    const s = (SMAX * i) / NT;
    let lo = th - 0.05;
    let hi = th + 1;
    for (let k = 0; k < 50; k++) {
      const m = (lo + hi) / 2;
      const sp = stringUpper(s, m, wOfTheta(m));
      if (dist(sp.nock, sp.tangent) + RS * sp.wrap - L_STRING > 0) lo = m;
      else hi = m;
    }
    th = (lo + hi) / 2;
    thTab.push(th);
    wTab.push(wOfTheta(th));
  }
}
/** 다 당긴 굽음 */
export const W_MAX = wTab[NT]!;
const fTab: number[] = [];
{
  const wp = PRELOAD * W_MAX;
  const U = (w: number): number => 0.5 * (w + wp) * (w + wp);
  for (let i = 0; i <= NT; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(NT, i + 1);
    fTab.push(i === 0 ? 0 : (U(wTab[b]!) - U(wTab[a]!)) / (((b - a) / NT) * SMAX));
  }
  const fMax = Math.max(...fTab);
  for (let i = 0; i <= NT; i++) fTab[i] = fTab[i]! / fMax;
}
const eTab: number[] = [0];
for (let i = 1; i <= NT; i++) eTab.push(eTab[i - 1]! + 0.5 * (fTab[i - 1]! + fTab[i]!) * (SMAX / NT));

const lerpTab = (tab: number[], s: number): number => {
  const x = (clamp(s, 0, SMAX) / SMAX) * NT;
  const i = Math.min(NT - 1, Math.floor(x));
  return tab[i]! + (tab[i + 1]! - tab[i]!) * (x - i);
};
/** 캠이 돈 각(라디안) — 줄 길이를 지키도록 푼 값 */
export const thetaOf = (s: number): number => lerpTab(thTab, s);
/** 활 팔이 굽은 양(굴대 이동에 쓰는 값) — 케이블 길이를 지키도록 푼 값 */
export const bendOf = (s: number): number => lerpTab(wTab, s);
/** 손에 드는 힘(가장 큰 힘 = 1) */
export const force = (s: number): number => lerpTab(fTab, s);
/** 모인 에너지 E(s) = ∫ F ds */
export const energy = (s: number): number => lerpTab(eTab, s);
/** 다 당긴 도르래 활의 에너지 */
export const EMAX = eTab[NT]!;
/** 힘이 가장 큰 당긴 길이(0~1) */
export const PEAK_U = fTab.indexOf(1) / NT;

/** 보통 활: 다 당겼을 때 같은 가장 큰 힘, 힘은 거리에 비례 */
export const plainForce = (s: number): number => s / SMAX;
export const plainEnergy = (s: number): number => (s * s) / (2 * SMAX);

// ───────────── 그래프 판(그림 좌표) ─────────────
export const GX0 = -2.1;
export const GX1 = -1.23;
export const GY0 = 2.12;
export const GY1 = 2.78;
export const GZ = -0.29; // 판 앞면
export const graphX = (s: number): number => GX0 + ((GX1 - GX0) * s) / SMAX;
export const graphY = (f: number): number => GY0 + (GY1 - GY0) * f;

// ───────────── 조작 ─────────────
/** 조작 칸 값(0~100 %) → 당긴 거리 */
export const drawToS = (draw: number): number => (SMAX * clamp(draw, 0, 100)) / 100;

/** 목표를 향해 부드럽게 따라가기(dt 는 절댓값을 쓴다) */
export function chase(cur: number, target: number, dt: number): number {
  const a = 1 - Math.exp(-7 * Math.abs(dt));
  return clamp(cur + (target - cur) * a, 0, SMAX);
}

/** 자동으로 돌아가는 시간 */
export const RETURN_T = 0.7;
/** 돌아가는 중 값: 시작 값 s0 에서 지금의 자동 값으로 S 곡선으로 섞는다(끝에서 자동과 속도까지 이어진다) */
export function blendBack(s0: number, sAuto: number, u: number): number {
  return s0 + S(u) * (sAuto - s0);
}
