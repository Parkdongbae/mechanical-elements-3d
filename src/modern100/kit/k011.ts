// 011 눌러서 돌리는 물걸레 밀대 — 식만 모은 파일(three 를 쓰지 않아 검산 스크립트가 그대로 불러 쓴다).
// 설계표 docs/modern100-sheets/011.md 의 상수·식 그대로. 모든 각은 rad, 시간은 초.
//   모든 회전축은 x 0, z 0 의 세로선. 위에서 보아 반시계가 rotation.y 의 +.

export const TWO_PI = Math.PI * 2;
export const T = 14; // 되풀이 주기
export const P = 0.72; // 꼬인 막대의 피치(한 바퀴 꼬이는 길이)
export const NT = 9; // 톱니 수
export const DELTA = TWO_PI / NT; // 톱니 한 칸 40°
export const TA = 0.6; // 누르기 가속 시간
export const TD = 0.3; // 누르기 감속 시간
export const TU = 0.9; // 올리기 시간
export const ALPHA = 1.107086141067; // 걸레가 일정하게 느려지는 정도(rad/초²)
export const STOP = 12.886849095; // 걸레가 서는 때
export const T_START = 0.4;
export const Y_REF = 2.07; // 너트와 막대에 같은 비틀림 식을 쓰는 기준 높이

export interface Press {
  /** 막대 최고 빠르기(rad/초) */
  O: number;
  t0: number;
  t1: number;
  t2: number;
  t3: number;
  u0: number;
  u1: number;
  /** 톱니가 맞물리는 때 */
  tc: number;
  /** 물릴 때의 Φ/δ */
  k: number;
  /** 풀리는 때(t2)의 걸레 각 */
  th2: number;
}

const mk = (O: number, t0: number, t2: number, tc: number, k: number, th2: number): Press => ({
  O,
  t0,
  t1: t0 + TA,
  t2,
  t3: t2 + TD,
  u0: t2 + TD + 0.1,
  u1: t2 + TD + 0.1 + TU,
  tc,
  k,
  th2
});

/** 설계표의 표 그대로(반올림하지 않는다 — 톱니가 어긋난다) */
export const PRESSES: readonly Press[] = [
  mk(4, 0.4, 2.120796327, 0.4, 0, 5.683185307),
  mk(5, 3.500452541, 4.907089603, 3.762369052, 15, 16.005160819),
  mk(6, 6.270019071, 7.467216622, 6.584333701, 32, 27.723399733)
];
export const U_LAST = PRESSES[2]!.u1; // 8.767216622 — 막대가 다시 멈춘 때

export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const sm = (a: number, b: number, c: number): number => {
  const k = clamp01((c - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** 막대의 각 ψ(c) */
export function psi(c: number): number {
  for (const p of PRESSES) {
    if (c < p.t0) return 0;
    if (c < p.t1) return (p.O * (c - p.t0) * (c - p.t0)) / (2 * TA);
    if (c < p.t2) return p.O * (TA / 2 + c - p.t1);
    if (c < p.t3) {
      const b = c - p.t2;
      return p.O * (TA / 2 + (p.t2 - p.t1) + b - (b * b) / (2 * TD));
    }
    if (c < p.u0) return TWO_PI;
    if (c < p.u1) {
      const s = (c - p.u0) / TU;
      return TWO_PI * (1 - s * s * (3 - 2 * s));
    }
  }
  return 0;
}

/** 막대의 빠르기 dψ/dt (누르는 중 +, 올리는 중 −) */
export function dpsi(c: number): number {
  for (const p of PRESSES) {
    if (c < p.t0) return 0;
    if (c < p.t1) return (p.O * (c - p.t0)) / TA;
    if (c < p.t2) return p.O;
    if (c < p.t3) return p.O * (1 - (c - p.t2) / TD);
    if (c < p.u0) return 0;
    if (c < p.u1) {
      const s = (c - p.u0) / TU;
      return (-TWO_PI * 6 * s * (1 - s)) / TU;
    }
  }
  return 0;
}

/** 누른 거리 x = P·ψ/2π */
export const pressDepth = (c: number): number => (P * psi(c)) / TWO_PI;

/** 관성으로 도는 각: q = min(τ, ω/α), 값 = θ + ωq − αq²/2 */
export function coast(theta: number, omega: number, tau: number): number {
  const q = Math.min(tau, omega / ALPHA);
  return theta + omega * q - (ALPHA * q * q) / 2;
}

export interface Wheel {
  /** 걸레·바구니·톱니 고리의 각 Θ */
  theta: number;
  /** 걸레의 빠르기 */
  omega: number;
  /** 톱니가 물려 막대와 함께 도는 구간인가 */
  engaged: boolean;
}

/** 걸레의 각과 빠르기 Θ(c), ω(c) — out 을 다시 써서 새 객체를 만들지 않는다 */
export function wheel(c: number, out: Wheel): Wheel {
  if (c < T_START) {
    out.theta = 0;
    out.omega = 0;
    out.engaged = false;
    return out;
  }
  let i = 0;
  for (let j = 0; j < PRESSES.length; j++) if (c >= PRESSES[j]!.tc) i = j;
  const p = PRESSES[i]!;
  if (c <= p.t2) {
    out.theta = p.k * DELTA + psi(c);
    out.omega = dpsi(c);
    out.engaged = true;
  } else {
    const tau = c - p.t2;
    out.theta = coast(p.th2, p.O, tau);
    out.omega = Math.max(0, p.O - ALPHA * tau);
    out.engaged = false;
  }
  return out;
}

const _w: Wheel = { theta: 0, omega: 0, engaged: false };
/** 한 주기 안의 Θ 만(물방울 계산 등) */
export function thetaAt(c: number): number {
  return wheel(c, _w).theta;
}
export function omegaAt(c: number): number {
  return wheel(c, _w).omega;
}

/**
 * 멈춤쇠가 톱니 한 칸 안에서 어디쯤 왔는가 u(0 ≤ u < 1). 물렸거나 멈춰 있으면 반드시 0
 * (계산 오차로 0.999… 가 되면 멈춤쇠가 튄다)
 */
export function pawlU(c: number, w: Wheel): number {
  if (c <= T_START || c >= STOP || w.engaged) return 0;
  const x = (w.theta - psi(c)) / DELTA;
  const f = x - Math.floor(x + 1e-9);
  return f < 0 ? 0 : f;
}

// ───────────── 멈춤쇠(평면 좌표: 막대와 함께 도는 안쪽 바퀴) ─────────────
export const Q: readonly [number, number] = [0.17304167, -0.1275993]; // 멈춤쇠 회전축
export const PAWL_L = 0.18; // 회전축에서 끝 원 중심까지
export const PAWL_OQ = 0.215; // 바퀴 중심에서 회전축까지
export const TIP_R = 0.012;
export const R_PAWL0 = 0.3;
export const SPRING_S: readonly [number, number] = [0.11782, 0.05494]; // 몸의 겉
export const SPRING_A_LOCAL: readonly [number, number] = [0.1, 0.016]; // 멈춤쇠 로컬의 용수철 끝

/** 끝 원 중심이 바퀴 중심에서 R 만큼일 때 OQ 와 OT 의 사이각 η */
export function eta(R: number): number {
  return Math.acos((R * R + PAWL_OQ * PAWL_OQ - PAWL_L * PAWL_L) / (2 * PAWL_OQ * R));
}
export const ETA0 = eta(R_PAWL0);

export interface PawlPose {
  /** 멈춤쇠의 각 σ(rad) */
  sigma: number;
  /** 끝 원 중심 T (평면 좌표) */
  tx: number;
  ty: number;
  /** 끝 원 중심의 바퀴 중심에서 거리 */
  R: number;
}
const _pp: PawlPose = { sigma: 0, tx: 0, ty: 0, R: 0 };
export function pawlPose(u: number, out: PawlPose = _pp): PawlPose {
  const R = R_PAWL0 - 0.038 * u;
  const a = eta(R) - ETA0;
  out.R = R;
  out.tx = R * Math.cos(a);
  out.ty = R * Math.sin(a);
  out.sigma = Math.atan2(out.ty - Q[1], out.tx - Q[0]);
  return out;
}
/** 용수철의 멈춤쇠 쪽 끝 A (평면 좌표) */
export function springEnd(sigma: number): [number, number] {
  const c = Math.cos(sigma);
  const s = Math.sin(sigma);
  return [Q[0] + SPRING_A_LOCAL[0] * c - SPRING_A_LOCAL[1] * s, Q[1] + SPRING_A_LOCAL[0] * s + SPRING_A_LOCAL[1] * c];
}

// ───────────── 톱니 고리 안쪽 표(k = 0~39, 각 (40j + k)° 의 반지름) ─────────────
export const RING_TABLE: readonly number[] = [
  0.314, 0.3129, 0.3092, 0.304, 0.2987, 0.2932, 0.2877, 0.2819, 0.278, 0.2791, 0.2802, 0.2814, 0.2825, 0.2836, 0.2847, 0.2858, 0.287, 0.2881, 0.2892, 0.2903, 0.2915, 0.2926, 0.2937, 0.2949, 0.296,
  0.2971, 0.2983, 0.2994, 0.3005, 0.3017, 0.3028, 0.304, 0.3051, 0.3063, 0.3074, 0.3086, 0.3097, 0.3109, 0.312, 0.3132
];
/** 안쪽 360각형의 점들(평면 좌표, 반시계) */
export function ringHolePts(): [number, number][] {
  const out: [number, number][] = [];
  for (let d = 0; d < 360; d++) {
    const r = RING_TABLE[d % 40]!;
    const a = (d * Math.PI) / 180;
    out.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return out;
}
/** 고리 안쪽 반지름(각 deg, 360각형의 선분 위 보간) */
export function ringRadiusAt(deg: number): number {
  const d = mod(deg, 360);
  const k = Math.floor(d);
  const f = d - k;
  const a = (k * Math.PI) / 180;
  const b = (((k + 1) % 360) * Math.PI) / 180;
  const r0 = RING_TABLE[k % 40]!;
  const r1 = RING_TABLE[(k + 1) % 40]!;
  const x0 = r0 * Math.cos(a);
  const y0 = r0 * Math.sin(a);
  const x1 = r1 * Math.cos(b);
  const y1 = r1 * Math.sin(b);
  // 선분 위 점 중 각이 d 인 것(반직선과 선분의 교점)
  const th = (d * Math.PI) / 180;
  const dx = Math.cos(th);
  const dy = Math.sin(th);
  const ex = x1 - x0;
  const ey = y1 - y0;
  const den = dx * ey - dy * ex;
  if (Math.abs(den) < 1e-12) return r0 + (r1 - r0) * f;
  const t = (x0 * ey - y0 * ex) / den;
  return t;
}

// ───────────── 물 ─────────────
export const WATER_Y0 = 0.24;
export const waterF = (c: number): number => sm(2.4, 12.2, c) * (1 - sm(13.2, 13.9, c));
export const waterH = (f: number): number => 0.06 + 0.07 * f;

// ───────────── 물방울(150개) ─────────────
export const DROPS = 150;
export const R0 = 0.56; // 걸레 가닥 끝
export const R_BASKET = 0.645; // 바구니 살 자리
export const R_WALL = 0.88; // 벽(물방울 중심) — 물방울 반지름 0.020 이라 벽 안쪽 0.90 에 닿게
export const SB = Math.sqrt(R_BASKET * R_BASKET - R0 * R0); // 0.320039
export const SW = Math.sqrt(R_WALL * R_WALL - R0 * R0); // 0.685292
export const AB = Math.atan2(SB, R0);
export const SLIDE = 1.2; // 벽을 타고 흘러내리는 시간

export interface Drop {
  tau: number;
  omega: number;
  /** 떨어지는 각 Ai */
  a: number;
  y: number;
  sx: number;
  sz: number;
  dx: number;
  dz: number;
  speed: number;
  dw: number;
  /** 벽에 닿은 자리 */
  wx: number;
  wz: number;
  yHit: number;
}

/** 바구니 세로살(반지름 방향 0.63~0.66, 접선 방향 폭 0.040) 24개, 물방울 반지름 */
const BAR_R0 = 0.63;
const BAR_R1 = 0.66;
const BAR_HALF = 0.02;
export const DROP_R = 0.02;
/** 이 값보다 살과 가까워지면 만들 때 날리는 때를 조금 늦춘다 */
export const DROP_MIN_CLEAR = 0.006;

/**
 * 물방울이 바구니 살 둘레(걸레 중심에서 0.60~0.69)를 지나는 동안 물방울 겉과 살 사이의 가장 좁은 틈.
 * 걸레가 빨라지는 도중에 날아간 느린 물방울은 지나는 사이에 살이 앞질러 와서 부딪친다(기록: d011 제작 결과)
 */
export function crossClearance(d: Drop): number {
  const sLo = Math.sqrt(0.6 * 0.6 - R0 * R0);
  const sHi = Math.sqrt(0.69 * 0.69 - R0 * R0);
  let best = 9;
  const step = 0.0003;
  for (let b = sLo / d.speed; b <= sHi / d.speed; b += step) {
    const s = d.speed * b;
    const px = d.sx + d.dx * s;
    const pz = d.sz + d.dz * s;
    const th = thetaAt(d.tau + b);
    for (let k = 0; k < 24; k++) {
      const ang = th + (k * Math.PI) / 12;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      const qx = px * c - pz * sn;
      const qz = px * sn + pz * c;
      const dx = Math.max(BAR_R0 - qx, 0, qx - BAR_R1);
      const dz = Math.max(-BAR_HALF - qz, 0, qz - BAR_HALF);
      const g = Math.hypot(dx, dz) - DROP_R;
      if (g < best) best = g;
    }
  }
  return best;
}

function buildDrop(i: number, tau: number, w: Wheel): Drop {
  const om = wheel(tau, w).omega;
  const speed = R0 * om;
  const db = SB / speed;
  const th = wheel(tau + db, w).theta; // 바구니 살에 닿는 때의 Θ
  const a = th + (7.5 * Math.PI) / 180 + ((15 * Math.PI) / 180) * ((7 * i) % 24) - AB;
  const y = i % 2 === 0 ? 0.77 : 0.84;
  const sx = R0 * Math.cos(a);
  const sz = -R0 * Math.sin(a);
  const dx = -Math.sin(a);
  const dz = -Math.cos(a);
  const dw = SW / speed;
  return { tau, omega: om, a, y, sx, sz, dx, dz, speed, dw, wx: sx + dx * SW, wz: sz + dz * SW, yHit: y - 0.25 * dw * dw };
}

export function makeDrops(): Drop[] {
  const out: Drop[] = [];
  const w: Wheel = { theta: 0, omega: 0, engaged: false };
  for (let i = 0; i < DROPS; i++) {
    const tau0 = 1.2 + 9.3 * Math.pow((i + 0.5) / DROPS, 1.3);
    let d = buildDrop(i, tau0, w);
    // 설계표의 식 그대로 만들되, 살과 부딪치는 물방울(걸레가 빨라지는 도중에 날아간 것)만 0.01 초씩 늦춘다
    for (let s = 1; s <= 60 && crossClearance(d) < DROP_MIN_CLEAR; s++) d = buildDrop(i, tau0 + 0.01 * s, w);
    out.push(d);
  }
  return out;
}

/** 설계표의 식 그대로(늦추지 않은) 물방울 — 검산용 */
export function makeDropsSheet(): Drop[] {
  const out: Drop[] = [];
  const w: Wheel = { theta: 0, omega: 0, engaged: false };
  for (let i = 0; i < DROPS; i++) out.push(buildDrop(i, 1.2 + 9.3 * Math.pow((i + 0.5) / DROPS, 1.3), w));
  return out;
}

/**
 * 물방울 하나의 그때 자리. out = [x, y, z, 크기(0~1), 날아온 길이(수평)] — 날고 있지 않으면 out[4] = −1
 * c 는 한 주기 안의 시각, waterTop 은 그때의 수면 높이
 */
export function dropAt(d: Drop, c: number, waterTop: number, out: number[]): void {
  const b = c - d.tau;
  out[4] = -1;
  if (b < 0) {
    out[3] = 0;
    return;
  }
  if (b < d.dw) {
    const s = d.speed * b;
    out[0] = d.sx + d.dx * s;
    out[1] = d.y - 0.25 * b * b;
    out[2] = d.sz + d.dz * s;
    out[3] = 1;
    out[4] = s;
    return;
  }
  const q = (b - d.dw) / SLIDE;
  if (q >= 1) {
    out[3] = 0;
    return;
  }
  out[0] = d.wx;
  out[2] = d.wz;
  out[1] = d.yHit + (waterTop - d.yHit) * q * q;
  out[3] = q > 0.8 ? 1 - (q - 0.8) / 0.2 : 1;
}
