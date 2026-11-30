// 441 페르시아 수차 전용 키트 — 양동이 기울기 표(buildPsiTable) · 물받이 칸 다각형(floatCell) · 수평선 아래 자르기(clipBelow)
// 설계표 docs/mm507-sheets/441.md 「동작」 2·3·4 의 식 그대로. 공용 키트는 고치지 않는다.

export type P2 = [number, number];
const D = Math.PI / 180;

/** 고정 핀(바퀴 중심 C 기준)·양동이 줄 반지름 */
export const K441 = {
  C: [0, 1.62] as P2,
  PIN: [-0.6, 0.5] as P2, // 고정 핀(C 기준)
  RB: 0.97, // 양동이 핀 반지름
  RIVER: -0.79, // 강 수면(C 기준 y)
  A_BUCKET: 0.0234 // 양동이 안 넓이 0.13 × 0.18
} as const;

// ───────────────────────── 기하 도우미 ─────────────────────────

/** 부호 있는 다각형 넓이(반시계 +) */
export function polyArea(P: readonly P2[]): number {
  let s = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i]!;
    const b = P[(i + 1) % P.length]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

/** 수평선 y ≤ level 아래만 남긴다(서덜랜드–호지먼) */
export function clipBelow(poly: readonly P2[], level: number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const ain = a[1] <= level;
    const bin = b[1] <= level;
    if (ain) out.push(a);
    if (ain !== bin) {
      const u = (level - a[1]) / (b[1] - a[1]);
      out.push([a[0] + u * (b[0] - a[0]), level]);
    }
  }
  return out;
}

const rot = (p: P2, deg: number): P2 => {
  const c = Math.cos(deg * D);
  const s = Math.sin(deg * D);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
};
const pol = (r: number, deg: number): P2 => [r * Math.cos(deg * D), r * Math.sin(deg * D)];

// ───────────────────────── 물받이 칸 ─────────────────────────

const FC0: P2 = [0.4535, 0.2102];
const FRI = 0.4767;
const FRO = 0.5017;
const FAH = -118.619;
const FAR = 35.243;
const FRP = 0.13;

let baseCell: P2[] | null = null;

/** 원래 자세(e = 30°)의 칸 점열 94점 — 0~40 오목한 면, 41·42 통로 아랫벽(42 = 축 입구 턱), 43·44 윗벽, 45~52 허브 둘레, 53~93 다음 물받이 볼록한 면 */
function base(): P2[] {
  if (baseCell) return baseCell;
  const P: P2[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (FAR + ((FAH - FAR) * i) / 40) * D;
    P.push([FC0[0] + FRI * Math.cos(a), FC0[1] + FRI * Math.sin(a)]);
  }
  P.push(pol(0.31, -43), pol(FRP, -43), pol(FRP, -23), pol(0.31, -23));
  for (let i = 1; i <= 8; i++) P.push(pol(0.31, -23 + (38 * i) / 8));
  for (let i = 0; i <= 40; i++) {
    const a = (FAH + ((FAR - FAH) * i) / 40) * D;
    P.push(rot([FC0[0] + FRO * Math.cos(a), FC0[1] + FRO * Math.sin(a)], 60));
  }
  baseCell = P;
  return P;
}

/** 물받이(끝 각 e, 도)에 속한 칸 — C 기준 점열(세계 방향) */
export function floatCell(e: number): P2[] {
  return base().map((p) => rot(p, e - 30));
}

/** 칸의 턱: 물받이 끝 점 y 와 축 입구 턱 y 가운데 낮은 쪽(C 기준) */
export function cellLip(P: readonly P2[]): number {
  return Math.min(P[0]![1], P[42]![1]);
}

const cellAreaBelow = (P: readonly P2[], L: number): number => {
  const q = clipBelow(P, L);
  return q.length > 2 ? Math.abs(polyArea(q)) : 0;
};

/** 칸 P 에 넓이 V 만큼 담았을 때 수평 수위(C 기준 y) — 이분법 */
export function cellLevel(P: readonly P2[], V: number): number {
  let a = -1.1;
  let b = 1.1;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (cellAreaBelow(P, m) < V) a = m;
    else b = m;
  }
  return b;
}

export interface FloatTable441 {
  e0: number; // 물받이 끝이 강 수면을 나오는 각(≈ −54.25°)
  A0: number; // 그때 담긴 넓이
  step: number;
  V: number[]; // e0 부터 step 간격, 지금까지의 min(A0, 턱 아래 넓이)
}

/** 물받이 물 표(동작 4) — 한 번만 계산 */
export function buildFloatTable(): FloatTable441 {
  let lo = -70;
  while (floatCell(lo)[0]![1] < K441.RIVER) lo += 0.05;
  const e0 = lo;
  const A0 = cellAreaBelow(floatCell(e0), K441.RIVER);
  const step = 0.1;
  const V: number[] = [];
  let cur = A0;
  for (let e = e0; e < 100; e += step) {
    const P = floatCell(e);
    cur = Math.min(cur, cellAreaBelow(P, cellLip(P)));
    V.push(cur);
  }
  return { e0, A0, step, V };
}

export interface FloatWater441 {
  pts: P2[]; // C 기준
  share: number; // A / A0
}

/** 물받이(끝 각 e, 도)의 물 — 없으면 pts 가 빈 배열 */
export function floatWater(tab: FloatTable441, e: number): FloatWater441 {
  const eN = ((((e + 180) % 360) + 360) % 360) - 180;
  const P = floatCell(eN);
  if (eN >= -85 && eN < tab.e0) {
    const q = clipBelow(P, K441.RIVER);
    return q.length > 2 ? { pts: q, share: Math.abs(polyArea(q)) / tab.A0 } : { pts: [], share: 0 };
  }
  if (eN >= tab.e0 && eN <= 75) {
    const f = (eN - tab.e0) / tab.step;
    const i = Math.min(tab.V.length - 2, Math.floor(f));
    const u = f - i;
    const V = tab.V[i]! * (1 - u) + tab.V[i + 1]! * u;
    if (V < 1e-5) return { pts: [], share: 0 };
    const L = cellLevel(P, V);
    return { pts: clipBelow(P, L), share: V / tab.A0 };
  }
  return { pts: [], share: 0 };
}

// ───────────────────────── 양동이 기울기 표 ─────────────────────────

/** 상자까지 부호 거리 */
function sdBox(px: number, py: number, x0: number, x1: number, y0: number, y1: number): number {
  const qx = Math.abs(px - (x0 + x1) / 2) - (x1 - x0) / 2;
  const qy = Math.abs(py - (y0 + y1) / 2) - (y1 - y0) / 2;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
}

/** 고정 핀이 통·띠쇠에서 0.025 이상 떨어져 있는가 */
function clear441(e: number, psi: number): boolean {
  const E = e * D;
  const dx = K441.PIN[0] - K441.RB * Math.cos(E);
  const dy = K441.PIN[1] - K441.RB * Math.sin(E);
  const c = Math.cos(psi);
  const s = Math.sin(psi);
  const x = dx * c + dy * s;
  const y = -dx * s + dy * c;
  return sdBox(x, y, -0.08, 0.08, -0.32, -0.12) >= 0.025 && sdBox(x, y, -0.015, 0.015, -0.2, 0.03) >= 0.025;
}

/** 기울기 ψ 에 담을 수 있는 물 몫 */
export function capOf(psi: number): number {
  if (psi >= 90 * D) return 0;
  const t = Math.tan(psi);
  if (psi <= 54.16 * D) return 1 - (0.13 * t) / 0.36;
  return 0.18 / (0.26 * t);
}

export interface PsiTable441 {
  e0: number; // 95
  step: number; // 0.05
  psi: Float64Array; // rad
  cap: Float64Array; // 지금까지 cap 의 최솟값
}

/** 동작 2·3 — e 95° → 200°, 0.05° 간격 2101줄 */
export function buildPsiTable(): PsiTable441 {
  const N = 2101;
  const psi = new Float64Array(N);
  const cap = new Float64Array(N);
  const st = 0.01 * D;
  let p = 0;
  let cm = 1;
  for (let k = 0; k < N; k++) {
    const e = 95 + 0.05 * k;
    if (clear441(e, p)) {
      const t = Math.max(0, p - 0.4167 * D);
      while (p > t && clear441(e, Math.max(t, p - st))) p = Math.max(t, p - st);
    } else {
      let guard = 0;
      while (!clear441(e, p) && guard++ < 100000) p += st;
    }
    psi[k] = p;
    cm = Math.min(cm, capOf(p));
    cap[k] = cm;
  }
  return { e0: 95, step: 0.05, psi, cap };
}

/** 표 보간 — e 가 95°~200° 밖이면 null */
export function psiAt(tab: PsiTable441, e: number): { psi: number; cap: number } | null {
  if (e < 95 || e > 200) return null;
  const f = (e - tab.e0) / tab.step;
  const i = Math.min(tab.psi.length - 2, Math.floor(f));
  const u = f - i;
  return {
    psi: tab.psi[i]! * (1 - u) + tab.psi[i + 1]! * u,
    cap: tab.cap[i]! * (1 - u) + tab.cap[i + 1]! * u
  };
}

/** 양동이 물 몫 V(e) — e 는 0~360° */
export function bucketShare(tab: PsiTable441, e: number): number {
  const a = psiAt(tab, e);
  if (a) return a.cap;
  if (e >= 226 && e < 262) return (e - 226) / 36;
  if (e >= 262 || e < 95) return 1;
  return 0;
}

/** 물 다각형(양동이 그룹 좌표) — 안 네모를 ψ 만큼 돌려 넓이 A·V 인 수평선 아래만 남기고 되돌린다 */
export function bucketWater(psi: number, V: number): P2[] {
  if (V <= 1e-6) return [];
  const c = Math.cos(psi);
  const s = Math.sin(psi);
  const box: P2[] = [
    [-0.065, -0.3],
    [0.065, -0.3],
    [0.065, -0.12],
    [-0.065, -0.12]
  ].map(([x, y]) => [x! * c - y! * s, x! * s + y! * c] as P2);
  const target = K441.A_BUCKET * V;
  let lo = Math.min(...box.map((p) => p[1]));
  let hi = Math.max(...box.map((p) => p[1]));
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    const q = clipBelow(box, m);
    if (q.length > 2 && Math.abs(polyArea(q)) < target) lo = m;
    else hi = m;
  }
  return clipBelow(box, (lo + hi) / 2).map(([x, y]) => [x * c + y * s, -x * s + y * c] as P2);
}
