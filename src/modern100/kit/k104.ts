// 104 냉장고의 얼음 만드는 장치 — 식(three 없음). 설계표 docs/modern100-sheets/104.md
// 시각 c(0~18초)만의 닫힌 식. 각은 라디안(DEG 로 곱해 둔다). 틀의 회전축은 (y 2.45, z 0.30)에서 x 방향.
export const DEG = Math.PI / 180;
export const T = 18;
export const AX_Y = 2.45;
export const AX_Z = 0.3;
export const TRAY_HALF = 1.2;
/** 멈춤 쪽 각의 한계(멈춤 돌기가 턱에 닿는 각) */
export const STOP = 165 * DEG;
/** 모터 쪽이 가는 가장 큰 각 */
export const MAX_M = 200 * DEG;
/** 감지 팔 쉬는 각 */
export const G_REST = -85 * DEG;
/** 가득 참 판단 각(이보다 더 못 내려가면 가득) */
export const G_FULL = -19 * DEG;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const S = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};
export const wrapC = (t: number): number => ((t % T) + T) % T;

/** 모터 쪽 각 */
export const phiM = (c: number): number => MAX_M * (S((c - 10.2) / 2.4) - S((c - 13) / 2.4));
/** 멈춤 쪽 각 */
export const phiR = (c: number): number => Math.min(phiM(c), STOP);
/** 비틀림 */
export const twist = (c: number): number => phiM(c) - phiR(c);
/** 틀의 x 자리의 각 (x −1.2 가 멈춤 쪽, +1.2 가 모터 쪽) */
export function phiAt(c: number, x: number): number {
  const pm = phiM(c);
  const pr = Math.min(pm, STOP);
  return pr + ((pm - pr) * (x + TRAY_HALF)) / (2 * TRAY_HALF);
}

/** 틀 로컬 (y, z) 를 각 phi 로 돌린 세계 (y, z) */
export function rotYZ(phi: number, yl: number, zl: number): [number, number] {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  return [AX_Y + yl * c - zl * s, AX_Z + yl * s + zl * c];
}

// ───────────── 칸과 얼음 ─────────────
export const ROW_X = [-0.88, -0.44, 0, 0.44, 0.88] as const;
/** 앞뒤 두 칸의 z 중심(로컬) */
export const ROW_Z = [-0.165, 0.165] as const;
export const CELL_BOTTOM = -0.18;
export const ICE_H = 0.15;
export const ICE_SX = 0.32;
export const ICE_SZ = 0.24;
export const G = 6.0;

/** 줄 k 의 얼음이 빠지는 시각: 비틀림 w 가 (14 + 4k)° 가 되는 순간 */
function releaseTime(k: number): number {
  const target = (STOP / DEG + 14 + 4 * k) * DEG;
  let lo = 10.2;
  let hi = 12.6;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (phiM(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export const T_REL: number[] = [0, 1, 2, 3, 4].map(releaseTime);

export interface FallStart {
  /** 빠지는 순간 틀 자세(라디안) */
  phi: number;
  /** 두 칸(뒤, 앞)의 얼음 중심 (y, z) */
  y0: [number, number];
  z0: [number, number];
}
/** 빠지는 순간의 자세와 자리(정지 상태에서 떨어지기 시작) */
export const FALL: FallStart[] = [0, 1, 2, 3, 4].map((k) => {
  const phi = phiAt(T_REL[k]!, ROW_X[k]!);
  const yl = CELL_BOTTOM + ICE_H / 2;
  const a = rotYZ(phi, yl, ROW_Z[0]);
  const b = rotYZ(phi, yl, ROW_Z[1]);
  return { phi, y0: [a[0], b[0]], z0: [a[1], b[1]] };
});

// ───────────── 물과 얼음 ─────────────
/** 칸 물 높이(0 → 0.15) */
export const waterH = (c: number): number => (c < 0.3 ? 0 : ICE_H * S((c - 0.3) / 2.7));
/** 물 색 → 얼음 색으로 바뀐 정도 */
export const iceMix = (c: number): number => S((c - 3) / 6);
export const streamOn = (c: number): boolean => c >= 0.2 && c <= 2.8;
export const coldOn = (c: number): boolean => c >= 3 && c <= 9;

// ───────────── 얼음 더미와 감지 팔 ─────────────
/** 더미 윗면 y (b = 통 속 얼음 비율 0~1) */
export const pileTop = (b: number): number => 0.4 + 1.2 * b;
/** 떨어진 얼음이 얹히는 자리(중심 y) */
export const landY = (yp: number): number => yp + 0.1;
export const ARM_PIVOT_Y = 2.1;
export const ARM_PIVOT_Z = 0.62;
export const ARM_LEN = 0.7;
export const BAR_R = 0.02;

/** 감지 팔이 더미에 막혀 멈추는 각(막대 아랫면이 더미 윗면 yp 에 닿을 때). 안 막히면 0 */
export function gammaStop(yp: number): number {
  const v = (ARM_PIVOT_Y - yp - BAR_R) / ARM_LEN;
  return v >= 1 ? 0 : -Math.acos(clamp(v, -1, 1));
}
export const isFull = (yp: number): boolean => gammaStop(yp) < G_FULL;

/** 감지 팔 각 γ 의 시각 변화. 9.0~9.6 내려감(더미에 막히면 거기서 멈춤), 9.6~10.2 올라옴 */
export function armGamma(c: number, yp: number): number {
  const gs = gammaStop(yp);
  if (c < 9 || c >= 10.2) return G_REST;
  if (c < 9.6) return Math.min(G_REST * (1 - S((c - 9) / 0.6)), gs);
  const g96 = Math.min(0, gs);
  return g96 + (G_REST - g96) * S((c - 9.6) / 0.6);
}
/** 막대 가운데의 세계 (y, z) */
export const barYZ = (gamma: number): [number, number] => [ARM_PIVOT_Y - ARM_LEN * Math.cos(gamma), ARM_PIVOT_Z + ARM_LEN * Math.sin(gamma)];

/** 얼음 더미 위 얼음 30개 자리(정해진 자리) */
export interface Cube {
  x: number;
  z: number;
  rot: number;
}
export const PILE_CUBES: Cube[] = (() => {
  const out: Cube[] = [];
  const h = (n: number): number => {
    const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 10; col++) {
      const i = row * 10 + col;
      out.push({
        x: -1.05 + (2.1 / 9) * col + (h(i + 1) - 0.5) * 0.06,
        z: 0.3 * row + (h(i + 41) - 0.5) * 0.06,
        rot: h(i + 81) * (Math.PI / 2)
      });
    }
  }
  return out;
})();

// ───────────── 찬 바람 길 (y, z) ─────────────
export const COLD_X = [-0.6, 0, 0.6] as const;
export const COLD_PATH: [number, number][] = [
  [3.05, -0.25],
  [2.68, 0.3],
  [2.6, 0.85],
  [2.0, 0.85]
];
const segLen = (a: [number, number], b: [number, number]): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const COLD_LEN = segLen(COLD_PATH[0]!, COLD_PATH[1]!) + segLen(COLD_PATH[1]!, COLD_PATH[2]!) + segLen(COLD_PATH[2]!, COLD_PATH[3]!);
export function coldPoint(s: number): [number, number] {
  let q = ((s % COLD_LEN) + COLD_LEN) % COLD_LEN;
  for (let i = 0; i < 3; i++) {
    const a = COLD_PATH[i]!;
    const b = COLD_PATH[i + 1]!;
    const l = segLen(a, b);
    if (q <= l) return [a[0] + ((b[0] - a[0]) * q) / l, a[1] + ((b[1] - a[1]) * q) / l];
    q -= l;
  }
  return COLD_PATH[3]!;
}

// ───────────── 얼음 한 개의 자세 ─────────────
export interface IceState {
  mode: 'tray' | 'fall' | 'gone';
  y: number;
  z: number;
  rot: number;
  /** 높이 */
  h: number;
  /** 크기 배율(가라앉으며 줄어듦) */
  k: number;
}
/** 줄 k 의 앞(row 1)·뒤(row 0) 칸 얼음 */
export function iceAt(k: number, row: 0 | 1, c: number, yp: number): IceState {
  const tk = T_REL[k]!;
  if (c < tk) {
    const h = waterH(c);
    const a = rotYZ(phiAt(c, ROW_X[k]!), CELL_BOTTOM + h / 2, ROW_Z[row]);
    return { mode: 'tray', y: a[0], z: a[1], rot: phiAt(c, ROW_X[k]!), h, k: 1 };
  }
  const f = FALL[k]!;
  const tau = c - tk;
  const sk = S((c - 16) / 1.5);
  if (c >= 17.5) return { mode: 'gone', y: 0, z: 0, rot: f.phi, h: ICE_H, k: 0 };
  const yFall = f.y0[row] - 0.5 * G * tau * tau;
  const y = Math.max(yFall, landY(yp)) - 0.14 * sk;
  return { mode: 'fall', y, z: f.z0[row], rot: f.phi, h: ICE_H, k: 1 - sk };
}
/** 줄 k 의 얼음이 더미에 닿는 시각 */
export function landTime(k: number, yp: number): number {
  const f = FALL[k]!;
  return T_REL[k]! + Math.sqrt(Math.max(0, f.y0[1] - landY(yp)) / (0.5 * G));
}

/** 그 때 하는 일(`지금`) */
export function nowText(c: number, full: boolean): string {
  if (c < 0.2) return '빈 틀';
  if (c < 3) return '물을 넣어요: 칸 사이 홈으로 넘어가 모두 같이 차요';
  if (c < 9) return '찬 바람으로 얼려요';
  if (c < 9.6) return '감지 팔이 통을 더듬어요';
  if (c < 10.2) return full ? '통이 가득 차서 기다려요' : '통에 자리가 있어요';
  if (c < T_REL[0]!) return '뒤집다가 한쪽이 턱에 걸려 틀이 비틀려요';
  if (c < T_REL[4]! + 0.08) return '비틀린 틀이 얼음을 밀어내요';
  if (c < 13) return '얼음이 아래 통으로 떨어져요';
  if (c < 15.4) return '틀이 제자리로 돌아와요';
  if (c < 17.5) return '떨어진 얼음이 통 속 더미에 섞여요';
  return '빈 틀';
}
