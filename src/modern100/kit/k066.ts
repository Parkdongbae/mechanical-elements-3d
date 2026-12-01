// 066 3D 프린터 — 시각만의 닫힌 식(T = 15 초). 설계표 docs/modern100-sheets/066.md.
// 좌표: x = 좌우, z = 앞뒤, y = 높이. 노즐 중심은 (nx, nz), 끝의 높이는 언제나 YN. 바닥판 윗면은 BED0 − drop.
// 이 파일은 three 를 쓰지 않는 순수한 식이라 node 로 바로 검산할 수 있다.

export const T = 15;
/** 노즐 끝의 높이(고정) */
export const YN = 1.2;
/** 처음 바닥판 윗면의 높이 */
export const BED0 = 1.13;
/** 층 높이 */
export const HL = 0.07;
/** 줄 폭 */
export const W = 0.13;
/** 네모 한 변과 반 변 */
export const SQ = 0.4;
export const A = SQ / 2;
/** 네모 한 길의 길이 */
export const SQ_LEN = 8 * A;
/** 네모 중심의 x(왼쪽은 −, 오른쪽은 +) */
export const CX = 0.42;
/** 네모의 시작점(안쪽 변의 가운데) x */
export const XS = CX - A;
/** 주차 자리 */
export const PARK_X = -0.8;
export const PARK_Z = -0.4;
/** 줄 한 칸의 길이와 한 네모의 칸 수 */
export const CELL = 0.02;
export const NCELL = 80;
/** 줄 단면 E, 실 반지름 RF, 톱니 롤러가 실에 닿는 반지름 RG */
export const E = (W - HL) * HL + (Math.PI * HL * HL) / 4;
export const RF = Math.sqrt((2 * E) / Math.PI);
export const RG = 4.8 / (10 * Math.PI);
/** 되감는 길이 */
export const RR = 0.08;
/** 높이 나사의 피치 */
export const PITCH = 0.14;
/** 벨트 풀리의 피치 반지름 */
export const PULLEY_R = 0.076;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mod = (a: number, m: number): number => ((a % m) + m) % m;
/** 완만한 S(u) = u²(3−2u), 0~1 로 자른다 */
export const Sm = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
/** IQ(u): u ≤ 0 이면 0, 0~1 이면 u⁴(2.5−3u+u²), u ≥ 1 이면 u−0.5 */
export const IQ = (u: number): number => (u <= 0 ? 0 : u >= 1 ? u - 0.5 : u * u * u * u * (2.5 - 3 * u + u * u));
/** 줄을 그리는 비율 p(x) (한 네모가 1.36 초) */
export const pFn = (x: number): number => clamp01((0.15 * (IQ(x / 0.15) - IQ((x - 1.21) / 0.15))) / 1.21);

/** 한 네모 중심에서 본 왼쪽 로컬 (x, z). p = 0~1 */
export function squareLocal(p: number, out: number[]): number[] {
  const s = Math.max(0, Math.min(SQ_LEN, SQ_LEN * p));
  const a = A;
  if (s <= a) {
    out[0] = a;
    out[1] = -s;
  } else if (s <= 3 * a) {
    out[0] = a - (s - a);
    out[1] = -a;
  } else if (s <= 5 * a) {
    out[0] = -a;
    out[1] = -a + (s - 3 * a);
  } else if (s <= 7 * a) {
    out[0] = -a + (s - 5 * a);
    out[1] = a;
  } else {
    out[0] = a;
    out[1] = a - (s - 7 * a);
  }
  return out;
}

/** 세계 (x, z) — side 0 = 왼쪽 네모(x = −CX + 로컬 x), 1 = 오른쪽(x = CX − 로컬 x, z 는 그대로) */
export function squareWorld(side: number, p: number, out: number[]): number[] {
  squareLocal(p, out);
  out[0] = side === 0 ? -CX + out[0]! : CX - out[0]!;
  return out;
}

// 장면 번호(notes 의 「지금」)
export const PH_READY = 0;
export const PH_TO_START = 1;
export const PH_LEFT = 2;
export const PH_RETRACT = 3;
export const PH_TRAVEL = 4;
export const PH_PUSH = 5;
export const PH_RIGHT = 6;
export const PH_LOWER = 7;
export const PH_DONE = 9;
export const PH_PARK = 10;
export const PH_SHOW = 11;
export const PH_REMOVE = 12;
export const PH_RAISE = 13;

export interface St {
  c: number;
  /** 지금 층 0~2 */
  k: number;
  /** 층 안의 시각 */
  x: number;
  nx: number;
  nz: number;
  /** 지금까지 나온 줄의 길이, 되감은 실의 길이, 실제로 밀어 넣은 길이 */
  pl: number;
  rr: number;
  feed: number;
  /** 바닥판이 내려간 거리 */
  drop: number;
  /** 지금 층의 왼쪽·오른쪽 네모에서 그려진 비율 */
  pL: number;
  pR: number;
  /** 완성품의 크기 */
  scale: number;
  /** 줄을 짜는 중인가(노즐 끝에 녹은 방울) */
  printing: boolean;
  /** 바닥판이 내려가는 중인가(화살표) */
  lowering: boolean;
  ph: number;
}

export function newState(): St {
  return { c: 0, k: 0, x: 0, nx: PARK_X, nz: PARK_Z, pl: 0, rr: RR, feed: -RR, drop: 0, pL: 0, pR: 0, scale: 1, printing: false, lowering: false, ph: 0 };
}

const tmp = [0, 0];

export function state(t: number, o: St): St {
  const c = mod(t, T);
  o.c = c;
  let k = 0;
  let x = 0;
  let nx = -XS;
  let nz = 0;
  let rr = 0;
  let pL = 0;
  let pR = 0;
  let ph = PH_READY;
  let lowering = false;
  if (c < 0.5) {
    const e = Sm((c - 0.02) / 0.36);
    nx = PARK_X + (-XS - PARK_X) * e;
    nz = PARK_Z - PARK_Z * e;
    rr = RR * (1 - Sm((c - 0.4) / 0.08));
    ph = c < 0.02 ? PH_READY : PH_TO_START;
  } else {
    const y0 = c - 0.5;
    k = Math.min(2, Math.floor(y0 / 3.64));
    x = y0 - 3.64 * k;
    pL = pFn(x);
    pR = pFn(x - 1.72);
    if (x < 1.36) {
      squareWorld(0, pL, tmp);
      nx = tmp[0]!;
      nz = tmp[1]!;
      ph = PH_LEFT;
    } else if (x < 1.44) {
      nx = -XS;
      rr = RR * Sm((x - 1.36) / 0.08);
      ph = PH_RETRACT;
    } else if (x < 1.64) {
      nx = -XS + 2 * XS * Sm((x - 1.44) / 0.2);
      rr = RR;
      ph = PH_TRAVEL;
    } else if (x < 1.72) {
      nx = XS;
      rr = RR * (1 - Sm((x - 1.64) / 0.08));
      ph = PH_PUSH;
    } else if (x < 3.08) {
      squareWorld(1, pR, tmp);
      nx = tmp[0]!;
      nz = tmp[1]!;
      ph = PH_RIGHT;
    } else if (x < 3.16) {
      nx = XS;
      rr = RR * Sm((x - 3.08) / 0.08);
      ph = PH_RETRACT;
    } else if (k < 2) {
      if (x < 3.36) {
        nx = XS;
        rr = RR;
        ph = PH_LOWER;
        lowering = true;
      } else if (x < 3.56) {
        nx = XS - 2 * XS * Sm((x - 3.36) / 0.2);
        rr = RR;
        ph = PH_TRAVEL;
      } else {
        nx = -XS;
        rr = RR * (1 - Sm((x - 3.56) / 0.08));
        ph = PH_PUSH;
      }
    } else {
      nx = XS;
      rr = RR;
      if (c < 11.1) ph = PH_DONE;
      else if (c < 11.65) {
        ph = PH_LOWER;
        lowering = true;
      } else if (c < 11.7) ph = PH_DONE;
      else if (c < 12.2) ph = PH_PARK;
      else if (c < 12.9) ph = PH_SHOW;
      else if (c < 13.6) ph = PH_REMOVE;
      else if (c < 14.6) ph = PH_RAISE;
      else ph = PH_READY;
      if (c >= 11.7) {
        const e = Sm((c - 11.7) / 0.5);
        nx = XS + (PARK_X - XS) * e;
        nz = PARK_Z * e;
      }
    }
  }
  const pl = c < 0.5 ? 0 : 3.2 * k + 1.6 * (pL + pR);
  let drop = 0;
  if (c >= 0.5) {
    if (k < 2) drop = 0.07 * k + 0.07 * Sm((x - 3.16) / 0.2);
    else drop = (0.14 + 0.4 * Sm((c - 11.1) / 0.55)) * (1 - Sm((c - 13.6) / 1.0));
  }
  o.k = k;
  o.x = x;
  o.nx = nx;
  o.nz = nz;
  o.pl = pl;
  o.rr = rr;
  o.feed = 0.5 * pl - rr;
  o.drop = drop;
  o.pL = pL;
  o.pR = pR;
  o.scale = c >= 12.9 ? 1 - Sm((c - 12.9) / 0.6) : 1;
  o.printing = c >= 0.5 && ((pL > 1e-6 && pL < 1 - 1e-9) || (pR > 1e-6 && pR < 1 - 1e-9));
  o.lowering = lowering;
  o.ph = ph;
  return o;
}

/** 층 j 의 줄 칸 수(side 0 왼쪽 / 1 오른쪽). 앞의 층은 80칸 모두, 지금 층은 p 에 맞는 칸만 */
export function cells(o: St, j: number, side: number): number {
  if (j < o.k) return NCELL;
  if (j > o.k) return 0;
  const p = side === 0 ? o.pL : o.pR;
  return Math.max(0, Math.min(NCELL, Math.floor(NCELL * p + 1e-9)));
}

// ───────────── 벨트 길 ─────────────
/** 닫힌 벨트 길의 길이: 두 풀리 중심 거리 D = a1 − a0, 반지름 r */
export function loopLen(a0: number, a1: number, r: number): number {
  return 2 * (a1 - a0) + 2 * Math.PI * r;
}

/**
 * 벨트 길 위의 점. u = 0 은 아래쪽 가닥의 왼쪽 끝이고, 아래쪽 가닥은 +q 로 간다(q = 풀리 중심을 잇는 좌표).
 * out = [q, y, 바깥 법선의 q 성분, 바깥 법선의 y 성분]
 */
export function loopAt(u0: number, a0: number, a1: number, yc: number, r: number, out: number[]): number[] {
  const D = a1 - a0;
  const arc = Math.PI * r;
  const L = 2 * D + 2 * arc;
  const u = mod(u0, L);
  if (u < D) {
    out[0] = a0 + u;
    out[1] = yc - r;
    out[2] = 0;
    out[3] = -1;
  } else if (u < D + arc) {
    const th = (u - D) / r;
    out[0] = a1 + r * Math.sin(th);
    out[1] = yc - r * Math.cos(th);
    out[2] = Math.sin(th);
    out[3] = -Math.cos(th);
  } else if (u < 2 * D + arc) {
    out[0] = a1 - (u - D - arc);
    out[1] = yc + r;
    out[2] = 0;
    out[3] = 1;
  } else {
    const th = (u - 2 * D - arc) / r;
    out[0] = a0 - r * Math.sin(th);
    out[1] = yc + r * Math.cos(th);
    out[2] = -Math.sin(th);
    out[3] = Math.cos(th);
  }
  return out;
}

// ───────────── 실·점·공기 ─────────────
/** 실 표시 고리 j(0~6)의 높이 */
export const markY = (feed: number, j: number): number => 2.8 - mod(feed, 0.2) - 0.2 * j;
/** 녹은 플라스틱의 점 j(0~4)의 높이(1.585 − m) */
export const meltY = (feed: number, j: number): number => 1.585 - mod(feed + 0.06 * j, 0.3);
/** 공기 점의 x: 줄 하나에 6개, 0.47 → −0.37, 빠르기 0.28/초 */
export const airX = (t: number, j: number): number => 0.47 - mod(0.28 * t + 0.14 * j, 0.84);
/** 양 끝에서 작아지는 비율(0~1). d = 길 위의 위치, L = 길이, f = 줄어드는 길이 */
export const edgeFade = (d: number, L: number, f: number): number => Math.max(0, Math.min(1, d / f, (L - d) / f));
