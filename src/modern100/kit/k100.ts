// 100 정육면체 맞추기 퍼즐 — three 없는 식과 조각 자르기. 설계표 docs/modern100-sheets/100.md
// 좌표: 오른쪽 +x, 위 +y, 앞 +z. 퍼즐 중심이 원점. 조각의 처음 자리 home 은 (i,j,k) ∈ {−1,0,1}³ 에서 (0,0,0) 을 뺀 26개.
// 조각 메시는 늘 중심 0 에 있고 회전(방향 행렬 Q)만 바뀐다. pos = Q·home.

export type P3 = [number, number, number];
export type V2 = [number, number];
type Tri = [P3, P3, P3];

// ───────────── 공유 반지름과 경계(설계표 「조각을 만드는 기하」) ─────────────
export const W = 0.75;
export const SS = 0.25;
export const TT = 0.13;
export const R1 = 0.4;
export const R2 = 0.55;
export const GAP = 0.003;
export const SPLIT = 0.028;

export const mod = (x: number, m: number): number => x - m * Math.floor(x / m);
export const smooth = (x: number): number => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};

// ───────────── 정수 행렬(3×3, 행 우선) ─────────────
export type M3 = number[];
export const matVec = (m: ArrayLike<number>, v: ArrayLike<number>, o = 0): P3 => [
  m[o]! * v[0]! + m[o + 1]! * v[1]! + m[o + 2]! * v[2]!,
  m[o + 3]! * v[0]! + m[o + 4]! * v[1]! + m[o + 5]! * v[2]!,
  m[o + 6]! * v[0]! + m[o + 7]! * v[1]! + m[o + 8]! * v[2]!
];
export function matMul(a: ArrayLike<number>, b: ArrayLike<number>, ao = 0, bo = 0): M3 {
  const r: M3 = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[ao + i * 3]! * b[bo + j]! + a[ao + i * 3 + 1]! * b[bo + 3 + j]! + a[ao + i * 3 + 2]! * b[bo + 6 + j]!);
  return r;
}
export const transpose = (m: ArrayLike<number>): M3 => [m[0]!, m[3]!, m[6]!, m[1]!, m[4]!, m[7]!, m[2]!, m[5]!, m[8]!];

/** 축별 +90°: x축 R (x,y,z)→(x,−z,y), y축 U (x,y,z)→(z,y,−x), z축 F (x,y,z)→(−y,x,z) */
export const ROT90: M3[] = [
  [1, 0, 0, 0, 0, -1, 0, 1, 0],
  [0, 0, 1, 0, 1, 0, -1, 0, 0],
  [0, -1, 0, 1, 0, 0, 0, 0, 1]
];

/** 부호 있는 순열 중 행렬식이 +1 인 24개(단위 행렬이 첫째) */
export const ROT24: M3[] = (() => {
  const out: M3[] = [];
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const p of perms) {
    const par = (p[0]! > p[1]! ? 1 : 0) + (p[0]! > p[2]! ? 1 : 0) + (p[1]! > p[2]! ? 1 : 0);
    for (let s = 0; s < 8; s++) {
      const sg = [s & 1 ? -1 : 1, s & 2 ? -1 : 1, s & 4 ? -1 : 1];
      const det = (par % 2 === 0 ? 1 : -1) * sg[0]! * sg[1]! * sg[2]!;
      if (det !== 1) continue;
      const m = new Array<number>(9).fill(0);
      for (let i = 0; i < 3; i++) m[i * 3 + p[i]!] = sg[i]!;
      out.push(m);
    }
  }
  return out;
})();

/** 원형 proto 를 home 으로 보내는 첫 24 행렬의 번호 */
export function findRot(proto: P3, home: P3): number {
  for (let k = 0; k < ROT24.length; k++) {
    const v = matVec(ROT24[k]!, proto);
    if (v[0] === home[0] && v[1] === home[1] && v[2] === home[2]) return k;
  }
  throw new Error('no rotation');
}

// ───────────── 불리언 없이 닫힌 메시 만들기(자르기) ─────────────
const len3 = (p: ArrayLike<number>): number => Math.hypot(p[0]!, p[1]!, p[2]!);
const mix = (a: P3, b: P3, k: number): P3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
type Fn = (p: P3) => number;
type Proj = (p: P3) => P3;
const ident: Proj = (p) => p;

/** f(p) ≥ 0 인 쪽만 남긴다. 부호가 바뀌는 변은 30번 이분법, 새 점은 proj 로 원래 면 위에 되돌린다 */
function clip(tris: Tri[], f: Fn, proj: Proj): Tri[] {
  const out: Tri[] = [];
  for (const T of tris) {
    const d = [f(T[0]), f(T[1]), f(T[2])];
    if (d[0]! >= 0 && d[1]! >= 0 && d[2]! >= 0) {
      out.push(T);
      continue;
    }
    // 양수인 점이 하나도 없고 세 점이 모두 0 인 것도 아니면(바깥이거나 한 변만 닿음) 남는 삼각형이 없다
    if (d[0]! <= 0 && d[1]! <= 0 && d[2]! <= 0 && !(d[0]! === 0 && d[1]! === 0 && d[2]! === 0)) continue;
    const r: P3[] = [];
    for (let i = 0; i < 3; i++) {
      const a = T[i]!;
      const b = T[(i + 1) % 3]!;
      const da = d[i]!;
      const db = d[(i + 1) % 3]!;
      if (da >= 0) r.push(a);
      if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
        let lo = 0;
        let hi = 1;
        for (let k = 0; k < 30; k++) {
          const m = (lo + hi) / 2;
          if (f(proj(mix(a, b, m))) >= 0 === da >= 0) lo = m;
          else hi = m;
        }
        r.push(proj(mix(a, b, (lo + hi) / 2)));
      }
    }
    for (let k = 1; k + 1 < r.length; k++) out.push([r[0]!, r[k]!, r[k + 1]!]);
  }
  return out;
}

/** 가장 긴 변이 SPLIT 보다 크고 경계 f = 0 가까이(|f(무게중심)| ≤ 가장 긴 변)에 있는 삼각형만 가장 긴 변의 가운데에서 둘로 나눈다 */
function refine(tris: Tri[], f: Fn): Tri[] {
  const out: Tri[] = [];
  const st: Tri[] = [...tris];
  while (st.length > 0) {
    const T = st.pop()!;
    const L = [0, 1, 2].map((i) => {
      const a = T[i]!;
      const b = T[(i + 1) % 3]!;
      return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    });
    const m = Math.max(L[0]!, L[1]!, L[2]!);
    const c: P3 = [(T[0][0] + T[1][0] + T[2][0]) / 3, (T[0][1] + T[1][1] + T[2][1]) / 3, (T[0][2] + T[1][2] + T[2][2]) / 3];
    if (m <= SPLIT || Math.abs(f(c)) > m) {
      out.push(T);
      continue;
    }
    const i = L.indexOf(m);
    const a = T[i]!;
    const b = T[(i + 1) % 3]!;
    const q = T[(i + 2) % 3]!;
    const h = mix(a, b, 0.5);
    st.push([a, h, q], [h, b, q]);
  }
  return out;
}

export interface Plane {
  /** 축 방향(±1 이 하나) */
  n: P3;
  /** n·p ≤ c */
  c: number;
}

/** 한 닫힌 덩어리: 평면들(n·p ≤ c)과 구면 rIn ≤ |p| ≤ rOut(없으면 0). 면마다 법선을 직접 넣는다. pos·nor 에 이어 붙인다 */
function solid(planes: Plane[], rIn: number, rOut: number, out: { pos: number[]; nor: number[]; col: number[] }, color: [number, number, number]): void {
  const spheres: Fn[] = [];
  if (rIn > 0) spheres.push((p) => len3(p) - rIn);
  if (rOut > 0) spheres.push((p) => rOut - len3(p));
  const emit = (tris: Tri[], nfn: (p: P3) => P3): void => {
    for (const T of tris) {
      for (let k = 0; k < 3; k++) {
        const p = T[k]!;
        const n = nfn(p);
        out.pos.push(p[0], p[1], p[2]);
        out.nor.push(n[0], n[1], n[2]);
        out.col.push(color[0], color[1], color[2]);
      }
    }
  };
  planes.forEach((pl, i) => {
    const n = pl.n;
    const ax = n.findIndex((v) => v !== 0);
    const u: P3 = [0, 0, 0];
    const v: P3 = [0, 0, 0];
    u[(ax + 1) % 3] = 1;
    v[(ax + 2) % 3] = 1;
    const sg = n[ax]!;
    const P = (a: number, b: number): P3 => [n[0] * pl.c + u[0] * a + v[0] * b, n[1] * pl.c + u[1] * a + v[1] * b, n[2] * pl.c + u[2] * a + v[2] * b];
    const q = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)];
    if (sg < 0) q.reverse();
    let T: Tri[] = [[q[0]!, q[1]!, q[2]!], [q[0]!, q[2]!, q[3]!]];
    planes.forEach((o, j) => {
      if (j === i) return;
      T = clip(T, (p) => o.c - (o.n[0] * p[0] + o.n[1] * p[1] + o.n[2] * p[2]), ident);
    });
    for (const f of spheres) T = clip(refine(T, f), f, ident);
    emit(T, () => n);
  });
  for (const [R, sign] of [[rIn, -1], [rOut, 1]] as const) {
    if (R <= 0) continue;
    const pr: Proj = (p) => {
      const l = len3(p);
      return [(p[0] * R) / l, (p[1] * R) / l, (p[2] * R) / l];
    };
    let T: Tri[] = [];
    const N = 40;
    for (let ax = 0; ax < 3; ax++)
      for (const sg of [-1, 1])
        for (let i = 0; i < N; i++)
          for (let j = 0; j < N; j++) {
            const Q = (a: number, b: number): P3 => {
              const p: P3 = [0, 0, 0];
              p[ax] = sg;
              p[(ax + 1) % 3] = Math.tan(((a / N) * 2 - 1) * (Math.PI / 4));
              p[(ax + 2) % 3] = Math.tan(((b / N) * 2 - 1) * (Math.PI / 4));
              return pr(p);
            };
            const q = [Q(i, j), Q(i + 1, j), Q(i + 1, j + 1), Q(i, j + 1)];
            if (sg * sign < 0) q.reverse();
            T.push([q[0]!, q[1]!, q[2]!], [q[0]!, q[2]!, q[3]!]);
          }
    for (const o of planes) T = clip(T, (p) => o.c - (o.n[0] * p[0] + o.n[1] * p[1] + o.n[2] * p[2]), pr);
    emit(T, (p) => {
      const l = len3(p);
      return [(sign * p[0]) / l, (sign * p[1]) / l, (sign * p[2]) / l];
    });
  }
}

/** 범위 평면: lo = 값이 ±1 인 축의 q ≥ lo, up = 값이 0 인 축의 |p| ≤ up */
function ranges(h: P3, lo: number, up: number): Plane[] {
  const L: Plane[] = [];
  for (let i = 0; i < 3; i++) {
    if (h[i] !== 0) {
      const e: P3 = [0, 0, 0];
      e[i] = -h[i]!;
      L.push({ n: e, c: -lo });
    } else {
      const a: P3 = [0, 0, 0];
      const b: P3 = [0, 0, 0];
      a[i] = 1;
      b[i] = -1;
      L.push({ n: a, c: up }, { n: b, c: up });
    }
  }
  return L;
}

export type PieceKind = 'center' | 'edge' | 'corner';
export const KIND_COLOR: Record<PieceKind, number> = { center: 0x2fae5a, edge: 0x2f7fd8, corner: 0xd97828 };
export const BODY_COLOR = 0x5b6f80;
export const PROTO_HOME: Record<PieceKind, P3> = { center: [0, 1, 0], edge: [1, 1, 0], corner: [1, 1, 1] };

export interface ProtoMesh {
  pos: Float32Array;
  nor: Float32Array;
  col: Float32Array;
  /** 몸·목·발의 정점 수 */
  counts: { body: number; neck: number; foot: number };
}

const rgb = (hex: number): [number, number, number] => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

/** 세 원형 중 하나의 몸·목·발(세 닫힌 덩어리)을 하나의 정점 목록으로. 처음 한 번만 만들고 26개가 함께 쓴다 */
export function buildProto(kind: PieceKind): ProtoMesh {
  const h = PROTO_HOME[kind];
  const out = { pos: [] as number[], nor: [] as number[], col: [] as number[] };
  const outer: Plane[] = [];
  for (let i = 0; i < 3; i++)
    if (h[i] !== 0) {
      const e: P3 = [0, 0, 0];
      e[i] = h[i]!;
      outer.push({ n: e, c: W });
    }
  const bodyC = rgb(BODY_COLOR);
  const footC = rgb(KIND_COLOR[kind]);
  solid([...ranges(h, SS + GAP, SS - GAP), ...outer], R2 + GAP, 0, out, bodyC);
  const nb = out.pos.length / 3;
  solid(ranges(h, SS + GAP, TT - GAP), R2 - GAP, R2 + GAP, out, bodyC);
  const nn = out.pos.length / 3;
  solid(ranges(h, TT + GAP, TT - GAP), R1, R2 - GAP, out, footC);
  const nf = out.pos.length / 3;
  return {
    pos: Float32Array.from(out.pos),
    nor: Float32Array.from(out.nor),
    col: Float32Array.from(out.col),
    counts: { body: nb, neck: nn - nb, foot: nf - nn }
  };
}

/** 점 p 가 home 인 조각(방향 행렬 단위) 안인가 — 점 검사용 식(검산) */
export function insidePiece(p: ArrayLike<number>, h: ArrayLike<number>, G = GAP): boolean {
  const r = len3(p);
  if (Math.max(Math.abs(p[0]!), Math.abs(p[1]!), Math.abs(p[2]!)) > W) return false;
  if (r < R1) return false;
  const cell = (lo: number, up: number): boolean => {
    for (let i = 0; i < 3; i++) {
      if (h[i] !== 0) {
        if (p[i]! * h[i]! < lo) return false;
      } else if (Math.abs(p[i]!) > up) return false;
    }
    return true;
  };
  if (r <= R2 - G) return cell(TT + G, TT - G);
  if (r >= R2 + G) return cell(SS + G, SS - G);
  return cell(SS + G, TT - G);
}

// ───────────── 26 조각, 방향 행렬, 돌림의 차례 ─────────────
export const NP = 26;
export const HOMES: P3[] = (() => {
  const o: P3[] = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x !== 0 || y !== 0 || z !== 0) o.push([x, y, z]);
  return o;
})();
export const kindOf = (h: P3): PieceKind => {
  const n = Math.abs(h[0]) + Math.abs(h[1]) + Math.abs(h[2]);
  return n === 1 ? 'center' : n === 2 ? 'edge' : 'corner';
};
export const homeIndex = (x: number, y: number, z: number): number => HOMES.findIndex((h) => h[0] === x && h[1] === y && h[2] === z);

/** 26개의 방향 행렬(Int8Array 26×9) */
export const identityState = (): Int8Array => {
  const s = new Int8Array(NP * 9);
  for (let i = 0; i < NP; i++) {
    s[i * 9] = 1;
    s[i * 9 + 4] = 1;
    s[i * 9 + 8] = 1;
  }
  return s;
};
/** 지금 자리 pos = Q·home 에서 축 값이 +1 인 조각만 고른다(돌림의 시작 자리로 고른다) */
export function layerMask(st: Int8Array, axis: number): Uint8Array {
  const m = new Uint8Array(NP);
  for (let i = 0; i < NP; i++) {
    const p = matVec(st, HOMES[i]!, i * 9);
    if (Math.round(p[axis]!) === 1) m[i] = 1;
  }
  return m;
}
/** Q = 회전 행렬 × Q (왼쪽에서 곱한다) */
export function applyMove(st: Int8Array, mask: Uint8Array, mat: M3): Int8Array {
  const o = Int8Array.from(st);
  for (let i = 0; i < NP; i++) {
    if (mask[i] !== 1) continue;
    const r = matMul(mat, st, 0, i * 9);
    for (let k = 0; k < 9; k++) o[i * 9 + k] = r[k]!;
  }
  return o;
}
export interface Move {
  axis: 0 | 1 | 2;
  sign: 1 | -1;
}
export const moveMat = (m: Move): M3 => (m.sign > 0 ? ROT90[m.axis]! : transpose(ROT90[m.axis]!));
export const MOVE_NAME = ['오른쪽 층', '윗층', '앞쪽 층'];
/** 0단계: U+ → R+ → F+ → F− → R− → U− */
export const SEQ0: Move[] = [
  { axis: 1, sign: 1 },
  { axis: 0, sign: 1 },
  { axis: 2, sign: 1 },
  { axis: 2, sign: -1 },
  { axis: 0, sign: -1 },
  { axis: 1, sign: -1 }
];
/** 1단계: U+ → R+ → R− → U− */
export const SEQ1: Move[] = [
  { axis: 1, sign: 1 },
  { axis: 0, sign: 1 },
  { axis: 0, sign: -1 },
  { axis: 1, sign: -1 }
];
export interface Seq {
  moves: Move[];
  /** 움직임 전의 26개 상태(마지막은 모두 끝낸 뒤) */
  states: Int8Array[];
  /** 움직임마다 시작 상태에서 고른 층의 조각 */
  masks: Uint8Array[];
}
export function buildSeq(moves: Move[]): Seq {
  const states: Int8Array[] = [identityState()];
  const masks: Uint8Array[] = [];
  for (const mv of moves) {
    const st = states[states.length - 1]!;
    const mk = layerMask(st, mv.axis);
    masks.push(mk);
    states.push(applyMove(st, mk, moveMat(mv)));
  }
  return { moves, states, masks };
}

/** 한 조각의 방향 행렬(행 우선) → 사원수 (x,y,z,w) */
export function quatFromMat(m: ArrayLike<number>, o: number, out: ArrayLike<number> & { [i: number]: number }, oo: number): void {
  const m11 = m[o]!;
  const m12 = m[o + 1]!;
  const m13 = m[o + 2]!;
  const m21 = m[o + 3]!;
  const m22 = m[o + 4]!;
  const m23 = m[o + 5]!;
  const m31 = m[o + 6]!;
  const m32 = m[o + 7]!;
  const m33 = m[o + 8]!;
  const tr = m11 + m22 + m33;
  let x: number;
  let y: number;
  let z: number;
  let w: number;
  if (tr > 0) {
    const s = 0.5 / Math.sqrt(tr + 1);
    w = 0.25 / s;
    x = (m32 - m23) * s;
    y = (m13 - m31) * s;
    z = (m21 - m12) * s;
  } else if (m11 > m22 && m11 > m33) {
    const s = 2 * Math.sqrt(1 + m11 - m22 - m33);
    w = (m32 - m23) / s;
    x = 0.25 * s;
    y = (m12 + m21) / s;
    z = (m13 + m31) / s;
  } else if (m22 > m33) {
    const s = 2 * Math.sqrt(1 + m22 - m11 - m33);
    w = (m13 - m31) / s;
    x = (m12 + m21) / s;
    y = 0.25 * s;
    z = (m23 + m32) / s;
  } else {
    const s = 2 * Math.sqrt(1 + m33 - m11 - m22);
    w = (m21 - m12) / s;
    x = (m13 + m31) / s;
    y = (m23 + m32) / s;
    z = 0.25 * s;
  }
  out[oo] = x;
  out[oo + 1] = y;
  out[oo + 2] = z;
  out[oo + 3] = w;
}

/** 상태 하나의 26개 사원수(26×4) */
export function stateQuats(st: Int8Array): Float64Array {
  const q = new Float64Array(NP * 4);
  for (let i = 0; i < NP; i++) quatFromMat(st, i * 9, q, i * 4);
  return q;
}

/** 축(0 x · 1 y · 2 z) 둘레 θ 만큼 돌린 뒤 사원수 q(26 개 중 i)를 곱한다: out = Rot(axis, θ) * q */
export function rotLeft(axis: number, theta: number, q: ArrayLike<number>, qo: number, out: { [i: number]: number }, oo: number): void {
  const s = Math.sin(theta / 2);
  const c = Math.cos(theta / 2);
  const ax = axis === 0 ? s : 0;
  const ay = axis === 1 ? s : 0;
  const az = axis === 2 ? s : 0;
  const bx = q[qo]!;
  const by = q[qo + 1]!;
  const bz = q[qo + 2]!;
  const bw = q[qo + 3]!;
  out[oo] = c * bx + bw * ax + ay * bz - az * by;
  out[oo + 1] = c * by + bw * ay + az * bx - ax * bz;
  out[oo + 2] = c * bz + bw * az + ax * by - ay * bx;
  out[oo + 3] = c * bw - ax * bx - ay * by - az * bz;
}

// ───────────── 시각만의 닫힌 식 ─────────────
export const T = 14;
export interface MoveAt {
  /** 움직이는 중이면 움직임 번호, 아니면 −1 */
  m: number;
  /** 움직임 전(또는 쉬는 동안)의 상태 번호 */
  base: number;
  /** 0~1, 움직임의 진행(S 적용 후) */
  u: number;
  /** 움직임 시작 후 지난 시각(초), 움직이지 않으면 −1 */
  el: number;
}
export function moveAt(stage: number, c: number, out: MoveAt): MoveAt {
  const t0 = stage === 0 ? 0.6 : 0.8;
  const gap = stage === 0 ? 2.2 : 3.3;
  const dur = stage === 0 ? 1.6 : 2.4;
  const n = stage === 0 ? 6 : 4;
  out.m = -1;
  out.u = 0;
  out.el = -1;
  out.base = n;
  for (let k = 0; k < n; k++) {
    const s = t0 + gap * k;
    if (c < s) {
      out.base = k;
      return out;
    }
    if (c < s + dur) {
      out.base = k;
      out.m = k;
      out.u = smooth((c - s) / dur);
      out.el = c - s;
      return out;
    }
  }
  return out;
}
export const MOVE_START = (stage: number, k: number): number => (stage === 0 ? 0.6 + 2.2 * k : 0.8 + 3.3 * k);
export const MOVE_DUR = (stage: number): number => (stage === 0 ? 1.6 : 2.4);

// ───────────── 0단계 조작: 윗층을 θ 만큼 돌린 자세 ─────────────
export const TOP_INIT = 45;
/** 정확히 0° 또는 90° 일 때만 오른쪽 층이 돈다(조작 칸은 5° 간격) */
export const isAligned = (top: number): boolean => top === 0 || top === 90;
export function betaOf(top: number, w: number): number {
  if (!isAligned(top)) return 0;
  return (Math.PI / 2) * (smooth((w - 0.8) / 1.4) - smooth((w - 3.0) / 1.4));
}
/** 돌린 윗면 정사각형이 x = .25 와 만나는 두 z. 0° 와 90° 는 ±W */
export function boundaryZ(topDeg: number): V2 {
  if (isAligned(topDeg)) return [-W, W];
  const th = (topDeg * Math.PI) / 180;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const P: V2[] = [[W, W], [W, -W], [-W, -W], [-W, W]].map(([x, z]) => [c * x! + s * z!, -s * x! + c * z!] as V2);
  const z: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = P[i]!;
    const b = P[(i + 1) % 4]!;
    if (a[0] < SS !== b[0] < SS) z.push(a[1] + ((SS - a[0]) / (b[0] - a[0])) * (b[1] - a[1]));
  }
  z.sort((p, q) => p - q);
  return [z[0]!, z[1]!];
}

// ───────────── 2단계·3단계의 점·윤곽 ─────────────
export const G3 = 0.012;
export const SEC = { f: TT + G3, a: SS + G3, b: SS - G3, e: TT - G3 };
export function secDims(z: number): { A: number; F: number; B: number } {
  const rho = (R: number): number => Math.sqrt(R * R - z * z);
  return { A: rho(R1), F: rho(R2 - G3), B: rho(R2 + G3) };
}
/** 걸릴 때까지 움직이는 거리 δ = v − √(v² − (B²−F²)) */
export function secDelta(z: number): number {
  const { F, B } = secDims(z);
  const q: V2 = [SEC.b, Math.sqrt(B * B - SEC.b * SEC.b)];
  const v = (q[0] + q[1]) / Math.SQRT2;
  return v - Math.sqrt(v * v - (B * B - F * F));
}
/** d(t) = [S((c−1.2)/1.2) − S((c−9.3)/1.4)]·δ */
export const pullAt = (c: number, delta: number): number => (smooth((c - 1.2) / 1.2) - smooth((c - 9.3) / 1.4)) * delta;

const hy = (R: number, x: number): number => Math.sqrt(Math.max(0, R * R - x * x));
function arcTo(poly: V2[], R: number, x: number, y: number, n = 48): void {
  const last = poly[poly.length - 1]!;
  const a0 = Math.atan2(last[1], last[0]);
  const a1 = Math.atan2(y, x);
  for (let i = 1; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    poly.push([R * Math.cos(a), R * Math.sin(a)]);
  }
  poly.push([x, y]);
}
/** 걸리는 조각 pulledSection(반시계) */
export function pulledOutline(z: number): V2[] {
  const { A, F } = secDims(z);
  const { a, f } = SEC;
  const P: V2[] = [[a, W], [a, hy(F, a)]];
  arcTo(P, F, f, hy(F, f));
  P.push([f, hy(A, f)]);
  arcTo(P, A, hy(A, f), f);
  P.push([hy(F, f), f]);
  arcTo(P, F, hy(F, a), a);
  P.push([W, a], [W, W]);
  return P;
}
/** 잡아 주는 위쪽 조각의 윤곽(반시계) */
export function holdOutline(z: number): V2[] {
  const { A, B } = secDims(z);
  const { b, e } = SEC;
  const P: V2[] = [[-b, W], [-b, hy(B, b)]];
  arcTo(P, B, -e, hy(B, e));
  P.push([-e, hy(A, e)]);
  arcTo(P, A, e, hy(A, e));
  P.push([e, hy(B, e)]);
  arcTo(P, B, b, hy(B, b));
  P.push([b, W]);
  return P;
}
/** 나사 홈을 비운 위쪽 가운데 조각의 오른쪽 절반(반시계). 왼쪽 절반은 mirrorX */
export function holeHalfOutline(z: number): V2[] {
  const { A, B } = secDims(z);
  const { b, e } = SEC;
  const P: V2[] = [[0.045, hy(A, 0.045)]];
  arcTo(P, A, e, hy(A, e));
  P.push([e, hy(B, e)]);
  arcTo(P, B, b, hy(B, b));
  P.push([b, 0.7], [0.095, 0.7], [0.095, 0.5], [0.045, 0.5]);
  return P;
}
export const coverOutline = (): V2[] => [[-SEC.b, 0.7], [SEC.b, 0.7], [SEC.b, W], [-SEC.b, W]];
export const swapXY = (P: V2[]): V2[] => P.map(([x, y]) => [y, x] as V2).reverse();
export const mirrorX = (P: V2[]): V2[] => P.map(([x, y]) => [-x, y] as V2).reverse();
export function circleOutline(r: number, n = 48): V2[] {
  const P: V2[] = [];
  for (let i = 0; i < n; i++) P.push([r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n)]);
  return P;
}
/** 십자 축의 단면(왼쪽 그림): 중심 원 r .13 과 네 다리, 위·오른쪽은 .395 까지(끝에 반폭 .032 홈), 아래·왼쪽은 .250 까지 */
export function coreOutline(): V2[] {
  const w = 0.055;
  const rc = 0.13;
  const xc = Math.sqrt(rc * rc - w * w);
  const n = 0.032;
  const Lr = 0.395;
  const Ll = 0.25;
  const P: V2[] = [[xc, -w]];
  P.push([Lr, -w], [Lr, -n], [0.3, -n], [0.3, n], [Lr, n], [Lr, w], [xc, w]);
  arcTo(P, rc, w, xc);
  P.push([w, Lr], [n, Lr], [n, 0.3], [-n, 0.3], [-n, Lr], [-w, Lr], [-w, xc]);
  arcTo(P, rc, -xc, w);
  P.push([-Ll, w], [-Ll, -w], [-xc, -w]);
  arcTo(P, rc, -w, -xc);
  P.push([-w, -Ll], [w, -Ll], [w, -xc]);
  arcTo(P, rc, xc, -w);
  P.pop();
  return P;
}
