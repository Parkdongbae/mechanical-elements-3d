// 006 토스터 — 시각 t 만의 닫힌 식과 전류 점의 길(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/006.md
export const T = 14;
export const C_TOP = 1.3;
export const C_LOW = 0.7;
export const TWO_PI = Math.PI * 2;

export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
export const S = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};

/** S 의 거꾸로(0~1 → 0~1). 손으로 눌러 둔 자세를 자동 움직임의 시각으로 이을 때 쓴다 */
export function sInv(y: number): number {
  let lo = 0;
  let hi = 1;
  const t = clamp(y, 0, 1);
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (S(m) < t) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** 미끄럼 통 아랫면의 y */
export function cOf(p: number): number {
  if (p < 0.6) return C_TOP;
  if (p < 1.8) return C_TOP - 0.6 * S((p - 0.6) / 1.2);
  if (p < 9.05) return C_LOW;
  if (p < 11.05) {
    const u = p - 9.05;
    return C_LOW + 0.6 * (1 - Math.exp(-6.5 * u) * (Math.cos(9 * u) + (6.5 / 9) * Math.sin(9 * u)));
  }
  return C_TOP;
}

/** 스위치 위 잎의 기울기(라디안) */
export const deltaOf = (c: number): number => Math.atan(Math.max(0, 0.5825 - (c - 0.15)) / 0.14);
export const DELTA_CLOSED = deltaOf(C_LOW);

export const bakeOf = (p: number): number => (p < 2.5 ? 0 : p < 9 ? (p - 2.5) / 6.5 : p < 12.15 ? 1 : 0);
export const liftOf = (p: number): number => (p >= 11.2 && p < 12 ? S((p - 11.2) / 0.8) : p >= 12 && p < 12.3 ? 1 : p >= 12.3 && p < 13.3 ? 1 - S((p - 12.3) / 1) : 0);
export const opacityOf = (p: number): number => (p >= 11.7 && p < 12 ? 1 - S((p - 11.7) / 0.3) : p >= 12 && p < 12.3 ? 0 : p >= 12.3 && p < 12.6 ? S((p - 12.3) / 0.3) : 1);
export const heatOf = (p: number): number => (p < 1.8 ? 0 : p < 9.05 ? 1 - Math.exp(-(p - 1.8) / 0.8) : Math.exp(-(p - 9.05) / 0.8));
export const magnetOn = (p: number): boolean => p >= 1.8 && p < 9;
export const heaterOn = (p: number): boolean => p >= 1.8 && p < 9.05;

// ───────────── 전류 점의 길 ─────────────
export type V3 = readonly [number, number, number];
const W1: V3[] = [[-1.28, 0.46, 0], [-1.15, 0.43, 0], [0.44, 0.43, 0], [0.44, 0.47, 0], [0.54, 0.4775, 0], [0.715, 0.4775, 0]];
const W2: V3[] = [[0.715, 0.545, 0], [0.51, 0.575, 0]];
/** 앞 열선의 꼭짓점 14개(z +0.175) */
export function heaterVerts(z: number): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < 7; i++) {
    const y = 0.82 + 0.12 * i;
    const a: [number, number] = i % 2 === 0 ? [0.25, -1.05] : [-1.05, 0.25];
    out.push([a[0], y, z], [a[1], y, z]);
  }
  return out;
}
const H_TAIL: V3[] = [[0.44, 0.64, 0], [0.3, 0.64, 0.175], ...heaterVerts(0.175), [-1.16, 1.54, 0.175], [-1.16, 0.52, 0.1], [-1.36, 0.48, 0]];
const M_TAIL: V3[] = [
  [0.51, 0.66, -0.1], [0.6, 1.02, -0.34], [1.43, 1.02, -0.34], [1.43, 0.53, -0.34], [1.32, 0.53, -0.08], [1.34, 0.53, 0.135], [1.14, 0.53, 0.135], [1.16, 0.53, -0.08],
  [1.12, 0.53, -0.34], [1.12, 0.4, -0.34], [-1.3, 0.4, -0.34], [-1.36, 0.46, 0]
];

export interface DotPath {
  pts: V3[];
  /** 마디 i 의 시작까지의 누적 길이(pts.length 개) */
  cum: number[];
  L: number;
  count: number;
  sp: number;
  steps: number;
  tOn: number;
  v: number;
  /** 점 0 의 처음 자리 */
  o: number;
  /** 틈 마디(아래 접점 → 위 잎) 번호. 그 마디와 다음 마디가 위 잎을 따라간다 */
  jump: number;
}

function makePath(tail: V3[], count: number, steps: number, tOn: number): DotPath {
  const pts = [...W1, ...W2, ...tail];
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const L = cum[cum.length - 1]!;
  const sp = L / count;
  const jump = W1.length - 1;
  // 틈 마디의 한가운데에서 sp/2 떨어진 곳에 점을 놓는다 → 멈췄을 때 접점 틈에 점이 없다
  const Lc = (cum[jump]! + cum[jump + 1]!) / 2;
  const o = mod(Lc + sp / 2, sp);
  return { pts, cum, L, count, sp, steps, tOn, v: (steps * sp) / tOn, o, jump };
}
export const HEAT_PATH = makePath(H_TAIL, 56, 23, 7.25);
export const MAG_PATH = makePath(M_TAIL, 32, 22, 7.2);

/** 점 i 의 자리(길을 따라). 위 잎을 따라가는 마디는 기울기 δ 에 맞춰 y 를 옮긴다 */
export function dotAt(path: DotPath, i: number, p: number, delta: number, out: [number, number, number]): void {
  const tau = clamp(p - 1.8, 0, path.tOn);
  const s = mod(path.o + i * path.sp + path.v * tau, path.L);
  const { cum, pts } = path;
  let k = 0;
  while (k < pts.length - 2 && cum[k + 1]! <= s) k++;
  const a = pts[k]!;
  const b = pts[k + 1]!;
  const seg = cum[k + 1]! - cum[k]!;
  const f = seg > 0 ? (s - cum[k]!) / seg : 0;
  const x = a[0] + (b[0] - a[0]) * f;
  let y = a[1] + (b[1] - a[1]) * f;
  const z = a[2] + (b[2] - a[2]) * f;
  if (k === path.jump || k === path.jump + 1) {
    const w = k === path.jump ? f : 1;
    y += w * Math.max(0, x - 0.54) * (Math.tan(DELTA_CLOSED) - Math.tan(delta));
  }
  out[0] = x;
  out[1] = y;
  out[2] = z;
}

/** 전선 메시를 만들 길(스위치 잎, 열선 구간, 전자석 앞을 도는 구간은 뺀다). 겹치는 길은 한 번만 */
export const WIRE_LINES: V3[][] = [
  [W1[0]!, W1[1]!, W1[2]!, W1[3]!, W1[4]!],
  // 위 잎 끝 → 열선 쪽
  [W2[1]!, H_TAIL[0]!, H_TAIL[1]!, H_TAIL[2]!],
  // 열선 끝 → 단자
  [H_TAIL[15]!, H_TAIL[16]!, H_TAIL[17]!, H_TAIL[18]!],
  // 위 잎 끝 → 전자석 쪽(앞을 도는 구간 앞까지)
  [W2[1]!, M_TAIL[0]!, M_TAIL[1]!, M_TAIL[2]!, M_TAIL[3]!, M_TAIL[4]!],
  // 앞을 돈 뒤 → 단자
  [M_TAIL[7]!, M_TAIL[8]!, M_TAIL[9]!, M_TAIL[10]!, M_TAIL[11]!]
];
