// 126 열차 자동 연결기 — 식(three 없음). 설계표 docs/modern100-sheets/126.md
// 좌표: 연결기 로컬 u(= 세계 x, A 머리 앞면이 0), w(= 세계 z, +w 가 걸쇠 쪽), y 는 세계 값 그대로.
// G = 두 머리 앞면 사이. 걸쇠 각 φ(닫힘 0, 열림 38.2°), 손잡이 각 ψ(내림 −6°, 올림 +9.68°), 잠금쇠 높이 hb.
export const DEG = Math.PI / 180;
export const PERIOD = 12;

export const AX = -0.205; // A 연결기 그룹의 세계 x
export const PIN_U = 0.06;
export const PIN_W = 0.24;

export const PHI_OPEN = 38.2 * DEG;
/** 꼬리가 잠금쇠 밑에서 비켜나는 각 */
export const PHI_TAIL = 1.36 * DEG;
/** 당겨 열 때 A 코끝이 B 코를 벗어나는 각 */
export const PHI_OUT = 37.97 * DEG;

export const PSI_DOWN = -6 * DEG;
export const PSI_UP = 9.68 * DEG;

export const HB_DROP = -0.13;
export const HB_REST = -0.015;
export const HB_LIFT = -0.01;
/** 잠금쇠 아래 끝(0.86 + hb)이 꼬리 윗면 0.84 보다 낮으면(hb < −0.02) 꼬리 옆을 막는다 */
export const HB_BLOCK = -0.02;

export const G_FAR = 1.2;
export const G_TOUCH = 0.5003;
export const G_CLOSE = 0.42;
export const G_JOIN = 0.41;

// 손잡이와 긴 고리
export const LEVER_U = -0.65;
export const LEVER_Y = 1.4;
export const ARM = 0.56;
export const HANDLE = 0.4;
/** 잠금쇠 줄기 길이(잠금쇠 윗면 1.11 + hb 에서 고리 핀까지). 설계표 .10 → .20(제작 결과 참고) */
export const STEM = 0.2;
/** 잠금쇠 고리 핀 높이 = PIN_Y0 + hb */
export const PIN_Y0 = 1.11 + STEM;
/** 팔 끝 핀 → 홈 바닥(핀이 얹히는 자리)까지. 설계표 .2942 → .1942(줄기를 .10 늘린 만큼) */
export const LINK = 0.1942;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** S(x) = x²(3 − 2x), x 는 0~1 로 자름 */
export function S(x: number): number {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
}

/** 손잡이가 드는 잠금쇠 높이(홈 바닥이 고리 핀을 받칠 때) */
export const hbLever = (psi: number): number => LEVER_Y + ARM * Math.sin(psi) - LINK - PIN_Y0;
/** 팔 끝(u, y) */
export const armEnd = (psi: number): [number, number] => [LEVER_U + ARM * Math.cos(psi), LEVER_Y + ARM * Math.sin(psi)];

// ───────────── 걸쇠 ─────────────
const RF = Math.hypot(0.34, 0.28);
const AF = Math.atan2(0.28, 0.34);
/** B 머리 앞면이 A 코 앞 모서리 (0.34, −0.28)를 민다: 0.06 + 0.34cosφ + 0.28sinφ = G */
export function phiF(G: number): number {
  const c = (G - PIN_U) / RF;
  if (c >= 1) return PHI_OPEN;
  return Math.max(0, AF - Math.acos(c));
}
/** B 코의 깎인 모서리가 A 의 안쪽 목을 민다 */
export function phiT(G: number): number {
  if (G <= G_CLOSE) return 0;
  return 2 * Math.atan((G - G_CLOSE) / 0.16);
}
/** 밀어 닫힘 — 미는 쪽이 늘 닿아 있는 가장 큰 각 */
export function phiPush(G: number): number {
  return Math.min(PHI_OPEN, phiF(G), phiT(G));
}
/** B 코 안쪽 모서리가 A 코의 안쪽 면을 당김: (G − 0.27)cosφ − 0.16sinφ = 0.15 */
export function phiQ(G: number): number {
  const a = G - 0.27;
  const r = Math.hypot(a, 0.16);
  const c = 0.15 / r;
  if (c >= 1) return 0;
  return Math.acos(c) - Math.atan2(0.16, a);
}
/** B 코 안쪽 면이 A 코끝 (0.15, −0.32)를 당김: 0.15cosφ + 0.32sinφ = G − 0.27 */
const RP = Math.hypot(0.15, 0.32);
const AP = Math.atan2(0.32, 0.15);
export function phiP(G: number): number {
  const c = (G - 0.27) / RP;
  if (c >= 1) return PHI_OPEN;
  if (c <= -1) return 0;
  return AP - Math.acos(c);
}
/** 당겨 열림 — 당기는 쪽이 걸쇠를 적어도 이만큼 연다 */
export function phiPull(G: number): number {
  if (G <= G_CLOSE) return 0;
  return clamp(Math.max(phiQ(G), phiP(G)), 0, PHI_OPEN);
}

// ───────────── 자동(시각만의 식) ─────────────
export function gAuto(t: number): number {
  if (t < 1) return G_FAR;
  if (t < 5) return G_FAR - 0.79 * S((t - 1) / 4);
  if (t < 5.5) return G_JOIN;
  if (t < 7.3) return G_JOIN + 0.01 * S((t - 5.5) / 0.3);
  if (t < 10.3) return G_CLOSE + 0.78 * S((t - 7.3) / 3);
  return G_FAR;
}
export function psiAuto(t: number): number {
  if (t < 6.5) return PSI_DOWN;
  if (t < 7.3) return PSI_DOWN + (PSI_UP - PSI_DOWN) * S((t - 6.5) / 0.8);
  if (t < 10.3) return PSI_UP;
  if (t < 11.1) return PSI_UP - (PSI_UP - PSI_DOWN) * S((t - 10.3) / 0.8);
  return PSI_DOWN;
}
function phiAutoRaw(t: number): number {
  if (t < 1) return PHI_OPEN;
  if (t < 5) return phiPush(gAuto(t));
  if (t < 7.3) return 0;
  if (t < 10.3) return phiPull(gAuto(t));
  return PHI_OPEN;
}
function bisect(f: (t: number) => number, a: number, b: number): number {
  let lo = a;
  let hi = b;
  const fa = f(lo) > 0;
  for (let k = 0; k < 60; k++) {
    const m = (lo + hi) / 2;
    if (f(m) > 0 === fa) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
/** B 머리 앞면이 A 코에 처음 닿는 시각(≈ 4.158) */
export const T_TOUCH = bisect((t) => gAuto(t) - G_TOUCH, 1, 5);
/** 꼬리가 비켜나 잠금쇠가 떨어지기 시작하는 시각 t_d(≈ 4.7096) */
export const T_DROP = bisect((t) => phiAutoRaw(t) - PHI_TAIL, T_TOUCH, 5);
/** 잠금쇠가 밑판에 닿는 시각(떨어지는 데 0.13 초) */
export const T_LAND = T_DROP + Math.sqrt((HB_REST - HB_DROP) / 6.8);
/** 걸쇠가 다 닫히는 시각(≈ 4.734) */
export const T_SHUT = bisect((t) => phiAutoRaw(t) - 1e-9, T_DROP, 5);
/** 당겨 열 때 코끝이 B 코를 벗어나는 시각(≈ 8.19) */
export const T_OUT = bisect((t) => phiAutoRaw(t) - PHI_OUT, 7.3, 10.3);

export interface Pose {
  G: number;
  phi: number;
  psi: number;
  hb: number;
}
export interface AutoPose extends Pose {
  /** 기관차가 미는 중 */
  push: boolean;
  /** 기관차가 끄는 중 */
  pull: boolean;
  /** 손이 손잡이를 들고 있음 */
  hand: boolean;
  /** 잠금쇠가 꼬리를 막아 끌어도 안 열림(끌어 보기) */
  blocked: boolean;
}

export const wrapT = (t: number): number => ((t % PERIOD) + PERIOD) % PERIOD;

export function autoAt(tIn: number): AutoPose {
  const t = wrapT(tIn);
  const G = gAuto(t);
  const phi = phiAutoRaw(t);
  const psi = psiAuto(t);
  let hb: number;
  if (t < T_DROP) hb = HB_REST;
  else if (t < 6.5) hb = Math.max(HB_DROP, HB_REST - 6.8 * (t - T_DROP) * (t - T_DROP));
  else hb = Math.max(hbLever(psi), phi >= PHI_TAIL ? HB_REST : HB_DROP);
  return {
    G,
    phi,
    psi,
    hb,
    push: t >= 1 && t < 5,
    pull: (t >= 5.5 && t < 6.5) || (t >= 7.3 && t < T_OUT),
    hand: t >= 6.5 && t < 11.1,
    blocked: t >= 5.5 && t < 6.5
  };
}

// ───────────── 조작(손으로 바꾸는 값) ─────────────
export const gOfApproach = (a: number): number => G_FAR - (0.79 * clamp(a, 0, 100)) / 100;
export const psiOfLift = (l: number): number => (l >= 0.5 ? PSI_UP : PSI_DOWN);

/** 조작 상태(재생 중에는 빠르기를 가지고 목표로 간다) */
export interface Man extends Pose {
  vG: number;
  vPsi: number;
  vHb: number;
}
export interface StepEvents {
  touch: boolean;
  land: boolean;
}

/** 잠겨 있나: 걸쇠가 꼬리 비켜난 각보다 덜 열렸고, 잠금쇠가 꼬리 옆까지 내려와 있다 */
export const isLocked = (p: Pose): boolean => p.phi < PHI_TAIL && p.hb < HB_BLOCK;

/** x 를 목표로: 가속 a 로 빨라지고 vmax 를 넘지 않으며, 끝에서 a 로 멈춘다 */
function approach(x: number, v: number, target: number, a: number, vmax: number, dt: number): [number, number] {
  const d = target - x;
  if (Math.abs(d) < 1e-7 && Math.abs(v) < 1e-4) return [target, 0];
  const want = Math.sign(d) * Math.min(vmax, Math.sqrt(2 * a * Math.abs(d)));
  const dv = clamp(want - v, -a * dt, a * dt);
  const nv = v + dv;
  let nx = x + nv * dt;
  if ((target - x) * (target - nx) <= 0) return [target, 0];
  return [nx, nv];
}

/** 잠금쇠·걸쇠를 G 하나 옮긴 뒤의 자리로(instant 면 잠금쇠도 바로) */
function moveG(s: Man, Gn: number, dt: number, instant: boolean, ev: StepEvents): void {
  const locked = isLocked(s);
  let G = Gn;
  if (locked && G > Math.max(G_CLOSE, s.G)) {
    G = Math.max(G_CLOSE, s.G);
    s.vG = 0;
  }
  G = Math.max(0.4, G);
  if (s.G >= G_TOUCH && G < G_TOUCH && s.phi >= PHI_OPEN - 1e-3) ev.touch = true;
  let phi = Math.min(phiPush(G), Math.max(s.phi, phiPull(G)));
  if (locked) phi = Math.min(phi, s.phi);
  s.G = G;
  s.phi = phi;
  // 잠금쇠
  const target = Math.max(hbLever(s.psi), phi >= PHI_TAIL ? HB_REST : HB_DROP);
  if (instant || target >= s.hb - 1e-9) {
    if (s.hb > HB_DROP + 0.05 && target <= HB_DROP + 1e-9 && instant) ev.land = true;
    s.hb = target;
    s.vHb = 0;
  } else {
    s.vHb += 13.6 * dt;
    const nh = s.hb - s.vHb * dt;
    if (nh <= target) {
      if (target <= HB_DROP + 1e-9) ev.land = true;
      s.hb = target;
      s.vHb = 0;
    } else s.hb = nh;
  }
}

/** 재생 중 한 걸음(dt 초): 손잡이와 차가 목표로 가고, 걸쇠·잠금쇠는 규칙대로 따라간다 */
export function stepMan(s: Man, gT: number, psiT: number, dt: number): StepEvents {
  const ev: StepEvents = { touch: false, land: false };
  if (dt <= 0) return ev;
  const n = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / n;
  for (let k = 0; k < n; k++) {
    [s.psi, s.vPsi] = approach(s.psi, s.vPsi, psiT, 90 * DEG, 28 * DEG, h);
    const [Gn, vG] = approach(s.G, s.vG, gT, 0.5, 0.3, h);
    s.vG = vG;
    moveG(s, Gn, h, false, ev);
  }
  return ev;
}

/** 정지 중: 손잡이를 먼저 목표로, 이어서 차를 목표까지 잘게 옮기며 바로 놓는다(차례는 실물과 같다) */
export function settleMan(s: Man, gT: number, psiT: number): StepEvents {
  const ev: StepEvents = { touch: false, land: false };
  s.psi = psiT;
  s.vPsi = 0;
  s.vG = 0;
  moveG(s, s.G, 0, true, ev);
  const n = Math.max(1, Math.ceil(Math.abs(gT - s.G) / 0.001));
  const g0 = s.G;
  for (let k = 1; k <= n; k++) moveG(s, g0 + ((gT - g0) * k) / n, 0, true, ev);
  s.vHb = 0;
  return ev;
}

/** 목표에 닿았나(막혀서 못 가는 것도 닿은 것으로) */
export function reached(s: Man, gT: number, psiT: number): boolean {
  const psiOk = Math.abs(s.psi - psiT) < 1e-5 && Math.abs(s.vPsi) < 1e-4;
  const gOk = (Math.abs(s.G - gT) < 1e-5 || (isLocked(s) && gT > s.G && s.G >= G_CLOSE - 1e-9)) && Math.abs(s.vG) < 1e-4;
  return psiOk && gOk && Math.abs(s.vHb) < 1e-9;
}

/** 조작 자세와 가장 비슷한 자동 시각(자동으로 돌아갈 때 그 시각부터 이어 간다) */
export function matchAuto(p: Pose): number {
  const lockP = isLocked(p);
  let best = 0;
  let bestC = Infinity;
  for (let k = 0; k < PERIOD * 200; k++) {
    const t = k / 200;
    const a = autoAt(t);
    let c = 10 * Math.abs(a.G - p.G) + 2 * Math.abs(a.phi - p.phi) + 2 * Math.abs(a.psi - p.psi) + 5 * Math.abs(a.hb - p.hb);
    if (isLocked(a) !== lockP) c += 5;
    if (c < bestC - 1e-9) {
      bestC = c;
      best = t;
    }
  }
  return best;
}
