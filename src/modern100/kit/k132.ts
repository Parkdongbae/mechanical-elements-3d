// 132 돌아가는 레이저 거리 센서 — 식(three 없음). 설계표 docs/modern100-sheets/132.md
// 좌표: 평면 x·z (센서 머리 축이 원점). 머리 각 a 는 위에서 보아 반시계, 방향 dir(a) = (cos a, −sin a) (머리 rotation.y = a 와 같은 쪽).
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export type V2 = [number, number];

/** 머리가 한 바퀴 도는 시간(초) */
export const T = 6;
/** 빛의 빠르기(m/s) */
export const C_LIGHT = 299792458;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (v: number, m: number): number => ((v % m) + m) % m;

// ───────────── 방 ─────────────
/** 벽의 안쪽 면: 좌우 x = ±1.90, 앞뒤 z = ±1.50 */
export const WALL_X = 1.9;
export const WALL_Z = 1.5;
/** 뒤 벽의 문틈(x 범위) */
export const GAP: V2 = [0.6, 1.2];
/** 문틈 밖에서 빛이 끝나는 자리(z = −2.0) */
export const BEAM_OUT_Z = 2.0;
/** 기둥 */
export const PILLAR = { x: -1.0, z: -0.7, r: 0.25 };
/** 상자: 가운데 x = bx, z 0.65~1.05, 반 폭 0.20 */
export const BOX = { z0: 0.65, z1: 1.05, half: 0.2, y0: 0.18, y1: 0.62 };
export const BOX_X0 = 0.6;
export const BOX_MIN = -1.3;
export const BOX_MAX = 1.3;
/** 빛의 면 높이, 나가는 빛이 시작하는 반지름 */
export const BEAM_Y = 0.48;
export const BEAM_R0 = 0.2;
export const RET_Y = 0.41;

// ───────────── 머리 각 ─────────────
/** 머리 각(시각만의 식, 6초에 2π). 되풀이 없이 계속 커진다 */
export const headAngle = (t: number): number => (TAU * t) / T;
export const dirOf = (a: number): V2 => [Math.cos(a), -Math.sin(a)];

// ───────────── 반직선 ─────────────
export type HitKind = 'right' | 'left' | 'front' | 'back' | 'box' | 'pillar' | 'gap';
export interface Hit {
  /** 빛이 면에 닿아 거리를 잴 수 있는가(문틈이면 false) */
  ok: boolean;
  /** 원점에서 닿은 자리까지 거리(문틈이면 뒤 벽 면까지) */
  d: number;
  kind: HitKind;
  /** 닿은 자리(x, z) */
  p: V2;
  /** 닿은 면의 바깥 법선(방 안쪽을 향함) */
  n: V2;
  /** 나가는 빛이 끝나는 거리: 닿으면 d, 문틈이면 z = −2.0 까지 */
  dBeam: number;
}

/** 원점에서 각 a 방향으로 쏜 반직선이 처음 만나는 면(상자 가운데 x = bx) */
export function ray(a: number, bx: number): Hit {
  const dx = Math.cos(a);
  const dz = -Math.sin(a);
  let best = Infinity;
  let kind: HitKind = 'right';
  let nx = 0;
  let nz = 0;
  // 벽(안쪽 면)
  if (dx > 1e-12) {
    const t = WALL_X / dx;
    if (t < best) (best = t), (kind = 'right'), (nx = -1), (nz = 0);
  } else if (dx < -1e-12) {
    const t = -WALL_X / dx;
    if (t < best) (best = t), (kind = 'left'), (nx = 1), (nz = 0);
  }
  if (dz > 1e-12) {
    const t = WALL_Z / dz;
    if (t < best) (best = t), (kind = 'front'), (nx = 0), (nz = -1);
  } else if (dz < -1e-12) {
    const t = -WALL_Z / dz;
    if (t < best) (best = t), (kind = 'back'), (nx = 0), (nz = 1);
  }
  const wallBest = best;
  const wallKind = kind;
  // 상자(2차원 칸 막대 교차)
  {
    const lo = [bx - BOX.half, BOX.z0];
    const hi = [bx + BOX.half, BOX.z1];
    const d = [dx, dz];
    let tmin = -Infinity;
    let tmax = Infinity;
    let axisMin = 0;
    let signMin = 0;
    let ok = true;
    for (let ax = 0; ax < 2; ax++) {
      if (Math.abs(d[ax]!) < 1e-12) {
        if (0 < lo[ax]! || 0 > hi[ax]!) ok = false;
        continue;
      }
      let t1 = lo[ax]! / d[ax]!;
      let t2 = hi[ax]! / d[ax]!;
      let s = -1; // t1 에서 들어가면 면의 법선은 −축(= 낮은 쪽 면)
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        s = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        axisMin = ax;
        signMin = s;
      }
      if (t2 < tmax) tmax = t2;
    }
    if (ok && tmax >= tmin && tmin > 0 && tmin < best) {
      best = tmin;
      kind = 'box';
      nx = axisMin === 0 ? signMin : 0;
      nz = axisMin === 1 ? signMin : 0;
    }
  }
  // 기둥
  {
    const ocx = -PILLAR.x;
    const ocz = -PILLAR.z;
    const b = ocx * dx + ocz * dz;
    const c0 = ocx * ocx + ocz * ocz - PILLAR.r * PILLAR.r;
    const disc = b * b - c0;
    if (disc > 0) {
      const t = -b - Math.sqrt(disc);
      if (t > 0 && t < best) {
        best = t;
        kind = 'pillar';
        const hx = t * dx;
        const hz = t * dz;
        nx = (hx - PILLAR.x) / PILLAR.r;
        nz = (hz - PILLAR.z) / PILLAR.r;
      }
    }
  }
  // 문틈: 가장 가까운 면이 뒤 벽이고 그 자리가 문틈 안이면 빛이 돌아오지 않는다
  if (kind === 'back' && best === wallBest && wallKind === 'back') {
    const hx = best * dx;
    if (hx > GAP[0] && hx < GAP[1]) {
      return { ok: false, d: best, kind: 'gap', p: [hx, best * dz], n: [0, 1], dBeam: BEAM_OUT_Z / -dz };
    }
  }
  return { ok: true, d: best, kind, p: [best * dx, best * dz], n: [nx, nz], dBeam: best };
}

/** 빛이 다녀온 시간(나노초): 2d / c */
export const roundTripNs = (d: number): number => ((2 * d) / C_LIGHT) * 1e9;

// ───────────── 거리 점 ─────────────
export const NDOT = 180;
/** 점 k 가 찍히는 머리 각 */
export const dotAngle = (k: number): number => 2 * k * DEG;
/** 점의 나이(0 ~ 2π): 머리가 점 k 를 지난 뒤 지나간 각 */
export const dotAge = (a: number, k: number): number => mod(a - dotAngle(k), TAU);
/** 나이 → 0~1 */
export const dotFrac = (age: number): number => age / TAU;
/** 점의 크기 배율 */
export const dotScale = (age: number): number => 1 - 0.4 * (age / TAU);

// ───────────── 벨트 ─────────────
export const BELT_D = 0.3;
export const R_HEAD = 0.126; // 벨트 두께 가운데 반지름
export const R_MOTOR = 0.046;
export const BELT_T = 0.012;
/** 두 풀리를 감는 열린 벨트의 접점 법선 각: cos θ = (R − r) / D (접점은 머리 쪽 R·모터 쪽 r 에서 같은 법선) */
export const BELT_NX = (R_HEAD - R_MOTOR) / BELT_D;
const BELT_NZ = Math.sqrt(1 - BELT_NX * BELT_NX);
export const BELT_THETA = Math.asin(BELT_NX);
const SEG_HEAD = R_HEAD * (Math.PI + 2 * BELT_THETA);
/** 곧은 가닥 하나의 길이 */
const SEG_STR = Math.sqrt(BELT_D * BELT_D - (R_HEAD - R_MOTOR) ** 2);
const SEG_MOTOR = R_MOTOR * (Math.PI - 2 * BELT_THETA);
/** 벨트 둘레(두께 가운데) */
export const BELT_LEN = SEG_HEAD + 2 * SEG_STR + SEG_MOTOR;
/** 앞쪽 곧은 가닥의 한가운데(길 위 s) */
export const BELT_FRONT_MID = SEG_HEAD + SEG_STR / 2;
/** 벨트 표시가 움직이는 빠르기: 머리 풀리 둘레 R·a */
export const beltS = (a: number): number => mod(R_HEAD * a, BELT_LEN);

/** 벨트 길 위 s(0 ≤ s < BELT_LEN) 의 점(두께 가운데에서 바깥쪽으로 off 만큼)과 진행 방향 각. 시작: 머리 뒤쪽 접점, 머리 풀리를 반시계로 돈다.
 *  위치 = 중심 + r(cos ψ, −sin ψ) (ψ 가 커지면 위에서 반시계) */
export function beltPoint(s: number, off: number, out: { x: number; z: number; ang: number }): void {
  let q = mod(s, BELT_LEN);
  // 접점 각(ψ): 뒤쪽(z −) 접점 +θc, 앞쪽(z +) 접점 −θc. θc = 90° − θ
  const th = Math.atan2(BELT_NZ, BELT_NX); // 법선의 크기각(앞쪽 접점의 −ψ)
  const rH = R_HEAD + off;
  const rM = R_MOTOR + off;
  if (q < SEG_HEAD) {
    const psi = th + q / R_HEAD; // 뒤쪽 접점(ψ = th)에서 늘어난다
    out.x = rH * Math.cos(psi);
    out.z = -rH * Math.sin(psi);
    // 진행 방향 = (−sin ψ, −cos ψ). (x, z) 방향 (dx, dz) → rotation.y 각 = atan2(−dz, dx)
    out.ang = Math.atan2(Math.cos(psi), -Math.sin(psi));
    return;
  }
  q -= SEG_HEAD;
  if (q < SEG_STR) {
    // 앞쪽 곧은 가닥: 머리 앞 접점 → 모터 앞 접점(x 가 늘어난다)
    const c0x = R_HEAD * BELT_NX;
    const c0z = R_HEAD * BELT_NZ;
    const c1x = BELT_D + R_MOTOR * BELT_NX;
    const c1z = R_MOTOR * BELT_NZ;
    const f = q / SEG_STR;
    out.x = c0x + (c1x - c0x) * f + off * BELT_NX;
    out.z = c0z + (c1z - c0z) * f + off * BELT_NZ;
    out.ang = Math.atan2(-(c1z - c0z), c1x - c0x);
    return;
  }
  q -= SEG_STR;
  if (q < SEG_MOTOR) {
    const psi = -th + q / R_MOTOR; // 앞쪽 접점(ψ = −th)에서 반시계로 +th 까지
    out.x = BELT_D + rM * Math.cos(psi);
    out.z = -rM * Math.sin(psi);
    out.ang = Math.atan2(Math.cos(psi), -Math.sin(psi));
    return;
  }
  q -= SEG_MOTOR;
  // 뒤쪽 곧은 가닥: 모터 뒤 접점 → 머리 뒤 접점(x 가 줄어든다)
  const d0x = BELT_D + R_MOTOR * BELT_NX;
  const d0z = -R_MOTOR * BELT_NZ;
  const d1x = R_HEAD * BELT_NX;
  const d1z = -R_HEAD * BELT_NZ;
  const f = q / SEG_STR;
  out.x = d0x + (d1x - d0x) * f + off * BELT_NX;
  out.z = d0z + (d1z - d0z) * f - off * BELT_NZ;
  out.ang = Math.atan2(-(d1z - d0z), d1x - d0x);
}

/** 모터 풀리 각. 미끄러지지 않는 벨트는 두께 가운데 줄(r .126·.046)이 두 풀리에서 같은 빠르기로 가므로
 *  모터는 머리의 R/r = .126/.046 ≈ 2.74배로 돈다(테 반지름 비 .12/.04 = 3 을 쓰면 모터 쪽 벨트 표시와 9.5% 어긋난다). 같은 쪽(반시계)으로 돈다 */
export const MOTOR_RATIO = R_HEAD / R_MOTOR;
export const motorAngle = (a: number): number => MOTOR_RATIO * a;

// ───────────── 시간 판 ─────────────
/** 1ns 의 폭, 0ns 의 x */
export const NS_W = 0.065;
export const NS_X0 = -1.75;
export const nsX = (ns: number): number => NS_X0 + NS_W * ns;
