// 158 돌려 조이는 신발 끈 — 식(three 없음). 설계표 docs/modern100-sheets/158.md 「업그레이드 결과」
// 좌표는 「끈 면」: 신발 등의 평평한 비탈. lx = 비탈을 따라 발끝 쪽, z = 폭 방향, ly = 비탈에 수직. 원점은 다이얼 축.
// 다이얼을 돌리면 감개에 끈의 두 끝이 함께 감긴다: 감긴 길이 = 2·(감개 반지름)·(돌린 각).
export const T = 10;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const RAIL_IN0 = 0.24; //      열림 때 레일 안면 z (±0.24 — 폭 0.48)
export const RAIL_SLIDE = 0.08; //    레일이 안쪽으로 미끄러진 거리
export const GUIDE_IN = 0.06; //      레일 안면에서 끈까지
export const GUIDE_HALF = 0.045; //   끈이 고리 속을 지나는 길이의 절반
export const GUIDE_X: readonly number[] = [0.32, 0.58, 0.84]; // 끈 고리 lx
export const PORT: [number, number] = [0.182, 0.088]; // 끈 구멍 (lx, |z|) — 다이얼 몸통 벽의 구멍
export const TEETH = 12; //           톱니바퀴 이 수
export const PITCH = 360 / TEETH;
export const THETA_MAX = 330; //      끝까지 조일 때 다이얼이 도는 각(이 11개)
export const STROKES = 3; //          손가락이 나누어 돌리는 횟수
export const STROKE = THETA_MAX / STROKES; // 한 번에 돌리는 각
export const LIFT = 0.06; //          다이얼을 당겨 올리는 높이

/** 레일 안면 z 절대값 (u=1 조임 0.16 · u=0 열림 0.24) */
export const railHalf = (u: number): number => RAIL_IN0 - RAIL_SLIDE * clamp(u, 0, 1);
/** 폭 (두 레일 안면 사이) */
export const width = (u: number): number => 2 * railHalf(u);

/**
 * 끈 구멍 → 고리 여섯(고리마다 들어가는 점·나오는 점) → 끈 구멍. [lx, z] 열네 점.
 * 앞의 끝(-z)에서 시작해 지그재그로 갔다가 되돌아온다.
 */
export function lacePath(u: number): [number, number][] {
  const z = railHalf(u) + GUIDE_IN;
  const [g0, g1, g2] = GUIDE_X as [number, number, number];
  const h = GUIDE_HALF;
  return [
    [PORT[0], -PORT[1]],
    [g0 - h, -z],
    [g0 + h, -z],
    [g1 - h, z],
    [g1 + h, z],
    [g2 - h, -z],
    [g2 + h, -z],
    [g2 + h, z],
    [g2 - h, z],
    [g1 + h, -z],
    [g1 - h, -z],
    [g0 + h, z],
    [g0 - h, z],
    [PORT[0], PORT[1]]
  ];
}

/** 다이얼 밖에 나와 있는 끈 길이 */
export function laceLen(u: number): number {
  const p = lacePath(u);
  let s = 0;
  for (let i = 1; i < p.length; i++) s += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]);
  return s;
}

/** 감개에 감긴 길이 */
export const wound = (u: number): number => laceLen(0) - laceLen(u);

/** 감긴 끈의 평균 반지름 — 끝까지 조였을 때 꼭 THETA_MAX 가 되는 값(약 0.074) */
export const WIND_R = (laceLen(0) - laceLen(1)) / (2 * THETA_MAX * DEG);

/** 다이얼 각(도, 조이는 쪽 +) — 감긴 길이에서 나온다 */
export const dialAngle = (u: number): number => wound(u) / (2 * WIND_R) / DEG;

/** 다이얼 각이 theta 가 되는 조임 u (dialAngle 의 거꾸로, 이분법) */
export function uOfAngle(theta: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (dialAngle(m) < theta) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** 멈춤쇠 끝이 올라간 정도 0~1: 이 하나를 지나는 동안 천천히 오르고 끝에서 뚝 떨어진다 */
export const toothRise = (theta: number): number => mod(theta / PITCH + 1e-6, 1);

export interface State {
  u: number; //    조임 0~1
  lift: number; // 다이얼을 당겨 올린 정도 0~1
}

export interface Hand {
  away: number; // 0 다이얼에 손가락이 온 자리 ~ 1 치운 자리(안 보임)
  grip: number; // 0 벌림 ~ 1 쥠
  rot: number; //  손가락 끝의 돌아간 각(도). 조이는 동안 +55 → −55
}

const ramp = (c: number, a: number, b: number): number => smooth((c - a) / (b - a));

/** 돌리기 세 번의 시작 시각(한 번에 1초), 사이 0.6초 동안 손가락을 되돌린다 */
const TURN0: readonly number[] = [0.5, 2.1, 3.7];

/**
 * 자동 시간표(T = 10초)
 * 0~0.5 손가락이 와서 잡음 · 0.5~4.7 세 번 나누어 조임 · 4.7~5.2 손 뗌 · ~6 유지
 * 6~6.5 다시 잡음 · ~7 당겨 올림 · ~8.2 풀림 · ~8.8 올린 채 · ~9.3 눌러 넣음 · ~9.8 손 뗌
 */
export function stateAt(t: number): State {
  const c = mod(t, T);
  if (c < 6.5) {
    let th = 0;
    for (const t0 of TURN0) th += STROKE * ramp(c, t0, t0 + 1);
    return { u: th <= 0 ? 0 : th >= THETA_MAX - 1e-6 ? 1 : uOfAngle(th), lift: 0 };
  }
  if (c < 7) return { u: 1, lift: ramp(c, 6.5, 7) };
  if (c < 8.2) return { u: 1 - ramp(c, 7, 8.2), lift: 1 };
  if (c < 8.8) return { u: 0, lift: 1 };
  if (c < 9.3) return { u: 0, lift: 1 - ramp(c, 8.8, 9.3) };
  return { u: 0, lift: 0 };
}

export function handAt(t: number): Hand {
  const c = mod(t, T);
  const half = STROKE / 2;
  if (c < 4.7) {
    let rot = half;
    let grip = ramp(c, 0.25, 0.5);
    for (let k = 0; k < STROKES; k++) {
      const t0 = TURN0[k]!;
      if (c >= t0 && c < t0 + 1) rot = half - STROKE * ramp(c, t0, t0 + 1);
      else if (c >= t0 + 1 && (k === STROKES - 1 || c < t0 + 1.6)) {
        if (k === STROKES - 1) rot = -half;
        else {
          rot = -half + STROKE * ramp(c, t0 + 1.1, t0 + 1.5);
          grip = 1 - ramp(c, t0 + 1, t0 + 1.12) + ramp(c, t0 + 1.48, t0 + 1.6);
        }
      }
    }
    return { away: 1 - ramp(c, 0, 0.4), grip, rot };
  }
  if (c < 6) return { away: ramp(c, 4.75, 5.3), grip: 1 - ramp(c, 4.7, 4.85), rot: -half };
  // 당겨 올리고, 풀리는 동안은 손가락을 벌려 다이얼이 헛돌게 두었다가, 다시 눌러 넣는다
  const grip = ramp(c, 6.3, 6.5) - ramp(c, 7, 7.15) + ramp(c, 8.6, 8.8) - ramp(c, 9.3, 9.45);
  return { away: 1 - ramp(c, 6, 6.4) + ramp(c, 9.35, 9.8), grip, rot: 0 };
}
