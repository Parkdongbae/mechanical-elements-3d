// 073 택배 분류 컨베이어 — 순수한 식(가져오는 것 없음). 설계표 docs/modern100-sheets/073.md · 모든 움직임은 시각 t 만의 닫힌 식(T = 10.5 초).
// 앞 +x, 옆길 쪽 +z. 상자의 몸의 각 a 는 +x 에서 +z 쪽으로 잰 각이고 rotation.y = −a. 바퀴가 튼 각 δ 도 +z 쪽이 +, 받침은 rotation.y = −δ.
export const PI = Math.PI;
export const DEG = Math.PI / 180;
export const T = 10.5;
/** 길의 빠르기 */
export const V = 0.6;
/** 길의 윗면 높이 */
export const YT = 1.05;
export const PL = 0.42;
export const PW = 0.3;
export const PH = [0.28, 0.32, 0.24];
/** 작은 바퀴 반지름(한 주기 18.25바퀴) */
export const RW = 6.3 / (36.5 * Math.PI);
/** 옆길 롤러 반지름(한 주기 22.5바퀴) */
export const RL = 0.0445634;
/** 팔 길이 */
export const ARM = 0.08;
export const MU_G = 0.627;
export const PIECES_X = 12;
export const PIECES_Z = 8;
export const SPLIT_X = -0.73;
export const LANE_ANG = 30 * DEG;
export const X0 = -1.98;
/** 바퀴 중심 높이 */
export const YW = YT - RW;
export const XS: number[] = [0, 1, 2, 3, 4, 5, 6].map((i) => -0.66 + 0.16 * i);
export const ZS: number[] = [0, 1, 2, 3].map((j) => -0.225 + 0.15 * j);
/** 방향 모터 축(x, z) */
export const MOTOR: [number, number] = [-0.18, -0.44];

export const mod = (x: number, m: number): number => ((x % m) + m) % m;
export const cl = (x: number): number => Math.max(0, Math.min(1, x));
/** 0~1 로 자른 부드러운 오름(5차) */
export const Q = (u: number): number => {
  const v = cl(u);
  return v * v * v * (10 - 15 * v + 6 * v * v);
};
/** 바퀴가 튼 각(도). c = mod(t, T) */
export const deltaDeg = (c: number): number => 30 * (Q((c - 4.52) / 0.5) - Q((c - 7.75) / 0.55));

// ───────────── 주황 상자의 표(만들 때 한 번) ─────────────
export interface Table {
  n: number;
  dt: number;
  /** 표본마다 x, z, a, vx, vz, fx, fz (7개) */
  d: Float64Array;
  /** 마찰이 가장 큰 값(검산용) */
  maxF: number;
}

export function buildTable(dt = 0.0025, tEnd = 7, nx = PIECES_X, nz = PIECES_Z): Table {
  const N = Math.round(tEnd / dt);
  const d = new Float64Array((N + 1) * 7);
  const np = nx * nz;
  const rxp = new Float64Array(np);
  const rzp = new Float64Array(np);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      rxp[i * nz + j] = ((i + 0.5) / nx - 0.5) * PL;
      rzp[i * nz + j] = ((j + 0.5) / nz - 0.5) * PW;
    }
  }
  const inertia = (PL * PL + PW * PW) / 12;
  const cs = Math.cos(LANE_ANG);
  const sn = Math.sin(LANE_ANG);
  let x = X0;
  let z = 0;
  let a = 0;
  let vx = V;
  let vz = 0;
  let w = 0;
  let maxF = 0;
  for (let n = 0; n <= N; n++) {
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    let fx = 0;
    let fz = 0;
    let tq = 0;
    for (let p = 0; p < np; p++) {
      const rx = rxp[p]! * ca - rzp[p]! * sa;
      const rz = rxp[p]! * sa + rzp[p]! * ca;
      const onBelt = x + rx < SPLIT_X;
      const sx = onBelt ? V : V * cs;
      const sz = onBelt ? 0 : V * sn;
      const dx = vx - w * rz - sx;
      const dz = vz + w * rx - sz;
      const q = Math.sqrt(dx * dx + dz * dz + 0.01 * 0.01);
      const px = (-MU_G / np) * (dx / q);
      const pz = (-MU_G / np) * (dz / q);
      fx += px;
      fz += pz;
      tq += rx * pz - rz * px;
    }
    const o = n * 7;
    d[o] = x;
    d[o + 1] = z;
    d[o + 2] = a;
    d[o + 3] = vx;
    d[o + 4] = vz;
    d[o + 5] = fx;
    d[o + 6] = fz;
    const fm = Math.hypot(fx, fz);
    if (fm > maxF) maxF = fm;
    // 속도를 먼저 바꾸고 자리를 바꾼다
    vx += fx * dt;
    vz += fz * dt;
    w += (tq / inertia) * dt;
    x += vx * dt;
    z += vz * dt;
    a += w * dt;
  }
  return { n: N, dt, d, maxF };
}

export interface PState {
  x: number;
  z: number;
  /** 몸의 각(라디안) */
  a: number;
  vx: number;
  vz: number;
  fx: number;
  fz: number;
  vis: boolean;
  /** 이 상자의 시각 u */
  u: number;
}
export function newPState(): PState {
  return { x: 0, z: 0, a: 0, vx: 0, vz: 0, fx: 0, fz: 0, vis: false, u: 0 };
}
/** 1번(주황)만 옆길로 간다. u < 6.545 만 보이고, 0·2번은 u < 6.60 */
export function parcelState(k: number, t: number, tab: Table, o: PState): void {
  const u = mod(t - 3.5 * k, T);
  o.u = u;
  if (k !== 1) {
    o.x = X0 + V * u;
    o.z = 0;
    o.a = 0;
    o.vx = V;
    o.vz = 0;
    o.fx = 0;
    o.fz = 0;
    o.vis = u < 6.6;
    return;
  }
  o.vis = u < 6.545;
  const f = Math.min(tab.n - 1e-9, u / tab.dt);
  const i = Math.floor(f);
  const fr = f - i;
  const A = i * 7;
  const B = A + 7;
  const g = (c: number): number => tab.d[A + c]! * (1 - fr) + tab.d[B + c]! * fr;
  o.x = g(0);
  o.z = g(1);
  o.a = g(2);
  o.vx = g(3);
  o.vz = g(4);
  o.fx = g(5);
  o.fz = g(6);
}

// ───────────── 옆길 롤러 ─────────────
export interface LaneRoller {
  s: number;
  nLo: number;
  nHi: number;
}
export function laneRollers(): LaneRoller[] {
  const out: LaneRoller[] = [];
  for (let k = 0; ; k++) {
    const s = -0.22 + 0.11 * k;
    if (s > 2.28 + 1e-9) break;
    const nLo = Math.max(-0.3, (0.35 - 0.5 * s) / Math.cos(LANE_ANG) - 0.2676);
    if (0.3 - nLo >= 0.06) out.push({ s, nLo, nHi: 0.3 });
  }
  return out;
}

// ───────────── 동력 띠의 길(바퀴 받침의 중심이 원점) ─────────────
/** 홈 바닥(r .030) 위에 앉은 띠 중심선의 반지름 */
export const BAND_R = 0.0345;
export const BAND_Y_LOW = 0.74;
export const BAND_N = 17;
/** 점 34개(위 반원 17 + 아래 반원 17). 위 반원은 바퀴의 면(−δ 만큼 돈 면), 아래 반원은 롤러의 면(δ = 0) */
export function bandPath(deltaRad: number, out: Float64Array): void {
  const cd = Math.cos(deltaRad);
  const sd = Math.sin(deltaRad);
  for (let k = 0; k < BAND_N; k++) {
    const phi = (PI * k) / (BAND_N - 1);
    const c = BAND_R * Math.cos(phi);
    const s = BAND_R * Math.sin(phi);
    const o = 3 * k;
    out[o] = c * cd;
    out[o + 1] = YW + s;
    out[o + 2] = c * sd;
  }
  for (let k = 0; k < BAND_N; k++) {
    const psi = PI + (PI * k) / (BAND_N - 1);
    const o = 3 * (BAND_N + k);
    out[o] = BAND_R * Math.cos(psi);
    out[o + 1] = BAND_Y_LOW + BAND_R * Math.sin(psi);
    out[o + 2] = 0;
  }
}

// ───────────── 글 ─────────────
/** 「지금」 */
export function nowText(c: number): string {
  if (c >= 4.28 && c < 4.52) return '센서가 주황 상자를 읽음';
  if (c >= 4.52 && c < 5.02) return '상자가 오기 전에 바퀴를 틂';
  if (c >= 5.02 && c < 7.54) return '주황 상자를 옆길로';
  if (c >= 7.54 && c < 7.75) return '상자가 다 나감';
  if (c >= 7.75 && c < 8.3) return '바퀴를 앞으로 되돌림';
  return '곧은 길';
}
