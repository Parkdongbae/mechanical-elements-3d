// 힘의 셈 — 그림·글과 떨어진 순수한 함수만 둔다(README 「힘의 셈」에 같은 식이 있다).
// 부호 약속: + = 당김(인장, 푸른색), − = 눌림(압축, 붉은색). 숫자는 모두 체험용이고, 방향(부호)은 참이다.

export type P2 = [number, number];

// ───────── 보(거더) ─────────

/** 양 끝을 받친 보의 휘는 힘 M(x). self = 길이마다 고르게 실린 무게, w = x0 에 실린 짐 */
export function beamMoment(L: number, x: number, self: number, w: number, x0: number): number {
  const uniform = (self * x * (L - x)) / 2;
  const a = Math.min(Math.max(x0, 0), L);
  const point = x <= a ? (w * (L - a) * x) / L : (w * a * (L - x)) / L;
  return uniform + point;
}

// ───────── 트러스 ─────────

export interface Truss {
  nodes: P2[];
  members: [number, number][];
  /** 칸마다 빗재의 부재 번호(칸 0 ~ n−1) */
  diag: number[];
  n: number;
  /** 아래 이음 점 i / 위 이음 점 i(1 ~ n−1)의 번호 */
  low(i: number): number;
  top(i: number): number;
}

/** 칸 n 개(짝수)인 트러스: 아래 이음 점 0~n, 위 이음 점 1~n−1. 안쪽 빗재는 가운데 쪽으로 내려간다(짐이 실리면 당겨진다) */
export function makeTruss(n: number, L: number, H: number): Truss {
  const nodes: P2[] = [];
  for (let i = 0; i <= n; i++) nodes.push([(i * L) / n, 0]);
  for (let i = 1; i < n; i++) nodes.push([(i * L) / n, H]);
  const low = (i: number): number => i;
  const top = (i: number): number => n + i;
  const members: [number, number][] = [];
  const diag: number[] = [];
  for (let i = 0; i < n; i++) members.push([low(i), low(i + 1)]);
  for (let i = 1; i < n - 1; i++) members.push([top(i), top(i + 1)]);
  for (let i = 1; i < n; i++) members.push([low(i), top(i)]);
  for (let i = 0; i < n; i++) {
    diag.push(members.length);
    if (i === 0) members.push([low(0), top(1)]);
    else if (i === n - 1) members.push([top(n - 1), low(n)]);
    else if (i < n / 2) members.push([top(i), low(i + 1)]);
    else members.push([top(i + 1), low(i)]);
  }
  return { nodes, members, diag, n, low, top };
}

/** 아래 이음 점에 실린 짐(아래로 +). 자리 x 의 짐은 양옆 이음 점이 나눠 받는다 */
export function trussLoads(t: Truss, L: number, self: number, w: number, x: number): number[] {
  const out = t.nodes.map((_, i) => (i > 0 && i < t.n ? self : 0));
  const k = Math.min(Math.max((x / L) * t.n, 0), t.n);
  const i = Math.min(t.n - 1, Math.floor(k));
  out[t.low(i)]! += w * (1 - (k - i));
  out[t.low(i + 1)]! += w * (k - i);
  return out;
}

/**
 * 이음 점마다 가로·세로 힘이 0 이 되게 푼다(핀 이음, 왼쪽 끝은 가로·세로, 오른쪽 끝은 세로만 받침).
 * 부재마다 힘(+ 당김, − 눌림)을 돌려준다. off = 뺀 부재. 부재가 모자라 모양이 정해지지 않으면 null(모양이 찌그러진다).
 */
export function solveTruss(t: Truss, loads: readonly number[], off = -1): number[] | null {
  const use = t.members.map((_, i) => i).filter((i) => i !== off);
  const nU = use.length + 3;
  const nE = t.nodes.length * 2;
  if (nU < nE) return null;
  const A: number[][] = Array.from({ length: nE }, () => new Array<number>(nU + 1).fill(0));
  use.forEach((m, c) => {
    const [a, b] = t.members[m]!;
    const [ax, ay] = t.nodes[a]!;
    const [bx, by] = t.nodes[b]!;
    const l = Math.hypot(bx - ax, by - ay);
    const [ux, uy] = [(bx - ax) / l, (by - ay) / l];
    A[a * 2]![c] = ux;
    A[a * 2 + 1]![c] = uy;
    A[b * 2]![c] = -ux;
    A[b * 2 + 1]![c] = -uy;
  });
  const right = t.low(t.n);
  A[0]![use.length] = 1;
  A[1]![use.length + 1] = 1;
  A[right * 2 + 1]![use.length + 2] = 1;
  t.nodes.forEach((_, i) => (A[i * 2 + 1]![nU] = loads[i] ?? 0));
  for (let c = 0; c < nU; c++) {
    let p = c;
    for (let r = c + 1; r < nE; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r;
    if (Math.abs(A[p]![c]!) < 1e-9) return null;
    [A[c], A[p]] = [A[p]!, A[c]!];
    for (let r = 0; r < nE; r++) {
      if (r === c) continue;
      const k = A[r]![c]! / A[c]![c]!;
      if (k) for (let q = c; q <= nU; q++) A[r]![q]! -= k * A[c]![q]!;
    }
  }
  const out = new Array<number>(t.members.length).fill(0);
  use.forEach((m, c) => (out[m] = A[c]![nU]! / A[c]![c]!));
  return out;
}

// ───────── 아치 · 현수교 ─────────

/** 고르게 실린 무게 w 를 받는 포물선 아치(또는 케이블)의 옆으로 미는(당기는) 힘. rise = 아치 높이(케이블은 처짐) */
export const sideForce = (w: number, L: number, rise: number): number => (w * L * L) / (8 * rise);

/** 포물선(가운데 높이 f)의 높이와 기울기. x 는 왼쪽 발에서 */
export const parab = (L: number, f: number, x: number): number => (4 * f * x * (L - x)) / (L * L);
export const parabSlope = (L: number, f: number, x: number): number => (4 * f * (L - 2 * x)) / (L * L);

/** 곡선을 따라 흐르는 힘의 크기: 옆으로 미는 힘 H 와 기울기로 정해진다 */
export const alongForce = (H: number, slope: number): number => H * Math.sqrt(1 + slope * slope);

// ───────── 사장교 ─────────

/** 줄 하나가 상판 한 토막의 무게 w 를 매달 때 줄의 당김(+)과 상판을 주탑 쪽으로 미는 힘(눌림). dx = 주탑에서 떨어진 거리, dy = 매단 높이 */
export function stay(w: number, dx: number, dy: number): { pull: number; deck: number } {
  const l = Math.hypot(dx, dy);
  return { pull: (w * l) / dy, deck: (w * dx) / dy };
}

// ───────── ★ 다리 놓기 ─────────

/** 다섯 꼴 */
export const GIRDER = 0;
export const TRUSS = 1;
export const ARCH = 2;
export const STAYED = 3;
export const SUSP = 4;

/** 강 셋의 셈용 너비(체험용 숫자, 화면에는 내지 않는다) */
export const WIDE = [1, 2.2, 4.5] as const;
/** 짐 셋의 셈용 무게(체험용 숫자) */
export const LOAD = [0.25, 0.6, 1] as const;
const SELF = 0.6;
/** 꼴마다 버티는 정도(체험용 숫자): 거더 → 트러스·아치 → 사장 → 현수의 차례로 더 긴 거리(B3-023) */
const CAP = [2, 9, 9.5, 36, 46] as const;

/** 힘든 정도: (제 무게 + 짐) × 너비² ÷ 버티는 정도. 1 을 넘으면 「더 버티지 못해요」 */
export const strain = (shape: number, river: number, load: number): number => ((SELF + LOAD[load]!) * WIDE[river]! ** 2) / CAP[shape]!;

/** 「잘 맞아요」: 가장 무거운 짐(기차)까지 버티고, 너무 짧지 않은 꼴 */
export function fits(shape: number, river: number): boolean {
  return strain(shape, river, 2) <= 1 && !(river === 0 && shape >= STAYED);
}
