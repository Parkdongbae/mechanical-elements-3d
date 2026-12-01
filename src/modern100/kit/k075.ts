// 075 풍력 발전기 — 식(순수 계산, three 없음). 설계표 docs/modern100-sheets/075.md
// 날개 한 조각의 힘 식(20조각 합), 바람·피치·회전·머리 통의 시각 식(T = 15 초), 톱니 맞물림 각.
// 좌표: 머리 통 로컬에서 바람은 −x → +x, 날개의 가는 쪽은 +z, 회전은 rotation.x = +θ.

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export const R = 0.98;
export const T = 15;
export const U_RATED = 12;
export const U_CUT = 25;
export const LAM0 = 7;
/** 힘 화살표 배율(최대 전체 힘 2503 → .95) */
export const LS = 0.95 / 2503;

export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
/** 0~1 로 자른 5차 부드러운 걸음 */
export const Q = (u: number): number => {
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  return x * x * x * (10 - 15 * x + 6 * x * x);
};

// ───────────── 날개의 모양 ─────────────
export const phi1 = (x: number): number => (2 / 3) * Math.atan(1 / (7 * x));
/** 비틀림(도) */
export const twistDeg = (x: number): number => phi1(x) / DEG - 5;
/** 폭 ÷ R */
export function chordRatio(x: number): number {
  const s = Math.sin(phi1(x) / 2);
  return Math.min(0.11, (16 * Math.PI * x * s * s) / (3 * 0.94));
}
/** 두께 비율 τ: x .18 에서 .24, .40 에서 .18, 1 에서 .13 (직선) */
export function thickAt(x: number): number {
  if (x <= 0.18) return 0.24;
  if (x <= 0.4) return 0.24 + ((0.18 - 0.24) * (x - 0.18)) / (0.4 - 0.18);
  return 0.18 + ((0.13 - 0.18) * (x - 0.4)) / (1 - 0.4);
}
export const NU = 41;
/** 중심선 높이(길이의 비율) */
export function camber(u: number): number {
  return u < 0.4 ? 0.25 * (0.8 * u - u * u) : (1 / 9) * (0.2 + 0.8 * u - u * u);
}
/** 반 두께(길이의 비율), 두께 τ */
export function halfThick(u: number, tau: number): number {
  return 5 * tau * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u * u * u - 0.1015 * u * u * u * u);
}
/** 윤곽 점(반시계 아님: 윗면 u 0→1, 아래 면 u 1→0, 앞 가장자리·뒷 가장자리는 한 번씩). 점은 [u, 두께 방향 좌표] */
export function airfoilPts(tau: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < NU; i++) {
    const u = i / (NU - 1);
    out.push([u, camber(u) + halfThick(u, tau)]);
  }
  for (let i = NU - 2; i >= 1; i--) {
    const u = i / (NU - 1);
    out.push([u, camber(u) - halfThick(u, tau)]);
  }
  return out;
}

// ───────────── 날개 조각의 식 ─────────────
export const liftCoef = (a: number): number => (a > 14 ? 1.59 : a < -10 ? -0.55 : 0.5 + 0.11 * (a - 1));
export const dragCoef = (a: number): number => {
  const b = clamp(a, -12, 20);
  return 0.012 + 0.00025 * (b - 4) * (b - 4);
};

export interface SecOut {
  phi: number;
  k: number;
  kt: number;
  cl: number;
  cd: number;
  cn: number;
  ct: number;
  alpha: number;
  beta: number;
  ok: boolean;
}
export const newSec = (): SecOut => ({ phi: 0, k: 0, kt: 0, cl: 0, cd: 0, cn: 0, ct: 0, alpha: 0, beta: 0, ok: false });

function resid(phi: number, x: number, lam: number, pDeg: number, ch: number, tw: number, o: SecOut | null): number {
  const s = Math.sin(phi);
  const co = Math.cos(phi);
  const beta = tw + pDeg;
  const alpha = phi / DEG - beta;
  const cl = liftCoef(alpha);
  const cd = dragCoef(alpha);
  const cn = cl * co + cd * s;
  const ct = cl * s - cd * co;
  const sigma = (3 * ch) / (2 * Math.PI * x);
  const F = Math.max(0.001, (2 / Math.PI) * Math.acos(Math.min(1, Math.exp((-1.5 * (1 - x)) / (x * s)))));
  const k = (sigma * cn) / (4 * F * s * s);
  const kt = (sigma * ct) / (4 * F * s * co);
  if (o !== null) {
    o.phi = phi;
    o.k = k;
    o.kt = kt;
    o.cl = cl;
    o.cd = cd;
    o.cn = cn;
    o.ct = ct;
    o.alpha = alpha;
    o.beta = beta;
  }
  return s * (1 + k) - (co * (1 - kt)) / (lam * x);
}

/** s(1+k) − co(1−kt)/(λx) = 0 의 φ: .001~π/2−.001 을 400칸으로 훑어 처음 −에서 +가 되는 칸을 40번 반으로 나눈다 */
export function solveSection(x: number, lam: number, pDeg: number, o: SecOut): boolean {
  const ch = chordRatio(x);
  const tw = twistDeg(x);
  const lo = 0.001;
  const hi = Math.PI / 2 - 0.001;
  let p0 = lo;
  let f0 = resid(p0, x, lam, pDeg, ch, tw, null);
  for (let i = 1; i <= 400; i++) {
    const p1 = lo + ((hi - lo) * i) / 400;
    const f1 = resid(p1, x, lam, pDeg, ch, tw, null);
    if (f0 < 0 && f1 >= 0) {
      let a = p0;
      let b = p1;
      for (let j = 0; j < 40; j++) {
        const m = (a + b) / 2;
        if (resid(m, x, lam, pDeg, ch, tw, null) < 0) a = m;
        else b = m;
      }
      resid((a + b) / 2, x, lam, pDeg, ch, tw, o);
      o.ok = true;
      return true;
    }
    p0 = p1;
    f0 = f1;
  }
  o.ok = false;
  return false;
}

const secTmp = newSec();
/** 20조각 합 C(λ, p) */
export function powerC(lam: number, pDeg: number): number {
  let sum = 0;
  for (let i = 0; i < 20; i++) {
    const x = 0.18 + (0.81 * (i + 0.5)) / 20;
    if (!solveSection(x, lam, pDeg, secTmp)) continue;
    const s = Math.sin(secTmp.phi);
    const oneMinusA = 1 / (1 + secTmp.k);
    sum += chordRatio(x) * (3 / Math.PI) * Math.pow(oneMinusA / s, 2) * secTmp.ct * lam * x * (0.81 / 20);
  }
  return sum;
}
export const C0_EXPECT = 0.4578;

/** 12 < U ≤ 25 에서 C(7·12/U, p) = C0·(12/U)³ 이 되는 p(도). 0~45° 를 40번 반으로 나눈다 */
export function solvePitch(U: number, c0: number): number {
  const lam = (LAM0 * U_RATED) / U;
  const target = c0 * Math.pow(U_RATED / U, 3);
  let a = 0;
  let b = 45;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (powerC(lam, m) > target) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
/** 검증용: 53개 표를 새로 계산(시간이 걸리므로 모델은 쓰지 않는다) */
export function computePnTable(): number[] {
  const c0 = powerC(LAM0, 0);
  const out: number[] = [];
  for (let i = 0; i <= 52; i++) out.push(solvePitch(12 + 0.25 * i, c0));
  return out;
}

/** U 12~25, .25 간격 53개 값(도). computePnTable() 의 결과를 옮겨 둔 것 */
export const PN: number[] = [
  // U = 12 은 계산값이 1.037 이지만 U ≤ 12 의 0 과 이어지도록 0 으로 둔다
  0, 2.908282, 3.910379, 4.705938, 5.393272, 6.01131, 6.580196, 7.111946, 7.614401, 8.093007, 8.551723, 8.993533, 9.420749, 9.835205, 10.238379, 10.631487, 11.01554,
  11.39139, 11.759758, 12.121268, 12.476455, 12.825789, 13.169679, 13.508487, 13.842535, 14.172109, 14.497463, 14.818828, 15.136412, 15.450401, 15.760965, 16.06826,
  16.372427, 16.673596, 16.971884, 17.267403, 17.560251, 17.850522, 18.138303, 18.423673, 18.706706, 18.987471, 19.266033, 19.542451, 19.816782, 20.089078, 20.359388,
  20.627759, 20.894234, 21.158853, 21.421657, 21.68268, 21.941958
];

/** U 에서 정상 운전의 피치 각(도) — 12 이하 0, 25 이상은 25 의 값 */
export function pnOf(U: number): number {
  if (U <= U_RATED) return 0;
  if (U >= U_CUT) return PN[52]!;
  const g = (U - U_RATED) / 0.25;
  const i = Math.min(51, Math.floor(g));
  return PN[i]! + (PN[i + 1]! - PN[i]!) * (g - i);
}

// ───────────── 시각 (T = 15 초) ─────────────
export function uAt(c: number): number {
  return 8 + 10 * Q((c - 4.2) / 1.2) + 10 * Q((c - 8) / 0.8) - 20 * Q((c - 11.4) / 1.0);
}
export function fAt(c: number): number {
  return Q((c - 8.5) / 1.8) - Q((c - 12.4) / 1.8);
}
export function pAt(c: number): number {
  const U = uAt(c);
  const pn = pnOf(Math.min(U, U_CUT));
  return pn + (90 - pn) * fAt(c);
}
/** 최대와 견준 회전 빠르기 */
export function nrAt(c: number): number {
  const U = uAt(c);
  return Math.min(1, U / U_RATED) * (1 - Q((c - 8.7) / 2.1) + Q((c - 12.8) / 1.9));
}
export function gAt(c: number): number {
  return 1 - Q((c - 8.5) / 0.6) + Q((c - 14.2) / 0.6);
}
/** 전력 비(최대 = 1) */
export function powerAt(c: number): number {
  return Math.min(1, Math.pow(uAt(c) / U_RATED, 3)) * gAt(c);
}
export const powerOfU = (U: number): number => Math.min(1, Math.pow(U / U_RATED, 3));
/** 바람의 방향 χ(도) */
export function chiAt(c: number): number {
  return -12 + 24 * (Q((c - 0.8) / 0.7) - Q((c - 5.9) / 0.7));
}
/** 머리 통의 방향 ψ(도) */
export function psiAt(c: number): number {
  return -12 + 24 * (Q((c - 1.8) / 1.8) - Q((c - 6.8) / 1.4));
}

const NT = 1500;
const IT = new Float64Array(NT + 1);
const IUT = new Float64Array(NT + 1);
{
  const h = T / NT;
  for (let i = 1; i <= NT; i++) {
    const c0 = (i - 1) * h;
    const c1 = i * h;
    IT[i] = IT[i - 1]! + ((nrAt(c0) + nrAt(c1)) / 2) * h;
    IUT[i] = IUT[i - 1]! + ((uAt(c0) + uAt(c1)) / 2) * h;
  }
}
function tabAt(tab: Float64Array, c: number): number {
  const g = (clamp(c, 0, T) / T) * NT;
  const i = Math.min(NT - 1, Math.floor(g));
  return tab[i]! + (tab[i + 1]! - tab[i]!) * (g - i);
}
export const I_NR_TOTAL = IT[NT]!;
export const I_U_TOTAL = IUT[NT]!;
/** 날개의 회전각(rad): 한 주기에 2바퀴 */
export const thetaAt = (c: number): number => (TAU * 2 * tabAt(IT, c)) / I_NR_TOTAL;
/** U 를 0 에서 c 까지 적분한 값 */
export const iuAt = (c: number): number => tabAt(IUT, c);

// ───────────── 1단계: 60% 단면의 속도와 힘 ─────────────
export const XS = 0.6;
export interface S1 {
  U: number;
  p: number;
  beta: number;
  phi: number;
  alpha: number;
  Wx: number;
  Wz: number;
  cl: number;
  cn: number;
  ct: number;
  /** 도는 쪽 힘 ct·W² / 뒤쪽 힘 cn·W² / 양력 cl·W² (모형 단위) */
  fTurn: number;
  fBack: number;
  lift: number;
  forcesOn: boolean;
  /** 멈춘 상태(페더)인가: 조작에서 U > 25 */
  stopped: boolean;
  /** 자동에서 각과 빠르기가 바뀌는 중(c 8.5~14.8) */
  changing: boolean;
  spin: number;
  power: number;
  lam: number;
}
export const newS1 = (): S1 => ({ U: 8, p: 0, beta: 0, phi: 0, alpha: 0, Wx: 0, Wz: 0, cl: 0, cn: 0, ct: 0, fTurn: 0, fBack: 0, lift: 0, forcesOn: true, stopped: false, changing: false, spin: 0, power: 0, lam: 7 });

const secB = newSec();
/** 정상 운전의 Wx, Wz (U ≤ 25 로 자른 값에서) */
function normalWind(Uc: number, out: { Wx: number; Wz: number; p: number; lam: number; sec: SecOut }): void {
  const lam = LAM0 * Math.min(1, U_RATED / Uc);
  const p = pnOf(Uc);
  solveSection(XS, lam, p, out.sec);
  const s = out.sec;
  out.Wx = Uc / (1 + s.k);
  out.Wz = Uc * lam * XS / (1 - s.kt);
  out.p = p;
  out.lam = lam;
}
const nw = { Wx: 0, Wz: 0, p: 0, lam: 7, sec: secB };

function finishS1(o: S1): void {
  const W2 = o.Wx * o.Wx + o.Wz * o.Wz;
  o.beta = twistDeg(XS) + o.p;
  o.phi = Math.atan2(o.Wx, o.Wz);
  o.alpha = o.phi / DEG - o.beta;
  if (o.forcesOn) {
    const cl = liftCoef(o.alpha);
    const cd = dragCoef(o.alpha);
    const s = Math.sin(o.phi);
    const co = Math.cos(o.phi);
    o.cl = cl;
    o.cn = cl * co + cd * s;
    o.ct = cl * s - cd * co;
    o.fTurn = o.ct * W2;
    o.fBack = o.cn * W2;
    o.lift = cl * W2;
  } else {
    o.cl = 0;
    o.cn = 0;
    o.ct = 0;
    o.fTurn = 0;
    o.fBack = 0;
    o.lift = 0;
  }
}

/** 조작: 바람 세기 U 만으로 모두 정한다. U ≤ 25 정상, 26~ 이면 페더 */
export function s1Manual(U: number, o: S1): void {
  o.U = U;
  o.power = U > U_CUT ? 0 : powerOfU(U);
  if (U <= U_CUT) {
    normalWind(U, nw);
    o.Wx = nw.Wx;
    o.Wz = nw.Wz;
    o.p = nw.p;
    o.lam = nw.lam;
    o.forcesOn = true;
    o.stopped = false;
    o.changing = false;
    o.spin = Math.min(1, U / U_RATED);
  } else {
    o.Wx = U;
    o.Wz = 0;
    o.p = 90;
    o.lam = 0;
    o.forcesOn = false;
    o.stopped = true;
    o.changing = false;
    o.spin = 0;
  }
  finishS1(o);
}

/** 자동: 시각 c. 정상이면 식 그대로, c 8.5~14.8 은 Wx 를 f 비율로 U 쪽으로, Wz 를 nr 비율로 줄이고 힘은 숨긴다 */
export function s1Auto(c: number, o: S1): void {
  const U = uAt(c);
  const Uc = Math.min(U, U_CUT);
  normalWind(Uc, nw);
  o.U = U;
  o.p = pAt(c);
  o.lam = nw.lam;
  o.power = powerAt(c);
  o.spin = nrAt(c);
  o.stopped = false;
  if (c >= 8.5 && c <= 14.8) {
    const f = fAt(c);
    const ratio = nrAt(c) / Math.min(1, U / U_RATED);
    o.Wx = nw.Wx + (U - nw.Wx) * f;
    o.Wz = nw.Wz * ratio;
    o.forcesOn = false;
    o.changing = true;
  } else {
    o.Wx = nw.Wx;
    o.Wz = nw.Wz;
    o.p = nw.p;
    o.forcesOn = true;
    o.changing = false;
  }
  finishS1(o);
}

// ───────────── 톱니 ─────────────
type V2 = [number, number];
/** 기어1(중심 c1, 이 z1, 각 th1) 과 맞물리는 기어2(중심 c2, 이 z2)의 각 — mm507/kit/gear.ts 의 meshAngle 과 같은 식 */
export function meshAngle(c1: V2, z1: number, th1: number, c2: V2, z2: number): number {
  const a = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]);
  const s1 = TAU / z1;
  const s2 = TAU / z2;
  return a + Math.PI - s2 - (s2 / s1) * (th1 + s1 / 2 - a);
}

export const PITCH_C = 0.3733333333;
export const YAW_C = 0.4666905;

/** 머리 통을 돌리는 작은 톱니의 로컬 각(rad) */
export const yawPinionAngle = (psiDeg: number): number => meshAngle([0, 0], 72, -psiDeg * DEG, [YAW_C, -YAW_C], 16);
/** 피치 작은 톱니의 로컬 각(rad) */
export const pitchPinionAngle = (pDeg: number): number => meshAngle([0, 0], 48, -pDeg * DEG, [0, -PITCH_C], 16);

/** 증속 기어 네 개의 각(rad): 느린 축 θ → gear2 = gear3 → gear4 */
export function gearAngles(theta: number, out: { g1: number; g2: number; g3: number; g4: number }): void {
  out.g1 = theta;
  out.g2 = meshAngle([0, 0], 48, theta, [0, 0.576], 16);
  out.g3 = out.g2;
  out.g4 = meshAngle([0, 0.576], 36, out.g3, [0, 0], 18);
}
