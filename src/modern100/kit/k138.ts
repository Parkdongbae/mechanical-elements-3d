// 138 웨이퍼 나르는 팔 — 식(three 없음). 설계표 docs/modern100-sheets/138.md
// 평면 좌표 (x, z). 각 a 의 방향 = (cos a, −sin a) — three 의 rotation.y = a 가 로컬 +x 를 보내는 방향과 같다(dir).
// 시각만의 닫힌 식(T = 28 초, 앞 14 초 = 출입실 → 공정실, 뒤 14 초 = 공정실 → 출입실).
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const T = 28;
export const HALF = 14;
/** 위팔·앞팔 길이, 손목 핀이 손목 가운데에서 떨어진 거리 */
export const L = 0.7;
export const D = 0.08;
/** 방 가운데(출입실 −, 공정실 +) */
export const ROOM_X = 1.6;
/** 웨이퍼 반지름·두께, 받침 핀 윗면(웨이퍼 아랫면), 칼날 윗면 */
export const WAFER_R = 0.4;
export const WAFER_T = 0.01;
export const PIN_TOP = 0.795;
export const BLADE_TOP = 0.785;
/** 오르내림 양 */
export const LIFT = 0.04;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** S(u) = u²(3 − 2u), 0~1 로 자름 */
export const S = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};
export const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** 각 a 의 방향 벡터(평면 x, z) */
export const dir = (a: number): V2 => [Math.cos(a), -Math.sin(a)];
/** 평면 벡터 (x, z) 의 dir 각(= atan2(−z, x)) */
export const dirAngle = (x: number, z: number): number => Math.atan2(-z, x);

/** 손목까지의 거리 R(γ): 위팔 사이 반각 γ */
export function reach(gam: number): number {
  const s = L * Math.sin(gam) - D;
  return L * Math.cos(gam) + Math.sqrt(L * L - s * s);
}
export const R_EXT = 1.2;
export const GAM_FOLD = 85 * DEG;
/** R(γ) = 1.2 가 되는 γ(설계표 34.604°) */
export const GAM_EXT = (() => {
  let lo = 5 * DEG;
  let hi = 60 * DEG;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (reach(mid) > R_EXT) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
})();
export const R_FOLD = reach(GAM_FOLD);

/** 뻗음 정도 λ(c): 0 접음, 1 다 뻗음 */
export function lambda(c: number): number {
  return S(c / 2.2) - S((c - 2.8) / 2.2) + S((c - 7.6) / 2.2) - S((c - 10.4) / 2.2);
}
export const gammaOf = (lam: number): number => GAM_FOLD + (GAM_EXT - GAM_FOLD) * lam;
/** 팔의 방향 θ(k 가 0 이면 출입실(180°) → 공정실(0°), 1 이면 반대) */
export function thetaOf(k: number, c: number): number {
  const s = S((c - 5) / 2.6);
  return k === 0 ? Math.PI - Math.PI * s : Math.PI * s;
}
/** 오르내림 ζ(c) */
export const zetaOf = (c: number): number => LIFT * (S((c - 2.2) / 0.6) - S((c - 9.8) / 0.6));
/** ζ 가 0.01 이 되는 때(웨이퍼가 칼날로 옮겨 붙는 때): 올라갈 때 / 내려갈 때 */
export const C_PICK = 2.2 + 0.6 * 0.326352;
export const C_PLACE = 9.8 + 0.6 * (1 - 0.326352);

export interface Pose {
  /** 0 앞 14 초, 1 뒤 14 초 */
  k: number;
  c: number;
  lam: number;
  gam: number;
  th: number;
  zeta: number;
  phi1: number;
  phi2: number;
  e1: V2;
  e2: V2;
  r: number;
  w: V2;
  p1: V2;
  p2: V2;
  /** 앞팔 i 가 E_i 에서 P_i 를 향하는 dir 각 */
  a1: number;
  a2: number;
}

export function poseAt(t: number): Pose {
  const tt = mod(t, T);
  const k = Math.floor(tt / HALF);
  const c = tt - HALF * k;
  return poseOf(lambda(c), thetaOf(k, c), zetaOf(c), k, c);
}

/** 뻗음 정도 λ·방향 θ·오르내림 ζ 로 자세를 푼다(조작에서도 쓴다. k·c 는 자동 시간표의 자리, 조작이면 0) */
export function poseOf(lam: number, th: number, zeta: number, k = 0, c = 0): Pose {
  const gam = gammaOf(lam);
  const phi1 = th + gam;
  const phi2 = th - gam;
  const d1 = dir(phi1);
  const d2 = dir(phi2);
  const e1: V2 = [L * d1[0], L * d1[1]];
  const e2: V2 = [L * d2[0], L * d2[1]];
  const r = reach(gam);
  const dt = dir(th);
  const w: V2 = [r * dt[0], r * dt[1]];
  const dp = dir(th + Math.PI / 2);
  const dm = dir(th - Math.PI / 2);
  const p1: V2 = [w[0] + D * dp[0], w[1] + D * dp[1]];
  const p2: V2 = [w[0] + D * dm[0], w[1] + D * dm[1]];
  return {
    k,
    c,
    lam,
    gam,
    th,
    zeta,
    phi1,
    phi2,
    e1,
    e2,
    r,
    w,
    p1,
    p2,
    a1: dirAngle(p1[0] - e1[0], p1[1] - e1[1]),
    a2: dirAngle(p2[0] - e2[0], p2[1] - e2[1])
  };
}

export interface Rates {
  /** rad/s */
  dphi1: number;
  dphi2: number;
  dgam: number;
  dth: number;
  /** 손목까지 거리의 변화(1/s 단위 길이) */
  dr: number;
}

/** 중심 차분(시각만의 식이라 어느 시각에서도 같다) */
export function ratesAt(t: number): Rates {
  const h = 1e-3;
  const a = poseAt(t - h);
  const b = poseAt(t + h);
  const wrap = (x: number): number => Math.atan2(Math.sin(x), Math.cos(x));
  return {
    dphi1: wrap(b.phi1 - a.phi1) / (2 * h),
    dphi2: wrap(b.phi2 - a.phi2) / (2 * h),
    dgam: (b.gam - a.gam) / (2 * h),
    dth: wrap(b.th - a.th) / (2 * h),
    dr: (b.r - a.r) / (2 * h)
  };
}

/** 조작 중의 빠르기: λ·θ 의 변화(1/s, rad/s)에서 */
export function ratesOfMan(lam: number, dlam: number, dth: number): Rates {
  const g = gammaOf(lam);
  const dgam = (GAM_EXT - GAM_FOLD) * dlam;
  const h = 1e-4;
  return { dphi1: dth + dgam, dphi2: dth - dgam, dgam, dth, dr: dgam === 0 ? 0 : ((reach(g + h) - reach(g - h)) / (2 * h)) * dgam };
}

// ───────────── 웨이퍼 ─────────────
export interface WaferState {
  /** 웨이퍼 가운데(세계) */
  x: number;
  y: number;
  z: number;
  /** 지금 칼날 위에 있나 */
  onBlade: boolean;
  /** 놓인 방: −1 출입실, +1 공정실(칼날 위일 때는 출발 방) */
  room: number;
  /** 보랏빛 정도 0~1 */
  mix: number;
  /** 가열판 빛 0~1 */
  heat: number;
}

/** 웨이퍼 가운데의 높이: 핀 위 = 아랫면 .795 + 반 두께 */
export const WAFER_Y_PIN = PIN_TOP + WAFER_T / 2;

export function waferAt(t: number, p: Pose = poseAt(t)): WaferState {
  const { k, c } = p;
  const from = k === 0 ? -1 : 1;
  const to = -from;
  let mix: number;
  let heat = 0;
  if (k === 0) {
    mix = c < 10.6 ? 0 : c < 13.6 ? S((c - 10.6) / 3) : 1;
    if (c >= 10.6 && c <= 13.6) heat = Math.sin((Math.PI * (c - 10.6)) / 3);
  } else {
    mix = c < 12.6 ? 1 : 1 - S((c - 12.6) / 1.4);
  }
  if (c >= C_PICK && c < C_PLACE) {
    const dt = dir(p.th);
    return {
      x: p.w[0] + 0.4 * dt[0],
      y: BLADE_TOP + p.zeta + WAFER_T / 2,
      z: p.w[1] + 0.4 * dt[1],
      onBlade: true,
      room: from,
      mix,
      heat
    };
  }
  const room = c < C_PICK ? from : to;
  return { x: room * ROOM_X, y: WAFER_Y_PIN, z: 0, onBlade: false, room, mix, heat };
}

// ───────────── 손목 기어(앞팔 끝, 손목 핀이 중심) ─────────────
export const GEAR_N = 10;
export const GEAR_RA = 0.096;
export const GEAR_RF = 0.06;
export const GEAR_RP = 0.08;

/**
 * 앞팔 i(1 또는 2)의 로컬 틀(원점 E, +x 가 P 쪽, shape 의 y = 세계 z 쪽)에서 본, 손목 핀 P 에서 손목 가운데 W 로 가는 방향의 극각.
 * 극각 ψ 는 세계 dir 각 a 의 로컬 값 = a_앞팔 − a (shape 가 세계 z 를 y 로 쓰기 때문에 반대로 센다)
 */
export function meshAngleLocal(i: 1 | 2, gam: number): number {
  // θ = 0 인 자세에서 계산한다(θ 는 모두 같이 돌아 상쇄)
  const e: V2 = [L * Math.cos(i === 1 ? gam : -gam), -L * Math.sin(i === 1 ? gam : -gam)];
  const r = reach(gam);
  const sgn = i === 1 ? 1 : -1;
  // P1 = W + D·dir(+90°) = (r, −D) (z 가 −sin), P2 = (r, +D)
  const p: V2 = [r, -sgn * D];
  const af = dirAngle(p[0] - e[0], p[1] - e[1]);
  const v = dirAngle(r - p[0], 0 - p[1]);
  return af - v;
}

export interface GearPlan {
  /** 부채꼴 가운데·반 폭(로컬 극각) */
  mid: number;
  /** 첫 이의 중심각(involuteOutline 의 phase) */
  phase: number;
}

export function gearPlan(i: 1 | 2): GearPlan {
  const a0 = meshAngleLocal(i, GAM_EXT);
  const a1 = meshAngleLocal(i, GAM_FOLD);
  const mid = (a0 + a1) / 2;
  // 앞팔 1 은 다 뻗음에서 이 하나가 W 를 가리키고, 앞팔 2 는 이골 하나가 W 를 가리킨다(반 칸 어긋남)
  const phase = i === 1 ? a0 : a0 + Math.PI / GEAR_N;
  return { mid, phase };
}

// ───────────── 문 틈(운반실 벽의 슬릿) ─────────────
export const SLIT_HALF = 0.475;

// ───────────── 조작(사람이 조종기로 두 모터를 움직임) ─────────────
/**
 * 문 쪽이 아니어도 뻗을 수 있는 한계 λ: 웨이퍼를 얹고 돌 때 바깥 끝 R + .80 ≤ 1.23(벽 안쪽 1.25 와 틈 .02).
 * R(.05) = .428 → 웨이퍼 끝 1.228(scratchpad v138/calc.mjs 의 λ 한계 .053 에서 조금 낮춤)
 */
export const LAM_SAFE = 0.05;
/** 문(0°·180°·360°)을 향했는가: 문틈 폭 .95 에 웨이퍼 .80 이 지나려면 거의 정확히 그 방향이어야 한다 */
export const isDoor = (th: number): boolean => {
  const a = mod(th, Math.PI);
  return Math.min(a, Math.PI - a) < 0.5 * DEG;
};
/** 조작 때 움직임 빠르기: 뻗음 정도(1/s), 방향(rad/s), 오르내림(/s) */
export const MAN_RATE_LAM = 0.6;
export const MAN_RATE_TH = 100 * DEG;
export const MAN_RATE_ZETA = 0.1;
/** 지금 값 v 를 목표 g 쪽으로 최대 d 만큼 */
export const approach = (v: number, g: number, d: number): number => (Math.abs(g - v) <= d ? g : v + Math.sign(g - v) * d);

export interface ManState {
  lam: number;
  th: number;
  zeta: number;
}
export type ManAct = 'hold' | 'foldFirst' | 'turn' | 'reach' | 'lift';
/**
 * 조작 목표로 한 걸음(실물의 순서): 방향이 다르면 ① 먼저 λ ≤ LAM_SAFE 로 접고 ② 돈다. 방향이 같으면 ③ 뻗거나 접는다.
 * 문 쪽이 아닌 방향이면 뻗음은 LAM_SAFE 까지만(벽). 오르내림은 따로 목표로 간다. 돌려주는 값은 지금 한 일.
 */
export function manStep(s: ManState, lamT: number, thT: number, zetaT: number, dt: number): ManAct {
  const lamEff = isDoor(thT) ? lamT : Math.min(lamT, LAM_SAFE);
  let act: ManAct = 'hold';
  const z = approach(s.zeta, zetaT, MAN_RATE_ZETA * dt);
  if (z !== s.zeta) act = 'lift';
  s.zeta = z;
  if (Math.abs(s.th - thT) > 1e-9) {
    if (s.lam > LAM_SAFE + 1e-9) {
      s.lam = approach(s.lam, LAM_SAFE, MAN_RATE_LAM * dt);
      return 'foldFirst';
    }
    s.th = approach(s.th, thT, MAN_RATE_TH * dt);
    return 'turn';
  }
  const l = approach(s.lam, lamEff, MAN_RATE_LAM * dt);
  if (l !== s.lam) act = 'reach';
  s.lam = l;
  return act;
}
/** 조작의 마지막 자리(정지 중에 조작하면 바로 여기로) */
export function manFinal(lamT: number, thT: number, zetaT: number): ManState {
  return { lam: isDoor(thT) ? lamT : Math.min(lamT, LAM_SAFE), th: thT, zeta: zetaT };
}
