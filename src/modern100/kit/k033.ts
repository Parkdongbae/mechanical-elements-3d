// 033 레이저 프린터의 도는 거울 — 시각만의 닫힌 식(순수 계산, three 를 쓰지 않는다). 설계표 docs/modern100-sheets/033.md
// 위에서 본 평면 (x, z), 빛의 높이 y 1.05. 각 α = 빛을 받는 거울 면에 수직인 방향이 안쪽(−z)에서 오른쪽(+x)으로 돈 각, 수직 방향 n = (sin α, −cos α).
// 반사: o = d − 2(d·n)n (d = (−1, 0)) → o = (sin β, −cos β), β = 2α − 90°.
export const PI = Math.PI;
export const DEG = PI / 180;
export const T_LINE = 1.5; // 한 줄(거울 한 면)이 걸리는 시간
export const N_LINE = 9; // 한 주기의 줄 수(글자 7줄 + 빈 줄 2줄)
export const PERIOD = T_LINE * N_LINE; // 13.5 초
export const MIR = { cx: -0.36, cz: 1.42, a: 0.5, y: 1.05 } as const; // 거울 중심(x, z), 면까지 거리
export const BEAM = { x0: 1.4, y: 1.05, z: 1.07 } as const; // 들어오는 빛: 레이저 관 끝 → −x
export const DRUM = { x: 0, y: 1.05, z: -1.35, r: 0.75, front: -0.6 } as const;
export const OMEGA = 120 / N_LINE / T_LINE; // 원통이 도는 빠르기(도/초) 8.8889
export const X_USE = 1.12; // 쓰는 폭(±)
export const PITCH = 0.19; // 글자 칸 간격
export const FIRE = 0.06; // 한 점을 위해 빛이 켜지는 폭(±)
export const PSI_MAX = 165; // 이 각을 넘으면 원통 뒤쪽으로 넘어가 지워진 것으로 본다
export const DOT_R = 0.752; // 점이 놓이는 반지름
export const Z_LEN = BEAM.z - DRUM.front; // 반사점에서 원통 앞면까지 z 거리 1.67

export const mod = (a: number, b: number): number => ((a % b) + b) % b;
/** x 를 0~1 로 자른 뒤 x²(3 − 2x) */
export const sm = (x: number): number => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};

/** 움직임의 시계 s: 1단계는 t, 2단계는 3배 느리게 t/3 */
export const clockOf = (t: number, stage: number): number => (stage === 2 ? t / 3 : t);

export interface Scan {
  s: number;
  /** 줄 번호 0~8(주기 안) */
  L: number;
  /** 한 줄 안의 진행 0~1 */
  f: number;
  /** 면의 수직 방향각 α(도) */
  alpha: number;
}
export const newScan = (): Scan => ({ s: 0, L: 0, f: 0, alpha: 15 });
export function scanAt(s: number, o: Scan): Scan {
  const u = s / T_LINE;
  const k = Math.floor(u);
  o.s = s;
  o.L = mod(k, N_LINE);
  o.f = u - k;
  o.alpha = 15 + 60 * o.f;
  return o;
}
/** 거울 몸체의 회전(도, rotation.y = 이 값 × DEG). 육각 기둥을 먼저 30° 돌려 두었으므로 −α 와 60° 의 배수만큼만 다르다 */
export const mirrorRotDeg = (s: number): number => -(15 + (60 * s) / T_LINE);

/** 반사점의 x (z = 1.07) */
export function hitX(alphaDeg: number): number {
  const a = alphaDeg * DEG;
  return MIR.cx + (MIR.a + Math.cos(a) * (BEAM.z - MIR.cz)) / Math.sin(a);
}
export const betaDeg = (alphaDeg: number): number => 2 * alphaDeg - 90;
/** 반사된 빛이 원통 앞면(z −0.60)에 닿는 x */
export function dropX(alphaDeg: number): number {
  return hitX(alphaDeg) + Z_LEN * Math.tan(betaDeg(alphaDeg) * DEG);
}
/** 반사 벡터를 직접 계산한 (sin β, −cos β) — 검산용 */
export function reflectVec(alphaDeg: number): [number, number] {
  const a = alphaDeg * DEG;
  const nx = Math.sin(a);
  const nz = -Math.cos(a);
  const dx = -1;
  const dz = 0;
  const k = 2 * (dx * nx + dz * nz);
  return [dx - k * nx, dz - k * nz];
}

function bisect(g: (f: number) => number, lo: number, hi: number): number {
  let a = lo;
  let b = hi;
  const ga = g(a);
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (g(m) * ga > 0) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
const Xf = (f: number): number => dropX(15 + 60 * f);
/** 빛을 쓰는 구간(|X| ≤ 1.12)의 f 범위 */
export const F_USE0 = bisect((f) => Xf(f) + X_USE, 0.05, 0.5);
export const F_USE1 = bisect((f) => Xf(f) - X_USE, 0.5, 0.95);
export const inUse = (f: number): boolean => f >= F_USE0 && f <= F_USE1;

/** 「오」: 위에서부터 7줄, 칸 j = 0~6 */
export const PATTERN: readonly string[] = ['..###..', '.#...#.', '.#...#.', '..###..', '...#...', '...#...', '#######'];
export const colX = (j: number): number => (j - 3) * PITCH;
/** F_j: X(f) = X_j 가 되는 f (이분법으로 한 번만) */
export const COL_F: readonly number[] = [0, 1, 2, 3, 4, 5, 6].map((j) => bisect((f) => Xf(f) - colX(j), F_USE0, F_USE1));

export interface Dot {
  r: number;
  j: number;
  x: number;
  /** 주기 안에서 점이 생기는 때 */
  t0: number;
}
export const DOTS: readonly Dot[] = (() => {
  const out: Dot[] = [];
  PATTERN.forEach((row, r) => {
    for (let j = 0; j < 7; j++) if (row[j] === '#') out.push({ r, j, x: colX(j), t0: T_LINE * (r + COL_F[j]!) });
  });
  return out;
})();
/** 점의 나이 g(0 ≤ g < 13.5): 생긴 뒤 지난 시간(되풀이) */
export const dotAge = (t: number, d: Dot): number => mod(t - d.t0, PERIOD);

/** 1단계 레이저가 켜졌는가: 글자 줄(L < 7)에서 점이 있는 칸의 ±0.06 안 */
export function laserOn1(L: number, f: number): boolean {
  if (L >= 7 || !inUse(f)) return false;
  const X = Xf(f);
  const row = PATTERN[L]!;
  for (let j = 0; j < 7; j++) if (row[j] === '#' && Math.abs(X - colX(j)) <= FIRE) return true;
  return false;
}
