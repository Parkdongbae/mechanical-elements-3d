// 180 턱 넘는 여섯 바퀴 로봇 — 식(three 없음). 설계표 docs/modern100-sheets/180.md 「업그레이드 결과」
// 단단한 팔로 이루어진 로커-보기: 팔 길이는 늘 그대로이고, 바퀴 여섯이 땅에 닿는 조건 여섯 개로
// 몸체 높이·옆 기울기·좌우 흔들 팔 각·좌우 바퀴 틀 각(여섯 모르는 값)을 푼다. 몸체 각 = 좌우 흔들 팔 각의 평균(차동 막대).
// 좌표: x 앞, y 위, z 보는 쪽(+z = 턱이 있는 쪽). 흔들 팔 축이 원점.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const RAD = Math.PI / 180;

export const T = 15; //        자동 주기(초)
export const G = 0.2; //       땅 높이
export const R = 0.18; //      바퀴 반지름(돌기 끝)
export const WHEEL_W = 0.1; // 바퀴 반폭
export const CROWN = 0.008; // 바퀴 가장자리가 가운데보다 낮은 만큼
export const TRACK = 0.72; //  바퀴 가운데 z(좌우 ±)

/** 흔들 팔(축이 원점): 앞바퀴 축, 바퀴 틀 축 */
export const FRONT: readonly [number, number] = [0.7, -0.4];
export const BOGIE: readonly [number, number] = [-0.35, -0.2];
/** 바퀴 틀(바퀴 틀 축이 원점): 중간·뒤 바퀴 축 */
export const MID: readonly [number, number] = [0.35, -0.2];
export const REAR: readonly [number, number] = [-0.35, -0.2];

/** 차동 막대: 흔들 팔 뿔 높이, 막대 반길이, 이음 막대 길이 */
export const HORN = 0.26;
export const BAR_B = 0.465;
export const LINK = 0.14;

/** 턱(바위): 높이, 윗면 둥근 모서리 원의 가운데 ±x 와 반지름, 비탈 각 */
export const ROCK_H = 0.27;
export const ROCK_A = 0.05;
export const ROCK_RHO = 0.05;
export const ROCK_TH = 55 * RAD;
export const ROCK_FOOT = ROCK_A + ROCK_RHO * Math.sin(ROCK_TH) + (ROCK_H - ROCK_RHO + ROCK_RHO * Math.cos(ROCK_TH)) / Math.tan(ROCK_TH);

export const X_END = 1.22; // 흔들 팔 축의 x: −1.22 → +1.22

/** 땅(rock = 턱이 있는 쪽)에 닿은 반지름 r 바퀴의 축 높이. out 에 닿은 곳 방향(축 → 땅)을 적는다 */
export function axleY(x: number, r: number, rock: boolean, out?: [number, number]): number {
  const floor = G + r;
  if (out) {
    out[0] = 0;
    out[1] = -1;
  }
  if (!rock) return floor;
  const dx = Math.abs(x) - ROCK_A;
  const sg = Math.sign(x);
  const q = r + ROCK_RHO;
  const base = G + ROCK_H - ROCK_RHO;
  const lim = q * Math.sin(ROCK_TH);
  if (dx <= 0) return base + q;
  if (dx <= lim) {
    const y = base + Math.sqrt(q * q - dx * dx);
    if (y <= floor) return floor;
    if (out) {
      out[0] = (-sg * dx) / q;
      out[1] = (base - y) / q;
    }
    return y;
  }
  const y = base + q * Math.cos(ROCK_TH) - (dx - lim) * Math.tan(ROCK_TH);
  if (y <= floor) return floor;
  if (out) {
    out[0] = -sg * Math.sin(ROCK_TH);
    out[1] = -Math.cos(ROCK_TH);
  }
  return y;
}

/** 옆으로 phi 기운 바퀴의 닿는 반지름 */
export const rollR = (phi: number): number => Math.max(R * Math.cos(phi), (R - CROWN) * Math.cos(phi) + WHEEL_W * Math.abs(Math.sin(phi)));

/** 흔들 팔 각 a, 바퀴 틀 각 b(둘 다 땅 기준)일 때 축 셋의 자리(앞·중간·뒤) */
export function axles(a: number, b: number): [number, number][] {
  const rot = (p: readonly [number, number], t: number): [number, number] => [p[0] * Math.cos(t) - p[1] * Math.sin(t), p[0] * Math.sin(t) + p[1] * Math.cos(t)];
  const f = rot(FRONT, a);
  const p = rot(BOGIE, a);
  const m = rot(MID, b);
  const r = rot(REAR, b);
  return [f, [p[0] + m[0], p[1] + m[1]], [p[0] + r[0], p[1] + r[1]]];
}

/** 한쪽: 바퀴 셋이 모두 땅에 닿는 [흔들 팔 축 높이, 흔들 팔 각, 바퀴 틀 각] */
function solveSide(X: number, phi: number, rock: boolean, g0: [number, number, number]): [number, number, number] {
  const r = rollR(phi);
  const c = Math.cos(phi);
  const f = (v: [number, number, number]): [number, number, number] => {
    const p = axles(v[1], v[2]);
    return p.map(([x, y]) => v[0] + y * c - axleY(X + x, r, rock)) as [number, number, number];
  };
  const v: [number, number, number] = [...g0];
  for (let it = 0; it < 40; it++) {
    const e = f(v);
    if (Math.max(...e.map(Math.abs)) < 1e-9) break;
    const J: number[][] = [];
    for (let k = 0; k < 3; k++) {
      const w: [number, number, number] = [...v];
      w[k]! += 1e-6;
      const d = f(w);
      J.push(d.map((q, i) => (q - e[i]!) / 1e-6));
    }
    const det = (p: number[], q: number[], s: number[]): number =>
      p[0]! * (q[1]! * s[2]! - q[2]! * s[1]!) - p[1]! * (q[0]! * s[2]! - q[2]! * s[0]!) + p[2]! * (q[0]! * s[1]! - q[1]! * s[0]!);
    const D = det(J[0]!, J[1]!, J[2]!);
    const k = it < 12 ? 1 : 0.5; // 꺾인 곳에서 오가면 반 걸음
    v[0] -= (k * det(e, J[1]!, J[2]!)) / D;
    v[1] -= (k * det(J[0]!, e, J[2]!)) / D;
    v[2] -= (k * det(J[0]!, J[1]!, e)) / D;
  }
  return v;
}

export interface Pose180 {
  x: number; //   흔들 팔 축 x(= 주행한 자리)
  y: number; //   흔들 팔 축 높이(로봇 가운데)
  phi: number; // 옆 기울기
  aN: number; //  턱 쪽 흔들 팔 각
  bN: number; //  턱 쪽 바퀴 틀 각
  aF: number; //  반대쪽
  bF: number;
  s: number[]; // 바퀴 여섯이 굴러간 길이(턱 쪽 앞·중간·뒤, 반대쪽 앞·중간·뒤)
}
const N = 1600;
const rows: number[][] = []; // x y phi aN bN aF bF s0..s5
const time: number[] = [];

/** 자리마다 한 번만 풀어 표로 만든다. 가장 빨리 구르는 바퀴의 빠르기가 고르게 자리를 나눈다 */
function build(): void {
  let near: [number, number, number] = [G + R + 0.4, 0, 0];
  let far: [number, number, number] = [G + R + 0.4, 0, 0];
  let phi = 0;
  let old: [number, number][] | null = null;
  const s = [0, 0, 0, 0, 0, 0];
  let t = 0;
  for (let i = 0; i <= N; i++) {
    const X = -X_END + (2 * X_END * i) / N;
    for (let k = 0; k < 8; k++) {
      near = solveSide(X, phi, true, near);
      far = solveSide(X, phi, false, far);
      phi = Math.asin((far[0] - near[0]) / (2 * TRACK));
    }
    const now: [number, number][] = [];
    for (const [v, c] of [
      [near, Math.cos(phi)],
      [far, Math.cos(phi)]
    ] as const)
      for (const [px, py] of axles(v[1], v[2])) now.push([X + px, v[0] + py * c]);
    if (old) {
      let fast = 0;
      for (let k = 0; k < 6; k++) {
        const d = Math.hypot(now[k]![0] - old[k]![0], now[k]![1] - old[k]![1]);
        s[k]! += d;
        fast = Math.max(fast, d);
      }
      t += fast;
    }
    old = now;
    time.push(t);
    rows.push([X, (near[0] + far[0]) / 2, phi, near[1], near[2], far[1], far[2], ...s]);
  }
  for (let i = 0; i <= N; i++) time[i]! /= t;
}
build();

/** 주행 비율 u(0 = 턱 앞, 1 = 턱을 넘은 뒤) → 자세 */
export function poseAt(u: number): Pose180 {
  const w = clamp(u, 0, 1);
  let lo = 0;
  let hi = N;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (time[m]! <= w) lo = m;
    else hi = m;
  }
  const f = (w - time[lo]!) / (time[hi]! - time[lo]!);
  const v = rows[lo]!.map((a, i) => a + (rows[hi]![i]! - a) * f);
  return { x: v[0]!, y: v[1]!, phi: v[2]!, aN: v[3]!, bN: v[4]!, aF: v[5]!, bF: v[6]!, s: v.slice(7) };
}

const GO0 = 0.5;
const GO1 = 7.1;
const BACK0 = 8.0;
const BACK1 = 14.6;
/** 처음과 끝만 부드러운 고른 빠르기 */
const ease = (p: number): number => {
  const q = clamp(p, 0, 1);
  const e = 0.08;
  const v = 1 / (1 - e);
  if (q < e) return (v * q * q) / (2 * e);
  if (q > 1 - e) return 1 - (v * (1 - q) * (1 - q)) / (2 * e);
  return v * (q - e / 2);
};
/** 자동: 잠깐 섬 → 앞으로 턱을 넘음 → 잠깐 섬 → 뒤로 되넘어옴 */
export function driveOf(t: number): number {
  const q = mod(t, T);
  return q < BACK0 ? ease((q - GO0) / (GO1 - GO0)) : 1 - ease((q - BACK0) / (BACK1 - BACK0));
}
