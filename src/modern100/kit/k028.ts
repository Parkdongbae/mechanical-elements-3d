// 028 접는 휴대폰의 경첩 — 시각만의 식, 휘는 화면의 식과 버퍼, 상자 표(three 를 쓰지 않는 순수 자료). 설계표 docs/modern100-sheets/028.md.
// 좌표: phone 그룹 로컬(+x 오른쪽, +y 위(폈을 때 화면이 보는 쪽), +z 앞). 두 축은 (±a, 0), z 방향.
// 오른쪽 부품은 rightPivot(= (a, 0), rotation.z = +φ) 안에서 몸통 로컬 (ℓ, y, z) 그대로, 왼쪽은 leftPivot(= (−a, 0), rotation.z = −φ) 안에서 x = −ℓ 로 만든다.

export const DEG = Math.PI / 180;
export const PI = Math.PI;

/** 상자: [ℓ0, ℓ1, y0, y1, z0, z1] */
export type Box = readonly [number, number, number, number, number, number];

/** 휴대폰 한 벌의 치수. k = a / 0.5 (설계표의 「k 를 곱한다」) */
export interface Dims {
  small: boolean;
  a: number;
  k: number;
  /** 축에서 몸통 먼 쪽 끝까지 */
  Lb: number;
  Zb: number;
  Zf: number;
  /** 화면·받침 판의 앞 끝, 뒤 끝(몸통 뒤 테두리 안쪽), 화면·받침 판의 뒤 끝 */
  Zs: number;
  Zsb: number;
  zScr0: number;
  /** 화면 두께의 절반 */
  T: number;
  /** 휘는 부분의 반 길이 H = πa/2 */
  H: number;
  /** 호가 가장 많이 몸통에 닿는 곳의 ℓ: S1 = a(π/2 − 1) */
  S1: number;
}

export function makeDims(small: boolean, a: number, Lb: number, Zb: number, Zf: number): Dims {
  const k = a / 0.5;
  const Zs = Zf - 0.22 * k;
  const Zsb = Zb + 0.15 * k;
  return { small, a, k, Lb, Zb, Zf, Zs, Zsb, zScr0: Zsb + 0.005 * k, T: 0.025 * k, H: (PI * a) / 2, S1: a * (PI / 2 - 1) };
}

export const SMALL: Dims = makeDims(true, 0.1, 1.6, -0.75, 0.75);
export const BIG: Dims = makeDims(false, 0.5, 1.3, -0.95, 0.62);

// ───────────── 구동 (주기 10초) ─────────────
export const PERIOD = 10;
export const PHI_MAX = 90 * DEG;
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const Sm = (x: number): number => x - Math.sin(2 * PI * x) / (2 * PI);
const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** 닫힌 각 φ(rad): 0(폄) ~ 90°(닫음). 시각 t 만의 식 */
export function drive(t: number): number {
  const c = mod(t, PERIOD);
  return PHI_MAX * (Sm(clamp01((c - 1) / 3.5)) - Sm(clamp01((c - 5.7) / 3.5)));
}

/** dφ/dt (rad/초). drive 의 해석적 미분 */
export function dphi(t: number): number {
  const c = mod(t, PERIOD);
  const x1 = (c - 1) / 3.5;
  const x2 = (c - 5.7) / 3.5;
  const up = x1 > 0 && x1 < 1 ? 1 - Math.cos(2 * PI * x1) : 0;
  const dn = x2 > 0 && x2 < 1 ? 1 - Math.cos(2 * PI * x2) : 0;
  return (PHI_MAX / 3.5) * (up - dn);
}

// ───────────── 휘는 화면의 식 ─────────────
/** 화면이 몸통에 닿는 곧은 부분의 시작 s(φ). φ < 0.02 는 근삿값(0 으로 나누지 않음) */
export function sOf(phi: number, a: number): number {
  if (phi < 0.02) return 0.5 * a * (1 + (phi * phi) / 20);
  return (a * (phi - Math.sin(phi))) / (Math.sin(phi) - phi * Math.cos(phi));
}

export interface BP {
  X: number;
  Y: number;
  /** 접선의 기울기 ϑ */
  th: number;
}
export const newBP = (): BP => ({ X: 0, Y: 0, th: 0 });

/** 가운데에서 잰 길이 σ 에서 화면 중립면의 점과 기울기. 호의 길이 a + s, 곧은 부분 q = σ − a */
export function bendPoint(sig: number, phi: number, a: number, out: BP): BP {
  const s = sOf(phi, a);
  const kc = phi / (a + s);
  const m = Math.abs(sig);
  let X: number;
  let Y: number;
  let th: number;
  if (kc < 1e-5) {
    X = m;
    Y = 0;
    th = 0;
  } else if (m <= a + s) {
    th = kc * m;
    X = Math.sin(th) / kc;
    Y = s * Math.sin(phi) + (Math.cos(phi) - Math.cos(th)) / kc;
  } else {
    const q = m - a;
    X = a + q * Math.cos(phi);
    Y = q * Math.sin(phi);
    th = phi;
  }
  if (sig < 0) {
    X = -X;
    th = -th;
  }
  out.X = X;
  out.Y = Y;
  out.th = th;
  return out;
}

// ───────────── 휘는 화면의 버퍼(한 번 만들고 fill 로 고쳐 쓴다) ─────────────
export const NSEG = 64;
export const NC = NSEG + 1;

export interface BendBuf {
  pos: Float32Array;
  nor: Float32Array;
  index: Uint16Array;
  /** 한 열의 σ */
  sigma(j: number): number;
  fill(phi: number): void;
}

/** 윗면·아랫면·앞면·뒷면(열마다 정점 둘씩)과 양 끝 막개. 바깥쪽이 앞면 */
export function makeBendBuf(d: Dims): BendBuf {
  const nV = 4 * NC * 2 + 8;
  const pos = new Float32Array(nV * 3);
  const nor = new Float32Array(nV * 3);
  const idx: number[] = [];
  const FACE = NC * 2;
  const tri = (a: number, b: number, c: number): void => {
    idx.push(a, b, c);
  };
  for (let j = 0; j < NSEG; j++) {
    const A = j * 2;
    const B = j * 2 + 1;
    const C = (j + 1) * 2 + 1;
    const D = (j + 1) * 2;
    // 윗면(+n): 뒤(0)→앞(1) 이 +z, 열은 +x 쪽으로
    tri(A, B, C);
    tri(A, C, D);
    // 아랫면(−n)
    tri(FACE + A, FACE + C, FACE + B);
    tri(FACE + A, FACE + D, FACE + C);
    // 앞면(+z): 정점 0 = 아랫점, 1 = 윗점
    tri(2 * FACE + A, 2 * FACE + C, 2 * FACE + B);
    tri(2 * FACE + A, 2 * FACE + D, 2 * FACE + C);
    // 뒷면(−z)
    tri(3 * FACE + A, 3 * FACE + B, 3 * FACE + C);
    tri(3 * FACE + A, 3 * FACE + C, 3 * FACE + D);
  }
  const E = 4 * FACE;
  // 오른쪽 끝(바깥 +T): 정점 E+0..3 = 아랫뒤, 아랫앞, 윗앞, 윗뒤
  tri(E, E + 2, E + 1);
  tri(E, E + 3, E + 2);
  // 왼쪽 끝(바깥 −T)
  tri(E + 4, E + 5, E + 6);
  tri(E + 4, E + 6, E + 7);
  const index = new Uint16Array(idx);

  const zF = d.Zs;
  const zB = d.zScr0;
  const T = d.T;
  const H = d.H;
  const bp = newBP();
  const set = (v: number, x: number, y: number, z: number, nx: number, ny: number, nz: number): void => {
    pos[v * 3] = x;
    pos[v * 3 + 1] = y;
    pos[v * 3 + 2] = z;
    nor[v * 3] = nx;
    nor[v * 3 + 1] = ny;
    nor[v * 3 + 2] = nz;
  };
  const sigma = (j: number): number => -H + (2 * H * j) / NSEG;
  function fill(phi: number): void {
    for (let j = 0; j < NC; j++) {
      bendPoint(sigma(j), phi, d.a, bp);
      const nx = -Math.sin(bp.th);
      const ny = Math.cos(bp.th);
      const tx = bp.X + T * nx;
      const ty = bp.Y + T * ny;
      const bx = bp.X - T * nx;
      const by = bp.Y - T * ny;
      const v = j * 2;
      set(v, tx, ty, zB, nx, ny, 0);
      set(v + 1, tx, ty, zF, nx, ny, 0);
      set(FACE + v, bx, by, zB, -nx, -ny, 0);
      set(FACE + v + 1, bx, by, zF, -nx, -ny, 0);
      set(2 * FACE + v, bx, by, zF, 0, 0, 1);
      set(2 * FACE + v + 1, tx, ty, zF, 0, 0, 1);
      set(3 * FACE + v, bx, by, zB, 0, 0, -1);
      set(3 * FACE + v + 1, tx, ty, zB, 0, 0, -1);
      if (j === NC - 1) {
        const ex = Math.cos(bp.th);
        const ey = Math.sin(bp.th);
        set(E, bx, by, zB, ex, ey, 0);
        set(E + 1, bx, by, zF, ex, ey, 0);
        set(E + 2, tx, ty, zF, ex, ey, 0);
        set(E + 3, tx, ty, zB, ex, ey, 0);
      } else if (j === 0) {
        const ex = -Math.cos(bp.th);
        const ey = -Math.sin(bp.th);
        set(E + 4, bx, by, zB, ex, ey, 0);
        set(E + 5, bx, by, zF, ex, ey, 0);
        set(E + 6, tx, ty, zF, ex, ey, 0);
        set(E + 7, tx, ty, zB, ex, ey, 0);
      }
    }
  }
  fill(0);
  return { pos, nor, index, sigma, fill };
}

export interface EdgeBuf {
  pos: Float32Array;
  nor: Float32Array;
  index: Uint16Array;
  fill(phi: number): void;
}

/** 휘는 부분의 앞 끝 띠(같은 열의 아랫점과 윗점을 잇는 앞면), z = Zs + 0.004 */
export function makeEdgeBuf(d: Dims): EdgeBuf {
  const pos = new Float32Array(NC * 2 * 3);
  const nor = new Float32Array(NC * 2 * 3);
  const idx: number[] = [];
  for (let j = 0; j < NSEG; j++) {
    const A = j * 2;
    const B = j * 2 + 1;
    const C = (j + 1) * 2 + 1;
    const D = (j + 1) * 2;
    idx.push(A, C, B, A, D, C);
  }
  const z = d.Zs + 0.004;
  const bp = newBP();
  function fill(phi: number): void {
    for (let j = 0; j < NC; j++) {
      bendPoint(-d.H + (2 * d.H * j) / NSEG, phi, d.a, bp);
      const nx = -Math.sin(bp.th);
      const ny = Math.cos(bp.th);
      const v = j * 2;
      pos[v * 3] = bp.X - d.T * nx;
      pos[v * 3 + 1] = bp.Y - d.T * ny;
      pos[v * 3 + 2] = z;
      pos[(v + 1) * 3] = bp.X + d.T * nx;
      pos[(v + 1) * 3 + 1] = bp.Y + d.T * ny;
      pos[(v + 1) * 3 + 2] = z;
      for (const q of [v, v + 1]) {
        nor[q * 3] = 0;
        nor[q * 3 + 1] = 0;
        nor[q * 3 + 2] = 1;
      }
    }
  }
  fill(0);
  return { pos, nor, index: new Uint16Array(idx), fill };
}

// ───────────── 상자 표 ─────────────
export type MKey = 'body' | 'bodyFront' | 'rim' | 'rimFront' | 'rimEnd' | 'screen' | 'plate' | 'armBarF' | 'armBarB';
export interface MPart {
  key: MKey;
  b: Box;
}

/** 몸통과 함께 도는 상자(오른쪽 몸통 로컬 ℓ / y / z). 왼쪽은 x 범위만 −ℓ 로 바꾼다 */
export function movingParts(d: Dims): MPart[] {
  const { k, Lb, Zb, Zf, Zs, Zsb, zScr0 } = d;
  const l0 = 0.19 * k;
  // 작은 휴대폰의 화면은 먼 쪽 끝 테두리에 0.001 묻는다(설계표는 0.001 떨어져 있었다)
  const scrEnd = d.small ? Lb - 0.14 * k + 0.001 : Lb;
  const out: MPart[] = [
    { key: 'body', b: [l0, Lb, -0.58 * k, -0.025 * k, Zb, Zs] },
    { key: 'bodyFront', b: [l0, Lb, -0.58 * k, -0.025 * k, Zs, Zf] },
    { key: 'rim', b: [l0, Lb, -0.025 * k, 0.065 * k, Zb, Zsb] },
    { key: 'rimFront', b: [l0, Lb, -0.025 * k, 0.065 * k, Zs + 0.01 * k, Zf] },
    { key: 'screen', b: [d.S1, scrEnd, -0.025 * k, 0.025 * k, zScr0, Zs] },
    { key: 'plate', b: [-0.49 * k, 0.195 * k, -0.075 * k, -0.025 * k, zScr0, Zs] },
    { key: 'armBarF', b: [0.07 * k, 0.2 * k, -0.12 * k, 0.06 * k, Zf - 0.08 * k, Zf] },
    { key: 'armBarB', b: [0.07 * k, 0.2 * k, -0.12 * k, 0.06 * k, Zb, Zb + 0.06 * k] }
  ];
  if (d.small) out.push({ key: 'rimEnd', b: [Lb - 0.14 * k, Lb, -0.025 * k, 0.065 * k, Zsb, Zs] });
  return out;
}

/** 팔 고리: 축 둘레 반지름 0.062k ~ 0.12k */
export const armRing = (d: Dims): { rIn: number; rOut: number } => ({ rIn: 0.062 * d.k, rOut: 0.12 * d.k });
export const pinRadius = (d: Dims): number => 0.06 * d.k;
export const bracketRadius = (d: Dims): number => 0.12 * d.k;

/** 경첩 덮개 단면(바닥과 양옆 벽). 상자의 x 범위는 phone 좌표 그대로 */
export function coverBoxes(d: Dims, z0: number, z1: number): Box[] {
  const k = d.k;
  return [
    [-0.66 * k, 0.66 * k, -0.58 * k, -0.52 * k, z0, z1],
    [0.6 * k, 0.66 * k, -0.525 * k, -0.095 * k, z0, z1],
    [-0.66 * k, -0.6 * k, -0.525 * k, -0.095 * k, z0, z1]
  ];
}

/** 축 받침의 상자 부분(네모와 축마다 기둥). 둥근 부분은 축 중심 반지름 bracketRadius */
export function bracketBoxes(d: Dims, z0: number, z1: number): Box[] {
  const k = d.k;
  const a = d.a;
  return [
    [-0.6 * k, 0.6 * k, -0.525 * k, -0.08 * k, z0, z1],
    [a - 0.1 * k, a + 0.1 * k, -0.1 * k, 0, z0, z1],
    [-a - 0.1 * k, -a + 0.1 * k, -0.1 * k, 0, z0, z1]
  ];
}

/** z 범위 */
export function zRanges(d: Dims): {
  coverBack: [number, number];
  coverFront: [number, number];
  bracketFront: [number, number];
  bracketBack: [number, number];
  pinFront: [number, number];
  pinBack: [number, number];
} {
  const { k, Zb, Zf, Zs } = d;
  return {
    coverBack: [Zb + 0.07 * k, Zs],
    coverFront: [Zs, Zf - 0.1 * k],
    bracketFront: [Zf - 0.16 * k, Zf - 0.1 * k],
    bracketBack: [Zb + 0.07 * k, Zb + 0.13 * k],
    pinFront: [Zf - 0.16 * k, d.small ? Zf + 0.02 : Zf + 0.2],
    pinBack: [Zb - 0.02 * k, Zb + 0.13 * k]
  };
}

// ───────────── 기어 ─────────────
export const TEETH = 18;
export const MODULE = 1 / 18;
export const GEAR_W = 0.16;
/** 왼쪽 기어를 미리 돌려 두는 각 */
export const LEFT_PRE = 10 * DEG;
