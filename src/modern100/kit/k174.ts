// 174 연료량 뜨개 — 식(three 없음). 설계표 docs/modern100-sheets/174.md
// 연료가 빠지면 뜨개가 가라앉고 팔이 기울어 문지르개가 저항 판 위를 내려간다.
// 연료가 채워지면 뜨개가 뜨고 팔이 올라간다. 소리 없음.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export function smooth(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

export const T = 6; // 자동 주기(초)
export const PIV: [number, number] = [0, 0.58]; // 팔 도는 축(탱크 안 상단)
export const LEN = 0.27; // 축 → 뜨개 중심 팔 길이
export const WIPER_X = 0.135; // 문지르개 중심의 팔 로컬 x
export const FUEL0 = 0.298; // 연료 기둥 바닥(탱크 바닥 판 윗면 0.30에 0.002 박힘 접촉)
export const FUELH = 0.24; // 연료 가득 높이
export const LIFT = 0.026; // 뜨개 중심 − 표면(밑면이 표면보다 0.002 아래)
export const BOARD = { x: 0.0889, y: 0.512, z: 0.0545, len: 0.2, thick: 0.013, angDeg: 52.57 }; // 저항 판(문지르개 미끄럼 경로 위, 뒷벽 앞면)

/** 연료 f — c 0~2.5 빠짐(1→0, S) · 2.5~3.5 빈 채 · 3.5~6 채움(0→1, S) */
export function fuel(t: number): number {
  const c = mod(t, T);
  if (c < 2.5) return 1 - smooth(c / 2.5);
  if (c < 3.5) return 0;
  return smooth((c - 3.5) / 2.5);
}
/** 연료 표면 높이(연료 기둥 윗면) */
export const surf = (f: number): number => FUEL0 + FUELH * clamp(f, 0, 1);
/** 뜨개 중심 높이(표면 + LIFT) */
export const floatC = (f: number): number => surf(f) + LIFT;
/** 팔 각(라디안, 수직 아래에서 잰 값 아님 — 축에서 뜨개 중심이 내려간 비율의 asin) f 1 → 3.4° · f 0 → 71.5° */
export const armA = (f: number): number => Math.asin(clamp((PIV[1] - floatC(f)) / LEN, -1, 1));
/** 문지르개 중심의 세계 x(팔 로컬 x WIPER_X 가 회전한 자리) */
export const wiperX = (f: number): number => PIV[0] + WIPER_X * Math.cos(armA(f));
/** 문지르개 중심의 세계 y */
export const wiperY = (f: number): number => PIV[1] - WIPER_X * Math.sin(armA(f));
