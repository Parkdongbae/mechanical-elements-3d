// 135 흔들어 줄 세우는 부품 공급기 — 식(three 없음). 설계표 docs/modern100-sheets/135.md
// 그릇 로컬 좌표: 점 (r cosA, y, −r sinA), 각 A 는 위에서 보아 +x 에서 반시계(= 부품이 가는 쪽, 앞). 그릇 묶음 rotation.y = +ROT·e 가 A 를 키운다.
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const smooth = (a: number, b: number, x: number): number => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

/** 그릇 가운데(세계 x·z) */
export const CB: [number, number] = [-0.5, -0.1];

// ───────────── 떨림 ─────────────
/** 1초에 4번(실제는 1초에 수십~백여 번) */
export const FREQ = 4;
export const PHI_RATE = TAU * FREQ;
export const ROT = 0.04178; // 그릇 회전(라디안)·e  = 2.393°
export const DY = 0.0068; // 위로 e
export const DX = 0.0188; // 곧은 길이 앞(+x)으로 e (판 용수철 끝의 움직임 폭 .02 를 20°로 나눈 값)
export const phiOf = (t: number): number => PHI_RATE * t;
/** 그릇의 변위(앞·위 +). 세기 amp 0~1 */
export const eOf = (amp: number, phi: number): number => amp * Math.sin(phi);
/**
 * 전자석 전류: 그릇이 뒤·아래로 물러나는 동안(e 가 줄어드는 φ π/2~3π/2) 당기고, 되밀리는 동안 끊는다.
 * 설계표는 max(0, −sinφ) 였으나 그러면 그릇이 앞·위로 되밀리는 구간(3π/2~2π)에도 전류가 흘러 움직이는 쪽과 반대로 당긴다 → −cosφ 로 고침.
 */
export const iOf = (amp: number, phi: number): number => amp * Math.max(0, -Math.cos(phi));

// ───────────── 부품의 줄 ─────────────
export const V_AUTO = 0.6;
/** 부품이 오르는 빠르기. 30% 아래에서는 0 */
export const vOf = (amp: number): number => V_AUTO * Math.max(0, (amp - 0.3) / 0.7);
export const GAP = 0.3;
export const L_ALL = 8.9079; // 다음 기계 속으로 들어가 숨는 곳
export const SP = 0.85152; // 길 중간(r .85)의 나선 길이/라디안
export const RISE = 0.05093;
export const Y0 = 0.84;
export const A_END = 2.5 * Math.PI;
export const L_TRACK = A_END * SP; // 6.6879
export const S_FALL = 5.6797; // 가로 부품이 떨어지는 곳
export const R_LONG = 0.91;
export const R_CROSS = 0.87;
export const HALF_H = 0.025;
export const trackTop = (a: number): number => Y0 + RISE * a;
export const slopeAt = (r: number): number => Math.atan(RISE / r);
/** 나선 길 안쪽 가장자리 */
export function rIn(a: number): number {
  if (a <= 6.55) return 0.75;
  if (a >= 6.7) return 0.9;
  return 0.75 + (0.15 * (a - 6.55)) / 0.15;
}
export const modK = (k: number): number => ((k % 12) + 12) % 12;
export const isCross = (k: number): boolean => {
  const m = modK(k);
  return m === 1 || m === 4 || m === 5 || m === 9;
};
/** 깡충: 높이(양쪽 끝 amp 0 / v 0 에서 0), 길 위 앞뒤 미끄러짐 */
export const hopScale = (v: number): number => clamp(v / 0.06, 0, 1);
export const hopH = (amp: number, phi: number, v: number): number => 0.02 * amp * ((1 - Math.cos(phi)) / 2) * hopScale(v);
export const slideOff = (v: number, phi: number): number => (v / PHI_RATE) * Math.sin(phi);

/** 그릇 속 바닥 높이(가운데 .95 → r .75 에서 .84 → 바깥 평평) */
export const floorY = (r: number): number => (r <= 0.75 ? 0.95 - (0.11 * r) / 0.75 : 0.84);
const ext = (beta: number): number => 0.07 * Math.sin(beta) + HALF_H * Math.cos(beta);

export interface FallRec {
  /** 떨어지기 시작한 시각 */
  tf: number;
  /** 그때의 오르는 빠르기와 떨림 세기 */
  vf: number;
  af: number;
}

/** 떨어지는 부품이 더미에 닿는 τ(초). y0 = 떨어지기 시작하는 가운데 높이 */
export function landTau(y0: number): number {
  for (let tau = 0.15; tau < 1.2; tau += 0.002) {
    const beta = (Math.PI / 2) * Math.min(1, tau / 0.35);
    const r = R_CROSS - 0.8 * tau;
    if (y0 - 1.5 * tau * tau - ext(beta) <= floorY(r) + 0.0005) return tau;
  }
  return 1.2;
}
export const SHRINK_T = 0.3;
/** 떨어지는 부품이 어떤 경우에도 끝나는 τ 의 위쪽 한계 */
export const FALL_MAX_T = 0.8;
/** 가로 부품이 떨어지는 곳을 넘어서 아직 떨어지는 중이었을 수 있는 흐른 거리(자동 빠르기 기준) */
export const FALL_WINDOW = V_AUTO * FALL_MAX_T;

export interface Pose {
  /** 그릇 로컬 자리(곧은 길 쪽이면 세계 x = CB[0] + x + DX·e …) */
  x: number;
  y: number;
  z: number;
  /** 오일러(YXZ): 로컬 x 둘레 / y 둘레(yaw) / z 둘레 */
  ex: number;
  ey: number;
  ez: number;
  scale: number;
  /** 0 이면 그릇 묶음을 따르고 1 이면 곧은 길 묶음을 따른다 */
  w: number;
  /** 떨어지는 중이면 τ, 아니면 −1 */
  tau: number;
}

const polar = (r: number, A: number): [number, number] => [r * Math.cos(A), -r * Math.sin(A)];

/** 떨어지기 시작하는 순간의 자리(a0, y0) — 보이던 그 자리에서 이어진다 */
export function fallStart(rec: FallRec): { a0: number; y0: number } {
  const phi = phiOf(rec.tf);
  const a0 = (S_FALL - slideOff(rec.vf, phi)) / SP;
  const y0 = trackTop(a0) + HALF_H / Math.cos(slopeAt(R_CROSS)) + hopH(rec.af, phi, rec.vf);
  return { a0, y0 };
}

/** 떨어지기 시작한 뒤 이 시간(τ)이 지나면 부품이 사라진다 */
export const fallEnd = (rec: FallRec): number => landTau(fallStart(rec).y0) + SHRINK_T;

/** 자동 움직임(속도 .6)에서 이 부품이 떨어지기 시작한 시각 기록 */
export const autoFall = (sk: number, tm: number): FallRec => ({ tf: tm - (sk - S_FALL) / V_AUTO, vf: V_AUTO, af: 1 });

/**
 * 부품 k 의 자리. sk = Dv − .3k(흐르는 자리), phi = 지금 떨림 위상, v·amp = 지금 빠르기·세기.
 * 가로 부품이 S_FALL 을 넘었으면 rec(떨어지기 시작한 기록)이 있어야 하고, 없으면 이미 사라진 것(null).
 * 보이지 않으면 null.
 */
export function partPose(k: number, sk: number, phi: number, v: number, amp: number, rec: FallRec | null, tm: number): Pose | null {
  if (sk < 0 || sk > L_ALL) return null;
  const cross = isCross(k);
  if (cross && sk >= S_FALL) {
    if (rec === null) return null;
    const tau = tm - rec.tf;
    if (tau < 0) return null; // 되감기에서 아직 떨어지기 전(길 위의 자리는 다른 식이 맡는다)
    const { a0, y0 } = fallStart(rec);
    const tL = landTau(y0);
    if (tau >= tL + SHRINK_T) return null;
    const A = Math.PI + a0;
    const te = Math.min(tau, tL);
    const r = R_CROSS - 0.8 * te;
    const beta = (Math.PI / 2) * Math.min(1, te / 0.35);
    let y = y0 - 1.5 * te * te;
    let sc = 1;
    if (tau > tL) {
      sc = 1 - (tau - tL) / SHRINK_T;
      y = floorY(r) + ext(beta) * sc;
    }
    const [x, z] = polar(r, A);
    // 길 위에서는 길의 기울기(3.35°)만큼 앞이 들려 있었다 — 떨어지기 시작하며 0.2초 동안 풀어 한 프레임에 꺾이지 않게
    const ex = slopeAt(R_CROSS) * Math.max(0, 1 - te / 0.2);
    return { x, y, z, ex, ey: A, ez: beta, scale: Math.max(0.001, sc), w: 0, tau };
  }
  const off = slideOff(v, phi);
  const sd = sk - off;
  const hop = hopH(amp, phi, v);
  const grow = clamp(sk / 0.15, 0.001, 1);
  if (sd < L_TRACK) {
    const a = Math.max(0, sd / SP);
    const A = Math.PI + a;
    const r = cross ? R_CROSS : R_LONG;
    const sl = slopeAt(r);
    const [x, z] = polar(r, A);
    const y = trackTop(a) + HALF_H / Math.cos(sl) + hop;
    // 끝 가까이에서는 출구 앞(평평)으로 기울기를 풀어 이음매에서 꺾이지 않게
    const pitch = sl * clamp((L_TRACK - sd) / 0.15, 0, 1);
    if (cross) return { x, y, z, ex: pitch, ey: A, ez: 0, scale: grow, w: 0, tau: -1 };
    return { x, y, z, ex: 0, ey: A + Math.PI / 2, ez: pitch, scale: grow, w: 0, tau: -1 };
  }
  // 출구 앞: 그릇 로컬 (sd − L_TRACK, 1.24, .91)에서 +x 로 곧게
  const xl = sd - L_TRACK;
  return { x: xl, y: trackTop(A_END) + HALF_H + hop, z: R_LONG, ex: 0, ey: 0, ez: 0, scale: grow, w: smooth(0.35, 0.65, xl), tau: -1 };
}

// ───────────── 부품 더미 ─────────────
export const PILE_N = 24;
const frac = (x: number): number => x - Math.floor(x);
export interface PilePart {
  r: number;
  A: number;
  /** 누운 방향(yaw) */
  yaw: number;
  /** 쌓인 층(0 이면 바닥, 위 층은 .055 씩 위 — 아래 부품이 받친다) */
  layer: number;
}
/**
 * 설계표는 누운 방향 73°·i 였으나 24개를 그 방향 그대로 놓으면 14쌍이 서로 겹치고 안쪽 길 벽(r .75)에 박히는 것이 있어,
 * 방향을 가장 가까운 겹치지 않는 값으로 고르고(스크래치패드 pile.mjs) 그래도 자리가 모자란 것은 아래 부품 위에 쌓았다.
 */
const PILE_YAW = [0, 73, 146, 39, 114, 5, 78, 151, 74, 117, 161, 83, 0, 49, 72, 15, 88, 161, 43, 126, 20, 89, 166, 59];
const PILE_LAYER = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 0, 1, 0, 1, 2];
export function pilePart(i: number): PilePart {
  const r = 0.15 + 0.55 * frac(0.618034 * i);
  const A = 137.5 * DEG * i;
  return { r, A, yaw: PILE_YAW[i]! * DEG, layer: PILE_LAYER[i]! };
}
