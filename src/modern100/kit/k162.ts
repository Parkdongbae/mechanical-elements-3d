// 162 케이블 타이 — 식(three 없음). 설계표 docs/modern100-sheets/162.md 「업그레이드 결과」
// 띠 하나가 머리 왼쪽에서 나와 전선 다발을 감고 아래에서 머리 구멍으로 들어가 위로 빠진다. 띠 길이는 늘 같아,
// 고리가 줄어든 길이만큼 꼬리가 길어진다. 톱니 한 칸(PITCH) = 끝까지 조였을 때 지나간 길이 ÷ 5.
export const T = 4;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}
export type P2 = [number, number];

export const R0 = 0.5; //      고리(띠 가운데선) 반지름 — 느슨
export const R1 = 0.43; //     조임
export const BAND_T = 0.05; // 띠 두께
export const BAND_W = 0.24; // 띠 너비(전선 방향)
export const TOOTH_H = 0.03; // 톱니 높이
export const CABLE_R = 0.173; // 전선 겉 반지름
export const FREE0 = 0.5; //   느슨할 때 머리 위로 빠진 끝 길이
export const HEAD_LIFT = 0.045; // 머리 아랫면이 고리 원의 꼭대기보다 뜬 만큼(띠가 꺾여 들어가는 자리)
export const TEETH_PULL = 5; // 끝까지 조일 때 혀를 넘는 톱니 수
export const HEAD_H = 0.32; // 머리 높이
export const HEAD_X0 = -0.2;
export const HEAD_X1 = 0.13;
// 혀(머리 로컬: x = 띠 가운데선이 0, y = 머리 아랫면이 0)
export const HINGE: P2 = [-0.128, 0.06];
export const TIP: P2 = [0.1, 0.14]; // 경첩에서 본 혀끝
export const TIP_Y = HINGE[1] + TIP[1]; // 놓였을 때 혀끝 높이
export const REL_DEG = 17; // 해제 레버를 젖혔을 때 혀가 비키는 각

/** 자동 시간표: u(조임) — c 0~1.5 조임 · 1.5~2.5 잡힘 · 2.5~3.6 풀림 · 3.6~4 쉼 */
export function uAt(t: number): number {
  const c = mod(t, T);
  if (c < 1.5) return smooth(c / 1.5);
  if (c < 2.5) return 1;
  if (c < 3.6) return 1 - smooth((c - 2.5) / 1.1);
  return 0;
}
/** 해제 레버 — 풀기 전에 다 젖히고(2.1~2.5), 다 풀린 뒤에 놓는다(3.6~3.95) */
export function vAt(t: number): number {
  const c = mod(t, T);
  if (c < 2.1) return 0;
  if (c < 2.5) return smooth((c - 2.1) / 0.4);
  if (c < 3.6) return 1;
  if (c < 3.95) return 1 - smooth((c - 3.6) / 0.35);
  return 0;
}

export const loopR = (u: number): number => R0 + (R1 - R0) * clamp(u, 0, 1);
/** 고리 중심 높이 — 띠 바깥 아랫면이 바닥(0.18)에 얹힌다 */
export const loopCy = (u: number): number => 0.182 + BAND_T / 2 + loopR(u);
/** 머리 아랫면 높이 */
export const headY = (u: number): number => loopCy(u) + loopR(u) + HEAD_LIFT;

const A_ROOT = 128 * DEG; // 왼쪽에서 원에 붙는 각
const A_IN = 410 * DEG; //   오른쪽에서 원을 떠나는 각(50°)

function bez(p0: P2, p1: P2, p2: P2, p3: P2, n: number, out: P2[]): void {
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const m = 1 - t;
    out.push([
      m * m * m * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * p3[0],
      m * m * m * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * p3[1]
    ]);
  }
}

/** 머리 왼쪽 면에서 머리 아랫면(구멍 입구)까지의 고리 */
function loopPts(u: number): P2[] {
  const r = loopR(u);
  const cy = loopCy(u);
  const hy = headY(u);
  const on = (a: number): P2 => [r * Math.cos(a), cy + r * Math.sin(a)];
  const q0: P2 = [HEAD_X0 + 0.003, hy + 0.04]; // 머리와 한 몸으로 찍어 낸 뿌리
  const q3 = on(A_ROOT);
  const pts: P2[] = [q0];
  bez(q0, [q0[0] - 0.09, q0[1]], [q3[0] + 0.09 * Math.sin(A_ROOT), q3[1] - 0.09 * Math.cos(A_ROOT)], q3, 24, pts);
  for (let i = 1; i <= 96; i++) pts.push(on(A_ROOT + ((A_IN - A_ROOT) * i) / 96));
  const e = on(A_IN);
  bez(e, [e[0] - 0.12 * Math.sin(A_IN), e[1] + 0.12 * Math.cos(A_IN)], [0, hy - 0.07], [0, hy], 24, pts);
  return pts;
}

const len = (pts: P2[]): number => pts.reduce((s, p, i) => (i === 0 ? 0 : s + Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1])), 0);

export const loopLen = (u: number): number => len(loopPts(u));
export const L0 = loopLen(0);
/** 띠 전체 길이(늘 같다) */
export const TOTAL = L0 + HEAD_H + FREE0;
/** 조이며 머리를 지나간 길이 */
export const travel = (u: number): number => L0 - loopLen(u);
export const PITCH = travel(1) / TEETH_PULL;
/** 머리 위로 빠진 끝 길이 */
export const freeLen = (u: number): number => FREE0 + travel(u);

/** 띠 가운데선. 자리 s(머리에 붙은 뿌리에서 잰 띠 길이)를 주면 [x, y, 진행 x, 진행 y] */
export function bandPath(u: number): (s: number) => [number, number, number, number] {
  const pts = loopPts(u);
  const hy = headY(u);
  // 머리를 지나 곧게 오른 뒤, 오른쪽으로 천천히 휜다
  const straight = HEAD_H + 0.12;
  pts.push([0, hy + straight]);
  const BR = 0.42;
  for (let i = 1; i <= 80; i++) {
    const a = ((110 * DEG) * i) / 80;
    pts.push([BR - BR * Math.cos(a), hy + straight + BR * Math.sin(a)]);
  }
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  return (s: number) => {
    let lo = 0;
    let hi = pts.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (acc[m]! <= s) lo = m;
      else hi = m;
    }
    const a = pts[lo]!;
    const b = pts[hi]!;
    const d = acc[hi]! - acc[lo]! || 1;
    const k = (s - acc[lo]!) / d;
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[0] - a[0]) / d, (b[1] - a[1]) / d];
  };
}

/** 톱니 한 칸의 높이. a = 칸 아랫면에서 잰 거리: 아랫면은 곧게 서고 윗면은 비스듬하다 */
export function toothDepth(a: number): number {
  const x = mod(a, PITCH);
  if (x <= 0.012) return TOOTH_H;
  if (x >= PITCH - 0.006) return 0;
  return TOOTH_H * (1 - (x - 0.012) / (PITCH - 0.018));
}

/** 톱니 비탈에 밀린 혀의 각(도). 혀끝이 늘 톱니 겉면을 따라간다 */
export function pawlRide(u: number): number {
  const [x0, y0] = TIP;
  const r = Math.hypot(x0, y0);
  const phi = Math.atan2(y0, x0);
  let th = 0;
  for (let i = 0; i < 4; i++) {
    const yTip = HINGE[1] + x0 * Math.sin(th) + y0 * Math.cos(th);
    const d = toothDepth(PITCH - 0.003 - travel(u) + (yTip - TIP_Y));
    th = Math.acos((x0 - d) / r) - phi;
  }
  return th / DEG;
}
/** 혀(와 한 몸인 해제 레버)의 각(도) */
export const pawlDeg = (u: number, v: number): number => Math.max(pawlRide(u), REL_DEG * clamp(v, 0, 1));

/** 전선 3가닥 중심(위 · 왼아래 · 오른아래) — 서로 맞닿아 포개지고, 아래 둘은 무게로 띠 안쪽(톱니 끝)에 얹힌다 */
export function cableCenters(u: number): P2[] {
  const d = loopR(u) - BAND_T / 2 - TOOTH_H - CABLE_R;
  const yb = loopCy(u) - Math.sqrt(d * d - CABLE_R * CABLE_R);
  return [
    [0, yb + Math.sqrt(3) * CABLE_R],
    [-CABLE_R, yb],
    [CABLE_R, yb]
  ];
}
/** 띠 밖으로 나간 전선이 바닥에 내려앉는 비율(자리 z) */
export const droop = (z: number): number => smooth((Math.abs(z) - 0.14) / 0.56);
export const CABLE_Z = 0.76; // 전선 토막의 반 길이
