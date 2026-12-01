// 068 공기 실린더와 방향 밸브 — 시각만의 닫힌 식(σ·x·압력·공기의 양), 점의 길, 회전체·관 도우미. 설계표 docs/modern100-sheets/068.md.
import * as THREE from 'three';
import { lathe, type V2 } from '../../models/parts/geom';

export const T = 12;
/** 점 간격 */
export const DS = 0.14;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const cl01 = (x: number): number => Math.max(0, Math.min(1, x));
/** 0~1 로 자른 S 곡선 x²(3−2x) */
export const sm = (x: number): number => {
  const u = cl01(x);
  return u * u * (3 - 2 * u);
};
const L = (a: number, b: number, c: number, t0: number, t1: number): number => a + (b - a) * sm((c - t0) / (t1 - t0));

/** 한 주기 안의 시각 c, 주기 번호 n, 밸브 막대 σ, 피스톤 이동 x, 압력 pA·pB(절대), 공기의 양 MA·MB, 점의 누적 */
export interface Drive {
  c: number;
  n: number;
  sigma: number;
  x: number;
  pA: number;
  pB: number;
  LA: number;
  LB: number;
  MA: number;
  MB: number;
  cumIN: number;
  cumEA: number;
  cumEB: number;
  /** 전기 쪽(왼쪽) 열린 폭 — 들어옴→왼쪽 방, 오른쪽 방→오른쪽 배기 */
  wL: number;
  /** 용수철 쪽(오른쪽) 열린 폭 — 들어옴→오른쪽 방, 왼쪽 방→왼쪽 배기 */
  wR: number;
  /** 전기를 넣은 정도 0~1 */
  eOn: number;
  /** 공기의 양이 바뀌는 중인가 */
  flow: boolean;
  /** 피스톤이 움직이는 방향: 1 나오는 중, −1 들어가는 중, 0 멈춤 */
  mv: number;
}

export function newDrive(): Drive {
  return { c: 0, n: 0, sigma: 0.15, x: 0, pA: 1, pB: 6, LA: 0.12, LB: 1.22, MA: 0, MB: 0, cumIN: 0, cumEA: 0, cumEB: 0, wL: 0, wR: 0.12, eOn: 0, flow: false, mv: 0 };
}

export const sigmaAt = (c: number): number => 0.15 - 0.3 * (sm((c - 0.8) / 0.3) - sm((c - 6.4) / 0.3));
export const xAt = (c: number): number => 1.1 * (sm((c - 1.7) / 2.6) - sm((c - 7.5) / 2.6));
export function pAAt(c: number): number {
  if (c < 4.3) return L(1, 5.4, c, 1.15, 1.7);
  if (c < 6.75) return L(5.4, 6, c, 4.3, 5.2);
  if (c < 10.1) return L(6, 3.8, c, 6.75, 7.5);
  return L(3.8, 1, c, 10.1, 11.2);
}
export function pBAt(c: number): number {
  if (c < 4.3) return L(6, 4.6, c, 1.15, 1.7);
  if (c < 6.75) return L(4.6, 1, c, 4.3, 5.4);
  if (c < 10.1) return L(1, 5.4, c, 6.75, 7.5);
  return L(5.4, 6, c, 10.1, 11.0);
}
/** 공기의 양 MA·MB(점이 실린더 쪽으로 간 거리) */
export function massAt(c: number): { MA: number; MB: number } {
  const x = xAt(c);
  const mA = pAAt(c) * (0.12 + x);
  const mB = pBAt(c) * (1.22 - x);
  return { MA: (12 * DS * (mA - 0.12)) / 7.2, MB: (10 * DS * (mB - 7.32)) / 7.2 };
}

/** 시각 t(초)만으로 정해진 모든 값. out 을 채워 돌려준다 */
export function drive(t: number, out: Drive): Drive {
  const c = mod(t, T);
  const n = Math.floor(t / T);
  const x = xAt(c);
  const { MA, MB } = massAt(c);
  out.c = c;
  out.n = n;
  out.sigma = sigmaAt(c);
  out.x = x;
  out.pA = pAAt(c);
  out.pB = pBAt(c);
  out.LA = 0.12 + x;
  out.LB = 1.22 - x;
  out.MA = MA;
  out.MB = MB;
  out.cumIN = 22 * n * DS + (c < 6.4 ? MA : 12 * DS + MB + 10 * DS);
  out.cumEA = 12 * n * DS + (c < 6.4 ? 0 : 12 * DS - MA);
  out.cumEB = 10 * n * DS + (c < 6.4 ? -MB : 10 * DS);
  out.wL = Math.max(0, Math.min(0.12, -out.sigma - 0.03));
  out.wR = Math.max(0, Math.min(0.12, out.sigma - 0.03));
  out.eOn = (0.15 - out.sigma) / 0.3;
  const m2 = massAt(mod(c + 0.01, T));
  out.flow = Math.abs(m2.MA - MA) + Math.abs(m2.MB - MB) > 1e-5;
  out.mv = c > 1.7 && c < 4.3 ? 1 : c > 7.5 && c < 10.1 ? -1 : 0;
  return out;
}

// ───────────── 점의 길(꺾은선) ─────────────
export class Poly {
  readonly len: number;
  private readonly pts: readonly (readonly [number, number])[];
  private readonly cum: number[];
  constructor(pts: readonly (readonly [number, number])[]) {
    this.pts = pts;
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      this.cum.push(this.cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    this.len = this.cum[pts.length - 1]!;
  }
  /** 시작에서 거리 s 인 점(범위 밖은 끝점) → out 에 (x, y) */
  at(s: number, out: [number, number]): void {
    const q = Math.max(0, Math.min(this.len, s));
    let i = 1;
    while (i < this.pts.length - 1 && q > this.cum[i]!) i++;
    const a = this.pts[i - 1]!;
    const b = this.pts[i]!;
    const seg = this.cum[i]! - this.cum[i - 1]!;
    const f = seg > 0 ? (q - this.cum[i - 1]!) / seg : 0;
    out[0] = a[0] + (b[0] - a[0]) * f;
    out[1] = a[1] + (b[1] - a[1]) * f;
  }
}

export const PATH_IN = new Poly([[2.1, 0.4], [0, 0.4], [0, 1.15]]);
export const PATH_A = new Poly([[-0.3, 1.15], [-0.3, 1.66], [-1.84, 1.66], [-1.84, 2.28]]);
export const PATH_B = new Poly([[0.3, 1.15], [0.3, 1.9], [-0.44, 1.9], [-0.44, 2.28]]);
export const PATH_EA = new Poly([[-0.6, 1.15], [-0.6, 0.95], [-0.5875, 0.8], [-0.6, 0.55]]);
export const PATH_EB = new Poly([[0.6, 1.15], [0.6, 0.95], [0.5875, 0.8], [0.6, 0.55]]);
/** 점의 길 위 누적 거리가 이 값을 넘으면 잇는 길로 */
export const IN_LEN = 2.85;
export const JOIN = 0.3;
export const OA = -(IN_LEN + JOIN);
export const OE = -OA - JOIN;

// ───────────── 회전체(축 x) ─────────────
export type Prof = readonly (readonly [number, number])[];

/** [x, r] 의 단면을 x 축 둘레로 돌린다. phi0·phiLen 은 lathe 의 각(π/2~3π/2 가 z ≤ 0 인 뒤쪽 절반). 단면은 스스로 닫는다 */
export function revX(profile: Prof, phi0: number, phiLen: number, segs: number): THREE.BufferGeometry {
  const pts: V2[] = profile.map(([x, r]) => [r, x] as V2);
  const f = pts[0]!;
  const l = pts[pts.length - 1]!;
  if (f[0] !== l[0] || f[1] !== l[1]) pts.push([f[0], f[1]]);
  let area = 0;
  for (let i = 0; i < pts.length - 1; i++) area += pts[i]![0] * pts[i + 1]![1] - pts[i + 1]![0] * pts[i]![1];
  if (area < 0) pts.reverse();
  const g = lathe(pts, segs, phi0, phiLen);
  g.rotateZ(-Math.PI / 2);
  return g;
}

// ───────────── 관(앞을 튼 네모 관) ─────────────
/** x0, x1, y0, y1 */
export type R4 = [number, number, number, number];

/**
 * 축을 따라 꺾인 관의 벽 네모들과 뒤판 네모들. 안쪽 폭 2h, 옆벽 t. 꺾이는 곳은 바깥 벽이 끝까지 가고 안쪽 선은 서로 만난다(겹치는 네모 없음).
 * 시작·끝 점(꺾이지 않는 끝)에서는 벽·뒤판이 그 점에서 끊긴다
 */
export function pipeRects(pts: readonly (readonly [number, number])[], h = 0.06, t = 0.03): { walls: R4[]; plates: R4[] } {
  const walls: R4[] = [];
  const plates: R4[] = [];
  const n = pts.length - 1;
  const dir = (i: number): [number, number] => {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    return [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
  };
  const rect = (a: readonly [number, number], u: [number, number], nn: [number, number], s0: number, s1: number, l0: number, l1: number): R4 => {
    const xa = a[0] + u[0] * s0 + nn[0] * l0;
    const ya = a[1] + u[1] * s0 + nn[1] * l0;
    const xb = a[0] + u[0] * s1 + nn[0] * l1;
    const yb = a[1] + u[1] * s1 + nn[1] * l1;
    return [Math.min(xa, xb), Math.max(xa, xb), Math.min(ya, yb), Math.max(ya, yb)];
  };
  for (let i = 0; i < n; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const u = dir(i);
    const len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
    const up = i > 0 ? dir(i - 1) : null;
    const un = i < n - 1 ? dir(i + 1) : null;
    for (const s of [1, -1]) {
      const nn: [number, number] = [-u[1] * s, u[0] * s];
      let s0 = 0;
      let s1 = len;
      if (up) s0 = nn[0] * up[0] + nn[1] * up[1] > 0 ? -h : h + t;
      if (un) s1 = len + (nn[0] * un[0] + nn[1] * un[1] < 0 ? h + t : -h);
      walls.push(rect(a, u, nn, s0, s1, h, h + t));
    }
    const nn0: [number, number] = [-u[1], u[0]];
    plates.push(rect(a, u, nn0, up ? h + t : 0, un ? len + h + t : len, -(h + t), h + t));
  }
  return { walls, plates };
}
