// 181 줄 넷에 매달린 카메라 — 식(three 없음). 설계표 docs/modern100-sheets/181.md 「업그레이드 결과」
// 네 귀퉁이 기둥 밑 감개 → 기둥 꼭대기의 도르래(줄을 따라 고개를 돌린다) → 카메라 틀의 귀.
// 카메라 자리(x, y, z)에서 줄 넷의 길이를 구하고, 그 길이만큼 감개가 돈다(거꾸로 풀지 않는다).
// 좌표: x 오른쪽, y 위, z 앞(보는 쪽). 줄 번호 k: 0 뒤 왼쪽, 1 뒤 오른쪽, 2 앞 왼쪽, 3 앞 오른쪽.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const TAU = Math.PI * 2;

export type P3 = [number, number, number];

export const T = 16; //        자동 주기(초)
export const M_PER = 12; //    모형 1칸 = 12 m 로 친다(기둥 사이 30 m,높이 20 m 쯤인 작은 경기장)

export const CR = 0.009; //    줄 반지름(굵게 그림)
export const RD = 0.1; //      감개에 감긴 줄 중심선의 반지름
export const RS = 0.08; //     도르래에 걸린 줄 중심선의 반지름
export const VX = 1.25; //     줄이 똑바로 올라가는 세로선(도르래가 고개를 돌리는 축)
export const VZ = 0.95;
export const HS = 1.9; //      도르래 축 높이
export const DRUM_Y = 0.36; // 감개 축 높이
export const WRAP_PITCH = 0.026; // 한 바퀴 감길 때 옆으로 옮겨 가는 거리
export const W_MIN = 1.5; //   가장 많이 풀렸을 때도 남는 감김(바퀴)
export const L_REF = 2.36; //  W_MIN 에 해당하는 줄 길이(가장 긴 줄보다 조금 길다)
export const RIG = 1.4; //    매달린 카메라를 키운 배율(모양은 1배 치수로 적고 통째로 키운다)
export const EX0 = 0.1; //     카메라 틀 귀의 자리(1배 치수)
export const EZ0 = 0.07;
export const EX = EX0 * RIG;
export const EZ = EZ0 * RIG;

export const SX = [-1, 1, -1, 1] as const;
export const SZ = [-1, -1, 1, 1] as const;

// ───────────── 카메라가 다니는 범위(귀가 있는 틀의 높이) ─────────────
export const X_MAX = 0.62;
export const Y_LO = 1.0;
export const Y_HI = 1.5;
export const BALL: P3 = [0.38, 0.225, 0.42];

const ease = (s: number): number => {
  const u = clamp(s, 0, 1);
  return u * u * u * (u * (6 * u - 15) + 10);
};

/** 자동 비행: [떠나는 때, 닿는 때, 닿는 자리] — 닿으면 다음 비행까지 멈춰 있다 */
const HOME: P3 = [0, Y_LO, 0];
const LEGS: [number, number, P3][] = [
  [1, 4.4, [-X_MAX, 1.4, -0.24]], //     왼쪽 뒤로 올라간다
  [5.2, 9.6, [X_MAX, 1.06, 0.15]], //경기장을 가로질러 오른쪽으로
  [10.4, 12.6, [0, Y_LO, 0]], //         가운데 낮은 자리로
  [13, 14.2, [0, 1.36, 0]], //          넷이 함께 감으면 똑바로 위로
  [14.6, 15.8, HOME] //                  넷이 함께 풀면 똑바로 아래로
];

export function pathOf(t: number): P3 {
  const s = mod(t, T);
  let from = HOME;
  for (const [t0, t1, to] of LEGS) {
    if (s < t0) return from;
    if (s < t1) {
      const u = ease((s - t0) / (t1 - t0));
      return [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, from[2] + (to[2] - from[2]) * u];
    }
    from = to;
  }
  return from;
}

/** 조작 값(0~100) → 카메라 자리 */
export function ctlPos(pos: number, height: number): P3 {
  return [-X_MAX + (2 * X_MAX * clamp(pos, 0, 100)) / 100, Y_LO + ((Y_HI - Y_LO) * clamp(height, 0, 100)) / 100, 0];
}

export interface CableState {
  /** 카메라 쪽 끝(귀) */
  eye: P3;
  /** 도르래가 바라보는 수평 방향(단위) */
  dx: number;
  dz: number;
  /** 줄이 도르래를 떠나는 자리의 각(도르래 평면, 수평 카메라 쪽 0, 위 π/2) */
  beta: number;
  /** 떠나는 점 */
  leave: P3;
  /** 도르래 ~ 카메라 사이의 곧은 줄 */
  free: number;
  /** 감개를 떠난 뒤 길이가 바뀌는 부분 모두(도르래에 걸린 호 + 곧은 줄) */
  len: number;
  /** 감개에 감긴 바퀴 수 */
  turns: number;
}

/** 줄 하나: 세로선 → 도르래 호 → 접선으로 곧게 귀까지 */
export function cable(p: P3, k: number): CableState {
  const vx = SX[k]! * VX;
  const vz = SZ[k]! * VZ;
  const eye: P3 = [p[0] + SX[k]! * EX, p[1], p[2] + SZ[k]! * EZ];
  const hx = eye[0] - vx;
  const hz = eye[2] - vz;
  const D = Math.hypot(hx, hz);
  const dx = hx / D;
  const dz = hz / D;
  // 도르래 가운데(RS, HS)에서 본 귀
  const px = D - RS;
  const py = eye[1] - HS;
  const q = Math.hypot(px, py);
  const beta = Math.atan2(py, px) + Math.acos(RS / q);
  const free = Math.sqrt(q * q - RS * RS);
  const r = RS + RS * Math.cos(beta);
  const len = RS * (Math.PI - beta) + free;
  return {
    eye,
    dx,
    dz,
    beta,
    leave: [vx + dx * r, HS + RS * Math.sin(beta), vz + dz * r],
    free,
    len,
    turns: W_MIN + (L_REF - len) / RD / TAU
  };
}

/** 감긴 줄 끝의 축 방향 자리(감개 가운데가 0) */
export const wrapZ = (turns: number): number => (turns - 2.85) * WRAP_PITCH;

/** 카메라가 공을 보는 각: 옆으로(pan), 아래로(tilt) — 기울임 축은 귀보다 TILT_DROP 아래 */
export const TILT0 = 0.33; // 1배 치수
export const TILT_DROP = TILT0 * RIG;
export function aim(p: P3): { pan: number; tilt: number } {
  const x = BALL[0] - p[0];
  const y = BALL[1] - (p[1] - TILT_DROP);
  const z = BALL[2] - p[2];
  return { pan: Math.atan2(x, z), tilt: Math.atan2(-y, Math.hypot(x, z)) };
}
