// 447 물살로 건너는 배 전용 키트 — 키 각 ρ(t) 하나만 시간표, 배 방향·닻줄 각은 힘의 균형 + 기슭 접촉(1600 칸 표)
// 설계표 docs/mm507-sheets/447.md 의 식 그대로. 모든 값은 시간 t 만의 함수(결정적).

export const K447 = {
  OX: -1.55, // 부표(원의 중심) x
  OZ: 0.275, // 부표 z
  R: 1.4, // 닻줄 길이
  ZN: 0.685, // 앞 기슭 면
  ZF: -0.135, // 먼 기슭 면
  GAP: 0.004,
  PERIOD: 16,
  N: 1600,
  RHO: (24 * Math.PI) / 180, // 키 각 크기
  K: 0.5, // θh = −K·ρ
  RUD_X: 0.775, // 키 기둥 위치(배 그룹 안 x)
} as const;

const DT = K447.PERIOD / K447.N;
const HULL: [number, number][] = [
  [-0.04, 0],
  [0.16, -0.12],
  [0.76, -0.12],
  [0.76, 0.12],
  [0.16, 0.12],
];
const BLADE: [number, number][] = [
  [0.02, -0.01],
  [0.28, -0.01],
  [0.28, 0.01],
  [0.02, 0.01],
];

const g5 = (u: number): number => 6 * u ** 5 - 15 * u ** 4 + 10 * u ** 3;
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const clamp1 = (x: number): number => Math.max(-1, Math.min(1, x));

/** 키 각 ρ(t) (rad) */
export function rho447(t: number): number {
  const tc = mod(t, K447.PERIOD);
  const A = K447.RHO;
  if (tc < 2) return A - 2 * A * g5(tc / 2);
  if (tc < 8) return -A;
  if (tc < 10) return -A + 2 * A * g5((tc - 8) / 2);
  return A;
}

/** 배·키가 기슭에 닿지 않는 닻줄 각 범위 [φmin, φmax] */
export function limits447(th: number, rho: number): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  const st = Math.sin(th);
  const ct = Math.cos(th);
  for (const [x, s] of HULL) {
    const z = x * st + s * ct;
    lo = Math.min(lo, z);
    hi = Math.max(hi, z);
  }
  const sr = Math.sin(th + rho);
  const cr = Math.cos(th + rho);
  for (const [x, s] of BLADE) {
    const z = K447.RUD_X * st + x * sr + s * cr;
    lo = Math.min(lo, z);
    hi = Math.max(hi, z);
  }
  const { ZF, ZN, GAP, OZ, R } = K447;
  return [Math.asin(clamp1((ZF + GAP - OZ - lo) / R)), Math.asin(clamp1((ZN - GAP - OZ - hi) / R))];
}

let TABLE: Float64Array | null = null;
function table447(): Float64Array {
  if (TABLE) return TABLE;
  const N = K447.N;
  let phi = limits447(-K447.K * rho447(0), rho447(0))[1];
  let tab = new Float64Array(N);
  for (let per = 0; per < 3; per++) {
    tab = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const r = rho447(i * DT);
      const th = -K447.K * r;
      const [a, b] = limits447(th, r);
      phi = Math.max(a, Math.min(b, phi));
      tab[i] = phi;
      phi += DT * 0.6 * (-0.8 * Math.sin(2 * th) - Math.sin(phi));
    }
  }
  TABLE = tab;
  return tab;
}

export interface State447 {
  rho: number;
  th: number;
  phi: number;
  bx: number;
  bz: number;
  near: boolean; // 앞 기슭에 닿음
  far: boolean; // 먼 기슭에 닿음
}

/** 시각 t 의 모든 자세 */
export function state447(t: number): State447 {
  const tab = table447();
  const tc = mod(t, K447.PERIOD) / DT;
  const i0 = Math.floor(tc) % K447.N;
  const i1 = (i0 + 1) % K447.N;
  const f = tc - Math.floor(tc);
  const rho = rho447(t);
  const th = -K447.K * rho;
  const [a, b] = limits447(th, rho);
  const raw = tab[i0]! * (1 - f) + tab[i1]! * f;
  const phi = Math.max(a, Math.min(b, raw));
  return {
    rho,
    th,
    phi,
    bx: K447.OX + K447.R * Math.cos(phi),
    bz: K447.OZ + K447.R * Math.sin(phi),
    near: Math.abs(phi - b) < 1e-6,
    far: Math.abs(phi - a) < 1e-6,
  };
}

/** 물 입자 하나의 세계 (x, z) — 줄 k(0~7), 번호 j(0~11) */
export function dotXZ447(t: number, k: number, j: number): [number, number] {
  const x = -1.95 + mod((j / 12) * 3.9 + 0.25 * t + 0.37 * k, 3.9);
  return [x, -0.08 + 0.1 * k];
}

/** 배·키·부표에 가려져 숨겨야 하는가 */
export function dotHidden447(st: State447, x: number, z: number): boolean {
  const ct = Math.cos(st.th);
  const sn = Math.sin(st.th);
  const dx = x - st.bx;
  const dz = z - st.bz;
  const xl = dx * ct + dz * sn;
  const zl = -dx * sn + dz * ct;
  if (xl >= -0.055 && xl <= 0.775 && Math.abs(zl) <= 0.135 && (xl >= 0.16 || Math.abs(zl) <= 0.6 * (xl + 0.04) + 0.015)) return true;
  const px = st.bx + K447.RUD_X * ct;
  const pz = st.bz + K447.RUD_X * sn;
  const a = st.th + st.rho;
  const rx = x - px;
  const rz = z - pz;
  const xr = rx * Math.cos(a) + rz * Math.sin(a);
  const zr = -rx * Math.sin(a) + rz * Math.cos(a);
  if (xr >= -0.02 && xr <= 0.3 && Math.abs(zr) <= 0.03) return true;
  return Math.hypot(x - K447.OX, z - K447.OZ) <= 0.065;
}
