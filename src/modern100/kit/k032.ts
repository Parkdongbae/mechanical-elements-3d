// 032 전지 시계의 초침 모터 — 식과 치수. 설계표 docs/modern100-sheets/032.md.
// three 를 쓰지 않는 순수한 식이다(검산 스크립트가 그대로 불러 쓴다). 모든 움직임은 시각 t 만의 닫힌 식이다.
// 각은 앞에서 보아 오른쪽(+x)이 0°, 시계 반대 방향이 +. θ = 자석의 N극이 향하는 각. 늘 줄어든다 = 시계 방향.

export type V2 = [number, number];
export const DEG = Math.PI / 180;

/** 한 주기 60초(초침이 한 바퀴를 돌아야 이어진다). 2단계는 한 걸음을 6초로 늘려 6배 느리게 보인다 */
export const PERIOD = 60;
export const SLOW = 6;
/** 쉬는 축 135°(↔ −45°), 안쪽 홈은 이것과 수직인 45°(↔ 225°) */
export const REST_DEG = 135;
export const NOTCH_DEG = 45;
/** 홈이 붙잡는 힘의 크기(코일의 최댓값을 1 로 본 예) */
export const KD = 0.35;

export const sm = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
/** 한 걸음에 도는 각(도): 전류가 흐르는 동안 152°, 끊긴 뒤 28° (0 → 152 → 180) */
export const prog = (u: number): number => 152 * sm((u - 0.2) / 0.38) + 28 * sm((u - 0.64) / 0.18);

export interface State {
  /** 걸음 수(소수), 정수 부분 N, 한 걸음 안의 때 u */
  n: number;
  N: number;
  u: number;
  /** 이번 걸음에서 지금까지 돈 각(도) */
  p: number;
  /** 자석의 N극 각(도, 큰 음수까지 이어짐) */
  theta: number;
  /** 코일 전류: 앞쪽 면에서 위 +1, 아래 −1, 흐르지 않음 0 */
  i: number;
  /** 초침이 돈 각(도, 시계 방향이 −) */
  sec: number;
}
export const newState = (): State => ({ n: 0, N: 0, u: 0, p: 0, theta: REST_DEG, i: 0, sec: 0 });

/** 시각 t 의 상태. slow 면 한 걸음이 6초(2단계) */
export function state(t: number, slow: boolean, o: State = newState()): State {
  const c = ((t % PERIOD) + PERIOD) % PERIOD;
  const n = slow ? c / SLOW : c;
  const N = Math.floor(n);
  const u = n - N;
  const p = prog(u);
  o.n = n;
  o.N = N;
  o.u = u;
  o.p = p;
  o.theta = REST_DEG - 180 * N - p;
  o.i = u >= 0.2 && u < 0.62 ? (N % 2 === 0 ? 1 : -1) : 0;
  o.sec = -(180 * N + p) / 30;
  return o;
}

/** 코일이 돌리는 힘(+ = 시계 반대): i·sin(0 − θ) */
export const coilTorque = (thetaDeg: number, i: number): number => i * Math.sin(0 - thetaDeg * DEG);
/** 홈이 돌리는 힘: −Kd·sin(2(θ − 135°)) */
export const notchTorque = (thetaDeg: number): number => -KD * Math.sin(2 * (thetaDeg - REST_DEG) * DEG);

/** 돌리는 힘 화살표: u 0.20~0.58(코일), 0.64~0.82(홈) */
export const coilPhase = (u: number): boolean => u >= 0.2 && u < 0.58;
export const notchPhase = (u: number): boolean => u >= 0.64 && u < 0.82;
export function doing(u: number): string {
  if (u >= 0.2 && u < 0.62) return '코일의 자기장이 자석을 돌림';
  if (u >= 0.62 && u < 0.82) return '전류를 끊자 홈 때문에 나머지를 돎';
  return '비스듬히 쉬는 중';
}
export const currentText = (i: number): string => (i > 0 ? '위로' : i < 0 ? '아래로' : '흐르지 않음');

// ───────────── 기어 ─────────────
export const MODULE = 0.028;
export const Z1 = 10;
export const Z2 = 50;
export const Z3 = 10;
export const Z4 = 60;
/** 초침 축 S, 가운데 축 I, 자석 축 R — S 에서 200° 방향의 한 직선 */
export const S: V2 = [0.52, 1.72];
const DIR = 200 * DEG;
export const C_SI = ((Z3 + Z4) * MODULE) / 2;
export const C_IR = ((Z1 + Z2) * MODULE) / 2;
export const I: V2 = [S[0] + C_SI * Math.cos(DIR), S[1] + C_SI * Math.sin(DIR)];
export const R: V2 = [I[0] + C_IR * Math.cos(DIR), I[1] + C_IR * Math.sin(DIR)];

// ───────────── 모터 모양(로컬 좌표, 원점 = 자석 축) ─────────────
/** 한 줄로 이은 점 배열(반시계) */
function arc(cx: number, cy: number, r: number, a0: number, a1: number, n: number): V2[] {
  const out: V2[] = [];
  for (let k = 0; k <= n; k++) {
    const a = (a0 + ((a1 - a0) * k) / n) * DEG;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

/** 쇠 틀의 바깥선: 위쪽 가운데에 반지름 0.24 의 둥근 홈(가는 목 위쪽) */
export function statorOutline(): V2[] {
  return [[-1.55, -1.66], [1.55, -1.66], [1.55, 0.78], ...arc(0, 0.9, 0.24, -30, -150, 16), [-1.55, 0.78]];
}
/** 창 구멍(코일이 들어가는 곳): 위쪽 가운데가 반지름 0.24 의 둥근 혹으로 올라와 아래쪽 가는 목이 된다 */
export function windowHole(): V2[] {
  return [[-1.15, -1.34], [1.15, -1.34], [1.15, -0.78], ...arc(0, -0.9, 0.24, 30, 150, 16), [-1.15, -0.78]];
}

export const HOLE_R = 0.58;
export const ROTOR_R0 = 0.05;
export const ROTOR_R1 = 0.5;
export const NOTCH_R = 0.1;
/** 자석 구멍의 반지름 R(φ): 기본 0.58, 45°·225° 에 반지름 0.10 의 둥근 홈 */
export function holeRadius(phiDeg: number): number {
  let r = HOLE_R;
  for (const c of [NOTCH_DEG, NOTCH_DEG + 180]) {
    let d = phiDeg - c;
    d = ((((d + 180) % 360) + 360) % 360) - 180;
    const s = HOLE_R * Math.sin(d * DEG);
    if (Math.abs(s) < NOTCH_R && Math.cos(d * DEG) > 0) r = Math.max(r, HOLE_R * Math.cos(d * DEG) + Math.sqrt(NOTCH_R * NOTCH_R - s * s));
  }
  return r;
}
/** 자석 구멍의 점(반시계): 2° 간격, 홈 둘레는 0.5° 간격 */
export function holePoints(): V2[] {
  const deg: number[] = [];
  for (let a = 0; a < 360; a += 2) {
    const near = [NOTCH_DEG, NOTCH_DEG + 180].some((c) => Math.abs(((((a - c + 180) % 360) + 360) % 360) - 180) < 12);
    if (!near) deg.push(a);
  }
  for (const c of [NOTCH_DEG, NOTCH_DEG + 180]) for (let a = c - 12; a <= c + 12; a += 0.5) deg.push(a);
  const uniq = [...new Set(deg.map((a) => Math.round((((a % 360) + 360) % 360) * 100) / 100))].sort((a, b) => a - b);
  return uniq.map((a): V2 => {
    const r = holeRadius(a);
    return [r * Math.cos(a * DEG), r * Math.sin(a * DEG)];
  });
}

/** 코일: 아래 막대를 감은 네모 통(안쪽은 쇠 틀 막대와 같다) */
export const COIL = { x: 0.85, yOut0: -1.86, yOut1: -1.14, zOut: 0.36, yIn0: -1.66, yIn1: -1.34, zIn: 0.15 };
export const BOBBIN = { x0: 0.85, x1: 0.91, y0: -1.92, y1: -1.08, z: 0.4 };
/** 코일 앞면의 세로 홈 줄 13개의 x */
export const GROOVE_X: number[] = Array.from({ length: 13 }, (_, k) => -0.78 + 0.13 * k);
