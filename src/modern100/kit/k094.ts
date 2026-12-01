// 094 롤러코스터의 세 겹 바퀴 — 길과 빠르기(three 없음). 설계표 docs/modern100-sheets/094.md
// 좌표: 시작 (−1.5, Y0, 1.75), 방향각 ψ(위에서 본 반시계, 앞 = (cos ψ, 0, −sin ψ)), 기울기 θ.
// 앞쪽 T = (cos θ cos ψ, sin θ, −cos θ sin ψ), 위쪽 U = (−sin θ cos ψ, cos θ, sin θ sin ψ), 오른쪽 R = T × U.
export const DEG = Math.PI / 180;
export const G = 1.93;
export const VL = 0.45 * Math.sqrt(G);
export const H = 1.3;
export const Y0 = 0.42;
export const LOOP_R = 0.42;
export const LOOP_DZ = 0.34;
export const T_LOOP = 15;

export const mod = (x: number, m: number): number => x - m * Math.floor(x / m);
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
/** S(x) = x²(3 − 2x), 0~1 로 자름 */
export const smooth = (x: number): number => {
  const c = clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
};

// ───────────── 길 조각 ─────────────
export type PieceKind = 'S' | 'V' | 'H' | 'L';
export type RoadName = 'straight' | 'valley' | 'hill' | 'loop' | 'turn' | 'slow' | 'lift' | 'down';
export interface Piece {
  kind: PieceKind;
  name: RoadName;
  len: number;
  /** 세로 원호의 부호(위로 굽으면 +1) */
  b: number;
  r: number;
  s0: number;
  x: number;
  y: number;
  z: number;
  psi: number;
  th: number;
}

export interface Frame {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  ux: number;
  uy: number;
  uz: number;
  rx: number;
  ry: number;
  rz: number;
  /** U 쪽으로 굽는 정도(위로 굽으면 +1/r, 고리 +1/r, 언덕 −1/r) */
  kap: number;
  /** 옆으로 굽는 정도 1/r */
  lat: number;
  /** 고리의 각 a(고리가 아니면 0) */
  a: number;
  piece: number;
}

export function newFrame(): Frame {
  return { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, ux: 0, uy: 0, uz: 0, rx: 0, ry: 0, rz: 0, kap: 0, lat: 0, a: 0, piece: 0 };
}

// 고리: 실제 길이를 720칸(Simpson)으로 적분한 표
const LN = 720;
const loopTab = new Float64Array(LN + 1);
{
  const c = (a: number): number => Math.hypot(LOOP_R, (LOOP_DZ / (2 * Math.PI)) * (1 - Math.cos(a)));
  for (let i = 0; i < LN; i++) {
    const a0 = (i * 2 * Math.PI) / LN;
    const a1 = ((i + 1) * 2 * Math.PI) / LN;
    loopTab[i + 1] = loopTab[i]! + (((c(a0) + 4 * c((a0 + a1) / 2) + c(a1)) / 6) * (a1 - a0));
  }
}
export const LOOP_LEN = loopTab[LN]!;

/** 고리 위 길이 u 에서의 각 a */
export function loopA(u: number): number {
  let lo = 0;
  let hi = LN;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (loopTab[m]! <= u) lo = m;
    else hi = m;
  }
  const f = clamp((u - loopTab[lo]!) / (loopTab[lo + 1]! - loopTab[lo]!), 0, 1);
  return ((lo + f) * 2 * Math.PI) / LN;
}

const cross = (o: Frame): void => {
  o.rx = o.ty * o.uz - o.tz * o.uy;
  o.ry = o.tz * o.ux - o.tx * o.uz;
  o.rz = o.tx * o.uy - o.ty * o.ux;
};
const basis = (o: Frame, th: number, psi: number): void => {
  const ct = Math.cos(th);
  const st = Math.sin(th);
  const cp = Math.cos(psi);
  const sp = Math.sin(psi);
  o.tx = ct * cp;
  o.ty = st;
  o.tz = -ct * sp;
  o.ux = -st * cp;
  o.uy = ct;
  o.uz = st * sp;
  cross(o);
};

function evalPiece(p: Piece, u: number, o: Frame): Frame {
  o.kap = 0;
  o.lat = 0;
  o.a = 0;
  const cp = Math.cos(p.psi);
  const sp = Math.sin(p.psi);
  if (p.kind === 'S') {
    const ct = Math.cos(p.th);
    o.x = p.x + cp * ct * u;
    o.y = p.y + Math.sin(p.th) * u;
    o.z = p.z - sp * ct * u;
    basis(o, p.th, p.psi);
  } else if (p.kind === 'V') {
    const th1 = p.th + (p.b * u) / p.r;
    const hor = p.b * p.r * (Math.sin(th1) - Math.sin(p.th));
    o.x = p.x + cp * hor;
    o.y = p.y - p.b * p.r * (Math.cos(th1) - Math.cos(p.th));
    o.z = p.z - sp * hor;
    basis(o, th1, p.psi);
    o.kap = p.b / p.r;
  } else if (p.kind === 'H') {
    const p1 = p.psi + u / p.r;
    o.x = p.x + p.r * (Math.sin(p1) - sp);
    o.y = p.y;
    o.z = p.z + p.r * (Math.cos(p1) - cp);
    basis(o, 0, p1);
    o.lat = 1 / p.r;
  } else {
    const a = loopA(u);
    const q = a / (2 * Math.PI);
    o.x = p.x + LOOP_R * Math.sin(a);
    o.y = p.y + LOOP_R * (1 - Math.cos(a));
    o.z = p.z - LOOP_DZ * (q - Math.sin(a) / (2 * Math.PI));
    const dx = LOOP_R * Math.cos(a);
    const dy = LOOP_R * Math.sin(a);
    const dz = (-LOOP_DZ * (1 - Math.cos(a))) / (2 * Math.PI);
    const l = Math.hypot(dx, dy, dz);
    o.tx = dx / l;
    o.ty = dy / l;
    o.tz = dz / l;
    o.ux = -Math.sin(a);
    o.uy = Math.cos(a);
    o.uz = 0;
    cross(o);
    o.kap = 1 / LOOP_R;
    o.a = a;
  }
  return o;
}

// ───────────── 길 만들기(직선의 길이는 끝 좌표에 맞추어 계산) ─────────────
export const pieces: Piece[] = [];
export const END_STATE = (() => {
  let st = { x: -1.5, y: Y0, z: 1.75, psi: 0, th: 0 };
  let s = 0;
  const f = newFrame();
  const add = (kind: PieceKind, name: RoadName, len: number, b = 0, r = 0): void => {
    const p: Piece = { kind, name, len, b, r, s0: s, x: st.x, y: st.y, z: st.z, psi: st.psi, th: st.th };
    pieces.push(p);
    s += len;
    evalPiece(p, len, f);
    // 끝 자세: 방향각과 기울기는 조각 종류에서 구한다
    let psi = st.psi;
    let th = st.th;
    if (kind === 'V') th = st.th + (b * len) / r;
    if (kind === 'H') psi = st.psi + len / r;
    if (kind === 'L') th = 0;
    st = { x: f.x, y: f.y, z: f.z, psi, th };
  };
  const arc = (name: RoadName, b: number, r: number, deg: number): void => add('V', name, r * deg * DEG, b, r);
  const turn = (): void => add('H', 'turn', 0.5 * (Math.PI / 2), 0, 0.5);
  add('S', 'straight', 0.05);
  arc('valley', 1, 0.5, 40);
  arc('hill', -1, 0.9, 80);
  arc('valley', 1, 0.5, 40);
  add('S', 'straight', 0.85 - st.x);
  add('L', 'loop', LOOP_LEN);
  add('S', 'straight', 1.5 - st.x);
  turn();
  add('S', 'slow', st.z - -1.25 - 0.0001); // 설계표 표의 2.15990(끝 z −1.2499). 뒤의 직선이 끝 좌표에 맞춰 닫는다
  turn();
  // 끌어 올리는 길: 오르기 +30°, r .40 / 곧게 / −30°
  const Lr = 0.4;
  const hArc = 2 * Lr * (1 - Math.cos(30 * DEG));
  const wArc = 2 * Lr * Math.sin(30 * DEG);
  const up = (H - hArc) / Math.sin(30 * DEG);
  const wide = wArc + up * Math.cos(30 * DEG);
  add('S', 'straight', 3.0 - wide - 0.1);
  arc('lift', 1, Lr, 30);
  add('S', 'lift', up);
  arc('lift', -1, Lr, 30);
  add('S', 'straight', st.x - -1.5);
  turn();
  add('S', 'straight', 0.12);
  // 내리막 −36°, r .55 / 곧게 / 골짜기 +36°, r .45
  const c1 = 0.55;
  const c2 = 0.45;
  const Da = 36 * DEG;
  const dh = (c1 + c2) * (1 - Math.cos(Da));
  const dn = (H - dh) / Math.sin(Da);
  arc('down', -1, c1, 36);
  add('S', 'down', dn);
  arc('valley', 1, c2, 36);
  add('S', 'straight', 1.25 - st.z);
  turn();
  return st;
})();
export const L = pieces[pieces.length - 1]!.s0 + pieces[pieces.length - 1]!.len;
export const IDX = { hill: 2, loop: 5, turnA: 7, slow: 8, turnB: 9, down: 17, turnLast: 21 } as const;
const S_SLOW0 = pieces[IDX.slow]!.s0;
const S_SLOW1 = S_SLOW0 + pieces[IDX.slow]!.len;
const S_DOWN0 = pieces[IDX.down]!.s0;

export function pieceIndexAt(s: number): number {
  const x = mod(s, L);
  let lo = 0;
  let hi = pieces.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (pieces[m]!.s0 <= x) lo = m;
    else hi = m - 1;
  }
  return lo;
}

/** 조각 i 의 길이 u 에서의 자리와 방향 */
export function frameIn(i: number, u: number, o: Frame): Frame {
  const p = pieces[i]!;
  evalPiece(p, clamp(u, 0, p.len), o);
  o.piece = i;
  return o;
}

export function frameAt(sIn: number, o: Frame): Frame {
  const s = mod(sIn, L);
  const i = pieceIndexAt(s);
  return frameIn(i, s - pieces[i]!.s0, o);
}

// ───────────── 빠르기와 시간표 ─────────────
const V2_TOP = VL * VL + 2 * G * H;
/** 거리 s(0~L)에서 v² — 높이 y 가 필요하다 */
export function v2At(s: number, y: number): number {
  if (s >= S_DOWN0 || s <= S_SLOW0) return VL * VL + 2 * G * (Y0 + H - y);
  if (s < S_SLOW1) return V2_TOP - ((V2_TOP - VL * VL) * (s - S_SLOW0)) / (S_SLOW1 - S_SLOW0);
  return VL * VL;
}
const fTmp = newFrame();
export function speedAt(s: number): number {
  const x = clamp(mod(s, L), 0, L);
  frameAt(x, fTmp);
  return Math.sqrt(v2At(x, fTmp.y));
}

const NT = 4000;
const tauTab = new Float64Array(NT + 1);
{
  const h = L / NT;
  const v = (s: number): number => {
    frameAt(Math.min(s, L - 1e-12), fTmp);
    return Math.sqrt(v2At(Math.min(s, L - 1e-12), fTmp.y));
  };
  for (let i = 0; i < NT; i++) {
    const a = i * h;
    const b = (i + 1) * h;
    tauTab[i + 1] = tauTab[i]! + ((b - a) / 6) * (1 / v(a) + 4 / v((a + b) / 2) + 1 / v(b));
  }
}
export const TT = tauTab[NT]!;

/** τ(s): 0~L */
export function tauOf(s: number): number {
  const x = clamp(s, 0, L) / (L / NT);
  const i = Math.min(NT - 1, Math.floor(x));
  return tauTab[i]! + (x - i) * (tauTab[i + 1]! - tauTab[i]!);
}
/** τ 에서 s(0~L) */
export function invTau(tau: number): number {
  const t = clamp(tau, 0, TT);
  let lo = 0;
  let hi = NT;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (tauTab[m]! <= t) lo = m;
    else hi = m;
  }
  const f = clamp((t - tauTab[lo]!) / (tauTab[lo + 1]! - tauTab[lo]!), 0, 1);
  return ((lo + f) * L) / NT;
}

/** 0단계: 시각 t 에서 길 위 s */
export function sAt0(t: number): number {
  return invTau((mod(t, T_LOOP) * TT) / T_LOOP);
}

/** 위아래 힘 N(무게의 배)과 옆 힘 Q */
export function forces(s: number, f: Frame): { N: number; Q: number; v: number } {
  const x = mod(s, L);
  frameAt(x, f);
  const v2 = v2At(x, f.y);
  return { N: f.uy + (f.kap * v2) / G, Q: (f.lat * v2) / G, v: Math.sqrt(v2) };
}

// ───────────── 1단계: 차와 함께 가며 본 그림 ─────────────
const S_TURN_A = pieces[IDX.turnA]!;
const S_TURN_B = pieces[IDX.turnB]!;
const S_TURN_L = pieces[IDX.turnLast]!;
const S_HILL = pieces[IDX.hill]!;
/** s1 의 처음과 끝 */
export const S1_A = S_DOWN0;
export const S1_B = S_TURN_B.s0;
export const TAU_A = tauOf(S1_A);
export const TAU_B = TT + tauOf(S1_B);
export const CYC = L - S1_A + S1_B;
const P1_SPAN = TAU_B - TAU_A;

/** 이어서 잰 길 su(S1_A ~ L + S1_B)에서 p(0~15) */
export function pOfS(su: number): number {
  const tau = su < L ? tauOf(su) : TT + tauOf(su - L);
  return ((tau - TAU_A) * T_LOOP) / P1_SPAN;
}
/** p 에서 이어서 잰 길 su */
export function sOfP(p: number): number {
  const tau = TAU_A + (p * P1_SPAN) / T_LOOP;
  return tau < TT ? invTau(tau) : L + invTau(tau - TT);
}

const hA = pOfS(L + S_HILL.s0);
const hB = pOfS(L + S_HILL.s0 + S_HILL.len);
const aL = pOfS(S_TURN_L.s0);
const bL = pOfS(L);
const aA = pOfS(L + S_TURN_A.s0);
const bA = pOfS(L + S_TURN_A.s0 + S_TURN_A.len);
export const PH = { hA, hB, aL, bL, aA, bA, move: 0.15 } as const;

const e = (p: number, a: number, b: number): number => smooth((p - a) / 0.15) - smooth((p - b) / 0.15);

// 닿은 구간의 s(이어서 잰)
const BOT0 = sOfP(hA + 0.15);
const BOT1 = L + S_HILL.s0 + S_HILL.len;
const SIDE0 = sOfP(aL + 0.15);
const SIDE1 = L;
const SIDE2 = sOfP(aA + 0.15);
const SIDE3 = L + S_TURN_A.s0 + S_TURN_A.len;
export const CONTACT = { BOT0, BOT1, SIDE0, SIDE1, SIDE2, SIDE3 } as const;
const CYC_BOT = 0.5 * (BOT1 - BOT0);
const CYC_SIDE = 0.5 * (SIDE1 - SIDE0 + (SIDE3 - SIDE2));

export type Phase = 'top' | 'topToBot' | 'bot' | 'botToTop' | 'side' | 'sideMove';
export interface S1 {
  n: number;
  p: number;
  /** 이어서 잰 길 */
  s1: number;
  /** 0~L 안의 길 */
  sMod: number;
  D1: number;
  /** 위로 이동 δ, 옆 이동 λ */
  delta: number;
  lam: number;
  top: boolean;
  bot: boolean;
  side: boolean;
  phase: Phase;
  /** 닿은 동안 구른 거리의 합 */
  botRoll: number;
  sideRoll: number;
}
export function newS1(): S1 {
  return { n: 0, p: 0, s1: 0, sMod: 0, D1: 0, delta: 0, lam: 0, top: true, bot: false, side: false, phase: 'top', botRoll: 0, sideRoll: 0 };
}

export function stage1(t: number, o: S1): S1 {
  const n = Math.floor(t / T_LOOP);
  const p = t - T_LOOP * n;
  const s1 = sOfP(p);
  o.n = n;
  o.p = p;
  o.s1 = s1;
  o.sMod = mod(s1, L);
  o.D1 = 0.5 * (s1 - S1_A + n * CYC);
  o.delta = 0.06 * e(p, hA, hB);
  o.lam = 0.04 * (e(p, aL, bL) + e(p, aA, bA));
  o.top = p < hA || p > hB + 0.15;
  o.bot = p > hA + 0.15 && p < hB;
  o.side = (p > aL + 0.15 && p <= bL) || (p > aA + 0.15 && p <= bA);
  const mv = 0.15;
  if (p >= hA && p < hA + mv) o.phase = 'topToBot';
  else if (p >= hB && p < hB + mv) o.phase = 'botToTop';
  else if (o.bot) o.phase = 'bot';
  else if ((p >= aL && p < aL + mv) || (p >= bL && p < bL + mv) || (p >= aA && p < aA + mv) || (p >= bA && p < bA + mv)) o.phase = 'sideMove';
  else if (o.side) o.phase = 'side';
  else o.phase = 'top';
  o.botRoll = n * CYC_BOT + 0.5 * clamp(s1 - BOT0, 0, BOT1 - BOT0);
  o.sideRoll = n * CYC_SIDE + 0.5 * (clamp(s1 - SIDE0, 0, SIDE1 - SIDE0) + clamp(s1 - SIDE2, 0, SIDE3 - SIDE2));
  return o;
}

// ───────────── 2단계: 거꾸로 선 길 ─────────────
export const ARC_R = 1.25;
export const ARC_DEG = 28;
export const SLOW5 = 5;
export interface Arc {
  c: number;
  q: number;
  /** 5배 느리게 보이는 통과 시간 */
  T: number;
  tab: Float64Array;
}
const AN = 2000;
export function makeArc(c: number, q: number): Arc {
  const tab = new Float64Array(AN + 1);
  const f0 = ARC_DEG * DEG;
  const v = (phi: number): number => Math.sqrt(G * ARC_R * (c + 2 * (1 - Math.cos(phi))));
  for (let i = 0; i < AN; i++) {
    const a = f0 - ((2 * f0) / AN) * i;
    const b = f0 - ((2 * f0) / AN) * (i + 1);
    const m = (a + b) / 2;
    const dphi = (2 * f0) / AN;
    tab[i + 1] = tab[i]! + ((ARC_R * dphi) / 6) * (1 / v(a) + 4 / v(m) + 1 / v(b));
  }
  return { c, q, T: tab[AN]! * SLOW5, tab };
}
export const FAST = makeArc(2.4, 1.235408971);
export const SLOW = makeArc(0.25, 1.2248);

/** 통과 시작에서 u초(5배 느린 시간)일 때의 각 φ(도 아님, rad) */
export function arcPhi(a: Arc, u: number): number {
  const t = clamp(u / SLOW5, 0, a.tab[AN]!);
  let lo = 0;
  let hi = AN;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (a.tab[m]! <= t) lo = m;
    else hi = m;
  }
  const f = clamp((t - a.tab[lo]!) / (a.tab[lo + 1]! - a.tab[lo]!), 0, 1);
  return ARC_DEG * DEG - (((lo + f) * 2 * ARC_DEG * DEG) / AN);
}
/** 위아래 힘 N(무게의 배): N > 0 위 바퀴, N < 0 아래 바퀴 */
export function arcN(c: number, phi: number): number {
  return c + 2 * (1 - Math.cos(phi)) - Math.cos(phi);
}
/** 2단계 보이는 때: [시작 p, 길이 초, 차] */
export const ARC_WINDOWS: { p0: number; arc: Arc }[] = [
  { p0: 0.6, arc: FAST },
  { p0: 4.6, arc: SLOW },
  { p0: 12.0, arc: FAST }
];
export const ARC_FADE = 0.2;
