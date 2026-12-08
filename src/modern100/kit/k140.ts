// 140 승강기의 비상 멈춤 — 식(three 없음). 설계표 docs/modern100-sheets/140.md
// 시각 t 와 「빠르기」 조작 값 p(정해진 빠르기의 %)만의 닫힌 식(T = 16 초). s = 칸이 내려간 거리(아래가 +), v = ds/dt.
// 한 주기: 출발 → 정해진 빠르기 → (p 가 100 을 넘으면) 빨라짐 → 사건(층에 섬 / 스위치가 끊고 브레이크로 섬 / 조속기가 줄을 붙잡아 쐐기가 묾) → 위로 올림.
export const DEG = Math.PI / 180;
export const T = 16;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** S(u) = u²(3 − 2u), IS(u) = u³ − u⁴/2 (u 를 0~1 로 자른다) */
export const S = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};
export const IS = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * x - (x * x * x * x) / 2;
};

/** 정해진 빠르기(100%)와 두 한계 */
export const V_RATED = 0.2;
export const P_SWITCH = 115; // 넘침 스위치가 전기를 끊는 빠르기(%)
export const P_TRIP = 125; // 조속기가 줄을 붙잡는 빠르기(%)
export const V_SWITCH = (V_RATED * P_SWITCH) / 100; // .23
export const V_TRIP = (V_RATED * P_TRIP) / 100; // .25
/** 자동으로 볼 때의 빠르기(브레이크가 듣지 않아 150% 까지 빨라지려는 고장) */
export const P_AUTO = 150;
/** 브레이크로 서는 감속(층에 설 때, 스위치가 끊었을 때) */
export const DECEL_BRAKE = 0.25;
export const R_MAX = 0.2; // 레버가 들리는 양의 끝(쐐기 .10)
export const R_TOUCH = 0.08; // 쐐기가 레일에 닿을 때 레버가 들린 양(쐐기 오른 양 .04)

export const LEVER_ARM = 0.6;
export const WHEEL_R = 0.18;

// ───────────── 걸림 톱니 ─────────────
/** 걸리는 면 하나의 바퀴 각(라디안). 면은 30° 마다 있다(추 둘이 0°·180° 라 둘 다 맞는다) */
export const LOCK_ANGLE = 0.675 / WHEEL_R; // 3.75 rad = 214.86°
export const RATCHET_N = 12;
export const TOOTH = (2 * Math.PI) / RATCHET_N;
export const RATCHET_TIP_R = 0.213;
export const RATCHET_VALLEY_R = 0.235;
export const RATCHET_OUT_R = 0.26;
/** 바퀴 각 ψ 에서 걸림 톱니 안쪽 면의 반지름(반시계로 갈수록 .213 → .235, 면에서 다시 .213) */
export function ratchetR(psi: number): number {
  const f = mod(psi - LOCK_ANGLE, TOOTH) / TOOTH;
  return RATCHET_TIP_R + (RATCHET_VALLEY_R - RATCHET_TIP_R) * f;
}
/** 갈고리 머리는 끝에서 시계 방향으로 약 8° 까지 같은 반지름이다 — 그 구간에 면이 있으면 갈고리는 비탈에 밀려 들어간다 */
export const HOOK_SPAN = 8 * DEG;
export const HOOK_R0 = 0.17;
export const HOOK_DR = 0.045;
export const hookRadius = (e: number): number => HOOK_R0 + HOOK_DR * e;
/** 갈고리가 다 벌어지려 할 때 비탈이 허락하는 반지름 */
function hookRoom(psi: number): number {
  const back = mod(psi - LOCK_ANGLE, TOOTH);
  // 끝에서 HOOK_SPAN 뒤까지 안에 면(LOCK_ANGLE + 30°k)이 있으면 그 면 바로 뒤(.213 쪽)가 가장 좁다
  const rmin = back < HOOK_SPAN ? RATCHET_TIP_R : ratchetR(psi - HOOK_SPAN);
  return rmin - 0.0005;
}

export type Kind = 'stop' | 'switch' | 'trip';
export type Mode = 'rest' | 'down' | 'fast' | 'cut' | 'brake' | 'floor' | 'grab' | 'fill' | 'bite' | 'hold' | 'held' | 'release' | 'up';
export type Gov = 'watch' | 'cut' | 'grab';

/** 빠르기 p 로 정해지는 한 주기의 이음 시각과 값 */
export interface Plan {
  p: number;
  vT: number;
  vA: number;
  a: number;
  s4: number;
  kind: Kind;
  /** 스위치를 끊는 시각(없으면 99) */
  cS: number;
  /** 줄을 붙잡는 빠르기를 넘는 시각 */
  cX: number;
  /** 갈고리가 걸림 톱니 면에 걸리는 시각과 그때 값 */
  cL: number;
  sL: number;
  vL: number;
  /** 쐐기가 레일에 닿는 시각 */
  cT: number;
  /** 서는 시각, 선 자리, 감속 */
  cStop: number;
  sStop: number;
  dec: number;
  /** 감속을 시작하는 시각·자리·빠르기(층에 섬·스위치) */
  cB: number;
  sB: number;
  vB: number;
}

/** 사건 전의 움직임(출발 → 정해진 빠르기 → 빨라짐 → 일정) */
function pre(pl: Plan, c: number): [number, number] {
  const { vA, vT, a } = pl;
  if (c < 1) return [0, 0];
  if (c < 2) return [vA * IS(c - 1), vA * S(c - 1)];
  if (c < 3) return [0.5 * vA + vA * (c - 2), vA];
  if (c < 4.5) {
    const d = c - 3;
    return [1.5 * vA + vA * d + 0.5 * a * d * d, vA + a * d];
  }
  return [pl.s4 + vT * (c - 4.5), vT];
}

const planCache = new Map<number, Plan>();

export function planOf(pIn: number): Plan {
  const p = clamp(pIn, 0, 200);
  const hit = planCache.get(p);
  if (hit) return hit;
  const vT = (V_RATED * p) / 100;
  const vA = Math.min(vT, V_RATED);
  const a = (vT - vA) / 1.5;
  const s4 = 3 * vA + 1.125 * a;
  const eps = 1e-9;
  const kind: Kind = vT >= V_TRIP - eps ? 'trip' : vT >= V_SWITCH - eps ? 'switch' : 'stop';
  const pl: Plan = { p, vT, vA, a, s4, kind, cS: 99, cX: 99, cL: 99, sL: 99, vL: 0, cT: 99, cStop: 4.5, sStop: 0, dec: DECEL_BRAKE, cB: 4.5, sB: s4, vB: vT };
  const crossAt = (V: number): number => (a > 0 ? 3 + Math.min(1.5, (V - vA) / a) : 4.5);
  if (kind === 'stop') {
    pl.cB = 4.5;
    pl.sB = s4;
    pl.vB = vT;
    pl.cStop = 4.5 + vT / DECEL_BRAKE;
    pl.sStop = s4 + (vT * vT) / (2 * DECEL_BRAKE);
  } else {
    pl.cS = crossAt(V_SWITCH);
    if (kind === 'switch') {
      const [sS, vS] = pre(pl, pl.cS);
      pl.cB = pl.cS;
      pl.sB = sS;
      pl.vB = vS;
      pl.cStop = pl.cS + vS / DECEL_BRAKE;
      pl.sStop = sS + (vS * vS) / (2 * DECEL_BRAKE);
    } else {
      pl.cX = crossAt(V_TRIP);
      const sX = pre(pl, pl.cX)[0];
      const psiX = sX / WHEEL_R;
      // 갈고리는 벌어진 뒤 다음 걸리는 면까지 더 돌아가서 걸린다
      const psiL = LOCK_ANGLE + TOOTH * Math.ceil((psiX - LOCK_ANGLE) / TOOTH - 1e-9);
      const sL = psiL * WHEEL_R;
      let cL: number;
      if (sL <= s4) {
        const k = 1.5 * vA - sL;
        cL = a > 1e-12 ? 3 + (-vA + Math.sqrt(vA * vA - 2 * a * k)) / a : 3 + (sL - 1.5 * vA) / vA;
      } else cL = 4.5 + (sL - s4) / vT;
      const vL = pre(pl, cL)[1];
      pl.cL = cL;
      pl.sL = sL;
      pl.vL = vL;
      pl.cT = cL + R_TOUCH / vL;
      pl.dec = (vL * vL) / (2 * (R_MAX - R_TOUCH));
      pl.cStop = pl.cT + vL / pl.dec;
      pl.sStop = sL + R_MAX;
    }
  }
  if (planCache.size > 500) planCache.clear();
  planCache.set(p, pl);
  return pl;
}

/** 칸이 내려간 거리와 빠르기 */
export function motion(pl: Plan, c: number): [number, number] {
  if (c >= 15) return [0, 0];
  if (c >= 8) {
    const u = (c - 8) / 7;
    return [pl.sStop * (1 - S(u)), (-pl.sStop * 6 * u * (1 - u)) / 7];
  }
  if (c >= pl.cStop) return [pl.sStop, 0];
  if (pl.kind === 'trip') {
    if (c < pl.cL) return pre(pl, c);
    if (c < pl.cT) return [pl.sL + pl.vL * (c - pl.cL), pl.vL];
    const d = c - pl.cT;
    return [pl.sL + R_TOUCH + pl.vL * d - 0.5 * pl.dec * d * d, pl.vL - pl.dec * d];
  }
  if (c < pl.cB) return pre(pl, c);
  const d = c - pl.cB;
  return [pl.sB + pl.vB * d - 0.5 * pl.dec * d * d, pl.vB - pl.dec * d];
}

export interface St {
  c: number;
  p: number;
  kind: Kind;
  s: number;
  v: number;
  /** 레버 끝이 칸에 대해 들린 양 */
  r: number;
  /** 쐐기 오른 양 */
  w: number;
  /** 조속기 줄이 간 양 */
  q: number;
  /** 조속기 바퀴·긴장 도르래 각(반시계 +) */
  psi: number;
  /** 레버 각 */
  phi: number;
  /** 턱이 밀린 양 */
  j: number;
  /** 쐐기가 날 쪽으로 옮겨 간 양(한쪽 z 방향 크기) */
  wz: number;
  /** 원심 추 벌어짐(0~1, 갈고리 끝 반지름 .17 + .045e) */
  e: number;
  lamp: boolean;
  /** 갈고리가 걸려 줄이 붙잡혀 있다 */
  locked: boolean;
  /** 쐐기가 레일에 닿았다 */
  touched: boolean;
  /** 칸 무게 화살표를 보일 때 */
  weight: boolean;
  mode: Mode;
  gov: Gov;
}

/** 벌어짐 e: 빠르기만으로(줄을 붙잡기 전) — 한계 125% 에서도 갈고리 끝 .2128 < 이끝 .213 */
const eOfV = (v: number): number => 0.95 * clamp((Math.abs(v) - V_RATED) / (V_TRIP - V_RATED), 0, 1);

export function stateAt(t: number, p: number): St {
  const c = mod(t, T);
  const pl = planOf(p);
  const [s, v] = motion(pl, c);
  const trip = pl.kind === 'trip';
  const locked = trip && c >= pl.cL;
  const r = locked ? clamp(s - pl.sL, 0, R_MAX) : 0;
  const w = r / 2;
  const q = s - r;
  const psi = q / WHEEL_R;
  let e: number;
  if (trip && c >= pl.cX && c < pl.cL) e = (Math.min(hookRadius(1), hookRoom(psi)) - HOOK_R0) / HOOK_DR;
  else if (locked && c < 8) e = 1;
  else if (locked && c < 8.5) e = 1 - S((c - 8) / 0.5);
  else e = eOfV(v);
  const lamp = pl.kind !== 'stop' && c >= pl.cS && c < 8.5;
  let mode: Mode = 'rest';
  if (c < 1 || c >= 15) mode = 'rest';
  else if (c >= 8) mode = trip ? 'release' : 'up';
  else if (trip) {
    if (c < 3) mode = 'down';
    else if (c < pl.cS) mode = 'fast';
    else if (c < pl.cL) mode = 'cut';
    else if (c < pl.cL + 0.1) mode = 'grab';
    else if (c < pl.cT) mode = 'fill';
    else if (c < pl.cStop) mode = 'bite';
    else mode = 'hold';
  } else if (pl.kind === 'switch') {
    if (c < 3) mode = 'down';
    else if (c < pl.cS) mode = 'fast';
    else if (c < pl.cStop) mode = 'brake';
    else mode = 'held';
  } else {
    if (pl.vT <= 0) mode = 'rest';
    else if (c < 3) mode = 'down';
    else if (c < 4.5) mode = pl.vT > V_RATED + 1e-9 ? 'fast' : 'down';
    else if (c < pl.cStop) mode = 'floor';
    else mode = 'held';
  }
  let gov: Gov = 'watch';
  if (locked && c < 8.5) gov = 'grab';
  else if (lamp) gov = 'cut';
  return {
    c,
    p: pl.p,
    kind: pl.kind,
    s,
    v,
    r,
    w,
    q,
    psi,
    phi: Math.asin(r / LEVER_ARM),
    j: 0.25 * Math.max(0, w - 0.04),
    wz: 0.25 * Math.min(w, 0.04),
    e: clamp(e, 0, 1),
    lamp,
    locked: locked && c < 8,
    touched: trip && c >= pl.cT && c < 8,
    weight: trip && c >= 3 && c < pl.cStop,
    mode,
    gov
  };
}

/** 두 상태 사이를 w(0~1)로 잇는다(조작을 바꾸거나 자동으로 돌아갈 때 튀지 않게). 글·등은 b 를 따른다 */
export function blendSt(a: St, b: St, w: number): St {
  if (w >= 1) return b;
  const L = (x: number, y: number): number => x + (y - x) * w;
  const r = L(a.r, b.r);
  return {
    ...b,
    s: L(a.s, b.s),
    v: L(a.v, b.v),
    r,
    w: r / 2,
    q: L(a.q, b.q),
    psi: L(a.psi, b.psi),
    phi: Math.asin(r / LEVER_ARM),
    j: 0.25 * Math.max(0, r / 2 - 0.04),
    wz: 0.25 * Math.min(r / 2, 0.04),
    e: L(a.e, b.e)
  };
}

// ───────────── 원심 추: 핀 Q 둘레로 도는 굽은 추 (바퀴 로컬, 열린 자세 e = 1 이 기준) ─────────────
export const FLY_Q: [number, number] = [0.14, -0.1];
/** 갈고리 끝(열린 자세): 바퀴 로컬 각 0°, 반지름 .215 */
export const FLY_TIP: [number, number] = [0.215, 0];

/** 열린 자세에서 핀 둘레로 α 만큼(반시계 +) 돌린 갈고리 끝의 바퀴 중심에서의 반지름 */
export function tipRadiusAt(alpha: number): number {
  const dx = FLY_TIP[0] - FLY_Q[0];
  const dy = FLY_TIP[1] - FLY_Q[1];
  const ca = Math.cos(alpha);
  const sa = Math.sin(alpha);
  return Math.hypot(FLY_Q[0] + dx * ca - dy * sa, FLY_Q[1] + dx * sa + dy * ca);
}

/** 갈고리 끝 반지름이 .17 + .045e 가 되게 닫는 각 α(e) (이분법, 반시계 +) */
export function flyAlpha(e: number): number {
  const target = hookRadius(clamp(e, 0, 1));
  let lo = 0;
  let hi = 1.2; // tipRadiusAt(0) = .215 이고 α 가 커질수록 줄어든다
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (tipRadiusAt(mid) > target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ───────────── 레버 ─────────────
/** 레버 끝(줄 고리)의 칸 로컬 자리 */
export function leverTip(phi: number): [number, number] {
  return [0.6 + LEVER_ARM * Math.cos(phi), -0.2 + LEVER_ARM * Math.sin(phi)];
}

/** 레버 윗면의 x = .70 자리 높이(칸 로컬) — 되돌림 용수철 아래 끝 */
export function leverTopAt70(phi: number): number {
  return -0.2 + 0.1 * Math.tan(phi) + 0.025 / Math.cos(phi);
}

// ───────────── 조속기 줄 ─────────────
export const GOV_C: [number, number] = [1.38, 2.95];
export const TEN_C: [number, number] = [1.38, 0.55];
export const ROPE_Z = 0.27;

/** 줄 위의 재료 좌표 a(레버 끝에서 아래로 가며 긴장 도르래 → 오른쪽 위 → 조속기 바퀴 → 왼쪽 아래로 돌아온다)의 세계 자리(x, y) */
export function ropePoint(a: number, tip: [number, number], out: [number, number]): void {
  const R = WHEEL_R;
  const l0 = Math.hypot(tip[0] - (TEN_C[0] - R), tip[1] - TEN_C[1]);
  const arc = Math.PI * R;
  const side = GOV_C[1] - TEN_C[1];
  if (a < l0) {
    const f = a / l0;
    out[0] = tip[0] + (TEN_C[0] - R - tip[0]) * f;
    out[1] = tip[1] + (TEN_C[1] - tip[1]) * f;
    return;
  }
  a -= l0;
  if (a < arc) {
    const ang = Math.PI + a / R; // 긴장 도르래 아래 호(왼쪽에서 오른쪽, 반시계)
    out[0] = TEN_C[0] + R * Math.cos(ang);
    out[1] = TEN_C[1] + R * Math.sin(ang);
    return;
  }
  a -= arc;
  if (a < side) {
    out[0] = TEN_C[0] + R;
    out[1] = TEN_C[1] + a;
    return;
  }
  a -= side;
  if (a < arc) {
    const ang = a / R; // 조속기 바퀴 위 호(오른쪽에서 왼쪽, 반시계)
    out[0] = GOV_C[0] + R * Math.cos(ang);
    out[1] = GOV_C[1] + R * Math.sin(ang);
    return;
  }
  a -= arc;
  const x1 = GOV_C[0] - R;
  const y1 = GOV_C[1];
  const l4 = Math.hypot(x1 - tip[0], y1 - tip[1]);
  const f = clamp(a / l4, 0, 1);
  out[0] = x1 + (tip[0] - x1) * f;
  out[1] = y1 + (tip[1] - y1) * f;
}

/** 줄 한 바퀴 길이 */
export function ropeLength(tip: [number, number]): number {
  const R = WHEEL_R;
  return Math.hypot(tip[0] - (TEN_C[0] - R), tip[1] - TEN_C[1]) + 2 * Math.PI * R + (GOV_C[1] - TEN_C[1]) + Math.hypot(GOV_C[0] - R - tip[0], GOV_C[1] - tip[1]);
}

/** 표시 점 넷의 줄 위 좌표 */
export const MARK_A = [0.5, 1.95, 3.4, 4.85] as const;
