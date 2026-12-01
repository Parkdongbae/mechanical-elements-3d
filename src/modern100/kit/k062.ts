// 062 공기로 붙잡는 흡착 컵 — 시각만의 닫힌 식·공기 점의 길. 설계표 docs/modern100-sheets/062.md.
// 좌표: 장치 안의 길은 (x, η) 로 적고, η = head 로컬 y − 1.54 다. 점 간격 s = 0.14.

export const T = 14; // 한 주기(초)
export const DT_S = 0.14; // 점 간격 s
/** 한 주기에 나가는 점 수: 파랑 24, 주황 8, 초록 6 */
export const N_BLUE = 24;
export const N_ORANGE = 8;
export const N_GREEN = 6;

const cl01 = (x: number): number => Math.max(0, Math.min(1, x));
/** 완만한 S(u) = u²(3−2u) */
export const S = (x: number): number => {
  const u = cl01(x);
  return u * u * (3 - 2 * u);
};
/** S 의 적분 I(u) = u³ − u⁴/2 */
export const I = (x: number): number => {
  const u = cl01(x);
  return u * u * u - (u * u * u * u) / 2;
};
export const modT = (t: number): number => ((t % T) + T) % T;

/** 컵이 판에 다가온 높이 hh(0 이상: 뜸, 0 미만: 눌림). 닿는 때 c 2.051, 떨어지는 때 10.949 */
export const hhOf = (c: number): number => 0.35 - 0.45 * S((c - 0.8) / 1.8) + 0.45 * S((c - 10.4) / 1.8);
/** 컵이 눌린 거리 d(0~0.10) */
export const dOf = (c: number): number => Math.max(0, -hhOf(c));
/** 판이 올라간 거리 L */
export const liftL = (c: number): number => 0.4 * (S((c - 4.4) / 1.4) - S((c - 7.2) / 1.4));
/** 압축 공기 문이 열린 정도 w */
export const gateW = (c: number): number => S((c - 0.3) / 0.4) - S((c - 8.8) / 0.4);
/** 공기 넣는 문이 열린 정도 v */
export const gateV = (c: number): number => S((c - 8.8) / 0.4) - S((c - 12.6) / 0.4);
/** 빨림 시작 xs, 다시 넣는 정도 xr */
export const xsOf = (c: number): number => cl01((c - 2.1) / 1.8);
export const xrOf = (c: number): number => cl01((c - 8.8) / 1.4);
/** 컵 속 압력 P(바깥 = 100). 40 까지 낮아지고 0 은 아니다 */
export const pressP = (c: number): number =>
  c < 8.8 ? 40 + 60 * Math.pow(1 - xsOf(c), 3) : 40 + 60 * S(xrOf(c));
/** 컵이 붙잡는 힘 F(N). P 의 1 = 1kPa, 컵 안쪽 반지름 0.02(모형) */
export const forceF = (p: number): number => (100 - p) * Math.PI * 0.02 * 0.02 * 1000;

/** 파란 거리의 누적 A(c) = ∫w dt. 한 주기 8.5 */
export function accA(c: number): number {
  if (c < 0.3) return 0;
  if (c < 0.7) return 0.4 * I((c - 0.3) / 0.4);
  if (c < 8.8) return 0.2 + (c - 0.7);
  return 8.3 + Math.min(c - 8.8, 0.4) - 0.4 * I((c - 8.8) / 0.4);
}
/** 주황 거리의 누적 B(c). c 2.1 전은 파랑과 같고 뒤에는 빨림이 줄어 거의 멈춘다. 한 주기 2.2 */
export function accB(c: number): number {
  if (c < 2.1) return accA(c);
  return 1.6 + 0.6 * (1 - Math.pow(1 - xsOf(c), 3));
}

export const PER_A = 8.5;
export const PER_B = 2.2;
/** 초당 거리: 파랑 va = 24s/8.5, 주황 vb = 8s/2.2 */
export const VA = (N_BLUE * DT_S) / PER_A;
export const VB = (N_ORANGE * DT_S) / PER_B;
/** 누적 거리 a·b(주기 n 번째). 24s·n 는 점 번호의 홀짝이 주기가 바뀌어도 이어지게 한다 */
export const distA = (c: number, n: number): number => N_BLUE * DT_S * n + VA * accA(c);
export const distB = (c: number, n: number): number => N_ORANGE * DT_S * n + VB * accB(c);

// ───────────── 파란 길(압축 공기). 점 (x, η), g: 조각마다 실제 길이를 g 로 나눈 u 길이 ─────────────
export interface Seg { ax: number; ay: number; bx: number; by: number; g: number }
const seg = (ax: number, ay: number, bx: number, by: number, g: number): Seg => ({ ax, ay, bx, by, g });
/** 노즐 앞까지는 λ 와 무관하고 M 뒤는 λ(홀짝)로 위·아래 갈린다 */
export const BLUE_A: Seg[] = [
  seg(-1.9, 0, -0.95, 0, 1),
  seg(-0.95, 0, -0.45, 0, 2),
  seg(-0.45, 0, -0.25, 0, 3.5),
  seg(-0.25, 0, 0.22, 0, 3.5)
];
export const BLUE_L: Seg[] = [
  ...BLUE_A,
  seg(0.22, 0.03, 0.45, 0.05, 3),
  seg(0.45, 0.05, 1.0, 0.05, 3),
  seg(1.0, 0.05, 1.9, 0.13, 1.6),
  seg(1.9, 0.13, 2.1, 0.16, 1.2)
];
BLUE_L[3] = seg(-0.25, 0, 0.22, 0.03, 3.5);
export const BLUE_R: Seg[] = [
  ...BLUE_A,
  seg(0.22, -0.03, 0.45, -0.05, 3),
  seg(0.45, -0.05, 1.0, -0.05, 3),
  seg(1.0, -0.05, 1.9, -0.13, 1.6),
  seg(1.9, -0.13, 2.1, -0.16, 1.2)
];
BLUE_R[3] = seg(-0.25, 0, 0.22, -0.03, 3.5);
/** λ +1·−1 의 파란 길 전체 u 길이(같다) */
export const U_BLUE = BLUE_L.reduce((s, e) => s + Math.hypot(e.bx - e.ax, e.by - e.ay) / e.g, 0);
/** M 뒤 조각만의 u 길이 */
export const U_POST = U_BLUE - BLUE_L.slice(0, 4).reduce((s, e) => s + Math.hypot(e.bx - e.ax, e.by - e.ay) / e.g, 0);

/** 길 위의 u 자리 → (x, η). out 에 넣는다 */
export function pathAt(segs: Seg[], u: number, out: { x: number; y: number }): void {
  let rest = Math.max(0, u);
  for (let i = 0; i < segs.length; i++) {
    const e = segs[i]!;
    const L = Math.hypot(e.bx - e.ax, e.by - e.ay) / e.g;
    if (rest <= L || i === segs.length - 1) {
      const f = Math.max(0, Math.min(1, rest / L));
      out.x = e.ax + (e.bx - e.ax) * f;
      out.y = e.ay + (e.by - e.ay) * f;
      return;
    }
    rest -= L;
  }
}

// ───────────── 주황 길(M 앞: 컵 → 빨림 관). head 로컬 (x, y) ─────────────
export const ORANGE_PRE: { x: number; y: number }[] = [
  { x: -0.045, y: 0.32 },
  { x: -0.045, y: 1.12 },
  { x: -0.045, y: 1.36 },
  { x: 0, y: 1.46 },
  { x: 0.1, y: 1.5 }
];
const mPoint = (lam: number): { x: number; y: number } => ({ x: 0.22, y: 1.54 + 0.03 * lam });
/** M 앞 길의 실제 길이 Lb(마지막 조각이 M(λ) 까지이므로 λ 마다 계산) */
export function lenPre(lam: number): number {
  let L = 0;
  for (let i = 0; i < ORANGE_PRE.length - 1; i++)
    L += Math.hypot(ORANGE_PRE[i + 1]!.x - ORANGE_PRE[i]!.x, ORANGE_PRE[i + 1]!.y - ORANGE_PRE[i]!.y);
  const m = mPoint(lam);
  const e = ORANGE_PRE[ORANGE_PRE.length - 1]!;
  return L + Math.hypot(m.x - e.x, m.y - e.y);
}
/** M 앞 길의 시작에서 p 만큼 간 자리 */
export function preAt(p: number, lam: number, out: { x: number; y: number }): void {
  let rest = Math.max(0, p);
  for (let i = 0; i < ORANGE_PRE.length - 1; i++) {
    const a = ORANGE_PRE[i]!;
    const b = ORANGE_PRE[i + 1]!;
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (rest <= L) {
      const f = Math.max(0, Math.min(1, rest / L));
      out.x = a.x + (b.x - a.x) * f;
      out.y = a.y + (b.y - a.y) * f;
      return;
    }
    rest -= L;
  }
  const a = ORANGE_PRE[ORANGE_PRE.length - 1]!;
  const m = mPoint(lam);
  const L = Math.hypot(m.x - a.x, m.y - a.y);
  const f = Math.max(0, Math.min(1, rest / L));
  out.x = a.x + (m.x - a.x) * f;
  out.y = a.y + (m.y - a.y) * f;
}

// ───────────── M 통과 시각: vb·B(c_k) = (k+0.5)s 를 이분법으로. 한 주기 8개 ─────────────
export const M_C: number[] = (() => {
  const out: number[] = [];
  for (let k = 0; k < N_ORANGE; k++) {
    const target = (k + 0.5) * DT_S;
    let lo = 0.3;
    let hi = 3.5;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (VB * accB(mid) < target) lo = mid;
      else hi = mid;
    }
    out.push((lo + hi) / 2);
  }
  return out;
})();

// ───────────── 초록 길(공기 넣기). head 로컬 (x, y) ─────────────
export const GREEN: { x: number; y: number }[] = [
  { x: 1.15, y: 0.83 },
  { x: 0.1, y: 0.83 },
  { x: 0.045, y: 0.8 },
  { x: 0.045, y: 0.32 }
];
export const LEN_GREEN = GREEN.reduce(
  (s, e, i) => (i === 0 ? 0 : s + Math.hypot(e.x - GREEN[i - 1]!.x, e.y - GREEN[i - 1]!.y)),
  0
);
export function greenAt(d: number, out: { x: number; y: number }): void {
  let rest = Math.max(0, d);
  for (let i = 0; i < GREEN.length - 1; i++) {
    const a = GREEN[i]!;
    const b = GREEN[i + 1]!;
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (rest <= L || i === GREEN.length - 2) {
      const f = Math.max(0, Math.min(1, rest / L));
      out.x = a.x + (b.x - a.x) * f;
      out.y = a.y + (b.y - a.y) * f;
      return;
    }
    rest -= L;
  }
}

/** 닿기 전의 바깥 공기 길. hh 에 따라 판·컵 사이를 지난다. sx 는 x 의 부호 */
export function outsidePts(hh: number, sx: number): { x: number; y: number }[] {
  const y0 = -hh / 2;
  return [
    { x: 1.15 * sx, y: y0 },
    { x: 0.55 * sx, y: y0 },
    { x: 0.45 * sx, y: 0.12 },
    { x: 0.045 * sx, y: 0.32 }
  ];
}
export function polyLen(pts: { x: number; y: number }[]): number {
  let L = 0;
  for (let i = 0; i < pts.length - 1; i++)
    L += Math.hypot(pts[i + 1]!.x - pts[i]!.x, pts[i + 1]!.y - pts[i]!.y);
  return L;
}
export function polyAt(pts: { x: number; y: number }[], d: number, out: { x: number; y: number }): void {
  let rest = Math.max(0, d);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (rest <= L || i === pts.length - 2) {
      const f = Math.max(0, Math.min(1, rest / L));
      out.x = a.x + (b.x - a.x) * f;
      out.y = a.y + (b.y - a.y) * f;
      return;
    }
    rest -= L;
  }
}
