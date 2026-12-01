// 056 물결 기어 감속기 — 길이가 변하지 않는 중립선(베셀 급수), 컵의 톱니 윤곽, 고리의 이골 윤곽, 컵 메시의 꼭짓점 버퍼(three 를 쓰지 않는다. 검산 스크립트가 그대로 불러 쓴다).
// 설계표 docs/modern100-sheets/056.md. 앞(입력 쪽, +z)에서 보아 시계 반대 방향이 +. 길이 단위는 R(컵 중립선 반지름 1), 실제 길이 = R × S(0.94).
// 주기 15 초: 캠 α = 2πc/3(5바퀴), 컵과 출력축 β = −α/10(반 바퀴). 컵에 새긴 자리 m 의 점은 f = m + β − α 에서 식을 구한 뒤 Rot(α) 를 한 번만 곱한다.

export const DEG = Math.PI / 180;
export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const S = 0.94;
export const PERIOD = 15;
export const ZF = 20; // 컵의 톱니 수
export const ZC = 22; // 고리의 이골 수

export const mod = (x: number, m: number): number => ((x % m) + m) % m;
export const alphaOf = (c: number): number => (TAU * c) / 3;
export const betaOf = (c: number): number => -alphaOf(c) / 10;

// ───────────── 중립선 ─────────────
/** 정수 차수의 베셀 함수 J_n(x) — 급수 m = 0~24 */
export function besselJ(n: number, x: number): number {
  const sgn = n < 0 && Math.abs(n) % 2 === 1 ? -1 : 1;
  const k = Math.abs(n);
  let t = 1;
  for (let i = 1; i <= k; i++) t *= x / 2 / i;
  let r = t;
  for (let m = 1; m < 25; m++) {
    t *= -((x * x) / 4) / (m * (m + k));
    r += t;
  }
  return sgn * r;
}

export interface Coef {
  b: number;
  /** 각의 배수 2n + 1 (n = −3~3) */
  k: Float64Array;
  /** 계수 J_n(b) / (2n + 1) */
  a: Float64Array;
}

export function makeCoef(b: number): Coef {
  const k = new Float64Array(7);
  const a = new Float64Array(7);
  for (let i = 0; i < 7; i++) {
    const n = i - 3;
    k[i] = 2 * n + 1;
    a[i] = besselJ(n, b) / (2 * n + 1);
  }
  return { b, k, a };
}

/** 다섯 단면의 휨(앞쪽부터): 0.20, 0.15, 0.10, 0.05, 0 */
export const COEFS: readonly Coef[] = [0.2, 0.15, 0.1, 0.05, 0].map(makeCoef);
export const C_TOOTH = COEFS[0]!;
export const C_Z155 = COEFS[1]!;

/** 앞뒤 자리 z(실제 길이) 의 휨 b(z) */
export function bOfZ(z: number): number {
  if (z >= 0) return 0.2;
  if (z <= -0.62) return 0;
  return (0.2 * (z + 0.62)) / 0.62;
}

/** P_b(f) + h·N_b(f) (R 단위). out[o], out[o + 1] */
export function neutral(c: Coef, f: number, h: number, out: Float64Array, o = 0): void {
  let x = 0;
  let y = 0;
  for (let i = 0; i < 7; i++) {
    const kf = c.k[i]! * f;
    x += c.a[i]! * Math.cos(kf);
    y += c.a[i]! * Math.sin(kf);
  }
  const th = f + c.b * Math.sin(2 * f);
  out[o] = x + h * Math.cos(th);
  out[o + 1] = y + h * Math.sin(th);
}

/** 세계(실제 길이): S·Rot(α)·M_b(f, h) */
export function worldXY(c: Coef, f: number, h: number, alpha: number, out: Float64Array, o = 0): void {
  neutral(c, f, h, out, o);
  const x = out[o]!;
  const y = out[o + 1]!;
  const ca = Math.cos(alpha) * S;
  const sa = Math.sin(alpha) * S;
  out[o] = ca * x - sa * y;
  out[o + 1] = sa * x + ca * y;
}

/** 캠·베어링 고리의 윤곽: f = 2πi/n 인 n 점, 실제 길이 (x, y) */
export function curvePts(n: number, h: number, c: Coef = C_TOOTH): Float64Array {
  const out = new Float64Array(n * 2);
  const t = new Float64Array(2);
  for (let i = 0; i < n; i++) {
    neutral(c, (TAU * i) / n, h, t, 0);
    out[2 * i] = t[0]! * S;
    out[2 * i + 1] = t[1]! * S;
  }
  return out;
}

// ───────────── 치수(R 단위, z 는 실제 길이) ─────────────
export const CUP = {
  h0: 0.03,
  h1: 0.15,
  hIn: -0.03,
  aRoot: 0.11,
  aTip: 0.035,
  zFront: 0.36,
  zToothBack: 0.02,
  /** 벽 바깥면의 여섯 단면 */
  zOut: [0.02, 0, -0.155, -0.31, -0.465, -0.62] as readonly number[],
  /** 벽 안쪽 면의 일곱 단면 */
  zIn: [0.36, 0.02, 0, -0.155, -0.31, -0.465, -0.62] as readonly number[],
  /** 단면 → 계수(COEFS 의 번호) */
  lvOut: [0, 0, 1, 2, 3, 4] as readonly number[],
  lvIn: [0, 0, 0, 1, 2, 3, 4] as readonly number[]
} as const;

export const CAM_H = -0.21085;
export const INNER_RACE_H = [-0.21085, -0.185846] as const; // 안쪽(캠 쪽), 바깥쪽
export const OUTER_RACE_H = [-0.055, -0.03] as const;
export const BALLS = 22;
export const BALL_R = 0.0654231;
export const BALL_H = -0.1204231;
export const BALL_SHIFT = (65 / 121) * 1.1;

/** 구슬 i 의 세계 (x, y) — 실제 길이 */
export function ballXY(i: number, alpha: number, out: Float64Array, o = 0): void {
  worldXY(C_TOOTH, (TAU * i) / BALLS - BALL_SHIFT * alpha, BALL_H, alpha, out, o);
}

/** 컵의 바깥 윤곽: 이마다 14점(옆면 4 + 끝 2 + 옆면 5 + 바닥 3), 모두 280점. (m, h) */
export function cupOutline(): { m: Float64Array; h: Float64Array } {
  const m = new Float64Array(ZF * 14);
  const h = new Float64Array(ZF * 14);
  const dH = CUP.h1 - CUP.h0;
  let n = 0;
  for (let j = 0; j < ZF; j++) {
    const mj = (TAU * j) / ZF;
    for (let i = 0; i < 4; i++) {
      const u = i / 4;
      m[n] = mj - CUP.aRoot + (CUP.aRoot - CUP.aTip) * u;
      h[n] = CUP.h0 + dH * u;
      n++;
    }
    m[n] = mj - CUP.aTip;
    h[n] = CUP.h1;
    n++;
    m[n] = mj;
    h[n] = CUP.h1;
    n++;
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      m[n] = mj + CUP.aTip + (CUP.aRoot - CUP.aTip) * u;
      h[n] = CUP.h1 - dH * u;
      n++;
    }
    for (let i = 1; i < 4; i++) {
      m[n] = mj + CUP.aRoot + (TAU / ZF - 2 * CUP.aRoot) * (i / 4);
      h[n] = CUP.h0;
      n++;
    }
  }
  return { m, h };
}

// ───────────── 고리의 이골 ─────────────
export const RING = { rt: 1.1581, rr: 1.2781, b0: 0.0969, k: 0.54, outer: 1.46, z0: 0, z1: 0.34 } as const;
/** 반지름 r 에서 이골의 반각 */
export const slotHalf = (r: number): number => RING.b0 - RING.k * (r - RING.rt);

/** 고리 이골 윤곽 352점(R 단위, 반시계). 호의 안쪽 점은 반지름 + 0.0001 */
export function ringOutline(): Float64Array {
  const out = new Float64Array(ZC * 16 * 2);
  const half = PI / ZC;
  const bR = slotHalf(RING.rr);
  let n = 0;
  const put = (r: number, a: number): void => {
    out[n++] = r * Math.cos(a);
    out[n++] = r * Math.sin(a);
  };
  for (let k = 0; k < ZC; k++) {
    const m = 2 * half * k;
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      put(RING.rt + (RING.rr - RING.rt) * u, m - RING.b0 + (RING.b0 - bR) * u);
    }
    for (let i = 1; i < 4; i++) put(RING.rr + 1e-4, m - bR + (2 * bR * i) / 4);
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      put(RING.rr - (RING.rr - RING.rt) * u, m + bR + (RING.b0 - bR) * u);
    }
    for (let i = 1; i < 4; i++) put(RING.rt + 1e-4, m + RING.b0 + (2 * half - 2 * RING.b0) * (i / 4));
  }
  return out;
}

// ───────────── 컵 메시의 꼭짓점 버퍼 ─────────────
export interface CupBuf {
  pos: Float32Array;
  col: Float32Array;
  index: Uint16Array;
  /** 삼각형마다 면의 종류: 0 앞면, 1 톱니 바깥면, 2 톱니 뒷면, 3 벽 바깥면, 4 벽 안쪽 면 */
  triKind: Uint8Array;
  nVert: number;
  nTri: number;
  nOutline: number;
  /** 윤곽 점 i 의 꼭대기(z 0.36) 꼭짓점 번호 */
  topVert(i: number): number;
  /** α·β 로 꼭짓점 자리만 다시 쓴다(새 배열을 만들지 않는다) */
  fill(alpha: number, beta: number): void;
}

export function makeCupBuf(blue: readonly [number, number, number], yellow: readonly [number, number, number]): CupBuf {
  const { m: om, h: oh } = cupOutline();
  const N = om.length;
  const isFlat = (i: number): boolean => Math.abs(oh[i]! - CUP.h0) < 1e-9 && Math.abs(oh[(i + 1) % N]! - CUP.h0) < 1e-9;
  const nonflat: number[] = [];
  for (let i = 0; i < N; i++) if (!isFlat(i)) nonflat.push(i);
  const nB = nonflat.length;
  const vF = 0;
  const vT = vF + N * 4;
  const vB = vT + N * 4;
  const vWo = vB + nB * 4;
  const vWi = vWo + CUP.zOut.length * N;
  const nVert = vWi + CUP.zIn.length * N;
  const nTri = N * 2 + N * 2 + nB * 2 + (CUP.zOut.length - 1) * N * 2 + (CUP.zIn.length - 1) * N * 2;
  const pos = new Float32Array(nVert * 3);
  const col = new Float32Array(nVert * 3);
  const index = new Uint16Array(nTri * 3);
  const triKind = new Uint8Array(nTri);

  // 색: 0번과 10번 톱니의 앞면·바깥면·뒷면만 노랑
  const setCol = (v0: number, n: number, c: readonly [number, number, number]): void => {
    for (let v = v0; v < v0 + n; v++) {
      col[v * 3] = c[0];
      col[v * 3 + 1] = c[1];
      col[v * 3 + 2] = c[2];
    }
  };
  const yellowSeg = (i: number): boolean => {
    const j = Math.floor(i / 14);
    return i % 14 < 10 && (j === 0 || j === ZF / 2);
  };
  setCol(0, nVert, blue);
  for (let i = 0; i < N; i++) {
    if (!yellowSeg(i)) continue;
    setCol(vF + i * 4, 4, yellow);
    setCol(vT + i * 4, 4, yellow);
  }
  nonflat.forEach((i, k) => {
    if (yellowSeg(i)) setCol(vB + k * 4, 4, yellow);
  });

  // 인덱스(한 번만)
  let ti = 0;
  const tri = (a: number, b: number, c: number, kind: number): void => {
    index[ti * 3] = a;
    index[ti * 3 + 1] = b;
    index[ti * 3 + 2] = c;
    triKind[ti] = kind;
    ti++;
  };
  for (let i = 0; i < N; i++) {
    const f = vF + i * 4;
    tri(f, f + 1, f + 2, 0);
    tri(f, f + 2, f + 3, 0);
  }
  for (let i = 0; i < N; i++) {
    const t = vT + i * 4;
    tri(t, t + 1, t + 2, 1);
    tri(t, t + 2, t + 3, 1);
  }
  for (let k = 0; k < nB; k++) {
    const b = vB + k * 4;
    tri(b, b + 2, b + 1, 2);
    tri(b, b + 3, b + 2, 2);
  }
  for (let s = 0; s < CUP.zOut.length - 1; s++) {
    for (let i = 0; i < N; i++) {
      const i2 = (i + 1) % N;
      const a = vWo + s * N + i;
      const b = vWo + (s + 1) * N + i;
      const c = vWo + s * N + i2;
      const d = vWo + (s + 1) * N + i2;
      tri(a, b, c, 3);
      tri(b, d, c, 3);
    }
  }
  for (let s = 0; s < CUP.zIn.length - 1; s++) {
    for (let i = 0; i < N; i++) {
      const i2 = (i + 1) % N;
      const a = vWi + s * N + i;
      const b = vWi + (s + 1) * N + i;
      const c = vWi + s * N + i2;
      const d = vWi + (s + 1) * N + i2;
      tri(a, c, b, 4);
      tri(b, c, d, 4);
    }
  }

  // 다섯 단면(휨)마다 P(f), N(f) 를 한 번씩만 구해 둔다
  const PN = new Float64Array(5 * N * 4);
  let ca = 1;
  let sa = 0;
  const X = (L: number, i: number, h: number): number => {
    const o = (L * N + i) * 4;
    return ca * (PN[o]! + h * PN[o + 2]!) - sa * (PN[o + 1]! + h * PN[o + 3]!);
  };
  const Y = (L: number, i: number, h: number): number => {
    const o = (L * N + i) * 4;
    return sa * (PN[o]! + h * PN[o + 2]!) + ca * (PN[o + 1]! + h * PN[o + 3]!);
  };
  const put = (v: number, x: number, y: number, z: number): void => {
    pos[v * 3] = x;
    pos[v * 3 + 1] = y;
    pos[v * 3 + 2] = z;
  };

  const fill = (alpha: number, beta: number): void => {
    ca = Math.cos(alpha) * S;
    sa = Math.sin(alpha) * S;
    const sh = beta - alpha;
    for (let L = 0; L < 5; L++) {
      const c = COEFS[L]!;
      for (let i = 0; i < N; i++) {
        const f = om[i]! + sh;
        let x = 0;
        let y = 0;
        for (let t = 0; t < 7; t++) {
          const kf = c.k[t]! * f;
          x += c.a[t]! * Math.cos(kf);
          y += c.a[t]! * Math.sin(kf);
        }
        const th = f + c.b * Math.sin(2 * f);
        const o = (L * N + i) * 4;
        PN[o] = x;
        PN[o + 1] = y;
        PN[o + 2] = Math.cos(th);
        PN[o + 3] = Math.sin(th);
      }
    }
    for (let i = 0; i < N; i++) {
      const i2 = (i + 1) % N;
      const ax = X(0, i, oh[i]!);
      const ay = Y(0, i, oh[i]!);
      const bx = X(0, i2, oh[i2]!);
      const by = Y(0, i2, oh[i2]!);
      const ix = X(0, i, CUP.hIn);
      const iy = Y(0, i, CUP.hIn);
      const jx = X(0, i2, CUP.hIn);
      const jy = Y(0, i2, CUP.hIn);
      const f = vF + i * 4;
      put(f, ax, ay, CUP.zFront);
      put(f + 1, bx, by, CUP.zFront);
      put(f + 2, jx, jy, CUP.zFront);
      put(f + 3, ix, iy, CUP.zFront);
      const t = vT + i * 4;
      put(t, ax, ay, CUP.zToothBack);
      put(t + 1, bx, by, CUP.zToothBack);
      put(t + 2, bx, by, CUP.zFront);
      put(t + 3, ax, ay, CUP.zFront);
    }
    for (let k = 0; k < nB; k++) {
      const i = nonflat[k]!;
      const i2 = (i + 1) % N;
      const b = vB + k * 4;
      put(b, X(0, i, oh[i]!), Y(0, i, oh[i]!), CUP.zToothBack);
      put(b + 1, X(0, i2, oh[i2]!), Y(0, i2, oh[i2]!), CUP.zToothBack);
      put(b + 2, X(0, i2, CUP.h0), Y(0, i2, CUP.h0), CUP.zToothBack);
      put(b + 3, X(0, i, CUP.h0), Y(0, i, CUP.h0), CUP.zToothBack);
    }
    for (let s = 0; s < CUP.zOut.length; s++) {
      const L = CUP.lvOut[s]!;
      const z = CUP.zOut[s]!;
      for (let i = 0; i < N; i++) put(vWo + s * N + i, X(L, i, CUP.h0), Y(L, i, CUP.h0), z);
    }
    for (let s = 0; s < CUP.zIn.length; s++) {
      const L = CUP.lvIn[s]!;
      const z = CUP.zIn[s]!;
      for (let i = 0; i < N; i++) put(vWi + s * N + i, X(L, i, CUP.hIn), Y(L, i, CUP.hIn), z);
    }
  };
  fill(0, 0);
  return { pos, col, index, triKind, nVert, nTri, nOutline: N, topVert: (i: number): number => vF + i * 4, fill };
}
