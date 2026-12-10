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

// ═════════════ 방 지도 그리기(넷째 단계) ═════════════
// 방 평면 좌표 (u, w): u 는 세계 x 쪽, w 는 세계 z 쪽. 실제 방은 세계 x = u + ROOM_CX, 지도 판은 x = u + MAP_CX(같은 크기).
// 각 θ 의 방향 dir(θ) = (cos θ, −sin θ) — 앞 단계의 머리 각과 같은 쪽(위에서 보아 반시계).
export const ROOM_CX = -1.1;
export const MAP_CX = 1.1;
/** 방의 안쪽 면. 칸막이 벽이 왼쪽 벽에서 오른쪽으로 뻗어 앞방·뒷방을 나누고, 오른쪽에 지나다니는 틈(u 0.20~0.90)이 있다. 왼쪽 벽 앞방 쪽에 문틈 */
export const R2 = {
  u0: -0.9,
  u1: 0.9,
  w0: -1.35,
  w1: 1.35,
  partU1: 0.2,
  partW0: -0.2,
  partW1: -0.14,
  doorW0: 0.55,
  doorW1: 0.95,
  wallT: 0.06,
  wallY1: 0.31,
  frontY1: 0.29
};
/** 로봇 센서의 빛 높이 */
export const R2_BEAM_Y = 0.27;
/** 가구 상자: 막대 값 bx 의 절반만큼 옮긴다(방이 좁아서). w 0.73~0.97, 반 폭 0.16, 높이 y .18~.34 */
export const BOX2 = { w0: 0.73, w1: 0.97, hu: 0.16, y1: 0.34, scale: 0.5 };
export const box2U = (bx: number): number => BOX2.scale * bx;
/** 로봇 몸통 반지름, 센서 머리 반지름, 바퀴 반지름·옆 거리 */
export const ROBOT_R = 0.13;
export const RHEAD_R = 0.045;
export const WHEEL_R = 0.03;
export const WHEEL_B = 0.135;
/** 한 바퀴에 재는 방향 수(3° 마다) */
export const NRAY = 120;
export const RAY_STEP = TAU / NRAY;

/** 뒷방의 서랍장(고정): 뒷방 오른쪽 자리에서 뒤 벽 왼쪽을 가린다. y .18~.36 */
export const DRESSER = { u0: -0.15, u1: 0.15, w0: -1.2, w1: -0.98, y1: 0.36 };
export type SegKind = 'wall' | 'part' | 'box' | 'furn' | 'gap';
export interface Seg {
  a: V2;
  b: V2;
  /** 빈 곳(방 안)을 향하는 법선 */
  n: V2;
  kind: SegKind;
  len: number;
}
const seg = (a: V2, b: V2, n: V2, kind: SegKind): Seg => ({ a, b, n, kind, len: Math.hypot(b[0] - a[0], b[1] - a[1]) });

/** 방의 면(선분) 목록. 벽·칸막이는 늘 같고, 상자 면 4개는 bx 에 따라 옮겨진다 */
export function roomSegs(bx: number): Seg[] {
  const r = R2;
  const s: Seg[] = [
    seg([r.u0, r.w0], [r.u1, r.w0], [0, 1], 'wall'), // 뒤 벽
    seg([r.u1, r.w0], [r.u1, r.w1], [-1, 0], 'wall'), // 오른 벽
    seg([r.u0, r.w1], [r.u1, r.w1], [0, -1], 'wall'), // 앞 벽
    seg([r.u0, r.w0], [r.u0, r.doorW0], [1, 0], 'wall'), // 왼 벽(문틈 뒤쪽)
    seg([r.u0, r.doorW1], [r.u0, r.w1], [1, 0], 'wall'), // 왼 벽(문틈 앞쪽)
    seg([r.u0, r.doorW0], [r.u0, r.doorW1], [1, 0], 'gap'), // 문틈(빛이 나가 돌아오지 않는다)
    seg([r.u0, r.partW0], [r.partU1, r.partW0], [0, -1], 'part'), // 칸막이 뒷면(뒷방 쪽)
    seg([r.u0, r.partW1], [r.partU1, r.partW1], [0, 1], 'part'), // 칸막이 앞면(앞방 쪽)
    seg([r.partU1, r.partW0], [r.partU1, r.partW1], [1, 0], 'part') // 칸막이 끝면
  ];
  const D = DRESSER;
  s.push(
    seg([D.u0, D.w1], [D.u1, D.w1], [0, 1], 'furn'),
    seg([D.u0, D.w0], [D.u1, D.w0], [0, -1], 'furn'),
    seg([D.u0, D.w0], [D.u0, D.w1], [-1, 0], 'furn'),
    seg([D.u1, D.w0], [D.u1, D.w1], [1, 0], 'furn')
  );
  const c = box2U(bx);
  const u0 = c - BOX2.hu;
  const u1 = c + BOX2.hu;
  s.push(
    seg([u0, BOX2.w0], [u1, BOX2.w0], [0, -1], 'box'),
    seg([u0, BOX2.w1], [u1, BOX2.w1], [0, 1], 'box'),
    seg([u0, BOX2.w0], [u0, BOX2.w1], [-1, 0], 'box'),
    seg([u1, BOX2.w0], [u1, BOX2.w1], [1, 0], 'box')
  );
  return s;
}
/** 「아직 모르는 벽」 셈에 넣는 벽·칸막이 면의 모두 길이(문틈·상자 빼고) */
export const WALL_TOTAL = roomSegs(0)
  .filter((q) => q.kind === 'wall' || q.kind === 'part')
  .reduce((acc, q) => acc + q.len, 0);

export interface Hit2 {
  ok: boolean;
  d: number;
  /** 처음 만난 선분 번호(없으면 −1) */
  si: number;
  p: V2;
  /** 나가는 빛의 끝(닿으면 d, 문틈이면 방 밖 u = −1.06 까지) */
  dBeam: number;
}

/** 점 o 에서 각 θ 로 쏜 반직선이 처음 만나는 선분(광선–선분 교차). 문틈이면 ok = false */
export function rayRoom(ou: number, ow: number, th: number, segs: readonly Seg[]): Hit2 {
  const du = Math.cos(th);
  const dw = -Math.sin(th);
  let best = Infinity;
  let bi = -1;
  for (let i = 0; i < segs.length; i++) {
    const q = segs[i]!;
    const eu = q.b[0] - q.a[0];
    const ew = q.b[1] - q.a[1];
    const den = du * ew - dw * eu;
    if (Math.abs(den) < 1e-12) continue;
    const au = q.a[0] - ou;
    const aw = q.a[1] - ow;
    const t = (au * ew - aw * eu) / den;
    const s = (au * dw - aw * du) / den;
    if (t > 1e-9 && s >= -1e-9 && s <= 1 + 1e-9 && t < best) {
      best = t;
      bi = i;
    }
  }
  const p: V2 = [ou + best * du, ow + best * dw];
  if (bi < 0) return { ok: false, d: 0, si: -1, p: [ou, ow], dBeam: 0 };
  if (segs[bi]!.kind === 'gap') {
    const tOut = du < -1e-9 ? (R2.u0 - 0.16 - ou) / du : best;
    return { ok: false, d: best, si: bi, p, dBeam: tOut };
  }
  return { ok: true, d: best, si: bi, p, dBeam: best };
}

/** 스캔 자리 넷(로봇 가운데)과 그 자리에 올 때의 몸통 방향. 앞방 왼쪽 → 앞방 오른쪽 → (틈으로) 뒷방 오른쪽 → 뒷방 왼쪽 */
export const SPOTS: V2[] = [
  [-0.35, 0.45],
  [0.5, 0.25],
  [0.55, -0.75],
  [-0.45, -0.7]
];
/** 처음 자리로 돌아가는 길(칸막이를 돌아서): 뒷방 왼쪽 → A → B → 처음 자리 */
export const RETURN_WAY: V2[] = [
  [0.5, -0.45],
  [0.45, 0.15],
  [-0.35, 0.45]
];
/** 바퀴가 돈 양으로 짐작한 자리의 어긋남(그 자리로 가는 길 끝에서): du, dw, 방향(rad). 첫 자리는 지도의 기준이라 없음 */
export const ODO_ERR: [number, number, number][] = [
  [0, 0, 0],
  [0.07, 0.05, 5 * DEG],
  [-0.06, 0.06, -6 * DEG],
  [0.06, -0.07, 6 * DEG]
];
export const headingOf = (du: number, dw: number): number => Math.atan2(-dw, du);
/** −π~π 로 줄인 각 차이 */
export const angDiff = (a: number, b: number): number => mod(b - a + Math.PI, TAU) - Math.PI;

export const SCAN_T = 2.0;
export const MERGE_T = 2.0;
export const MERGE_T0 = 1.4;
export const LINES_T = 0.7;
export const DONE_T = 2.0;
const DRIVE_V = 0.9;
const RET_V = 1.2;

export type PhaseKind = 'scan' | 'merge' | 'lines' | 'turn' | 'drive' | 'done';
export interface Phase {
  kind: PhaseKind;
  t0: number;
  t1: number;
  /** scan·merge·lines: 그 자리 번호. turn·drive: 가는 자리 번호(돌아가는 길이면 4) */
  k: number;
  /** 시작·끝 자세(참 자리) */
  p0: V2;
  p1: V2;
  h0: number;
  h1: number;
  /** 시작·끝의 왼·오른 바퀴가 굴러간 거리(누적) */
  wl0: number;
  wr0: number;
  wl1: number;
  wr1: number;
  /** 시작·끝의 지나온 길 길이(누적) */
  s0: number;
  s1: number;
}

export interface PathSample {
  p: V2;
  /** 이 점이 놓인 길의 자리 번호(1~3 은 바퀴 어긋남이 있는 길, 4 는 돌아가는 길) */
  leg: number;
  /** 그 길 안에서의 비율 0~1 */
  frac: number;
  s: number;
}

function buildTimeline(): { phases: Phase[]; period: number; alpha0: number[]; samples: PathSample[] } {
  const phases: Phase[] = [];
  const samples: PathSample[] = [];
  const last = RETURN_WAY[RETURN_WAY.length - 1]!;
  const prevW = RETURN_WAY[RETURN_WAY.length - 2]!;
  let h = headingOf(last[0] - prevW[0], last[1] - prevW[1]); // 처음 방향 = 돌아와 닿을 때의 방향(되풀이에서 튀지 않게)
  let p: V2 = [SPOTS[0]![0], SPOTS[0]![1]];
  let t = 0;
  let wl = 0;
  let wr = 0;
  let s = 0;
  const alpha0: number[] = [];
  const stay = (kind: PhaseKind, k: number, dur: number): void => {
    phases.push({ kind, t0: t, t1: t + dur, k, p0: p, p1: p, h0: h, h1: h, wl0: wl, wr0: wr, wl1: wl, wr1: wr, s0: s, s1: s });
    t += dur;
  };
  const go = (to: V2, k: number, v: number): void => {
    const du = to[0] - p[0];
    const dw = to[1] - p[1];
    const L = Math.hypot(du, dw);
    const hTo = h + angDiff(h, headingOf(du, dw));
    const turnT = 0.25 + (Math.abs(hTo - h) / Math.PI) * 0.6;
    const dh = hTo - h;
    phases.push({ kind: 'turn', t0: t, t1: t + turnT, k, p0: p, p1: p, h0: h, h1: hTo, wl0: wl, wr0: wr, wl1: wl - WHEEL_B * dh, wr1: wr + WHEEL_B * dh, s0: s, s1: s });
    t += turnT;
    h = hTo;
    wl -= WHEEL_B * dh;
    wr += WHEEL_B * dh;
    const driveT = 0.35 + L / v;
    const n = Math.max(1, Math.round(L / 0.05));
    for (let i = 1; i <= n; i++) {
      const f = i / n;
      samples.push({ p: [p[0] + du * f, p[1] + dw * f], leg: k, frac: f, s: s + L * f });
    }
    phases.push({ kind: 'drive', t0: t, t1: t + driveT, k, p0: p, p1: [to[0], to[1]], h0: h, h1: h, wl0: wl, wr0: wr, wl1: wl + L, wr1: wr + L, s0: s, s1: s + L });
    t += driveT;
    p = [to[0], to[1]];
    wl += L;
    wr += L;
    s += L;
  };
  for (let k = 0; k < SPOTS.length; k++) {
    if (k > 0) go(SPOTS[k]!, k, DRIVE_V);
    alpha0.push(mod((TAU * t) / SCAN_T, TAU));
    stay('scan', k, SCAN_T);
    stay('merge', k, k === 0 ? MERGE_T0 : MERGE_T);
    stay('lines', k, LINES_T);
  }
  // 다 그린 지도를 보이는 시간: 되풀이 길이가 SCAN_T 의 배수가 되게 늘린다(센서 머리 각이 되풀이에서 튀지 않게)
  const doneAt = phases.length;
  stay('done', 3, DONE_T);
  for (const wpt of RETURN_WAY) go(wpt, 4, RET_V);
  const raw = t;
  const period = Math.ceil(raw / SCAN_T - 1e-9) * SCAN_T;
  const extra = period - raw;
  if (extra > 1e-9) {
    phases[doneAt]!.t1 += extra;
    for (let i = doneAt + 1; i < phases.length; i++) {
      phases[i]!.t0 += extra;
      phases[i]!.t1 += extra;
    }
  }
  return { phases, period, alpha0, samples };
}
const TL = buildTimeline();
export const PHASES = TL.phases;
/** 방 지도 그리기 한 번의 길이(초) */
export const P2 = TL.period;
/** 자리 k 의 스캔을 시작할 때 센서 머리 각(몸통 기준) — 점 j 의 몸통 기준 각은 alpha0[k] + j·3° */
export const SCAN_ALPHA0 = TL.alpha0;
export const PATH_SAMPLES = TL.samples;
/** 자리 k 에서 스캔할 때의 몸통 방향 */
export const SPOT_H = PHASES.filter((q) => q.kind === 'scan').map((q) => q.h0);
export const H_START = PHASES[0]!.h0;
/** 센서 머리 각(몸통 기준): 2초에 한 바퀴, 시각만의 식 */
export const head2Angle = (t: number): number => (TAU * t) / SCAN_T;

const smooth = (u: number): number => u * u * (3 - 2 * u);

/** 한 자리의 스캔 결과(점 j = 0~119) */
export interface Scan2 {
  ok: Uint8Array;
  d: Float32Array;
  dBeam: Float32Array;
  si: Int16Array;
  /** 몸통 기준 각 */
  rel: Float32Array;
  /** 방 좌표의 닿은 자리 */
  pu: Float32Array;
  pw: Float32Array;
  /** 앞 자리들에서 본 적 없는 벽에 찍힌 점(지도에서 크게) */
  isNew: Uint8Array;
  count: number;
  newCount: number;
}
export interface Run {
  si: number;
  a: V2;
  b: V2;
  len: number;
}
export interface Survey {
  bx: number;
  segs: Seg[];
  scans: Scan2[];
  /** runs[k]: 자리 0~k 의 점을 이은 벽 선 */
  runs: Run[][];
  /** seen[k]: 자리 0~k 에서 빛이 닿을 수 있는 벽·칸막이 길이의 비율(0~1) */
  seen: number[];
}
/** 점을 잇는 가장 먼 간격 */
export const RUN_GAP = 0.32;
/** 점은 면에서 이만큼 앞에 놓는다 */
export const DOT_IN = 0.012;

/** 상자 자리 bx 에서 네 자리의 스캔, 벽 선, 본 벽의 비율을 모두 셈한다(상자를 옮겼을 때만 다시 부른다) */
export function survey(bx: number): Survey {
  const segs = roomSegs(bx);
  const scans: Scan2[] = [];
  for (let k = 0; k < SPOTS.length; k++) {
    const o = SPOTS[k]!;
    const sc: Scan2 = {
      ok: new Uint8Array(NRAY),
      d: new Float32Array(NRAY),
      dBeam: new Float32Array(NRAY),
      si: new Int16Array(NRAY),
      rel: new Float32Array(NRAY),
      pu: new Float32Array(NRAY),
      pw: new Float32Array(NRAY),
      isNew: new Uint8Array(NRAY),
      count: 0,
      newCount: 0
    };
    for (let j = 0; j < NRAY; j++) {
      const rel = SCAN_ALPHA0[k]! + j * RAY_STEP;
      const h = rayRoom(o[0], o[1], SPOT_H[k]! + rel, segs);
      sc.ok[j] = h.ok ? 1 : 0;
      sc.d[j] = h.d;
      sc.dBeam[j] = h.dBeam;
      sc.si[j] = h.si;
      sc.rel[j] = rel;
      sc.pu[j] = h.p[0];
      sc.pw[j] = h.p[1];
      if (h.ok) sc.count++;
    }
    // 앞 자리들의 점이 같은 면에서 0.12 안에 없으면 「새로 본 벽」
    for (let j = 0; j < NRAY; j++) {
      if (sc.ok[j] === 0) continue;
      let isNew = 1;
      for (let m = 0; m < k && isNew === 1; m++) {
        const pr = scans[m]!;
        for (let i = 0; i < NRAY; i++) {
          if (pr.ok[i] === 1 && pr.si[i] === sc.si[j] && Math.hypot(pr.pu[i]! - sc.pu[j]!, pr.pw[i]! - sc.pw[j]!) < 0.12) {
            isNew = 0;
            break;
          }
        }
      }
      sc.isNew[j] = isNew;
      sc.newCount += isNew;
    }
    scans.push(sc);
  }
  // 벽 선: 자리 0~k 의 점을 면마다 모아 줄 세우고, 간격이 RUN_GAP 이하인 이웃끼리 곧게 잇는다
  const runs: Run[][] = [];
  for (let k = 0; k < SPOTS.length; k++) {
    const out: Run[] = [];
    for (let si = 0; si < segs.length; si++) {
      const q = segs[si]!;
      if (q.kind === 'gap') continue;
      const ts: number[] = [];
      for (let m = 0; m <= k; m++) {
        const sc = scans[m]!;
        for (let j = 0; j < NRAY; j++) {
          if (sc.ok[j] === 1 && sc.si[j] === si) {
            ts.push(((sc.pu[j]! - q.a[0]) * (q.b[0] - q.a[0]) + (sc.pw[j]! - q.a[1]) * (q.b[1] - q.a[1])) / q.len);
          }
        }
      }
      ts.sort((x, y) => x - y);
      let i0 = 0;
      for (let i = 1; i <= ts.length; i++) {
        if (i === ts.length || ts[i]! - ts[i - 1]! > RUN_GAP) {
          if (i - 1 > i0) {
            const ta = ts[i0]!;
            const tb = ts[i - 1]!;
            const eu = (q.b[0] - q.a[0]) / q.len;
            const ew = (q.b[1] - q.a[1]) / q.len;
            out.push({ si, a: [q.a[0] + eu * ta, q.a[1] + ew * ta], b: [q.a[0] + eu * tb, q.a[1] + ew * tb], len: tb - ta });
          }
          i0 = i;
        }
      }
    }
    runs.push(out);
  }
  // 본 벽의 비율: 벽·칸막이 면을 0.02 마다 나눈 점 가운데, 자리 0~k 의 어느 하나에서 가리는 것 없이 보이는 점의 비율
  const seen: number[] = [];
  const samp: { si: number; p: V2 }[] = [];
  for (let si = 0; si < segs.length; si++) {
    const q = segs[si]!;
    if (q.kind !== 'wall' && q.kind !== 'part') continue;
    const n = Math.max(1, Math.round(q.len / 0.02));
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      samp.push({ si, p: [q.a[0] + (q.b[0] - q.a[0]) * f, q.a[1] + (q.b[1] - q.a[1]) * f] });
    }
  }
  const vis = new Uint8Array(samp.length);
  for (let k = 0; k < SPOTS.length; k++) {
    const o = SPOTS[k]!;
    let cnt = 0;
    for (let i = 0; i < samp.length; i++) {
      if (vis[i] === 0) {
        const sp = samp[i]!;
        const q = segs[sp.si]!;
        const vu = sp.p[0] - o[0];
        const vw = sp.p[1] - o[1];
        if (q.n[0] * vu + q.n[1] * vw < 0) {
          const dist = Math.hypot(vu, vw);
          const h = rayRoom(o[0], o[1], headingOf(vu, vw), segs);
          if (h.si === sp.si && Math.abs(h.d - dist) < 1e-6 + 1e-6 * dist) vis[i] = 1;
        }
      }
      cnt += vis[i]!;
    }
    seen.push(cnt / samp.length);
  }
  return { bx, segs, scans, runs, seen };
}

/** 지금 무엇을 하는가(시각만의 식) */
export interface State2 {
  phase: Phase;
  /** 그 단계 안에서의 비율 0~1 */
  f: number;
  /** 로봇 참 자리와 몸통 방향 */
  p: V2;
  h: number;
  wl: number;
  wr: number;
  /** 지나온 길 길이 */
  s: number;
  /** 지도 위 로봇 표시(바퀴로 짐작한 자리, 맞추고 나면 참 자리) */
  mp: V2;
  mh: number;
  /** 바퀴 어긋남이 남아 있는 길(1~3, 없으면 0)과 그 크기 비율(0~1) */
  errLeg: number;
  errG: number;
  /** 지도에 내려앉은 스캔 수(0~4) */
  landed: number;
  /** 방에서 점·빛을 보이는 스캔(없으면 −1)과 이번에 찍힌 점 수(0~120) */
  cur: number;
  fired: number;
  /** 떠 있는 「이번 스캔」 묶음: 보이는가, 자세, 들린 높이 */
  lift: boolean;
  lp: V2;
  lh: number;
  ly: number;
  /** 벽 선: 다 그린 묶음 번호(−1 없음), 자라는 묶음 번호(−1 없음)와 비율 */
  linesFull: number;
  linesGrow: number;
  linesP: number;
}

export function phaseAt(t: number): number {
  const tau = mod(t, P2);
  let lo = 0;
  let hi = PHASES.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (PHASES[mid]!.t0 <= tau) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** 자동: 시각 t 의 상태 */
export function state2(t: number, out?: State2): State2 {
  const tau = mod(t, P2);
  const ph = PHASES[phaseAt(t)]!;
  const f = clamp((tau - ph.t0) / (ph.t1 - ph.t0), 0, 1);
  const o: State2 =
    out ??
    ({ p: [0, 0], mp: [0, 0], lp: [0, 0] } as unknown as State2);
  o.phase = ph;
  o.f = f;
  let g = f;
  if (ph.kind === 'turn' || ph.kind === 'drive') g = smooth(f);
  o.p[0] = ph.p0[0] + (ph.p1[0] - ph.p0[0]) * g;
  o.p[1] = ph.p0[1] + (ph.p1[1] - ph.p0[1]) * g;
  o.h = ph.h0 + (ph.h1 - ph.h0) * g;
  o.wl = ph.wl0 + (ph.wl1 - ph.wl0) * g;
  o.wr = ph.wr0 + (ph.wr1 - ph.wr0) * g;
  o.s = ph.s0 + (ph.s1 - ph.s0) * g;
  // 바퀴 어긋남: 자리 k(1~3)로 가는 길에서 커지고, 그 자리의 합치기에서 벽 모양을 맞대어 없앤다
  o.errLeg = 0;
  o.errG = 0;
  const k = ph.k;
  if (k >= 1 && k <= 3) {
    if (ph.kind === 'drive') (o.errLeg = k), (o.errG = g);
    else if (ph.kind === 'scan') (o.errLeg = k), (o.errG = 1);
    else if (ph.kind === 'merge') {
      o.errLeg = k;
      o.errG = f < 0.5 ? 1 : f < 0.8 ? 1 - smooth((f - 0.5) / 0.3) : 0;
    }
  }
  const e = ODO_ERR[o.errLeg]!;
  o.mp[0] = o.p[0] + e[0] * o.errG;
  o.mp[1] = o.p[1] + e[1] * o.errG;
  o.mh = o.h + e[2] * o.errG;
  // 지도에 얹힌 스캔 수·방의 점
  if (ph.kind === 'scan') (o.landed = k), (o.cur = k), (o.fired = Math.min(NRAY, Math.floor(f * NRAY + 1e-9) + 1));
  else if (ph.kind === 'merge') (o.landed = k), (o.cur = k), (o.fired = NRAY);
  else if (ph.kind === 'lines') (o.landed = k + 1), (o.cur = k), (o.fired = NRAY);
  else if (ph.kind === 'done') (o.landed = 4), (o.cur = 3), (o.fired = NRAY);
  else (o.landed = k <= 3 ? k : 4), (o.cur = -1), (o.fired = 0);
  // 떠 있는 「이번 스캔」 묶음: 로봇 기준(로봇의 앞이 지도의 위쪽)으로 바퀴로 짐작한 자리에 띄워 두었다가
  // → 로봇이 돈 만큼 돌림 → 앞 점들과 겹치는 벽 모양을 맞대어 자리를 고치며 내려앉음
  o.lift = false;
  const LIFT = 0.15;
  if (ph.kind === 'scan' || ph.kind === 'merge') {
    const tgtU = SPOTS[k]![0];
    const tgtW = SPOTS[k]![1];
    const tgtH = SPOT_H[k]!;
    const eu = ODO_ERR[k]![0];
    const ew = ODO_ERR[k]![1];
    const eh = ODO_ERR[k]![2];
    // dir(90°) = (0, −1): 지도의 위쪽(뒤 벽 쪽). 첫 자리는 지도의 기준이라 처음부터 그 방향 그대로 둔다
    const hUp = k === 0 ? tgtH : Math.PI / 2;
    const hOdo = hUp + angDiff(hUp, tgtH + eh);
    let u = tgtU + eu;
    let w = tgtW + ew;
    let hh = hUp;
    let y = LIFT;
    let show = true;
    if (ph.kind === 'merge') {
      if (f < 0.5) {
        hh = hUp + (hOdo - hUp) * smooth(f / 0.5);
      } else {
        const q = smooth(clamp((f - 0.5) / 0.3, 0, 1));
        u = tgtU + eu * (1 - q);
        w = tgtW + ew * (1 - q);
        hh = hOdo - eh * q;
        y = LIFT * (1 - q);
        show = f < 0.8;
      }
    }
    o.lift = show;
    o.lp[0] = u;
    o.lp[1] = w;
    o.lh = hh;
    o.ly = y;
    // 내려앉은 뒤(합치기 끝 무렵)에는 지도 점으로 바꾼다
    if (ph.kind === 'merge' && !show) o.landed = k + 1;
  }
  // 벽 선
  o.linesGrow = -1;
  o.linesP = 0;
  o.linesFull = o.landed - 1;
  if (ph.kind === 'lines') {
    o.linesFull = k - 1;
    o.linesGrow = k;
    o.linesP = smooth(f);
  } else if (ph.kind === 'merge') {
    o.linesFull = k - 1;
  } else if (ph.kind === 'scan') {
    o.linesFull = k - 1;
  }
  return o;
}

/** 손으로 「스캔한 자리 수」 n(1~4)을 고른 상태: 로봇은 자리 n−1 에 멈춰 계속 돌며 재고, 지도에는 자리 0~n−1 이 다 얹혀 있다 */
export function state2Manual(n: number, out: State2): State2 {
  const k = clamp(Math.round(n), 1, 4) - 1;
  const ph = PHASES.find((q) => q.kind === 'lines' && q.k === k)!;
  out.phase = ph;
  out.f = 1;
  out.p[0] = ph.p1[0];
  out.p[1] = ph.p1[1];
  out.h = ph.h1;
  out.wl = ph.wl1;
  out.wr = ph.wr1;
  out.s = ph.s1;
  out.mp[0] = ph.p1[0];
  out.mp[1] = ph.p1[1];
  out.mh = ph.h1;
  out.errLeg = 0;
  out.errG = 0;
  out.landed = k + 1;
  out.cur = k;
  out.fired = NRAY;
  out.lift = false;
  out.linesFull = k;
  out.linesGrow = -1;
  out.linesP = 0;
  return out;
}
