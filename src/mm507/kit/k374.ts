// 374 발판에서 축 돌리기 — 시간표(결정적)와 띠 위 표시 자리. 설계표 docs/mm507-sheets/374.md
import { circleIntersect, type V2 } from './index';

export const K374 = {
  S: [0.15, 2.4] as V2, // 축
  O: [0.95, 0.5] as V2, // 발판 축
  ECC: 0.27, // 축에서 편심 중심까지
  ELL: 1.1, // 발판 축에서 롤러 중심까지
  D: 1.64, // 편심 중심–롤러 중심 거리(띠 길이 보존으로 늘 같음)
  RB: 0.556, // 편심 띠 중심 반지름
  RR: 0.156, // 롤러 띠 중심 반지름
  BELT_L: 5.6149,
  PSI0: -1.890308,
  KR: 3.564103, // 0.556 / 0.156
  Z_BAND: 0.1
} as const;

export interface State374 {
  th: number;
  E: V2;
  P: V2;
  gamma: number;
  psi: number;
  u: number;
  roller: number;
  torque: number;
}

export function state374(t: number): State374 {
  const th = (Math.PI / 2) * t;
  const E: V2 = [K374.S[0] + K374.ECC * Math.cos(th), K374.S[1] + K374.ECC * Math.sin(th)];
  const P = circleIntersect(K374.O, K374.ELL, E, K374.D, true) ?? [-0.1, 0.8];
  const gamma = Math.atan2(P[1] - K374.O[1], P[0] - K374.O[0]);
  const psi = Math.atan2(P[1] - E[1], P[0] - E[0]);
  const d = psi - K374.PSI0;
  const raw = K374.RB * (th - d);
  const u = ((raw % K374.BELT_L) + K374.BELT_L) % K374.BELT_L;
  const roller = d + K374.KR * (th - d);
  const torque = (E[0] - K374.S[0]) * (P[1] - E[1]) - (E[1] - K374.S[1]) * (P[0] - E[0]);
  return { th, E, P, gamma, psi, u, roller, torque };
}

/** 닫힌 점열 위 호 길이 u(표준 띠 길이 기준)의 자리: 앞뒤 half 만큼 떨어진 두 점의 현 가운데와 방향 */
export function markPose374(path: V2[], u: number, half = 0.03): { x: number; y: number; ang: number } {
  const n = path.length;
  const cum: number[] = [0];
  for (let i = 1; i <= n; i++) {
    const a = path[i - 1]!;
    const b = path[i % n]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const L = cum[n]!;
  const at = (s0: number): V2 => {
    const s = ((s0 % L) + L) % L;
    let i = 0;
    while (i < n - 1 && cum[i + 1]! < s) i++;
    const a = path[i]!;
    const b = path[(i + 1) % n]!;
    const seg = Math.max(1e-9, cum[i + 1]! - cum[i]!);
    const f = (s - cum[i]!) / seg;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  const s = (u / K374.BELT_L) * L;
  const p = at(s - half);
  const q = at(s + half);
  return { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, ang: Math.atan2(q[1] - p[1], q[0] - p[0]) };
}
