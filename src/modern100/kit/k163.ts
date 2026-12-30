// 163 노트북의 식힘 날개 — 식(three 없음). 설계표 docs/modern100-sheets/163.md 「업그레이드 결과」
// 팬은 위에서 보아 반시계로 0.5 회전/초, 열 점은 칩 → 열 관 → 날개 묶음, 공기 점은 팬 가운데 → 날개 사이 → 옆 구멍.
// 좌표: x 오른쪽, y 위, z 앞(보는 쪽). 위에서 본 평면 좌표 (X, Y) 는 X = x − FAN_X, Y = −(z − FAN_Z).

export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const DOT_SPEED = 0.55; //    열 점 속도(칸/초)
export const AIR_SPEED = 0.4; //     공기 점 속도(칸/초) — 팬 180°/초일 때

// ───────────── 쓰는 순서(14초 되풀이) ─────────────
// 칩이 쉼 → 일을 시작해 뜨거워짐 → 열이 관을 따라 날개로 → 팬이 빨라짐 → 따뜻한 바람 → 칩이 쉼 → 남은 열이 빠지고 팬이 느려짐
export const PERIOD = 14;
export const CHIP_ON = 0.8; //  칩이 일을 시작
export const CHIP_OFF = 7.5; // 칩이 다시 쉼
export const FAN_SLOW = 50; //   팬 느릴 때(도/초)
export const FAN_FAST = 240; //  팬 빠를 때(도/초)
/** [시각, 팬 각속도] 꺾은선 */
const FAN_KEYS: [number, number][] = [
  [0, FAN_SLOW],
  [2.5, FAN_SLOW],
  [4.5, FAN_FAST],
  [10.8, FAN_FAST],
  [13, FAN_SLOW],
  [PERIOD, FAN_SLOW]
];

export const chipOn = (t: number): boolean => {
  const u = mod(t, PERIOD);
  return u >= CHIP_ON && u < CHIP_OFF;
};
/** 칩이 달아오른 정도 0~1 */
export const chipHeat = (t: number): number => {
  const u = mod(t, PERIOD);
  return clamp(Math.min((u - CHIP_ON) / 1.2, (CHIP_OFF + 1.8 - u) / 1.8), 0, 1);
};
export function fanSpeed(t: number): number {
  const u = mod(t, PERIOD);
  for (let i = 1; i < FAN_KEYS.length; i++) {
    const [a, va] = FAN_KEYS[i - 1]!;
    const [b, vb] = FAN_KEYS[i]!;
    if (u <= b) return va + ((vb - va) * (u - a)) / (b - a);
  }
  return FAN_SLOW;
}
/** 0 ~ u 초 동안 팬이 돈 각(도) */
function turned(u: number): number {
  let s = 0;
  for (let i = 1; i < FAN_KEYS.length; i++) {
    const [a, va] = FAN_KEYS[i - 1]!;
    const [b, vb] = FAN_KEYS[i]!;
    const e = Math.min(u, b);
    if (e <= a) break;
    s += (e - a) * (va + ((vb - va) * (e - a)) / (b - a) / 2);
  }
  return s;
}
/** 처음부터 팬이 돈 각(도, 감기지 않음) — 시각만의 닫힌 식 */
export const fanTotal = (t: number): number => Math.floor(t / PERIOD) * turned(PERIOD) + turned(mod(t, PERIOD));

// ───────────── 팬(원심 팬) ─────────────
export const FAN_X = 0.25;
export const FAN_Z = 0.05;
export const BLADES = 29;
export const BLADE_R0 = 0.15;
export const BLADE_R1 = 0.3;
/** 뿌리에서 끝까지 돌아간 각(도). 음수 = 도는 방향(반시계)의 뒤쪽으로 누움 */
export const BLADE_SWEEP = -38;
/** 달팽이 덮개 안벽: 혀(40°, 0.33)에서 도는 방향으로 점점 넓어져 270°(0.44)에서 곧은 출구로 */
export const TONGUE_DEG = 40;
export const END_DEG = 270;
export const R_TONGUE = 0.33;
export const R_END = 0.44;
export const scrollR = (deg: number): number => R_TONGUE + ((R_END - R_TONGUE) * (deg - TONGUE_DEG)) / (END_DEG - TONGUE_DEG);
export const OUT_X = 0.53; // 출구 끝(X)
export const OUT_Y_HI = R_TONGUE * Math.sin(TONGUE_DEG * DEG);
export const OUT_Y_LO = -R_END;

// ───────────── 날개 묶음(방열 핀) ─────────────
export const FIN_N = 23;
export const FIN_T = 0.007;
export const FIN_X0 = 0.78;
export const FIN_X1 = 1.06;
export const FIN_Y0 = 0.25;
export const FIN_Y1 = 0.41;
export const FIN_Z0 = -0.15;
export const FIN_Z1 = 0.48;
export const finZ = (k: number): number => FIN_Z0 + ((FIN_Z1 - FIN_Z0) * k) / (FIN_N - 1);

// ───────────── 열 관(납작한 구리 관) ─────────────
export const PIPE_W = 0.13;
export const PIPE_H = 0.055;
export const PIPE_Y = FIN_Y1 + PIPE_H / 2; // 날개 윗면에 얹힌다
export const PIPE_X = 0.86; //   날개 위를 지나는 곧은 부분
export const CHIP_X = -0.72;
export const CHIP_Z = -0.46; //  칩에서 오는 곧은 부분
export const BEND_R = 0.16;

export type P2 = [number, number];

/** 열 관 가운데 선 (x, z): 칩 위 → 오른쪽 → 굽어서 → 날개 위를 앞으로 */
export function pipeLine(x0: number, z1: number, n = 12): P2[] {
  const pts: P2[] = [[x0, CHIP_Z]];
  const cx = PIPE_X - BEND_R;
  const cz = CHIP_Z + BEND_R;
  for (let i = 0; i <= n; i++) {
    const a = (-90 + (90 * i) / n) * DEG;
    pts.push([cx + BEND_R * Math.cos(a), cz + BEND_R * Math.sin(a)]);
  }
  pts.push([PIPE_X, z1]);
  return pts;
}

export function length(path: number[][]): number {
  let s = 0;
  for (let i = 1; i < path.length; i++) s += Math.hypot(...path[i]!.map((v, k) => v - path[i - 1]![k]!));
  return s;
}

/** 꺾은선 위 길이 s 의 점(되풀이) */
export function along(path: number[][], s: number): number[] {
  let d = mod(s, length(path));
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const seg = Math.hypot(...b.map((v, k) => v - a[k]!));
    if (d <= seg) return a.map((v, k) => v + (b[k]! - v) * (d / seg));
    d -= seg;
  }
  return path[path.length - 1]!;
}

export const HEAT_PATH: P2[] = pipeLine(CHIP_X, FIN_Z1 - 0.01);
export const HEAT_LEN = length(HEAT_PATH);
export const HEAT_N = 12;

/** 팬 각(도) — 위에서 보아 반시계 */
export const fanAngle = (t: number): number => mod(fanTotal(t), 360);

/** 시각 t 에 열 관의 길이 s 자리에 열이 와 있는가: 칩이 일할 때 떠난 열만 있다 */
export const heatAt = (t: number, s: number): boolean => chipOn(t - s / DOT_SPEED);

/** 열 점 i 의 (x, z) 와 있음 여부 */
export function heatPos(t: number, i: number): { x: number; z: number; on: boolean } {
  const s = mod(DOT_SPEED * t + (i * HEAT_LEN) / HEAT_N, HEAT_LEN);
  const [x, z] = along(HEAT_PATH, s) as P2;
  return { x, z, on: heatAt(t, s) };
}

/** 열 관 위에서 날개 z 자리까지의 길이 */
export const finS = (z: number): number => HEAT_LEN - (FIN_Z1 - 0.01 - z);

/** 날개 묶음이 데워진 정도 0~1 */
export function finWarmth(t: number): number {
  let n = 0;
  for (let k = 0; k < FIN_N; k++) if (heatAt(t, finS(finZ(k)))) n++;
  return n / FIN_N;
}

export const AIR_Y = 0.397;

/** 공기 길 하나: (x, y, z). from 'top' 은 위 구멍, 'bottom' 은 아래 구멍. a0 = 처음 각(도), a1 = 날개 바퀴를 벗어나는 각 */
function airPath(from: 'top' | 'bottom', a0: number, a1: number, exitZ: number): number[][] {
  const pts: number[][] = [];
  const at = (X: number, Y: number, y: number): number[] => [FAN_X + X, y, FAN_Z - Y];
  const r0 = 0.13;
  const r1 = 0.3;
  const start = at(r0 * Math.cos(a0 * DEG), r0 * Math.sin(a0 * DEG), 0);
  if (from === 'top') pts.push([start[0]!, 0.74, start[2]!], [start[0]!, 0.5, start[2]!]);
  else pts.push([start[0]!, 0.228, start[2]!], [start[0]!, 0.3, start[2]!]);
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const a = (a0 + (a1 - a0) * k) * DEG;
    const r = r0 + (r1 - r0) * k;
    pts.push(at(r * Math.cos(a), r * Math.sin(a), AIR_Y));
  }
  // 날개 바퀴를 벗어나 출구 → 날개 사이 → 옆 구멍 밖
  const last = pts[pts.length - 1]!;
  const mid = FAN_X + 0.42;
  pts.push([(last[0]! + mid) / 2 + 0.03, AIR_Y, (last[2]! + exitZ) / 2], [mid, AIR_Y, exitZ], [FIN_X0, AIR_Y, exitZ], [FIN_X1, AIR_Y, exitZ], [1.45, AIR_Y, exitZ]);
  return pts;
}

/** 날개 k 와 k+1 사이 틈의 가운데 */
const gap = (k: number): number => (finZ(k) + finZ(k + 1)) / 2;

export const AIR_PATHS: number[][][] = [
  airPath('top', 110, 265, gap(20)),
  airPath('top', 190, 325, gap(14)),
  airPath('top', 290, 385, gap(8)),
  airPath('bottom', 30, 140 + 240, gap(3)),
  airPath('bottom', 230, 290, gap(17))
];
export const AIR_PER_PATH = 9;

/** 공기 점: 자리와 열을 받았는지(날개를 지난 뒤) */
export function airPos(t: number, p: number, i: number): { x: number; y: number; z: number; warm: boolean; fade: number } {
  const path = AIR_PATHS[p]!;
  const L = length(path);
  // 공기는 팬이 돈 만큼 나아간다
  const s = mod((AIR_SPEED / 180) * fanTotal(t) + (i * L) / AIR_PER_PATH, L);
  const [x, y, z] = along(path, s) as [number, number, number];
  return { x, y, z, warm: x > (FIN_X0 + FIN_X1) / 2 && heatAt(t, finS(z)), fade: clamp(Math.min(s, L - s) / 0.12, 0.25, 1) };
}
