// 125 비행기 착륙 장치 — 식(three 없음). 설계표 docs/modern100-sheets/125.md
// 좌표: 옆에서 본 (x, y). 다리 각 φ 는 다리 축 Tl 둘레, + 는 뒤(+x)로 접힘(다리 그룹 rotation.z = φ).
// 모든 자세는 「접힘 길 위치 q」(초) 하나로 정해진다: q 0 = 내려 잠김, 0~0.8 = 잠금 풀기(위 막대 θu), 0.8~4.8 = 접기(다리 φ 0→92°), 4.8 = 접힘.
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const PERIOD = 16;
export const TL: V2 = [-0.45, 2.55];
export const S: V2 = [0.4, 2.8];
export const A = 0.655; // 위 막대
export const B = 0.9855; // 아래 막대
export const QLOC = 1.15; // 다리 축 → 아래 막대가 붙는 점(다리 로컬 (0, −1.15))
export const THETA_LOCK = -117.264 * DEG;
export const THETA_STRAIGHT = -121.264 * DEG;
export const OVER = 4 * DEG;
export const UNLOCK_DEG = 8;
export const PHI_MAX = 92 * DEG;
export const Q_UNLOCK = 0.8;
export const Q_FOLD = 4;
export const Q_TOTAL = Q_UNLOCK + Q_FOLD; // 4.8

export const U: V2 = [-1.45, 2.5]; // 주 실린더 몸통 쪽
export const MAIN_LEG: V2 = [0, -0.4]; // 주 실린더 다리 쪽(다리 로컬)
export const SPRING_LEG: V2 = [0.2, -1.4]; // 잠금 용수철 다리 쪽(다리 로컬)
export const W: V2 = [0.95, 3.05]; // 풀림 실린더 몸통 쪽
export const UNLOCK_ARM = 0.3; // 풀림 실린더가 위 막대에 붙는 점(S 에서)

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const smooth = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};

/** 두 원(c0, r0)·(c1, r1)의 교점 둘. 닿지 않으면 가장 가까운 점 하나를 두 번 */
export function circleHits(c0: V2, r0: number, c1: V2, r1: number): [V2, V2] {
  const dx = c1[0] - c0[0];
  const dy = c1[1] - c0[1];
  const d = Math.hypot(dx, dy);
  const a = (r0 * r0 - r1 * r1 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r0 * r0 - a * a));
  const mx = c0[0] + (a * dx) / d;
  const my = c0[1] + (a * dy) / d;
  return [
    [mx + (h * dy) / d, my - (h * dx) / d],
    [mx - (h * dy) / d, my + (h * dx) / d]
  ];
}

/** 다리 로컬 점 (lx, ly) 의 세계 좌표(다리 각 φ) */
export function legPoint(phi: number, lx: number, ly: number): V2 {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  return [TL[0] + lx * c - ly * s, TL[1] + lx * s + ly * c];
}

const cross = (a: V2, b: V2): number => a[0] * b[1] - a[1] * b[0];
const sub = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]];

export const kneeAt = (thetaU: number): V2 => [S[0] + A * Math.cos(thetaU), S[1] + A * Math.sin(thetaU)];
export const K0: V2 = kneeAt(THETA_LOCK);
const Q0: V2 = legPoint(0, 0, -QLOC);
/** (나)에서 무릎이 있는 쪽: 곧은 자세 선 S→Q 에 대해 잠김 무릎 K0 의 반대편(부호) */
const FOLD_SIDE = -Math.sign(cross(sub(Q0, S), sub(K0, S)));

export interface Pose {
  phi: number;
  thetaU: number;
  K: V2;
  Q: V2;
}

/** (가) 위 막대 각 θu 를 알 때: Q 는 |φ| 가 작은 교점 */
export function poseFromTheta(thetaU: number): Pose {
  const K = kneeAt(thetaU);
  const [p, q] = circleHits(TL, QLOC, K, B);
  const phiOf = (v: V2): number => Math.atan2(v[0] - TL[0], -(v[1] - TL[1]));
  const f1 = phiOf(p);
  const f2 = phiOf(q);
  const Q = Math.abs(f1) <= Math.abs(f2) ? p : q;
  return { phi: Math.abs(f1) <= Math.abs(f2) ? f1 : f2, thetaU, K, Q };
}

/** (나) 다리 각 φ 를 알 때: K 는 원(S, a)과 원(Q, b)의 교점 중 잠김 반대쪽 */
export function poseFromPhi(phi: number): Pose {
  const Q = legPoint(phi, 0, -QLOC);
  const [p, q] = circleHits(S, A, Q, B);
  const sp = Math.sign(cross(sub(Q, S), sub(p, S)));
  const K = sp === FOLD_SIDE ? p : q;
  let th = Math.atan2(K[1] - S[1], K[0] - S[0]);
  if (th > 0) th -= 2 * Math.PI; // −180° 보다 더 돌면 −184° 처럼 이어서 센다
  return { phi, thetaU: th, K, Q };
}

/** 접힘 길 위치 q(0~4.8)의 자세 */
export function poseAtQ(q0: number): Pose {
  const q = clamp(q0, 0, Q_TOTAL);
  if (q <= Q_UNLOCK) return poseFromTheta(THETA_LOCK - UNLOCK_DEG * DEG * smooth(q / Q_UNLOCK));
  return poseFromPhi(PHI_MAX * smooth((q - Q_UNLOCK) / Q_FOLD));
}

/** 자동 움직임: 시각 t → 길 위치 q (되풀이 16초) */
export function autoQ(t: number): number {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  if (c < 1.5) return 0;
  if (c < 1.5 + Q_TOTAL) return c - 1.5;
  if (c < 8.5) return Q_TOTAL;
  if (c < 8.5 + Q_TOTAL) return Q_TOTAL - (c - 8.5);
  return 0;
}

/** 자동 움직임의 상태 글자 번호: 0 잠김 · 1 잠금 풀기 · 2 접는 중 · 3 접힘 · 4 펴는 중 · 5 잠그는 중 */
export function autoPhase(t: number): number {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  if (c < 1.5) return 0;
  if (c < 2.3) return 1;
  if (c < 6.3) return 2;
  if (c < 8.5) return 3;
  if (c < 12.5) return 4;
  if (c < 13.3) return 5;
  return 0;
}

/** 길 위 위치 q 와 움직이는 방향 dir(+1 접는 쪽, −1 펴는 쪽, 0 멈춤)로 상태 번호 */
export function phaseOf(q: number, dir: number): number {
  if (dir === 0) return q < 0.01 ? 0 : q > Q_TOTAL - 0.01 ? 3 : q <= Q_UNLOCK ? 1 : 2;
  if (dir > 0) return q < Q_UNLOCK ? 1 : q < Q_TOTAL - 0.001 ? 2 : 3;
  return q > Q_UNLOCK ? 4 : q > 0.001 ? 5 : 0;
}

export const PHASE_NAMES = ['잠김', '잠금 풀기', '접는 중', '접힘', '펴는 중', '잠그는 중'] as const;

/** 길이: 주 실린더, 잠금 용수철, 풀림 실린더 */
export function lengths(p: Pose): { main: number; spring: number; unlock: number } {
  const m = legPoint(p.phi, MAIN_LEG[0], MAIN_LEG[1]);
  const sp = legPoint(p.phi, SPRING_LEG[0], SPRING_LEG[1]);
  const ua: V2 = [S[0] + UNLOCK_ARM * Math.cos(p.thetaU), S[1] + UNLOCK_ARM * Math.sin(p.thetaU)];
  return {
    main: Math.hypot(m[0] - U[0], m[1] - U[1]),
    spring: Math.hypot(sp[0] - p.K[0], sp[1] - p.K[1]),
    unlock: Math.hypot(ua[0] - W[0], ua[1] - W[1])
  };
}

/** 곧은 자세를 넘은 각(도): + 가 잠김 쪽 */
export const overDeg = (thetaU: number): number => (thetaU - THETA_STRAIGHT) / DEG;
