// 122 주차 단의 걸쇠 — 식(three 없음). 설계표 docs/modern100-sheets/122.md
// 톱니 바퀴 각 σ(도, 시계 방향으로 늘어남)와 걸쇠 깊이 d(0 들림 ~ 1 끝까지)를 1/600 초 걸음 규칙으로 진행한다.
// 걸쇠는 원뿔이 누르고(coneDepth), 이의 비탈이 밀어 올린다(H). 자동 16 초는 같은 규칙을 미리 계산해 표로 읽는다.
export const DEG = Math.PI / 180;
export const T = 16;
export const DT = 1 / 600;
export const NSTEP = 9600;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** smoothstep */
export const S = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};
export const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** 톱니 바퀴 중심(세계) */
export const G: [number, number] = [0.45, 1.25];
/** 걸쇠 축(G 기준) */
export const PIV: [number, number] = [-1.55, 0.905];
/** 막대 축 높이(G 기준) */
export const ROD_Y = 1.354;

/** 막대 명령: 풀림 D, 주차 P, 걸쇠가 끝까지 들어갈 수 있는 문턱 */
export const X_D = 0.06;
export const X_P = 0.6;
export const X_LOCK = 0.52;

/** σ −15~15 를 0.5° 마다 61 개: 이가 허락하는 가장 깊은 d */
export const H_TABLE: readonly number[] = [
  0.091, 0.091, 0.09, 0.089, 0.088, 0.086, 0.084, 0.081, 0.084, 0.088, 0.093, 0.097, 0.102, 0.108, 0.113, 0.144, 0.182, 0.219, 0.255, 0.291, 0.325, 0.408, 0.493, 0.576, 0.718, 0.914, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.948, 0.864,
  0.774, 0.678, 0.577, 0.526, 0.476, 0.427, 0.379, 0.332, 0.291, 0.259, 0.227, 0.193, 0.159, 0.124, 0.087, 0.083, 0.085, 0.087, 0.089, 0.09, 0.091, 0.091, 0.091, 0.091
];
/** d 0~1 을 0.05 마다 21 개: 걸쇠 깊이 d 일 때 원뿔 앞이 갈 수 있는 끝 */
export const XF_TABLE: readonly number[] = [
  0.0972, 0.1184, 0.1395, 0.1607, 0.1818, 0.2028, 0.2238, 0.2448, 0.2658, 0.2867, 0.3075, 0.3283, 0.3491, 0.3699, 0.3906, 0.4112, 0.4318, 0.4524, 0.4729, 0.4934, 0.52
];

/** σ(도, 아무 값) → 감은 값 [−15, 15) */
export const wrapSig = (s: number): number => mod(s + 15, 30) - 15;

export function H(sig: number): number {
  const w = clamp(wrapSig(sig), -15, 15);
  const f = (w + 15) / 0.5;
  const i = Math.min(59, Math.floor(f));
  const u = f - i;
  return H_TABLE[i]! * (1 - u) + H_TABLE[i + 1]! * u;
}

/** d → 원뿔 앞이 갈 수 있는 끝 */
export function XF(d: number): number {
  const f = clamp(d, 0, 1) * 20;
  const i = Math.min(19, Math.floor(f));
  const u = f - i;
  return XF_TABLE[i]! * (1 - u) + XF_TABLE[i + 1]! * u;
}

/** 원뿔 앞이 x 에 있을 때 걸쇠를 누를 수 있는 깊이(XF 의 역) */
export function coneDepth(x: number): number {
  if (x <= XF_TABLE[0]!) return 0;
  if (x >= XF_TABLE[20]!) return 1;
  let i = 0;
  while (i < 19 && XF_TABLE[i + 1]! <= x) i++;
  const a = XF_TABLE[i]!;
  const b = XF_TABLE[i + 1]!;
  return ((i + (x - a) / (b - a)) * 1) / 20;
}

/** 걸쇠 각(라디안, 걸쇠 축 둘레 반시계 +) */
export const pawlAngle = (d: number): number => 6.7099 * (1 - d) * DEG;

/** 막대 명령 x_cmd → 변속 손잡이 기울기(라디안). 막대 뒤 끝 핀이 손잡이 홈에 물린다 */
export const LEVER_LEN = 2.204;
export const leverTilt = (xcmd: number): number => Math.atan((xcmd - 0.35) / LEVER_LEN);

// ───────────── 걸음 규칙 ─────────────
export interface Sim {
  /** 감지 않은 σ(도) */
  sigU: number;
  d: number;
  /** 원뿔 앞 */
  xf: number;
  locked: boolean;
  /** 튕긴 횟수(이 계산을 시작한 뒤) */
  bounces: number;
  /** 지금 이의 비탈이 걸쇠를 밀어 올리는 중 */
  pushing: boolean;
  /** 마지막 튕김 뒤 걸음 수 */
  sinceBounce: number;
  /** 지금 이 꼭대기에서 기다림(원뿔은 눌렸고 걸쇠는 못 들어감) */
  waiting: boolean;
}

export interface StepEvent {
  bounce: boolean;
  lock: boolean;
  unlock: boolean;
}

export function newSim(sig0: number, d = 0, xcmd = X_D): Sim {
  const dd = Math.min(d, H(sig0), coneDepth(xcmd));
  return { sigU: sig0, d: dd, xf: Math.min(xcmd, XF(dd)), locked: false, bounces: 0, pushing: false, sinceBounce: 1e9, waiting: false };
}

const EV: StepEvent = { bounce: false, lock: false, unlock: false };

/** 한 걸음(dt 초). omega 는 도/초. 돌려주는 객체는 재사용한다 */
export function step(s: Sim, xcmd: number, omega: number, dt: number): StepEvent {
  EV.bounce = false;
  EV.lock = false;
  EV.unlock = false;
  if (s.locked && xcmd < X_LOCK) {
    s.locked = false;
    EV.unlock = true;
  }
  let sn = s.sigU + omega * dt;
  if (s.locked) {
    const w = wrapSig(sn);
    if (w > 2.0) sn += 2.0 - w;
  }
  s.sigU = sn;
  const hs = H(sn);
  const cd = coneDepth(xcmd);
  const tgt = Math.min(hs, cd);
  s.sinceBounce++;
  let pushed = false;
  if (s.d < tgt) {
    s.d = Math.min(tgt, s.d + dt / 0.1);
  } else {
    if (s.d > tgt + 1e-9 && s.d > 0.2 && hs < cd) pushed = true;
    s.d = tgt;
  }
  // 한 번의 튕김 = 이어진 밀어 올림 하나(0.04 초 안에 다시 밀면 같은 튕김)
  if (pushed) {
    if (s.sinceBounce > 24) {
      s.bounces++;
      EV.bounce = true;
    }
    s.sinceBounce = 0;
  }
  s.pushing = pushed;
  if (s.d >= 0.999 && xcmd >= X_LOCK && !s.locked) {
    s.locked = true;
    EV.lock = true;
  }
  s.xf = Math.min(xcmd, XF(s.d));
  // 원뿔은 앞으로 밀려 있으나(막대가 P 쪽) 걸쇠가 아직 못 들어간 상태
  s.waiting = !s.locked && xcmd >= X_LOCK && s.d < 0.5 && xcmd - s.xf > 0.05;
  return EV;
}

/** 멈춘 화면에서 조작하면 시간 걸음 없이 바로 이 규칙이 허락하는 깊이로 둔다(잠김 판정까지) */
export function settle(s: Sim, xcmd: number): void {
  if (s.locked && xcmd < X_LOCK) s.locked = false;
  s.d = Math.min(H(s.sigU), coneDepth(xcmd));
  if (s.d >= 0.999 && xcmd >= X_LOCK) s.locked = true;
  s.xf = Math.min(xcmd, XF(s.d));
  s.pushing = false;
  s.sinceBounce = 1e9;
  s.waiting = !s.locked && xcmd >= X_LOCK && s.d < 0.5 && xcmd - s.xf > 0.05;
}

// ───────────── 자동 16 초 ─────────────
export const OMEGA_A = 6;
export const OMEGA_F = 360;
export const SIG0 = 6;
/** 15~16 초 구간의 보정 크기(σ 합이 1500° 가 되게) */
export const FIX = 2.01;

export function xcmdAuto(t: number): number {
  const u = mod(t, T);
  if (u < 0.5) return X_D;
  if (u < 0.9) return X_D + (X_P - X_D) * S((u - 0.5) / 0.4);
  if (u < 5.0) return X_P;
  if (u < 5.4) return X_P + (X_D - X_P) * S((u - 5.0) / 0.4);
  if (u < 7.0) return X_D;
  if (u < 7.4) return X_D + (X_P - X_D) * S((u - 7.0) / 0.4);
  if (u < 14.4) return X_P;
  if (u < 14.8) return X_P + (X_D - X_P) * S((u - 14.4) / 0.4);
  return X_D;
}

export function omegaAuto(t: number): number {
  const u = mod(t, T);
  if (u < 5.6) return OMEGA_A;
  if (u < 7.0) return OMEGA_A + (OMEGA_F - OMEGA_A) * S((u - 5.6) / 1.4);
  if (u < 8) return OMEGA_F;
  if (u < 13) return OMEGA_F * (1 - (u - 8) / 5);
  if (u < 15) return 0;
  const v = u - 15;
  return OMEGA_A * S(v) + FIX * Math.pow(Math.sin(Math.PI * v), 2);
}

export interface AutoTable {
  sigU: Float64Array;
  d: Float64Array;
  xf: Float64Array;
  xcmd: Float64Array;
  locked: Uint8Array;
  pushing: Uint8Array;
  waiting: Uint8Array;
  bounces: Int16Array;
  /** 사건 시각(초) */
  bounceT: number[];
  lockT: number[];
  unlockT: number[];
}

let table: AutoTable | null = null;

export function autoTable(): AutoTable {
  if (table !== null) return table;
  const n = NSTEP + 1;
  const tb: AutoTable = {
    sigU: new Float64Array(n),
    d: new Float64Array(n),
    xf: new Float64Array(n),
    xcmd: new Float64Array(n),
    locked: new Uint8Array(n),
    pushing: new Uint8Array(n),
    waiting: new Uint8Array(n),
    bounces: new Int16Array(n),
    bounceT: [],
    lockT: [],
    unlockT: []
  };
  const s = newSim(SIG0);
  const put = (k: number): void => {
    tb.sigU[k] = s.sigU;
    tb.d[k] = s.d;
    tb.xf[k] = s.xf;
    tb.xcmd[k] = xcmdAuto(k * DT);
    tb.locked[k] = s.locked ? 1 : 0;
    tb.pushing[k] = s.pushing ? 1 : 0;
    tb.waiting[k] = s.waiting ? 1 : 0;
    tb.bounces[k] = s.bounces;
  };
  put(0);
  for (let k = 0; k < NSTEP; k++) {
    const t = k * DT;
    const ev = step(s, xcmdAuto(t + DT), omegaAuto(t), DT);
    const t1 = (k + 1) * DT;
    if (ev.bounce) tb.bounceT.push(t1);
    if (ev.lock) tb.lockT.push(t1);
    if (ev.unlock) tb.unlockT.push(t1);
    put(k + 1);
  }
  table = tb;
  return tb;
}

export interface Pose {
  /** 감지 않은 σ(도) */
  sigU: number;
  d: number;
  xf: number;
  xcmd: number;
  locked: boolean;
  pushing: boolean;
  waiting: boolean;
  bounces: number;
  /** 바퀴 빠르기(도/초) */
  omega: number;
  /** 마지막 튕김 뒤 시간(초) */
  sinceBounce: number;
}

/** 자동 시각 t 의 자세 */
export function autoAt(t: number): Pose {
  const tb = autoTable();
  const u = mod(t, T);
  const f = u / DT;
  const k = Math.min(NSTEP - 1, Math.floor(f));
  const w = f - k;
  const lerp = (a: Float64Array): number => a[k]! * (1 - w) + a[k + 1]! * w;
  const kn = w < 0.5 ? k : k + 1;
  let sb = 1e9;
  for (const bt of tb.bounceT) {
    const dtb = u - bt;
    if (dtb >= 0 && dtb < sb) sb = dtb;
  }
  return {
    sigU: lerp(tb.sigU),
    d: lerp(tb.d),
    xf: lerp(tb.xf),
    xcmd: xcmdAuto(u),
    locked: tb.locked[kn] === 1,
    pushing: tb.pushing[kn] === 1,
    waiting: tb.waiting[kn] === 1,
    bounces: tb.bounces[kn]!,
    omega: omegaAuto(u),
    sinceBounce: sb
  };
}

/** 사용자가 정한 빠르기(%) → 도/초 */
export const omegaOfSpeed = (speed: number): number => (clamp(speed, 0, 100) / 100) * 360;

/** 조작에서 P/D 로 바뀌는 시간 */
export const PARK_T = 0.4;
