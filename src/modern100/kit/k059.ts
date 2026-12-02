// 059 세 팔 거미 로봇 — 식(three 없음, node 로 그대로 검산). 설계표 docs/modern100-sheets/059.md
// 세계: y 가 위. 세 팔의 바깥쪽 각 a = −90°, 30°, 150° (뒤쪽·오른쪽·왼쪽 앞).
// 팔 i 의 로컬: +x = u = (cos a, 0, sin a), +y = 위, +z = w = (−sin a, 0, cos a). 팔을 놓는 그룹의 rotation.y = −a.
// 윗팔은 모터 축 (RF u, Ys)에서 rotation.z = −θ (수평보다 아래로 가면 +). 팔꿈치 J = (RF + L1 cos θ) u + (Ys − L1 sin θ) 위.
// 아래 판의 공 관절 높이가 P 일 때 아래 관절의 가운데 E = P + RE u. 막대는 J + s·d·w 에서 E + s·d·w 까지(s = ±1)이고 길이는 늘 L2.
export const DEG = Math.PI / 180;
export const PERIOD = 14;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

export const YS = 2.72;
export const RF = 0.52;
export const RE = 0.2;
export const L1 = 0.68;
export const L2 = 1.6;
export const D = 0.12;

export const A_DEG: readonly number[] = [-90, 30, 150];
export const AA: readonly number[] = A_DEG.map((d) => d * DEG);
export const UX: readonly number[] = AA.map((a) => Math.cos(a));
export const UZ: readonly number[] = AA.map((a) => Math.sin(a));
export const WX: readonly number[] = AA.map((a) => -Math.sin(a));
export const WZ: readonly number[] = AA.map((a) => Math.cos(a));

// ───────────── 시간의 모양 ─────────────
/** S(u) = v³(v(6v − 15) + 10), v = clamp01(u) */
export const S = (u: number): number => {
  const v = clamp(u, 0, 1);
  return v * v * v * (v * (6 * v - 15) + 10);
};
const KF = 1.299038105676658;
/** F(u) = 1.299 sin(πu) sin(2πu) (0~1 밖은 0). 처음과 끝의 값·빠르기가 0 */
export const F = (u: number): number => (u <= 0 || u >= 1 ? 0 : KF * Math.sin(Math.PI * u) * Math.sin(2 * Math.PI * u));

// ───────────── 역계산 ─────────────
/** 팔 i 의 윗팔 각 θ(라디안, 수평보다 아래로 +). P = (x, y, z) 는 아래 판의 공 관절 높이 */
export function theta(i: number, x: number, y: number, z: number): number {
  const px = x * UX[i]! + z * UZ[i]! + RE - RF;
  const pz = x * WX[i]! + z * WZ[i]!;
  const py = y - YS;
  const rho = Math.hypot(px, py);
  const psi = Math.atan2(-py, px);
  const c = (px * px + pz * pz + py * py + L1 * L1 - L2 * L2) / (2 * L1 * rho);
  return psi - Math.acos(clamp(c, -1, 1));
}

export interface Pose {
  /** 아래 판의 자리 */
  px: number;
  py: number;
  pz: number;
  /** 윗팔의 각(뒤·오른쪽·왼쪽) */
  th: number[];
  /** 팔꿈치 J, 아래 관절 가운데 E (팔마다 x, y, z 세 칸) */
  J: number[];
  E: number[];
  /** 막대 로컬 x 축 v, y 축 n × v, z 축 n (막대 번호 r = 2i + (s>0 ? 1 : 0)가 아니라 팔마다 하나, 한 쌍은 같은 방향) */
  v: number[];
  ya: number[];
  n: number[];
}
export const newPose = (): Pose => ({ px: 0, py: 0, pz: 0, th: [0, 0, 0], J: new Array(9).fill(0), E: new Array(9).fill(0), v: new Array(9).fill(0), ya: new Array(9).fill(0), n: new Array(9).fill(0) });

export function solve(x: number, y: number, z: number, o: Pose): Pose {
  o.px = x;
  o.py = y;
  o.pz = z;
  for (let i = 0; i < 3; i++) {
    const th = theta(i, x, y, z);
    o.th[i] = th;
    const r = RF + L1 * Math.cos(th);
    const jx = r * UX[i]!;
    const jy = YS - L1 * Math.sin(th);
    const jz = r * UZ[i]!;
    const ex = x + RE * UX[i]!;
    const ey = y;
    const ez = z + RE * UZ[i]!;
    o.J[3 * i] = jx;
    o.J[3 * i + 1] = jy;
    o.J[3 * i + 2] = jz;
    o.E[3 * i] = ex;
    o.E[3 * i + 1] = ey;
    o.E[3 * i + 2] = ez;
    let vx = ex - jx;
    let vy = ey - jy;
    let vz = ez - jz;
    const vl = Math.hypot(vx, vy, vz);
    vx /= vl;
    vy /= vl;
    vz /= vl;
    // n = normalize(w − (w·v) v)
    const wx = WX[i]!;
    const wz = WZ[i]!;
    const wv = wx * vx + wz * vz;
    let nx = wx - wv * vx;
    let ny = -wv * vy;
    let nz = wz - wv * vz;
    const nl = Math.hypot(nx, ny, nz);
    nx /= nl;
    ny /= nl;
    nz /= nl;
    o.v[3 * i] = vx;
    o.v[3 * i + 1] = vy;
    o.v[3 * i + 2] = vz;
    o.n[3 * i] = nx;
    o.n[3 * i + 1] = ny;
    o.n[3 * i + 2] = nz;
    // y = n × v
    o.ya[3 * i] = ny * vz - nz * vy;
    o.ya[3 * i + 1] = nz * vx - nx * vz;
    o.ya[3 * i + 2] = nx * vy - ny * vx;
  }
  return o;
}

// ───────────── 0단계: 과자 옮기기 ─────────────
export const Y_PICK = 0.98;
export const Y_MOVE = 1.22;
export const X_END = 0.42;
export const COOKIE_H = 0.07;
export const COOKIE_R = 0.13;
export const PED_TOP = 0.73;
export const CUP_DROP = 0.18;
/** 과자가 컵에 붙어 있는 q 의 구간 */
export const STICK_A = 1.15;
export const STICK_B = 5.75;

export interface Move0 {
  x: number;
  y: number;
  /** 지금 과자가 판을 따라 움직이는가 */
  stuck: boolean;
  /** 과자의 가운데 x (받침 위 또는 컵 아래) */
  cx: number;
  /** 과자의 밑면 높이 */
  cy: number;
  /** 0~6: 집으러 내려감 / 컵을 댐 / 들어 올림 / 옮김 / 놓으러 내려감 / 놓음 / 올라감 */
  phase: number;
}
export const newMove0 = (): Move0 => ({ x: 0, y: 0, stuck: false, cx: 0, cy: PED_TOP, phase: 0 });

export function pos0(t: number, o: Move0): Move0 {
  const c = mod(t, PERIOD);
  const h = c < 7 ? 0 : 1;
  const q = c - 7 * h;
  const s = h ? 1 : -1;
  const a = X_END * s;
  let x = a;
  let y = Y_MOVE;
  let ph = 0;
  if (q < 0.9) {
    y = Y_MOVE + (Y_PICK - Y_MOVE) * S(q / 0.9);
    ph = 0;
  } else if (q < 1.4) {
    y = Y_PICK;
    ph = 1;
  } else if (q < 2.3) {
    y = Y_PICK + (Y_MOVE - Y_PICK) * S((q - 1.4) / 0.9);
    ph = 2;
  } else if (q < 4.6) {
    const v = (q - 2.3) / 2.3;
    x = a * (1 - 2 * S(v));
    y = Y_MOVE + 0.1 * Math.pow(Math.sin(Math.PI * v), 4);
    ph = 3;
  } else if (q < 5.5) {
    x = -a;
    y = Y_MOVE + (Y_PICK - Y_MOVE) * S((q - 4.6) / 0.9);
    ph = 4;
  } else if (q < 6.0) {
    x = -a;
    y = Y_PICK;
    ph = 5;
  } else {
    x = -a;
    y = Y_PICK + (Y_MOVE - Y_PICK) * S((q - 6) / 0.9);
    ph = 6;
  }
  o.x = x;
  o.y = y;
  o.phase = ph;
  o.stuck = q >= STICK_A && q < STICK_B;
  if (o.stuck) {
    o.cx = x;
    o.cy = y - 0.25;
  } else if (q < STICK_A) {
    o.cx = a;
    o.cy = PED_TOP;
  } else {
    o.cx = -a;
    o.cy = PED_TOP;
  }
  return o;
}

// ───────────── 1·2단계: 위아래 → 좌우 → 앞뒤 → 함께 ─────────────
export function pos12(t: number, o: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
  const c = mod(t, PERIOD);
  o.x = 0.4 * F((c - 3.6) / 3) + 0.3 * F((c - 10) / 3.8);
  o.y = 1.22 + 0.22 * F((c - 0.3) / 3) + 0.18 * Math.pow(Math.sin(Math.PI * clamp((c - 10) / 3.8, 0, 1)), 4);
  o.z = 0.36 * F((c - 6.8) / 3);
  return o;
}

// ───────────── 조작 ─────────────
export const SIDE_RANGE: readonly [number, number] = [-100, 100];
export const HEIGHT_RANGE: readonly [number, number] = [0, 100];
export const DEPTH_RANGE: readonly [number, number] = [-100, 100];
export function posManual(side: number, height: number, o: { x: number; y: number; z: number }, depth = 0): { x: number; y: number; z: number } {
  o.x = 0.0042 * side;
  o.y = 1.0 + 0.0044 * height;
  o.z = 0.0036 * depth;
  return o;
}
