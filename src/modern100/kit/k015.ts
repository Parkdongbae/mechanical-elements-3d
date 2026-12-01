// 015 줄자 — 시각만의 식과 띠(자·태엽)의 꼭짓점 계산. three 를 쓰지 않는 순수 자료. 설계표 docs/modern100-sheets/015.md.
// 자는 끝 고리(s = 0)에서 받침면·입구·곧은 구간·롤까지 끊기지 않은 띠 한 장이다. 롤 중심 C, 받침면의 왼쪽 끝 G.
// 모든 버퍼는 한 번 만들고 fill 로 값만 고쳐 쓴다(새 객체를 만들지 않는다).

export const T = 11;
export const TWO_PI = Math.PI * 2;
export const X0 = -0.456;
export const X1 = 2.05;
export const DX = X1 - X0;

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** 시작과 끝의 빠르기가 0 인 0 → 1 */
export const S = (u: number): number => {
  const v = clamp01(u);
  return v * v * (3 - 2 * v);
};
export const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** 끝 고리 안쪽 면(= 자의 끝, 눈금 0)의 x */
export function xhAt(c: number): number {
  if (c < 0.6) return X0;
  if (c < 3.8) return X0 + DX * S((c - 0.6) / 3.2);
  if (c < 7.1) return X1;
  if (c < 9.4) return X1 - DX * S((c - 7.1) / 2.3);
  return X0;
}

/** 잠금 값 0(풀림) ~ 1(잠김) */
export const lockK = (c: number): number => S((c - 4.1) / 0.5) - S((c - 7.0) / 0.4);

/** 3단계 시범: 고리 두께만큼의 어긋남 w (처음과 끝은 th, 2.5 ~ 8 은 0) */
export const TH = 0.12;
export const demoW = (c: number): number => TH * (1 - S((c - 1) / 1.5) + S((c - 8) / 1.5));

// ───────────── 자의 길 ─────────────
export const CX = -1.44;
export const CY = 0.92;
export const GX = -0.98;
export const GY = 0.456;
export const DD = Math.hypot(GX - CX, GY - CY);
export const GAMMA = Math.atan2(GY - CY, GX - CX);
export const L = 11.523030009;
export const PITCH = 0.03;
export const R0 = 0.36;
export const HALF = 0.006;
export const W0 = 0.18;
export const ALPHA0 = 26.668114763;

export const rOf = (th: number): number => R0 + (PITCH * th) / TWO_PI;
export const ellOf = (th: number): number => R0 * th + (PITCH * th * th) / (2 * TWO_PI);
export const thetaOfEll = (l: number): number => (TWO_PI / PITCH) * (-R0 + Math.sqrt(R0 * R0 + (PITCH / Math.PI) * l));
/** 자가 롤을 떠나는 각 */
export const psiOf = (R: number): number => GAMMA - Math.acos(R / DD);

export interface TapeState {
  xh: number;
  /** 고리에서 G 까지의 길이 */
  a: number;
  /** G 에서 롤의 접점까지 */
  q: number;
  /** 롤에 감긴 각(안쪽 끝부터) */
  theta: number;
  /** 롤의 바깥 겹 반지름 */
  R: number;
  psi: number;
  /** 바퀴의 회전각 */
  alpha: number;
}
export const newTape = (): TapeState => ({ xh: X0, a: 0, q: 0, theta: 0, R: 0, psi: 0, alpha: 0 });

/** xh 로 θ 를 구한다(5 번 뉴턴) */
export function solveTape(xh: number, out: TapeState): TapeState {
  const a = xh - GX;
  let th = 8 * Math.PI;
  let R = 0;
  let q = 0;
  for (let k = 0; k < 5; k++) {
    R = rOf(th);
    q = Math.sqrt(DD * DD - R * R);
    const F = a + q + ellOf(th) - L;
    th -= F / (R - (R * (PITCH / TWO_PI)) / q);
  }
  R = rOf(th);
  q = Math.sqrt(DD * DD - R * R);
  out.xh = xh;
  out.a = a;
  out.q = q;
  out.theta = th;
  out.R = R;
  out.psi = psiOf(R);
  out.alpha = out.psi - th + ALPHA0;
  return out;
}

/** 받침면 위 활 모양: 0(납작) ~ 1(휜) */
export const archH = (x: number): number => S((x + 0.44) / 0.39);
export const widthAt = (h: number): number => W0 - 0.0093 * h * h;

/** 재료 위치 s 의 중심점과 위쪽 법선: out = [x, y, nx, ny] */
export function tapePoint(s: number, st: TapeState, out: Float64Array): void {
  const a = st.a;
  if (s <= a) {
    out[0] = st.xh - s;
    out[1] = GY;
    out[2] = 0;
    out[3] = 1;
    return;
  }
  const q = st.q;
  const R = st.R;
  const psi = st.psi;
  if (s <= a + q) {
    const tx = CX + R * Math.cos(psi);
    const ty = CY + R * Math.sin(psi);
    const f = (s - a) / q;
    out[0] = GX + (tx - GX) * f;
    out[1] = GY + (ty - GY) * f;
    const dx = (tx - GX) / q;
    const dy = (ty - GY) / q;
    out[2] = dy;
    out[3] = -dx;
    return;
  }
  const l = Math.max(0, ellOf(st.theta) - (s - a - q));
  const thp = thetaOfEll(l);
  const ang = psi - (st.theta - thp);
  const r = rOf(thp);
  const c = Math.cos(ang);
  const sn = Math.sin(ang);
  out[0] = CX + r * c;
  out[1] = CY + r * sn;
  out[2] = -c;
  out[3] = -sn;
}

/** 입구 밖(구간 1)의 자 윗면 높이: x 에서 가운데로부터 z 만큼 옆 */
export function tapeTopY(x: number, z: number): number {
  const h = archH(x);
  const eta = z / widthAt(h);
  return GY + HALF + 0.05 * h * eta * eta;
}

// ───────────── 자 띠 버퍼 ─────────────
export const NS = 640;
export const NI = NS + 1;
export const NJ = 7;
const ETA = [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1];
const TOP0 = 0;
const BOT0 = NI * NJ;
const SP0 = 2 * NI * NJ;
const SM0 = SP0 + NI * 2;
const CAP0 = SM0 + NI * 2;
export const TAPE_VERTS = CAP0 + 28;

export interface Buf {
  pos: Float32Array;
  nor: Float32Array;
  uv: Float32Array;
  index: Uint16Array;
}

export interface TapeBuf extends Buf {
  /** 현재 자세로 위치·법선을 고쳐 쓴다 */
  fill(st: TapeState): void;
}

/** 격자 점(열 i, 행 j)의 법선 = sign·(∂i × ∂j) 를 중앙 차분으로 */
function gridNormals(P: Float64Array, ni: number, nj: number, sign: number, nor: Float32Array, base: number): void {
  for (let i = 0; i < ni; i++) {
    const i0 = i > 0 ? i - 1 : 0;
    const i1 = i < ni - 1 ? i + 1 : ni - 1;
    for (let j = 0; j < nj; j++) {
      const j0 = j > 0 ? j - 1 : 0;
      const j1 = j < nj - 1 ? j + 1 : nj - 1;
      const p1 = (i1 * nj + j) * 3;
      const p0 = (i0 * nj + j) * 3;
      const q1 = (i * nj + j1) * 3;
      const q0 = (i * nj + j0) * 3;
      const ax = P[p1]! - P[p0]!;
      const ay = P[p1 + 1]! - P[p0 + 1]!;
      const az = P[p1 + 2]! - P[p0 + 2]!;
      const bx = P[q1]! - P[q0]!;
      const by = P[q1 + 1]! - P[q0 + 1]!;
      const bz = P[q1 + 2]! - P[q0 + 2]!;
      let nx = ay * bz - az * by;
      let ny = az * bx - ax * bz;
      let nz = ax * by - ay * bx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx = (sign * nx) / len;
      ny = (sign * ny) / len;
      nz = (sign * nz) / len;
      const o = (base + i * nj + j) * 3;
      nor[o] = nx;
      nor[o + 1] = ny;
      nor[o + 2] = nz;
    }
  }
}

function copyPts(P: Float64Array, idx: number, pos: Float32Array, vi: number): void {
  const o = vi * 3;
  pos[o] = P[idx]!;
  pos[o + 1] = P[idx + 1]!;
  pos[o + 2] = P[idx + 2]!;
}

export function makeTapeBuf(): TapeBuf {
  const pos = new Float32Array(TAPE_VERTS * 3);
  const nor = new Float32Array(TAPE_VERTS * 3);
  const uv = new Float32Array(TAPE_VERTS * 2);
  // uv 는 고정: 윗면은 u = s, v = (η + 1)/2. 나머지(밑면·옆면·끝)는 눈금이 없는 바탕 자리
  for (let v = 0; v < TAPE_VERTS; v++) {
    uv[v * 2] = 0.05;
    uv[v * 2 + 1] = 0.5;
  }
  for (let i = 0; i < NI; i++) {
    for (let j = 0; j < NJ; j++) {
      const o = (TOP0 + i * NJ + j) * 2;
      uv[o] = (i * L) / NS;
      uv[o + 1] = (ETA[j]! + 1) / 2;
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < NS; i++) {
    for (let j = 0; j < NJ - 1; j++) {
      const ta = TOP0 + i * NJ + j;
      const tb = TOP0 + (i + 1) * NJ + j;
      idx.push(ta, tb, tb + 1, ta, tb + 1, ta + 1);
      const ba = BOT0 + i * NJ + j;
      const bb = BOT0 + (i + 1) * NJ + j;
      idx.push(ba, bb + 1, bb, ba, ba + 1, bb + 1);
    }
    const pa = SP0 + i * 2;
    const pb = SP0 + (i + 1) * 2;
    idx.push(pa, pb + 1, pb, pa, pa + 1, pb + 1);
    const ma = SM0 + i * 2;
    const mb = SM0 + (i + 1) * 2;
    idx.push(ma, mb, mb + 1, ma, mb + 1, ma + 1);
  }
  for (let j = 0; j < NJ - 1; j++) {
    // 앞 끝(s = 0): 바깥이 −접선
    const A = CAP0 + j;
    const B = CAP0 + j + 1;
    const C = CAP0 + 7 + j + 1;
    const D = CAP0 + 7 + j;
    idx.push(A, B, C, A, C, D);
    // 뒤 끝(s = L)
    const A2 = CAP0 + 14 + j;
    const B2 = CAP0 + 14 + j + 1;
    const C2 = CAP0 + 21 + j + 1;
    const D2 = CAP0 + 21 + j;
    idx.push(A2, C2, B2, A2, D2, C2);
  }
  const index = new Uint16Array(idx);

  const Tp = new Float64Array(NI * NJ * 3);
  const Bp = new Float64Array(NI * NJ * 3);
  const Sp = new Float64Array(NI * 2 * 3);
  const Sm = new Float64Array(NI * 2 * 3);
  const tmp = new Float64Array(4);

  const fill = (st: TapeState): void => {
    for (let i = 0; i < NI; i++) {
      const s = (i * L) / NS;
      tapePoint(s, st, tmp);
      const x = tmp[0]!;
      const y = tmp[1]!;
      const nx = tmp[2]!;
      const ny = tmp[3]!;
      const h = s <= st.a ? archH(x) : 0;
      const W = widthAt(h);
      for (let j = 0; j < NJ; j++) {
        const eta = ETA[j]!;
        const zz = W * eta;
        const bulge = 0.05 * h * eta * eta;
        const o = (i * NJ + j) * 3;
        const tp = HALF + bulge;
        const bp = -HALF + bulge;
        Tp[o] = x + nx * tp;
        Tp[o + 1] = y + ny * tp;
        Tp[o + 2] = zz;
        Bp[o] = x + nx * bp;
        Bp[o + 1] = y + ny * bp;
        Bp[o + 2] = zz;
      }
      for (let k = 0; k < 3; k++) {
        Sp[(i * 2) * 3 + k] = Bp[(i * NJ + 6) * 3 + k]!;
        Sp[(i * 2 + 1) * 3 + k] = Tp[(i * NJ + 6) * 3 + k]!;
        Sm[(i * 2) * 3 + k] = Bp[(i * NJ) * 3 + k]!;
        Sm[(i * 2 + 1) * 3 + k] = Tp[(i * NJ) * 3 + k]!;
      }
    }
    for (let i = 0; i < NI; i++) {
      for (let j = 0; j < NJ; j++) {
        copyPts(Tp, (i * NJ + j) * 3, pos, TOP0 + i * NJ + j);
        copyPts(Bp, (i * NJ + j) * 3, pos, BOT0 + i * NJ + j);
      }
      for (let k = 0; k < 2; k++) {
        copyPts(Sp, (i * 2 + k) * 3, pos, SP0 + i * 2 + k);
        copyPts(Sm, (i * 2 + k) * 3, pos, SM0 + i * 2 + k);
      }
    }
    gridNormals(Tp, NI, NJ, 1, nor, TOP0);
    gridNormals(Bp, NI, NJ, -1, nor, BOT0);
    gridNormals(Sp, NI, 2, -1, nor, SP0);
    gridNormals(Sm, NI, 2, 1, nor, SM0);
    // 끝 막음: 앞 끝(i = 0)과 뒤 끝(i = NS)
    for (let e = 0; e < 2; e++) {
      const i = e === 0 ? 0 : NS;
      const i2 = e === 0 ? 1 : NS - 1;
      const m = (i * NJ + 3) * 3;
      const m2 = (i2 * NJ + 3) * 3;
      let tx = Tp[m]! - Tp[m2]!;
      let ty = Tp[m + 1]! - Tp[m2 + 1]!;
      let tz = Tp[m + 2]! - Tp[m2 + 2]!;
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl;
      ty /= tl;
      tz /= tl;
      // (i − i2) 는 두 끝 모두 띠 바깥을 향한다(앞 끝은 s 가 줄어드는 쪽, 뒤 끝은 느는 쪽)
      for (let j = 0; j < NJ; j++) {
        const vt = CAP0 + e * 14 + j;
        const vb = CAP0 + e * 14 + 7 + j;
        copyPts(Tp, (i * NJ + j) * 3, pos, vt);
        copyPts(Bp, (i * NJ + j) * 3, pos, vb);
        for (const v of [vt, vb]) {
          nor[v * 3] = tx;
          nor[v * 3 + 1] = ty;
          nor[v * 3 + 2] = tz;
        }
      }
    }
  };
  return { pos, nor, uv, index, fill };
}

// ───────────── 태엽 ─────────────
export const SPN = 360;
export const SPI = SPN + 1;
export const SPRING_LM = 4.901261531;
export const SP_Z0 = 0.04;
export const SP_Z1 = 0.22;
export const SP_HALF = 0.006;
const SOUT0 = 0;
const SIN0 = SPI * 2;
const SFR0 = SPI * 4;
const SBK0 = SPI * 6;
const SCAP0 = SPI * 8;
export const SPRING_VERTS = SCAP0 + 8;

export interface SpringShape {
  phi: number;
  E: number;
  p: number;
}
export const newSpring = (): SpringShape => ({ phi: 0, E: 0, p: 0 });

export function springShape(alpha: number, out: SpringShape): SpringShape {
  const phi = 6 * Math.PI + alpha;
  const E = 0.263 - (0.018 * phi) / TWO_PI;
  const m = (SPRING_LM / phi - 0.07 - (0.018 * phi) / (4 * Math.PI)) / E;
  out.phi = phi;
  out.E = E;
  out.p = 1 / m - 1;
  return out;
}

/** 태엽 중심선의 점(u 0 ~ 1): out = [x, y] (원점 C) */
export function springPoint(u: number, sh: SpringShape, out: Float64Array): void {
  const r = 0.07 + (0.018 * sh.phi * u) / TWO_PI + sh.E * Math.pow(u, sh.p);
  const ang = Math.PI / 2 + sh.phi * u;
  out[0] = r * Math.cos(ang);
  out[1] = r * Math.sin(ang);
}

export interface SpringBuf extends Buf {
  fill(sh: SpringShape): void;
}

export function makeSpringBuf(): SpringBuf {
  const pos = new Float32Array(SPRING_VERTS * 3);
  const nor = new Float32Array(SPRING_VERTS * 3);
  const uv = new Float32Array(SPRING_VERTS * 2);
  const idx: number[] = [];
  for (let i = 0; i < SPN; i++) {
    const quad = (base: number, flip: boolean): void => {
      const a = base + i * 2;
      const b = base + (i + 1) * 2;
      if (!flip) idx.push(a, b, b + 1, a, b + 1, a + 1);
      else idx.push(a, b + 1, b, a, a + 1, b + 1);
    };
    quad(SOUT0, false);
    quad(SIN0, true);
    quad(SFR0, true);
    quad(SBK0, false);
  }
  idx.push(SCAP0, SCAP0 + 1, SCAP0 + 2, SCAP0, SCAP0 + 2, SCAP0 + 3);
  idx.push(SCAP0 + 4, SCAP0 + 6, SCAP0 + 5, SCAP0 + 4, SCAP0 + 7, SCAP0 + 6);
  const index = new Uint16Array(idx);
  const cx = new Float64Array(SPI);
  const cy = new Float64Array(SPI);
  const tmp = new Float64Array(2);

  const fill = (sh: SpringShape): void => {
    for (let i = 0; i < SPI; i++) {
      springPoint(i / SPN, sh, tmp);
      cx[i] = tmp[0]!;
      cy[i] = tmp[1]!;
    }
    const set = (v: number, x: number, y: number, z: number, nx: number, ny: number, nz: number): void => {
      pos[v * 3] = x;
      pos[v * 3 + 1] = y;
      pos[v * 3 + 2] = z;
      nor[v * 3] = nx;
      nor[v * 3 + 1] = ny;
      nor[v * 3 + 2] = nz;
    };
    let t0x = 0;
    let t0y = 0;
    let t1x = 0;
    let t1y = 0;
    for (let i = 0; i < SPI; i++) {
      const i0 = i > 0 ? i - 1 : 0;
      const i1 = i < SPN ? i + 1 : SPN;
      let tx = cx[i1]! - cx[i0]!;
      let ty = cy[i1]! - cy[i0]!;
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      if (i === 0) {
        t0x = tx;
        t0y = ty;
      }
      if (i === SPN) {
        t1x = tx;
        t1y = ty;
      }
      const nx = ty;
      const ny = -tx;
      const xo = cx[i]! + nx * SP_HALF;
      const yo = cy[i]! + ny * SP_HALF;
      const xi = cx[i]! - nx * SP_HALF;
      const yi = cy[i]! - ny * SP_HALF;
      set(SOUT0 + i * 2, xo, yo, SP_Z0, nx, ny, 0);
      set(SOUT0 + i * 2 + 1, xo, yo, SP_Z1, nx, ny, 0);
      set(SIN0 + i * 2, xi, yi, SP_Z0, -nx, -ny, 0);
      set(SIN0 + i * 2 + 1, xi, yi, SP_Z1, -nx, -ny, 0);
      set(SFR0 + i * 2, xi, yi, SP_Z1, 0, 0, 1);
      set(SFR0 + i * 2 + 1, xo, yo, SP_Z1, 0, 0, 1);
      set(SBK0 + i * 2, xi, yi, SP_Z0, 0, 0, -1);
      set(SBK0 + i * 2 + 1, xo, yo, SP_Z0, 0, 0, -1);
    }
    for (let e = 0; e < 2; e++) {
      const i = e === 0 ? 0 : SPN;
      // 바깥 방향: 앞 끝은 −접선, 뒤 끝은 +접선
      const tx = e === 0 ? -t0x : t1x;
      const ty = e === 0 ? -t0y : t1y;
      // 단면: 안쪽-뒤, 바깥-뒤, 바깥-앞, 안쪽-앞
      const NX = e === 0 ? t0y : t1y;
      const NY = e === 0 ? -t0x : -t1x;
      const xo = cx[i]! + NX * SP_HALF;
      const yo = cy[i]! + NY * SP_HALF;
      const xi = cx[i]! - NX * SP_HALF;
      const yi = cy[i]! - NY * SP_HALF;
      const b = SCAP0 + e * 4;
      set(b, xi, yi, SP_Z0, tx, ty, 0);
      set(b + 1, xo, yo, SP_Z0, tx, ty, 0);
      set(b + 2, xo, yo, SP_Z1, tx, ty, 0);
      set(b + 3, xi, yi, SP_Z1, tx, ty, 0);
    }
  };
  return { pos, nor, uv, index, fill };
}
