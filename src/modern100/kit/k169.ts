// 169 자동차 문 걸쇠 — 식(three 없음). 설계표 docs/modern100-sheets/169.md
// 단위는 실물 cm. 문 좌표: x = 차 바깥쪽, y = 위, z = 앞쪽(경첩 쪽). 원점 = 잠긴 자리의 고리(앞 다리) 중심.
// 갈퀴·멈춤쇠는 x–y 평면에서 돈다(축 = z). 각은 앞에서 보아 반시계가 +.
// 갈퀴 각은 「고리 원이 갈퀴 윤곽에 박히지 않는 가장 작은 회전」, 멈춤쇠 각은 「멈춤쇠 윤곽이 갈퀴에
// 박히지 않는 가장 작은 회전」으로 실제 윤곽에서 구해 표로 만든다(손으로 맞춘 각이 없다).
export type P2 = [number, number];
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

// ───────────── 치수(cm) ─────────────
export const R_STRIKER = 0.45; // 고리 쇠막대 반지름
export const LEG = 3.2; // 고리 두 다리 사이
export const OPEN = 8; // 자동에서 문 끝이 벌어지는 거리
export const HINGE_Z = 100; // 문 끝에서 경첩까지
export const P: P2 = [0.3, 2.3]; // 갈퀴 축
export const Q: P2 = [2.35, -2.1]; // 멈춤쇠·해제 레버 축
export const FORK_OPEN = -47; // 갈퀴가 멈춤 핀에 기댄 각
export const CONTACT = -12.4; // 멈춤쇠가 이를 받치는 자리(갈퀴 축에서 본 각)
const SLOT_W = 0.49;
const SLOT_Y = -2.25;
export const RH = 3.0; // 이의 바깥 반지름
const RL = 2.5; // 이와 이 사이 골
export const STEP = 24; // 두 이 사이 각
export const LEVER_L = 3.2; // 해제 레버 아래 팔
export const PIN_R = 1.7; // 멈춤쇠 핀까지
export const FREE = 1; // 레버가 핀에 닿기 전 노는 각
export const LEVER_MAX = 12.5;
export const HANDLE_A = 1.5; // 손잡이 안쪽 팔

const pol = (r: number, a: number): P2 => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)];
export const rot = (p: P2, a: number): P2 => {
  const c = Math.cos(a * DEG);
  const s = Math.sin(a * DEG);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
};
function arc(out: P2[], r: number, a0: number, a1: number, n: number, cx = 0, cy = 0): void {
  for (let i = 0; i <= n; i++) {
    const p = pol(r, a0 + ((a1 - a0) * i) / n);
    out.push([p[0] + cx, p[1] + cy]);
  }
}

// ───────────── 고리에 밀린 갈퀴 각 ─────────────
/** 잠긴 자리(s = 0)의 갈퀴 각 */
const forkGeom = (s: number): number => {
  const dx = P[0] - s;
  const D = Math.hypot(dx, P[1]);
  return -(Math.atan(dx / P[1]) + Math.asin((SLOT_W - R_STRIKER) / D)) / DEG;
};
export const FORK_LATCH = forkGeom(0);
/** 첫째 이(완전잠금)·둘째 이(예비잠금)의 앞면 각(갈퀴 좌표) */
const B1 = CONTACT - FORK_LATCH;
const B2 = B1 + STEP;

/** 갈퀴 윤곽(축 기준, 입이 똑바로 아래로 벌어진 자세). 반시계 */
export function forkOutline(): P2[] {
  const o: P2[] = [];
  // 왼쪽 갈래(고리를 뒤에서 붙드는 쪽)
  o.push([-1.62, -1.95], [-1.45, -2.55], [-1.25, -2.85], [-1.0, -3.0], [-0.74, -3.0], [-0.57, -2.92], [-SLOT_W, -2.76]);
  arc(o, SLOT_W, 180, 0, 16, 0, SLOT_Y);
  // 오른쪽 갈래(고리에 밀리는 쪽)
  o.push([SLOT_W, -3.35], [0.55, -3.58], [0.7, -3.75], [0.95, -3.8], [1.2, -3.72], [1.38, -3.52], [1.46, -3.2], [1.5, -2.5]);
  arc(o, RL, -36, B1, 12);
  arc(o, RH, B1, B1 + 2.5, 3);
  arc(o, RL, B2 - 9, B2, 6);
  arc(o, RH, B2, 40, 8);
  arc(o, 2.6, 45, 97, 14);
  // 멈춤 핀에 기대는 턱
  arc(o, 3.22, 98.5, 109, 4);
  arc(o, 2.6, 112, 185, 18);
  o.push([-2.3, -0.95]);
  return o;
}
/** 멈춤쇠 윤곽(축 Q 기준, 걸린 자세). 반시계 */
export function pawlOutline(): P2[] {
  const W = (r: number, a: number): P2 => {
    const p = pol(r, a);
    return [P[0] + p[0] - Q[0], P[1] + p[1] - Q[1]];
  };
  const o: P2[] = [];
  arc(o, 0.8, 172, 350, 20);
  o.push([0.84, 0.9], [1.14, 2.0], [1.6, 3.0]);
  // 코(갈퀴 쪽으로 튀어나온 끝)와, 이 바깥 원을 비켜 뒤로 물러난 기둥
  o.push(W(3.95, CONTACT - 2.2), W(3.8, CONTACT - 0.3), W(RL + 0.05, CONTACT - 0.3));
  o.push(W(RL + 0.04, CONTACT - 4.8), W(RL + 0.12, CONTACT - 6), W(3.12, CONTACT - 9.5));
  o.push(W(3.12, CONTACT - 20), W(3.14, CONTACT - 31), [-0.12, 1.5], [-0.56, 0.7]);
  return o;
}

export function inside(p: P2, poly: P2[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
export function edgeDist(p: P2, poly: P2[]): number {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j]!;
    const b = poly[i]!;
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const t = clamp(((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / (ex * ex + ey * ey || 1), 0, 1);
    const gx = p[0] - a[0] - t * ex;
    const gy = p[1] - a[1] - t * ey;
    d = Math.min(d, gx * gx + gy * gy);
  }
  return Math.sqrt(d);
}
/** 두 다각형 사이 틈(겹치면 음수) */
export function polyGap(A: P2[], B: P2[]): number {
  let g = Infinity;
  let hit = false;
  for (const p of A) {
    const d = edgeDist(p, B);
    if (inside(p, B)) {
      hit = true;
      g = Math.min(g, -d);
    } else g = Math.min(g, d);
  }
  for (const p of B) {
    const d = edgeDist(p, A);
    if (inside(p, A)) {
      hit = true;
      g = Math.min(g, -d);
    } else g = Math.min(g, d);
  }
  return hit ? Math.min(g, 0) : g;
}
const FORK = forkOutline();
const PAWL = pawlOutline();
export const forkAt = (a: number): P2[] => FORK.map((p) => { const q = rot(p, a); return [q[0] + P[0], q[1] + P[1]]; });
export const pawlAt = (a: number): P2[] => PAWL.map((p) => { const q = rot(p, -a); return [q[0] + Q[0], q[1] + Q[1]]; });

// 표 1: 고리 자리 s → 갈퀴 각
const S0 = -4;
const S1 = 0.3;
const DS = 0.02;
const forkTab: number[] = [];
{
  let a = FORK_OPEN;
  const n = Math.round((S1 - S0) / DS);
  for (let i = 0; i <= n; i++) {
    const s = S0 + i * DS;
    const bad = (x: number): boolean => {
      const q = rot([s - P[0], -P[1]], -x);
      return inside(q, FORK) || edgeDist(q, FORK) < R_STRIKER - 0.0005;
    };
    // 고리는 갈퀴를 +쪽으로만 민다
    let k = 0;
    while (bad(a) && k++ < 400) a += 0.05;
    forkTab.push(a);
  }
}
/** 고리가 문 좌표 s(−: 아직 덜 들어옴)에 있을 때 갈퀴 각 */
export function forkAngle(s: number): number {
  const x = clamp((s - S0) / DS, 0, forkTab.length - 1.0001);
  const i = Math.floor(x);
  return forkTab[i]! + (forkTab[i + 1]! - forkTab[i]!) * (x - i);
}
/** 갈퀴 각이 a 가 되는 고리 자리(이분법) */
function sForFork(a: number): number {
  let lo = S0;
  let hi = S1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (forkAngle(m) < a) lo = m;
    else hi = m;
  }
  return hi;
}
/** 예비잠금 자리 */
export const S_HALF = sForFork(FORK_LATCH - STEP);

// 표 2: 갈퀴 각 → 멈춤쇠가 물러나야 하는 가장 작은 각
export const PAWL_FREE = 11.2;
const A0 = FORK_OPEN;
const DA = 0.25;
const pawlTab: number[] = [];
{
  const n = Math.ceil((FORK_LATCH + 6 - A0) / DA);
  for (let i = 0; i <= n; i++) {
    const w = A0 + i * DA;
    // 멈춤쇠 끝 둘레의 윤곽만 잘라 견준다(전체 윤곽 검산은 shots/md/d169/up/calc.ts)
    const f: P2[] = [P];
    for (const p of FORK) {
      const a = Math.atan2(p[1], p[0]) / DEG + w;
      if (Math.abs(a - CONTACT) > 24 || Math.hypot(p[0], p[1]) < 2.4) continue;
      const q = rot(p, w);
      f.push([q[0] + P[0], q[1] + P[1]]);
    }
    let lo = 0;
    let hi = PAWL_FREE;
    if (polyGap(pawlAt(0), f) > 0.006) hi = 0;
    else
      for (let k = 0; k < 8; k++) {
        const m = (lo + hi) / 2;
        if (polyGap(pawlAt(m), f) > 0.006) hi = m;
        else lo = m;
      }
    pawlTab.push(hi);
  }
}
export function pawlNeed(fork: number): number {
  const x = clamp((fork - A0) / DA, 0, pawlTab.length - 1.0001);
  const i = Math.floor(x);
  const a = pawlTab[i]!;
  const b = pawlTab[i + 1]!;
  // 이를 막 지나 뚝 떨어지는 칸은 이어 붙이지 않는다(위쪽 값을 쓴다)
  if (a - b > 3) return x - i > 0.98 ? b : a;
  return a + (b - a) * (x - i);
}
/** 이 끝에 올라탔을 때의 멈춤쇠 각 */
export const PAWL_HI = Math.max(...pawlTab);

// ───────────── 문 ─────────────
/** 문 끝이 벌어진 거리 d(cm) → 문 각(rad). d < 0 = 조금 더 밀어 넣음 */
export const doorTheta = (d: number): number => Math.asin(d / HINGE_Z);

export interface Pose {
  /** 문 끝이 벌어진 거리(cm). 0 = 잠긴 자리 */
  d: number;
  /** 0 안 잠김 · 1 예비잠금 · 2 완전잠금 */
  lvl: number;
  /** 손잡이 당김 0~1 */
  h: number;
  /** 멈춤쇠가 떨어지는 중 남은 비율 1 → 0 */
  drop: number;
}
export const levelAt = (d: number): number => (d <= 0.0005 ? 2 : d <= -S_HALF + 0.0005 ? 1 : 0);
export const leverAngle = (h: number): number => LEVER_MAX * clamp(h, 0, 1);
/** 손잡이 각: 레버 아래 팔이 당겨진 만큼 안쪽 팔이 앞으로 간다 */
export const cableTravel = (h: number): number => LEVER_L * Math.sin(leverAngle(h) * DEG);
export const handleAngle = (h: number): number => Math.asin(cableTravel(h) / HANDLE_A) / DEG;
export function pawlAngle(p: Pose): number {
  const fork = forkAngle(-p.d);
  const need = pawlNeed(fork);
  const push = Math.max(0, leverAngle(p.h) - FREE);
  return Math.max(need, push, need + (PAWL_HI - need) * p.drop);
}
/** 레버가 멈춤쇠를 비킬 만큼 당겨졌는가 */
export const released = (h: number): boolean => leverAngle(h) - FREE >= PAWL_HI - 0.05;
/** 손잡이를 당기지 않고 문을 열 때 문이 멈추는 자리 */
export const holdAt = (lvl: number): number => (lvl === 2 ? 0 : lvl === 1 ? -S_HALF : Infinity);

// ───────────── 자동 시간표 ─────────────
export const T = 9;
/** (시각, 거리, 빠르기) — 에르미트 곡선 */
const KEYS: [number, number, number][] = [
  [0.6, OPEN, 0],
  [1.7, 3.0, -2.6],
  [3.2, -0.1, 0],
  [3.45, 0, 0],
  [5.75, 0, 0],
  [6.35, 1.9, 2.6],
  [8.2, OPEN, 0]
];
export function gapAt(t: number): number {
  const c = mod(t, T);
  if (c <= KEYS[0]![0] || c >= KEYS[KEYS.length - 1]![0]) return OPEN;
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [t0, p0, v0] = KEYS[i]!;
    const [t1, p1, v1] = KEYS[i + 1]!;
    if (c > t1) continue;
    const h = t1 - t0;
    const u = (c - t0) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * h * v0 + (3 * u2 - 2 * u3) * p1 + (u3 - u2) * h * v1;
  }
  return OPEN;
}
export function handleAt(t: number): number {
  const c = mod(t, T);
  return c < 5 ? 0 : c < 5.7 ? smooth((c - 5) / 0.7) : c < 6.6 ? 1 : 1 - smooth((c - 6.6) / 0.5);
}
/** 닫을 때 멈춤쇠가 이에서 떨어지는 두 시각(찰칵, 찰칵) */
const clickTime = (d: number): number => {
  let lo = 1;
  let hi = 3.2;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (gapAt(m) > d) lo = m;
    else hi = m;
  }
  return hi;
};
/** 이 앞면을 살짝(0.05cm) 지나야 떨어진다 */
export const CLICK1 = clickTime(-S_HALF - 0.05);
export const CLICK2 = clickTime(-0.05);
export const DROP_T = 0.09;
export function autoPose(t: number): Pose {
  const c = mod(t, T);
  const d = gapAt(t);
  let lvl = 0;
  let drop = 0;
  if (c >= CLICK2 && c < 5.62) {
    lvl = 2;
    drop = 1 - smooth((c - CLICK2) / DROP_T);
  } else if (c >= CLICK1 && c < CLICK2) {
    lvl = 1;
    drop = 1 - smooth((c - CLICK1) / DROP_T);
  }
  return { d, lvl, h: handleAt(t), drop };
}
/** 문을 닫고(손), 문을 당겨 보고(손), 손잡이를 당기고(손), 문을 미는(손) 때 */
export const HAND = {
  close: (c: number): boolean => c > 0.6 && c < 3.25,
  tug: (c: number): boolean => c > 3.75 && c < 4.75,
  pull: (c: number): boolean => c > 5 && c < 6.6,
  push: (c: number): boolean => c > 6.3 && c < 8.1
};
