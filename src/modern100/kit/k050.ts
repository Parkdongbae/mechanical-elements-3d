// 050 헬리콥터의 기울임 판 — 식(three 없음, node 로 그대로 검산). 설계표 docs/modern100-sheets/050.md
// 앞은 +x, 왼쪽은 −z, 오른쪽은 +z. 위에서 보아 시계 반대 방향의 위치각 a, dir(a) = (cos a, 0, −sin a).
// 모든 값은 시각 t 만의 닫힌 식이다(14초에 정확히 다섯 바퀴).
export const PI = Math.PI;
export const DEG = PI / 180;
export const TAU = PI * 2;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
export const smooth = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};

export type V3 = [number, number, number];

// ───────────── 치수 ─────────────
export const PERIOD = 14;
export const A_SEC = 2.8;
export const HC = 1.25; // 판 중심의 처음 높이
export const HH = 2.45; // 날개 시소 중심의 높이
export const E = 0.72; // 날개 각도 뿔 길이
export const L = 1.2; // 날개 각도 막대 길이
export const LR = 0.46; // 조종 막대 길이
export const PITCH0 = 10 * DEG; // 날개의 기본 각
export const G_MAX = 8 * DEG;
export const D_MAX = 0.07;
export const R_CTRL = 0.78; // 조종 공의 판 반지름
export const Y_CTRL = -0.12; // 조종 공의 판 로컬 높이
export const R_SCI = 0.66; // 위 판의 가위 공 반지름
export const SCI_LEN = 0.55;
export const SCI_TOP: readonly [number, number] = [0.2, 2.0]; // 축 쪽 위 핀(반지름 방향, 높이)
export const PIN_ANG = 300 * DEG;
export const CTRL_ANG = [0, 120 * DEG, 240 * DEG] as const;

// ───────────── 자동 움직임 ─────────────
export const aOf = (t: number): number => (TAU * mod(t, PERIOD)) / A_SEC;
export const gAuto = (t: number): number => {
  const c = mod(t, PERIOD);
  return G_MAX * (smooth((c - 2) / 1.5) - smooth((c - 8.4) / 1.5));
};
export const dAuto = (t: number): number => {
  const c = mod(t, PERIOD);
  return D_MAX * (smooth((c - 10.2) / 1.0) - smooth((c - 12.6) / 1.0));
};

// ───────────── 벡터 도우미(새 객체 없이) ─────────────
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const set = (o: V3, x: number, y: number, z: number): V3 => {
  o[0] = x;
  o[1] = y;
  o[2] = z;
  return o;
};
const cross = (o: V3, a: V3, b: V3): V3 => {
  const x = a[1] * b[2] - a[2] * b[1];
  const y = a[2] * b[0] - a[0] * b[2];
  const z = a[0] * b[1] - a[1] * b[0];
  return set(o, x, y, z);
};
/** u 를 판 위로 놓는다: normalize(u + y·(−dot(u,m)/m.y)) */
export function inPlane(o: V3, u: V3, m: V3): V3 {
  const k = -dot(u, m) / m[1];
  const x = u[0];
  const y = u[1] + k;
  const z = u[2];
  const l = Math.hypot(x, y, z);
  return set(o, x / l, y / l, z / l);
}
export const dirOf = (o: V3, a: number): V3 => set(o, Math.cos(a), 0, -Math.sin(a));

export interface Pose {
  g: number;
  d: number;
  a: number;
  m: V3;
  C: V3;
  er: V3;
  et: V3;
  s: V3;
  q: V3;
  Q: [V3, V3];
  beta: number;
  n: V3;
  th: [number, number];
  P: [V3, V3];
  // 아래 판의 방향(핀 300°에서 정한다)
  u0: V3;
  w0: V3;
  ex: V3; // 아래 판 로컬 x (α 0°)
  ez: V3; // 아래 판 로컬 z (α 90° 의 반대)
  // 조종 막대: 윗점 T, 아랫점 W
  cT: [V3, V3, V3];
  cW: [V3, V3, V3];
  // 가위(위 판과 함께 도는 틀의 로컬, x = 반지름 방향 er, y = 세계 높이)
  sciTop: [number, number];
  sciPlate: [number, number];
  sciElbow: [number, number];
}
const v3 = (): V3 => [0, 0, 0];
export const newPose = (): Pose => ({
  g: 0,
  d: 0,
  a: 0,
  m: v3(),
  C: v3(),
  er: v3(),
  et: v3(),
  s: v3(),
  q: v3(),
  Q: [v3(), v3()],
  beta: 0,
  n: v3(),
  th: [0, 0],
  P: [v3(), v3()],
  u0: v3(),
  w0: v3(),
  ex: v3(),
  ez: v3(),
  cT: [v3(), v3(), v3()],
  cW: [v3(), v3(), v3()],
  sciTop: [0, 0],
  sciPlate: [0, 0],
  sciElbow: [0, 0]
});

const T1 = v3();
const T2 = v3();
const V = v3();

/** 아래 판 안의 방향 α(라디안): u0·cos(α−300°) + w0·sin(α−300°) */
export function dirP(o: V3, p: Pose, alpha: number): V3 {
  const c = Math.cos(alpha - PIN_ANG);
  const s = Math.sin(alpha - PIN_ANG);
  return set(o, p.u0[0] * c + p.w0[0] * s, p.u0[1] * c + p.w0[1] * s, p.u0[2] * c + p.w0[2] * s);
}

/** 기울기 g, 높이 d, 위치각 a 에서 모든 점을 구한다 */
export function solve(g: number, d: number, a: number, o: Pose): Pose {
  o.g = g;
  o.d = d;
  o.a = a;
  set(o.m, Math.sin(g), Math.cos(g), 0);
  set(o.C, 0, HC + d, 0);
  dirOf(o.er, a);
  dirOf(o.et, a + PI / 2);
  inPlane(o.s, o.er, o.m);
  cross(o.q, o.m, o.s);
  for (let k = 0; k < 3; k++) {
    o.Q[0][k] = o.C[k]! + E * o.q[k]!;
    o.Q[1][k] = o.C[k]! - E * o.q[k]!;
  }
  o.beta = -g * Math.cos(a);
  const sb = Math.sin(o.beta);
  const cb = Math.cos(o.beta);
  set(o.n, -o.er[0] * sb, -o.er[1] * sb + cb, -o.er[2] * sb);
  for (let j = 0; j < 2; j++) {
    const sg = j === 0 ? 1 : -1;
    set(T1, sg * o.et[0], sg * o.et[1], sg * o.et[2]);
    const Q = o.Q[j]!;
    set(V, Q[0], Q[1] - HH, Q[2]);
    const A = dot(T1, V);
    const B = dot(o.n, V);
    const K = (E * E + dot(V, V) - L * L) / (2 * E);
    const th = Math.atan2(B, A) + Math.acos(clamp(K / Math.hypot(A, B), -1, 1));
    o.th[j] = th;
    const P = o.P[j]!;
    const ct = Math.cos(th);
    const st = Math.sin(th);
    set(P, E * (T1[0] * ct + o.n[0] * st), HH + E * (T1[1] * ct + o.n[1] * st), E * (T1[2] * ct + o.n[2] * st));
  }
  // 아래 판의 방향
  dirOf(T2, PIN_ANG);
  inPlane(o.u0, T2, o.m);
  cross(o.w0, o.m, o.u0);
  dirP(o.ex, o, 0);
  dirP(T1, o, PI / 2);
  set(o.ez, -T1[0], -T1[1], -T1[2]);
  // 조종 막대
  for (let i = 0; i < 3; i++) {
    const al = CTRL_ANG[i]!;
    dirP(T1, o, al);
    const T = o.cT[i]!;
    for (let k = 0; k < 3; k++) T[k] = o.C[k]! + R_CTRL * T1[k]! + Y_CTRL * o.m[k]!;
    const lx = R_CTRL * Math.cos(al);
    const lz = -R_CTRL * Math.sin(al);
    const dx = T[0] - lx;
    const dz = T[2] - lz;
    set(o.cW[i]!, lx, T[1] - Math.sqrt(LR * LR - dx * dx - dz * dz), lz);
  }
  // 가위: 반지름 방향 ρ(er 방향) 와 높이 y 의 평면
  o.sciTop[0] = SCI_TOP[0];
  o.sciTop[1] = SCI_TOP[1];
  o.sciPlate[0] = R_SCI * dot(o.s, o.er);
  o.sciPlate[1] = o.C[1]! + R_SCI * o.s[1]!;
  const dx = o.sciPlate[0] - o.sciTop[0];
  const dy = o.sciPlate[1] - o.sciTop[1];
  const D = Math.hypot(dx, dy);
  const h = Math.sqrt(Math.max(0, SCI_LEN * SCI_LEN - (D / 2) * (D / 2)));
  const mx = (o.sciPlate[0] + o.sciTop[0]) / 2;
  const my = (o.sciPlate[1] + o.sciTop[1]) / 2;
  const nx = -dy / D;
  const ny = dx / D;
  // 바깥 팔꿈치: 반지름이 큰 쪽
  const sgn = nx >= 0 ? 1 : -1;
  o.sciElbow[0] = mx + sgn * h * nx;
  o.sciElbow[1] = my + sgn * h * ny;
  return o;
}

/** 시소의 실제 날개 각(10° + θ, 도) */
export const bladeDeg = (th: number): number => (PITCH0 + th) / DEG;

/** 날개 높이각(β)을 a 로 미분한 값 */
export const betaRate = (g: number, a: number): number => g * Math.sin(a);
