// 유조선 공법 체험의 물리(평면 2차원: x = 방조제를 따라, z = 바다(-) → 안쪽(+)). three 없이 숫자만 다룬다.
// 좌표 단위 1 = 1 m(장면과 같음). 속도·힘 크기는 원리를 보이려고 정한 값이고 실제 현장의 값이 아니다.
//
// 물살: 밀물이 바다에서 틈으로 몰려 들어간다. 틈 안은 빠르기 U(×1 = 틈이 그대로일 때), 바다 쪽은 틈 입구를 향해
// 모여드는 흐름(넓은 곳일수록 느림 — 흐르는 양이 같으므로 빠르기 × 둘레 ≈ 일정), 안쪽은 퍼져 나가는 물줄기.
// 배: 질량 1 로 둔 강체(위치·속도·방향·돌기). 길이 방향으로 잘 나가고 옆으로는 물에 크게 버틴다.
//     예인선이 길이 방향으로 끌고(세기), 뱃머리를 돌린다(방향). 물살은 배 몸 다섯 곳에서 따로 받는다.

export const GAP_HALF = 135; // 남은 틈 270 m 의 절반
export const DIKE_HALF = 18; // 물높이에서 방조제 반폭(바다 쪽 면 z = -18)
export const DEPTH = 16; // 틈 자리의 물 깊이(바닥 y = -16)
export const SHIP_L = 340; // 장면 속 배 모형(숫자는 화면에 쓰지 않는다)
export const SHIP_B = 56;
export const SHIP_D = 28;
export const DRAFT_EMPTY = 8; // 빈 배의 잠긴 깊이
export const DRAFT_FULL = 24; // 탱크를 다 채웠을 때 떠 있다면 잠길 깊이(바닥이 먼저 막는다)

export type Level = 0 | 1; // 0 쉬움, 1 보통

export interface LevelSpec {
  /** 틈 안 물살 빠르기(장면 단위 m/s) */
  u: number;
  /** 가운데에서 어긋나도 되는 거리 m */
  tolX: number;
  /** 방조제와 각도 허용(rad) */
  tolA: number;
  /** 닿을 때 길이 방향 빠르기 허용 m/s */
  tolV: number;
  /** 제한 시간 s */
  time: number;
  /** 메우기에 필요한 트럭 수 */
  loads: number;
}

export const LEVELS: Record<Level, LevelSpec> = {
  0: { u: 2.4, tolX: 30, tolA: (12 * Math.PI) / 180, tolV: 2.6, time: 260, loads: 6 },
  1: { u: 3.0, tolX: 20, tolA: (7 * Math.PI) / 180, tolV: 1.5, time: 220, loads: 10 }
};

/** 틈 입구 둘레에서 물살이 틈 빠르기와 같아지는 거리(반원 둘레 π r = 틈 너비) */
const R0 = (2 * GAP_HALF) / Math.PI;

export interface Vec {
  x: number;
  z: number;
}

/**
 * 한 점의 물살(m/s). u = 틈 안 빠르기, open = 틈이 열린 정도(배·메움으로 막히면 줄어듦, 0~1).
 * open 은 흐르는 양에 곱한다 — 틈이 막히면 바다 쪽 모여드는 흐름도 함께 약해진다.
 * cap: 바다 쪽 빠르기 상한(틈 빠르기에 대한 비). 배 물리는 배 몸 전체가 받는 평균이라 입구 바로 앞의 센 물살을 덜 받게 0.6 을 쓴다.
 */
export function current(x: number, z: number, u: number, open = 1, out: Vec = { x: 0, z: 0 }, cap = 1): Vec {
  const q = u * open;
  if (z < -DIKE_HALF) {
    // 바다 쪽: 틈 입구(0, -DIKE_HALF)로 모여드는 흐름. 입구 가까이는 틈 빠르기에서 멈춘다
    const dx = -x;
    const dz = -DIKE_HALF - z;
    const r = Math.hypot(dx, dz);
    if (r < 1e-3) {
      out.x = 0;
      out.z = q;
      return out;
    }
    const s = q * Math.min(cap, R0 / r);
    // 입구 바로 앞은 방향이 +z 로 바뀌어 들어간다
    const k = Math.min(1, r / R0);
    let vx = (dx / r) * k;
    let vz = (dz / r) * k + (1 - k);
    const n = Math.hypot(vx, vz) || 1;
    vx /= n;
    vz /= n;
    out.x = vx * s;
    out.z = vz * s;
    return out;
  }
  if (z <= DIKE_HALF) {
    // 틈 안: 곧게 들어간다(방조제 몸 안쪽은 물이 없다)
    if (Math.abs(x) > GAP_HALF) {
      out.x = 0;
      out.z = 0;
      return out;
    }
    out.x = 0;
    out.z = q;
    return out;
  }
  // 안쪽: 퍼지며 느려지는 물줄기
  const d = z - DIKE_HALF;
  const hw = GAP_HALF + d * 0.35;
  const f = Math.exp(-Math.pow(Math.max(0, Math.abs(x) - hw * 0.7) / (hw * 0.45), 2));
  out.x = (x / hw) * 0.35 * q * (GAP_HALF / hw) * f;
  out.z = q * (GAP_HALF / hw) * f;
  return out;
}

// ───────── 배 ─────────

export interface Ship {
  x: number;
  z: number;
  /** 뱃머리 방향(rad): 축 = (cos ψ, sin ψ). 0 이면 +x(방조제와 나란히) */
  psi: number;
  vx: number;
  vz: number;
  /** 돌기(rad/s) */
  w: number;
}

export interface ShipInput {
  /** 끄는 세기 -0.5(뒤로) ~ 1 */
  power: number;
  /** 방향 -1(왼쪽) ~ 1(오른쪽) */
  steer: number;
}

const C_LONG = 0.02;
const C_LAT = 0.12;
const A_THRUST = 0.2;
const A_TURN = 0.02;
/** 예인선들이 붙잡아 주는 돌기 저항(1/s) — 배가 한번 돌기 시작하면 멈추지 않는 일을 막는다 */
const C_TURN = 0.6;
const SHIP_CAP = 0.6;
const K_I = 1.5;
const PTS = [-0.5, -0.25, 0, 0.25, 0.5].map((k) => k * SHIP_L);
const MEAN_R2 = PTS.reduce((a, r) => a + r * r, 0) / PTS.length;

export function startShip(): Ship {
  return { x: -430, z: -112, psi: 0, vx: 3.0, vz: 0, w: 0 };
}

const tmp: Vec = { x: 0, z: 0 };

/** 배를 dt 초 움직인다(작은 걸음으로 나눠서) */
export function stepShip(s: Ship, inp: ShipInput, u: number, dt: number): void {
  const n = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / n;
  for (let k = 0; k < n; k++) {
    const ax = Math.cos(s.psi);
    const az = Math.sin(s.psi);
    const lx = -az;
    const lz = ax;
    let fx = A_THRUST * inp.power * ax;
    let fz = A_THRUST * inp.power * az;
    let tq = 0;
    for (const r of PTS) {
      const px = s.x + r * ax;
      const pz = s.z + r * az;
      current(px, pz, u, 1, tmp, SHIP_CAP);
      const rx = s.vx + s.w * r * lx - tmp.x;
      const rz = s.vz + s.w * r * lz - tmp.z;
      const rl = rx * ax + rz * az;
      const rt = rx * lx + rz * lz;
      const gx = -(C_LONG * rl * ax + C_LAT * rt * lx) / PTS.length;
      const gz = -(C_LONG * rl * az + C_LAT * rt * lz) / PTS.length;
      fx += gx;
      fz += gz;
      tq += r * (gx * lx + gz * lz);
    }
    const alpha = tq / (MEAN_R2 * K_I) + A_TURN * inp.steer - C_TURN * s.w;
    s.vx += fx * h;
    s.vz += fz * h;
    s.w += alpha * h;
    s.x += s.vx * h;
    s.z += s.vz * h;
    s.psi += s.w * h;
  }
}

/** 배 길이 방향 빠르기(물이 아니라 땅 기준) */
export function longSpeed(s: Ship): number {
  return s.vx * Math.cos(s.psi) + s.vz * Math.sin(s.psi);
}

/** 방조제와의 각도(0 ~ π/2) */
export function dikeAngle(s: Ship): number {
  return Math.abs(Math.asin(Math.max(-1, Math.min(1, Math.sin(s.psi)))));
}

export type Fail = 'angle' | 'off' | 'fast' | 'gap' | 'lost' | 'time';

export interface Contact {
  ok: boolean;
  fail?: Fail;
}

/**
 * 배 물높이 테두리의 반폭 비(0~1). u = 0 고물 → 1 뱃머리. 선체 모양(hull.ts)과 판정이 같은 값을 쓴다.
 * 고물은 조금 좁고(트랜섬), 가운데는 곧고(평행 선체), 뱃머리 쪽 1/4 은 둥글게 좁아진다.
 */
export function hullHalf(u: number): number {
  if (u <= 0.1) {
    const k = Math.max(0, u / 0.1);
    return 0.86 + 0.14 * k * k * (3 - 2 * k);
  }
  if (u <= 0.74) return 1;
  const t = Math.min(1, (u - 0.74) / 0.26);
  return Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.2)));
}

/** 배 둘레 점(물높이 테두리) — 방조제·틈 판정용 */
function hullPoints(s: Ship): Vec[] {
  const ax = Math.cos(s.psi);
  const az = Math.sin(s.psi);
  const lx = -az;
  const lz = ax;
  const pts: Vec[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const r = (u - 0.5) * SHIP_L;
    const b = hullHalf(u) * (SHIP_B / 2);
    for (const sd of [-1, 1]) pts.push({ x: s.x + r * ax + sd * b * lx, z: s.z + r * az + sd * b * lz });
  }
  return pts;
}

/**
 * 닿았는지·떠내려갔는지 본다. null = 아직 아무 일 없음.
 * 배 테두리 점 하나라도 방조제 바다 쪽 면(z ≥ -DIKE_HALF, |x| ≥ 틈 반폭)에 들어가면 닿은 것.
 */
export function judge(s: Ship, lv: LevelSpec, elapsed: number): Contact | null {
  if (s.z > -DIKE_HALF) return { ok: false, fail: 'gap' };
  if (Math.abs(s.x) > 1000 || s.z < -700) return { ok: false, fail: 'lost' };
  const pts = hullPoints(s);
  let touch = false;
  let inGap = false;
  for (const p of pts) {
    if (p.z >= -DIKE_HALF) {
      if (Math.abs(p.x) >= GAP_HALF) touch = true;
      else if (p.z > -DIKE_HALF + 12) inGap = true;
    }
  }
  if (inGap && !touch) return { ok: false, fail: 'gap' };
  if (touch) {
    if (dikeAngle(s) > lv.tolA) return { ok: false, fail: 'angle' };
    if (Math.abs(s.x) > lv.tolX) return { ok: false, fail: 'off' };
    if (Math.abs(longSpeed(s)) > lv.tolV) return { ok: false, fail: 'fast' };
    return { ok: true };
  }
  if (elapsed > lv.time) return { ok: false, fail: 'time' };
  return null;
}

// ───────── 시범(자동 조종) ─────────

export interface Pilot {
  phase: 0 | 1;
}

export function newPilot(): Pilot {
  return { phase: 0 };
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/**
 * 시범 조종: 바다 쪽 바깥 길(z ≈ -120)을 따라 틈 가운데로 오면서, 밀려오는 물살만큼 뱃머리를 바다 쪽으로 비스듬히 돌려 버틴다.
 * 가운데 가까이 오면 배를 세우고 방조제와 나란히 둔 채 밀물이 배를 방조제 쪽으로 살살 밀게 한다.
 */
export function autopilot(s: Ship, u: number, p: Pilot): ShipInput {
  const ax = Math.cos(s.psi);
  const az = Math.sin(s.psi);
  // 배 몸 다섯 곳의 물살 평균
  let ux = 0;
  let uz = 0;
  for (const r of PTS) {
    current(s.x + r * ax, s.z + r * az, u, 1, tmp, SHIP_CAP);
    ux += tmp.x / PTS.length;
    uz += tmp.z / PTS.length;
  }
  if (p.phase === 0 && Math.abs(s.x) < 40 && Math.abs(s.vx) < 1.5) p.phase = 1;
  let psiD: number;
  let vxD: number;
  if (p.phase === 0) {
    // 바깥 길(z ≈ -120)을 지키며 가운데까지: 밀려오는 물살만큼 뱃머리를 바다 쪽으로 돌린다
    const zT = -125;
    const vzD = clamp(0.05 * (zT - s.z), -1.5, 1.5);
    const vRel = Math.max(3, Math.abs(longSpeed(s) - ux));
    psiD = Math.asin(clamp((vzD - uz) / vRel, -0.16, 0.16));
    vxD = clamp(0.035 * -s.x, -2, 8);
  } else {
    psiD = 0;
    vxD = clamp(-0.05 * s.x, -0.8, 0.8);
  }
  const vRelD = (vxD - ux) / Math.max(0.5, Math.cos(s.psi));
  const vRelNow = longSpeed(s) - (ux * ax + uz * az);
  const power = clamp((C_LONG * vRelD + 0.25 * (vRelD - vRelNow)) / A_THRUST, -0.5, 1);
  const e = Math.atan2(Math.sin(psiD - s.psi), Math.cos(psiD - s.psi));
  const steer = clamp(6 * e - 20 * s.w, -1, 1);
  return { power, steer };
}

// ───────── 밸러스트(배 속 물) ─────────

/** 탱크 물(0~1)로 떠 있을 때 잠길 깊이 — 무게에 비례(옆면이 곧은 배로 단순화) */
export function freeDraft(tank: number): number {
  return DRAFT_EMPTY + (DRAFT_FULL - DRAFT_EMPTY) * tank;
}

/** 바닥에 닿는 탱크 물 */
export const TANK_GROUND = (DEPTH - DRAFT_EMPTY) / (DRAFT_FULL - DRAFT_EMPTY);
