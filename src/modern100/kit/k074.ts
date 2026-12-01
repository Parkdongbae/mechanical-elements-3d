// 074 플라스틱 사출기 — 움직임의 식과 부피·홈 표(three 를 쓰지 않는다). T = 14초, 모든 값은 시각 t 만의 닫힌 식.
// 좌표는 machine 그룹(scale .78)의 로컬. 나사의 앞 끝 x 는 xt = −.34 − r, 나사가 뒤로 물러난 거리 r.
// 설계표 docs/modern100-sheets/074.md 의 「구동」「부피」「나사」 절을 그대로 옮겼다.

export const T = 14;
export const PI = Math.PI;
export const TAU = PI * 2;

export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
export const mod = (x: number, n: number): number => ((x % n) + n) % n;
export const lerp = (a: number, b: number, f: number): number => a + (b - a) * f;

/** 0~1 에서 0 → 1 로 가는 부드러운 곡선(양 끝 기울기 0). 0 이하는 0, 1 이상은 1 */
export function Q(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return u * u * u * (10 - 15 * u + 6 * u * u);
}
/** Q 의 적분. 0 이하 0, 0~1 에서 u⁴(2.5−3u+u²), 1 이상 u−.5 */
export function IQ(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return u - 0.5;
  return u * u * u * u * (2.5 - 3 * u + u * u);
}

// ───────────── 통과 틀의 모양과 부피 ─────────────
export const RB = 0.2;
export const A = PI * RB * RB;
export const X_G0 = 0.1; // 틀 길 시작(노즐 끝)
export const X_G1 = 0.36; // 틀 길 끝 = 그릇 바닥 시작
export const X_B1 = 0.405; // 바닥 끝 = 벽 시작
export const X_W1 = 0.58; // 벽 끝(입구)

/** 틀 길의 반지름 .022 → .035 직선 */
export const gateR = (x: number): number => 0.022 + (0.013 * (x - X_G0)) / (X_G1 - X_G0);
/** 그릇의 바깥 반지름 ro(x) (고정 쪽 틀 속 벽) */
export const roOf = (x: number): number => 0.37 + (0.03 * (x - X_G1)) / 0.22;
/** 그릇의 안쪽 반지름 ri(x) (core 의 겉) */
export const riOf = (x: number): number => 0.325 + (0.03 * (x - X_B1)) / 0.175;

function integ(f: (x: number) => number, a: number, b: number, n: number): number {
  const d = (b - a) / n;
  let s = 0;
  for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * d) * d;
  return s;
}
export const V1 = integ((x) => PI * gateR(x) ** 2, X_G0, X_G1, 4000);
export const V2 = integ((x) => PI * roOf(x) ** 2, X_G1, X_B1, 4000);
export const V3 = integ((x) => PI * (roOf(x) ** 2 - riOf(x) ** 2), X_B1, X_W1, 4000);
/** 틀을 채우는 부피 */
export const VC = V1 + V2 + V3;
/** 더 넣는 양(6%) */
export const V_EXTRA = 0.06 * VC;
export const S1 = VC / A;
export const S2 = 0.06 * S1;
export const S = S1 + S2;

// 누적 부피 표(앞면 x 를 거꾸로 찾는다)
const NT = 2000;
function cumTable(f: (x: number) => number, a: number, b: number): Float64Array {
  const t = new Float64Array(NT + 1);
  const d = (b - a) / NT;
  for (let i = 0; i < NT; i++) t[i + 1] = t[i]! + f(a + (i + 0.5) * d) * d;
  return t;
}
const GATE_TAB = cumTable((x) => PI * gateR(x) ** 2, X_G0, X_G1);
const WALL_TAB = cumTable((x) => PI * (roOf(x) ** 2 - riOf(x) ** 2), X_B1, X_W1);

function invTab(tab: Float64Array, a: number, b: number, v: number): number {
  if (v <= 0) return a;
  const end = tab[NT]!;
  if (v >= end) return b;
  let lo = 0;
  let hi = NT;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (tab[mid]! <= v) lo = mid;
    else hi = mid;
  }
  const f = (v - tab[lo]!) / (tab[hi]! - tab[lo]!);
  return a + ((lo + f) * (b - a)) / NT;
}
/** 부피 v(0~V1)까지 찬 틀 길의 앞면 x */
export const gateFrontX = (v: number): number => invTab(GATE_TAB, X_G0, X_G1, v);
/** 벽에 찬 부피 vw(0~V3)에 해당하는 앞면 x(.405~.58) */
export const wallEndX = (vw: number): number => invTab(WALL_TAB, X_B1, X_W1, vw);

// ───────────── 구동 ─────────────
/** 모으는 비율 h(c): 4.0~8.7 초에 0 → 1 */
export function hOf(c: number): number {
  return (0.4 * (IQ((c - 4.0) / 0.4) - IQ((c - 8.3) / 0.4))) / 4.3;
}
/** 나사가 뒤로 있는 거리 r(c) */
export function rOf(c: number, h: number = hOf(c)): number {
  return S - S1 * Q((c - 0.8) / 1.5) - S2 * Q((c - 2.3) / 1.2) + S * h;
}
export const gOf = (c: number): number => 0.03 * (1 - Q((c - 0.5) / 0.3) + Q((c - 3.9) / 0.3));
export const oOf = (c: number): number => 0.74 * (Q((c - 9) / 1.2) - Q((c - 12.4) / 1.2));
export const eOf = (c: number): number => 0.22 * (Q((c - 10.3) / 0.6) - Q((c - 11.1) / 0.6));

export interface Drive {
  c: number;
  h: number;
  r: number;
  xt: number;
  /** 나사 회전(라디안, −쪽) */
  theta: number;
  g: number;
  o: number;
  e: number;
  /** 틀에 들어간 녹은 양(부피), 0 ~ VC */
  v: number;
}
export const newDrive = (): Drive => ({ c: 0, h: 0, r: S, xt: -0.34 - S, theta: 0, g: 0.03, o: 0, e: 0, v: 0 });

export function drive(t: number, D: Drive): Drive {
  const c = mod(t, T);
  const h = hOf(c);
  const r = rOf(c, h);
  D.c = c;
  D.h = h;
  D.r = r;
  D.xt = -0.34 - r;
  D.theta = -TAU * 8 * h;
  D.g = gOf(c);
  D.o = oOf(c);
  D.e = eOf(c);
  D.v = c < 3.5 ? clamp(A * (S - r), 0, VC) : VC;
  return D;
}

// ───────────── 그릇의 이동(꺼내기) ─────────────
export const MACHINE_Y = 1.75;
export const MACHINE_SC = 0.78;
export interface BowlPose {
  /** machine 로컬 */
  x: number;
  y: number;
  z: number;
  on: boolean;
}
/** 그릇(moldedPart) 그룹의 machine 로컬 자리 */
export function bowlPose(c: number, o: number, e: number, out: BowlPose): BowlPose {
  out.x = c < 10.9 ? o - e : 0.52;
  let wy = MACHINE_Y;
  if (c >= 10.9) {
    const u = clamp((c - 10.9) / 0.7, 0, 1);
    wy = MACHINE_Y - 0.938 * u * u;
  }
  out.y = (wy - MACHINE_Y) / MACHINE_SC;
  out.z = (-1.42 * Q((c - 11.8) / 1.6)) / MACHINE_SC;
  out.on = c < 13.5;
  return out;
}
/** 벨트와 흰 줄의 이동(세계 길이) */
export const beltShift = (c: number): number => 1.42 * Q((c - 11.8) / 1.6);

// ───────────── 나사 홈과 재료 표 ─────────────
export const P = 0.36; // 나사 피치(오른나사)
export const FLIGHT_W = 0.05;
export const R_TOP = 0.198;
export const Q_REAR = -1.52;
export const Q_SEAT = -0.3;

/** 홈 바닥 반지름 rr(q) */
export function rrOf(q: number): number {
  if (q <= -0.88) return 0.125;
  if (q >= -0.56) return 0.165;
  return 0.125 + (0.04 * (q + 0.88)) / 0.32;
}
/** 홈 속에 재료가 차 있는 비율 k(q) (사이의 공기가 빠짐) */
export function kOf(q: number): number {
  if (q <= -0.88) return 0.6;
  if (q >= -0.56) return 1;
  return 0.6 + (0.4 * (q + 0.88)) / 0.32;
}
/** 흐를 수 있는 넓이 am(q) */
export const amOf = (q: number): number => PI * (RB * RB - rrOf(q) ** 2) * (1 - FLIGHT_W / P) * kOf(q);

const GQ0 = Q_REAR;
const GQ1 = -0.32;
const GN = 2400;
const GDQ = (GQ1 - GQ0) / GN;
const GM = new Float64Array(GN + 1);
for (let i = 0; i < GN; i++) GM[i + 1] = GM[i]! + amOf(GQ0 + (i + 0.5) * GDQ) * GDQ;
/** 나사 끝쪽 q = −.32 까지 홈에 들어가는 재료의 부피 */
export const GM_END = GM[GN]!;
/** 누적 Gm(q) */
export function gmAt(q: number): number {
  if (q <= GQ0) return 0;
  if (q >= GQ1) return GM_END;
  const f = (q - GQ0) / GDQ;
  const i = Math.min(GN - 1, Math.floor(f));
  return GM[i]! + (GM[i + 1]! - GM[i]!) * (f - i);
}
/** 표를 거꾸로 읽어 부피 m 에 해당하는 q */
export function qOfM(m: number): number {
  if (m <= 0) return GQ0;
  if (m >= GM_END) return GQ1;
  let lo = 0;
  let hi = GN;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (GM[mid]! <= m) lo = mid;
    else hi = mid;
  }
  const f = (m - GM[lo]!) / (GM[hi]! - GM[lo]!);
  return GQ0 + (lo + f) * GDQ;
}

/** 한 줄의 재료(축 쪽 자리 .085 간격 셋이 한 줄). DM = 부피 한 줄 몫 */
export const DM = (A * S) / 60;
export const DOT_O = [-0.085, 0, 0.085] as const;
export const DOT_DM = [0, DM / 3, (2 * DM) / 3] as const;

// ───────────── 흐름의 길 ─────────────
/** fillDots 한 길: (−.30,0) → (.10,0) → (.3825,0) → (.3825,±.34) → (.57,±.376) */
export const FILL_L_AXIS = 0.3825 + 0.3;
const FILL_L3 = 0.34;
const FILL_L4 = Math.hypot(0.57 - 0.3825, 0.376 - 0.34);
export const FILL_L_END = FILL_L_AXIS + FILL_L3 + FILL_L4;
/** 거리 d 의 점(x,y). 반환값: 0 = 가운데 길(하나), 1 = 갈라진 뒤(± 둘) */
export function fillPoint(d: number, out: [number, number]): number {
  if (d <= FILL_L_AXIS) {
    out[0] = -0.3 + d;
    out[1] = 0;
    return 0;
  }
  const u = d - FILL_L_AXIS;
  if (u <= FILL_L3) {
    out[0] = 0.3825;
    out[1] = u;
    return 1;
  }
  const f = (u - FILL_L3) / FILL_L4;
  out[0] = 0.3825 + (0.57 - 0.3825) * f;
  out[1] = 0.34 + (0.376 - 0.34) * f;
  return 1;
}

/** ringDots 한 길(screwG 로컬 [q, r]): (−.34,.183) → (−.285,.183) → (−.285,.1025) → (−.14,.1025) → (−.09,.150) */
const RING_PTS: readonly (readonly [number, number])[] = [
  [-0.34, 0.183],
  [-0.285, 0.183],
  [-0.285, 0.1025],
  [-0.14, 0.1025],
  [-0.09, 0.15]
];
const RING_SEG: number[] = [];
let ringTotal = 0;
for (let i = 0; i + 1 < RING_PTS.length; i++) {
  const l = Math.hypot(RING_PTS[i + 1]![0] - RING_PTS[i]![0], RING_PTS[i + 1]![1] - RING_PTS[i]![1]);
  RING_SEG.push(l);
  ringTotal += l;
}
export const RING_LEN = ringTotal;
export function ringPoint(d: number, out: [number, number]): void {
  let s = clamp(d, 0, ringTotal);
  for (let i = 0; i < RING_SEG.length; i++) {
    const l = RING_SEG[i]!;
    if (s <= l || i === RING_SEG.length - 1) {
      const f = l > 0 ? s / l : 0;
      out[0] = lerp(RING_PTS[i]![0], RING_PTS[i + 1]![0], f);
      out[1] = lerp(RING_PTS[i]![1], RING_PTS[i + 1]![1], f);
      return;
    }
    s -= l;
  }
}

// ───────────── 화면 글 ─────────────
export function nowText(c: number): string {
  if (c >= 12.4 && c < 13.6) return '틀을 닫음';
  if (c < 0.5) return '다 모은 상태';
  if (c < 0.8) return '고리가 닫힘';
  if (c < 2.3) return '나사가 앞으로 밀어 틀을 채움';
  if (c < 3.5) return '더 눌러 줄어드는 만큼 채움';
  if (c >= 4.0 && c < 8.7) return '식히면서 다음 재료를 모음';
  if (c < 9.0 || (c >= 8.7 && c < 9.0)) return '틀 속에서 식힘';
  if (c < 10.3) return '틀을 엶';
  if (c < 10.9) return '핀으로 밀어냄';
  if (c < 11.8) return '그릇이 떨어짐';
  if (c < 13.6) return '그릇을 밖으로 옮김';
  return '다 모은 상태';
}
