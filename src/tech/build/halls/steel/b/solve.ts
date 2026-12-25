// 평면 트러스 풀이(마디법) — 마디마다 힘의 균형(가로 합 0, 세로 합 0)을 한꺼번에 세워 푼다.
//   막대 힘 + 는 당겨져요(인장), − 는 눌려요(압축). 받침은 핀(가로·세로 둘)과 굴림(세로 하나).
//   막대 수 + 받침 반력 수 = 마디 수 × 2 이고 행렬이 풀리면 안정한 트러스. 모자라면 찌그러지는 꼴(메커니즘)이 있다 —
//   mechanism() 이 막대 길이를 바꾸지 않고 움직일 수 있는 방향 가운데 미는 힘 쪽으로 가장 잘 움직이는 방향을 돌려준다.

export type V2 = [number, number];
export interface Sup {
  node: number;
  x: boolean;
  y: boolean;
}
export interface Truss {
  nodes: V2[];
  members: [number, number][];
  sups: Sup[];
}

const EPS = 1e-9;

/** 가우스 소거(부분 피벗). 풀리지 않으면 null */
function gauss(A: number[][], b: number[]): number[] | null {
  const n = A.length;
  const M = A.map((r, i) => [...r, b[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r;
    if (Math.abs(M[p]![c]!) < 1e-9) return null;
    [M[c], M[p]] = [M[p]!, M[c]!];
    const rc = M[c]!;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = M[r]![c]! / rc[c]!;
      if (k === 0) continue;
      const rr = M[r]!;
      for (let j = c; j <= n; j++) rr[j]! -= k * rc[j]!;
    }
  }
  return M.map((r, i) => r[n]! / r[i]!);
}

function unit(p: V2[], i: number, j: number): V2 {
  const dx = p[j]![0] - p[i]![0];
  const dy = p[j]![1] - p[i]![1];
  const L = Math.hypot(dx, dy) || 1;
  return [dx / L, dy / L];
}

/**
 * 마디에 건 힘 loads(마디마다 [가로, 세로])에 대한 막대 힘(+ 당김, − 누름)과 받침 반력. 안정하지 않으면 null.
 */
export function solveTruss(t: Truss, loads: V2[], pos: V2[] = t.nodes): { force: number[]; react: number[] } | null {
  const n = t.nodes.length;
  const m = t.members.length;
  const r = t.sups.reduce((a, s) => a + (s.x ? 1 : 0) + (s.y ? 1 : 0), 0);
  if (m + r !== 2 * n) return null;
  const A: number[][] = Array.from({ length: 2 * n }, () => new Array<number>(m + r).fill(0));
  t.members.forEach(([i, j], k) => {
    const e = unit(pos, i, j);
    // 당김(+)은 마디 i 를 j 쪽으로, 마디 j 를 i 쪽으로 끈다
    A[2 * i]![k] = e[0];
    A[2 * i + 1]![k] = e[1];
    A[2 * j]![k] = -e[0];
    A[2 * j + 1]![k] = -e[1];
  });
  let c = m;
  for (const s of t.sups) {
    if (s.x) A[2 * s.node]![c++] = 1;
    if (s.y) A[2 * s.node + 1]![c++] = 1;
  }
  const b: number[] = [];
  for (let i = 0; i < n; i++) b.push(-(loads[i]?.[0] ?? 0), -(loads[i]?.[1] ?? 0));
  const x = gauss(A, b);
  if (!x) return null;
  return { force: x.slice(0, m), react: x.slice(m) };
}

/** 행렬 C 의 영공간 바탕(행 사다리꼴로) */
function nullspace(C: number[][], cols: number): number[][] {
  const M = C.map((r) => [...r]);
  const piv: number[] = [];
  let row = 0;
  for (let c = 0; c < cols && row < M.length; c++) {
    let p = row;
    for (let r = row + 1; r < M.length; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r;
    if (Math.abs(M[p]![c]!) < 1e-8) continue;
    [M[row], M[p]] = [M[p]!, M[row]!];
    const pr = M[row]!;
    const d = pr[c]!;
    for (let j = 0; j < cols; j++) pr[j]! /= d;
    for (let r = 0; r < M.length; r++) {
      if (r === row) continue;
      const k = M[r]![c]!;
      if (Math.abs(k) < EPS) continue;
      const rr = M[r]!;
      for (let j = 0; j < cols; j++) rr[j]! -= k * pr[j]!;
    }
    piv.push(c);
    row++;
  }
  const free = [...Array(cols).keys()].filter((c) => !piv.includes(c));
  return free.map((f) => {
    const v = new Array<number>(cols).fill(0);
    v[f] = 1;
    piv.forEach((pc, k) => (v[pc] = -M[k]![f]!));
    return v;
  });
}

/**
 * 막대 길이와 받침을 지키며 움직일 수 있는 방향(마디마다 [가로, 세로]) 가운데 힘 f 쪽으로 가장 잘 움직이는 방향.
 * 그런 방향이 없으면(세모로 짜서 모양이 지켜지면) null. 가장 많이 움직이는 마디가 1 이 되게 맞춘다.
 */
export function mechanism(t: Truss, pos: V2[], f: V2[]): V2[] | null {
  const n = t.nodes.length;
  const C: number[][] = [];
  for (const [i, j] of t.members) {
    const e = unit(pos, i, j);
    const row = new Array<number>(2 * n).fill(0);
    row[2 * i] = -e[0];
    row[2 * i + 1] = -e[1];
    row[2 * j] = e[0];
    row[2 * j + 1] = e[1];
    C.push(row);
  }
  for (const s of t.sups) {
    if (s.x) {
      const row = new Array<number>(2 * n).fill(0);
      row[2 * s.node] = 1;
      C.push(row);
    }
    if (s.y) {
      const row = new Array<number>(2 * n).fill(0);
      row[2 * s.node + 1] = 1;
      C.push(row);
    }
  }
  const basis = nullspace(C, 2 * n);
  // 바탕을 서로 수직이고 길이 1 로(그람-슈미트)
  const ortho: number[][] = [];
  for (const v of basis) {
    const w = [...v];
    for (const o of ortho) {
      const d = w.reduce((a, x, k) => a + x * o[k]!, 0);
      for (let k = 0; k < w.length; k++) w[k]! -= d * o[k]!;
    }
    const L = Math.hypot(...w);
    if (L > 1e-8) ortho.push(w.map((x) => x / L));
  }
  const fv: number[] = [];
  for (let i = 0; i < n; i++) fv.push(f[i]?.[0] ?? 0, f[i]?.[1] ?? 0);
  const u = new Array<number>(2 * n).fill(0);
  for (const o of ortho) {
    const d = o.reduce((a, x, k) => a + x * fv[k]!, 0);
    for (let k = 0; k < u.length; k++) u[k]! += d * o[k]!;
  }
  let mx = 0;
  for (let i = 0; i < n; i++) mx = Math.max(mx, Math.hypot(u[2 * i]!, u[2 * i + 1]!));
  if (mx < 1e-6) return null;
  return [...Array(n).keys()].map((i) => [u[2 * i]! / mx, u[2 * i + 1]! / mx] as V2);
}

/** 막대 길이 L0 와 받침을 지키도록 마디 자리를 몇 번 고쳐 잡는다(찌그러지는 모습을 크게 보일 때) */
export function relax(t: Truss, pos: V2[], L0: number[], iters = 40): void {
  const fixX = new Set<number>();
  const fixY = new Set<number>();
  for (const s of t.sups) {
    if (s.x) fixX.add(s.node);
    if (s.y) fixY.add(s.node);
  }
  const base = t.nodes;
  for (let it = 0; it < iters; it++) {
    t.members.forEach(([i, j], k) => {
      const a = pos[i]!;
      const b = pos[j]!;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const L = Math.hypot(dx, dy) || 1;
      const diff = (L - L0[k]!) / L;
      const wi = (fixX.has(i) && fixY.has(i) ? 0 : 1);
      const wj = (fixX.has(j) && fixY.has(j) ? 0 : 1);
      const ws = wi + wj;
      if (!ws) return;
      const cx = dx * diff;
      const cy = dy * diff;
      a[0] += (cx * wi) / ws;
      a[1] += (cy * wi) / ws;
      b[0] -= (cx * wj) / ws;
      b[1] -= (cy * wj) / ws;
    });
    for (const s of t.sups) {
      if (s.x) pos[s.node]![0] = base[s.node]![0];
      if (s.y) pos[s.node]![1] = base[s.node]![1];
    }
  }
}
