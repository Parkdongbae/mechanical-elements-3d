// 048 비행기의 움직이는 날개 면 — 식(three 없음, node 로 그대로 검산). 설계표 docs/modern100-sheets/048.md
// 모든 움직임은 시각만의 닫힌 식(주기 15초). 옆 기울기·코의 위아래는 판의 각을 시간으로 쌓은 값(판이 가운데로 가도 남는다),
// 코의 좌우는 판의 움직임에 바람 쪽으로 되돌리는 효과를 더한 값이다.
export const DEG = Math.PI / 180;
export const PERIOD = 15;
export const mod = (a: number, b: number): number => ((a % b) + b) % b;
export const cl = (u: number): number => Math.min(1, Math.max(0, u));
export const S = (u: number): number => {
  const c = cl(u);
  return c * c * (3 - 2 * c);
};
export const wrapT = (t: number): number => mod(t, PERIOD);
/** 올라갔다 내려오는 부드러운 펄스: a 에서 오르기 시작해 b 에서 내려오기를 끝낸다(오르내림 시간 r) */
export const P = (p: number, a: number, b: number, r: number): number => S((p - a) / r) - S((p - (b - r)) / r);
/** S 를 쌓은 양 */
export const G = (u: number): number => (u <= 0 ? 0 : u >= 1 ? u - 0.5 : u * u * u - (u * u * u * u) / 2);
export const J = (p: number, a: number, b: number, r: number): number => r * (G((p - a) / r) - G((p - (b - r)) / r));

// ───────────── 0 단계: 세 방향 ─────────────
export const lat0 = (p: number): number => P(p, 0.5, 1.7, 0.3) - P(p, 3, 4.2, 0.3); // + 왼쪽
export const pull0 = (p: number): number => P(p, 5.2, 6.4, 0.3) - P(p, 7.7, 8.9, 0.3); // + 당김
export const ped0 = (p: number): number => P(p, 10, 12.6, 0.4); // + 왼쪽 페달
export const ROLL_MAX = 25;
export const PITCH_MAX = 12;
export const YAW_MAX = 12;
export const PANEL_MAX = 22;
/** 옆 기울기(°, + 왼쪽 날개가 아래) */
export const rollDeg = (p: number): number => (ROLL_MAX * (J(p, 0.5, 1.7, 0.3) - J(p, 3, 4.2, 0.3))) / 0.9;
/** 코를 든 각(°, + 코가 위) */
export const pitchDeg = (p: number): number => (PITCH_MAX * (J(p, 5.2, 6.4, 0.3) - J(p, 7.7, 8.9, 0.3))) / 0.9;

// 코를 좌우로 돌린 각: 판이 가운데로 가면 수직 꼬리가 코를 바람 쪽으로 되돌린다(τ y' + y = S 의 반응)
const TAU_Y = 0.45;
const R_Y = 0.4;
const ystar = (s: number): number => {
  const u = s / R_Y;
  return 3 * u * u - 2 * u * u * u - (TAU_Y * (6 * u - 6 * u * u)) / R_Y + (TAU_Y * TAU_Y * (6 - 12 * u)) / (R_Y * R_Y) + (12 * TAU_Y * TAU_Y * TAU_Y) / (R_Y * R_Y * R_Y);
};
const Y0 = ystar(0);
export const Rr = (s: number): number => {
  if (s <= 0) return 0;
  if (s <= R_Y) return ystar(s) - Y0 * Math.exp(-s / TAU_Y);
  return 1 + (Rr(R_Y) - 1) * Math.exp(-(s - R_Y) / TAU_Y);
};
export const Qy = (p: number): number => Rr(p - 10) - Rr(p - 12.2);
/** 코가 왼쪽으로 돈 각(°, + 왼쪽). 앞 주기에서 남은 되돌아옴(Q(p+15))을 더해 t 0 과 15 가 이어진다 */
export const yawDeg = (p: number): number => YAW_MAX * (Qy(p) + Qy(p + 15));

// ───────────── 1·2·3 단계 ─────────────
/** 1단계 꼬리 판의 값(+ 뒤끝이 위). 뒤끝 각 = 20°·d */
export const dTail = (p: number): number => P(p, 1, 6, 0.8) - P(p, 8, 13, 0.8);
export const TAIL_MAX = 20;
/** 2단계 내림 판의 값(0~1). 뒤끝 각 = −30°·fl */
export const flapFrac = (p: number): number => 0.5 * S((p - 2) / 1.5) + 0.5 * S((p - 6) / 1.5) - S((p - 11.5) / 2);
export const FLAP_MAX = 30;
export const SEC_TILT2 = -4; // 2단계 단면 전체의 각(°)
export const lat3 = (p: number): number => P(p, 0.5, 3.4, 0.5) - P(p, 4, 6.9, 0.5);
export const pull3 = (p: number): number => P(p, 7.5, 10.4, 0.5) - P(p, 11, 13.9, 0.5);

// ───────────── 판의 단면 ─────────────
export type V2 = [number, number];
export interface PanelSpec {
  rr: number;
  L: number;
  h: number;
}
export const AILERON: PanelSpec = { rr: 0.025, L: 0.2, h: 0.006 };
export const FLAP: PanelSpec = { rr: 0.025, L: 0.215, h: 0.006 };
export const ELEVATOR: PanelSpec = { rr: 0.02, L: 0.175, h: 0.006 };
export const RUDDER: PanelSpec = { rr: 0.02, L: 0.195, h: 0.006 };
export const SECTION_PANEL: PanelSpec = { rr: 0.09, L: 0.8, h: 0.01 };
/** shape 의 첫 축은 뒤쪽, 둘째 축은 두께. 앞 반원(β ~ 2π−β)을 그리고 (L,−h), (L,h)를 이어 닫는다(반시계) */
export function panelPts(s: PanelSpec, n = 28): V2[] {
  const beta = Math.acos((s.rr - s.h) / s.L);
  const pts: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = beta + ((2 * Math.PI - 2 * beta) * i) / n;
    pts.push([s.rr * Math.cos(a), s.rr * Math.sin(a)]);
  }
  pts.push([s.L, -s.h], [s.L, s.h]);
  return pts;
}
/** 축에서 뒤로 z 만큼 간 곳의 윗면(두께의 절반) 높이 */
export function panelTopY(s: PanelSpec, z: number): number {
  const beta = Math.acos((s.rr - s.h) / s.L);
  const ax = s.rr * Math.cos(beta);
  const ay = s.rr * Math.sin(beta);
  if (z <= ax) return Math.sqrt(Math.max(0, s.rr * s.rr - z * z));
  return ay + ((s.h - ay) * (z - ax)) / (s.L - ax);
}

// ───────────── 고정된 단면(1·2단계) ─────────────
export const SEC_UPPER: readonly V2[] = [
  [-1.05, 0],
  [-1.035, 0.035],
  [-1, 0.062],
  [-0.92, 0.093],
  [-0.78, 0.12],
  [-0.55, 0.135],
  [-0.25, 0.13],
  [0.05, 0.113],
  [0.36, 0.092]
];
export function sectionOutline(): V2[] {
  const out: V2[] = SEC_UPPER.map(([x, y]): V2 => [x, y]);
  for (let i = SEC_UPPER.length - 1; i >= 1; i--) out.push([SEC_UPPER[i]![0], -SEC_UPPER[i]![1]]);
  return out;
}

// ───────────── 공기의 점 ─────────────
export const DOT_D: readonly number[] = [-0.86, -0.62, -0.4, -0.2, 0.2, 0.4, 0.62, 0.86];
export const DOT_K = 25;
export const DOT_SPACING = 0.165;
export const DOT_SPEED = 0.88;
export const DOT_SPAN = 4.125;
export const DOT_X0 = -2.0625;
export const DOT_R = 0.022;
const NB = 400;
const XA = -2.1;
const XB = 2.1;
const DX = (XB - XA) / NB;
const sig = (z: number): number => 1 / (1 + Math.exp(-z));
/** 판 위쪽 흐름의 쌓인 휨(M1)과 단면 전체 휨(MB) — 각 칸의 가운데 값을 더한 쌓은 값(칸 가장자리에서) */
export const M1cum = new Float64Array(NB + 1);
export const MBcum = new Float64Array(NB + 1);
for (let i = 0; i < NB; i++) {
  const x = XA + (i + 0.5) * DX;
  const tail = 1 - 0.45 * sig((x - 1.45) / 0.12);
  M1cum[i + 1] = M1cum[i]! + DX * sig((x - 0.4) / 0.1) * tail;
  MBcum[i + 1] = MBcum[i]! + DX * sig((x + 0.95) / 0.15) * tail;
}
function cumAt(arr: Float64Array, x: number): number {
  const f = Math.min(NB, Math.max(0, (x - XA) / DX));
  const i = Math.min(NB - 1, Math.floor(f));
  return arr[i]! + (arr[i + 1]! - arr[i]!) * (f - i);
}
export const dotX = (k: number, t: number): number => DOT_X0 + mod(DOT_SPACING * k + DOT_SPEED * t, DOT_SPAN);
/** 점 하나의 단면 중심 기준 높이(위가 +). d 는 점이 놓인 줄의 처음 높이, panelDeg 는 판의 뒤끝 각(°), secDeg 는 단면 전체의 각(°) */
export function dotY(x: number, d: number, panelDeg: number, secDeg: number): number {
  const W = Math.exp(-Math.abs(d) / 1.6);
  const H = 0.15 * Math.exp(-(((x + 0.45) / 0.85) * ((x + 0.45) / 0.85)));
  const sg = d < 0 ? -1 : 1;
  return d + W * (Math.tan(panelDeg * DEG) * cumAt(M1cum, x) + Math.tan(secDeg * DEG) * cumAt(MBcum, x) + sg * H);
}
export const SEC_Y = 1.7;
/** 점의 세계 높이 */
export const dotYW = (x: number, d: number, panelDeg: number, secDeg: number): number => SEC_Y + dotY(x, d, panelDeg, secDeg);
/** 양 끝 0.10 에서 점의 크기를 줄인다. 뒤판 아래 가장자리(0.18)에 걸려 보이지 않도록 높이 0.42 아래로 내려가는 점도 0.54 까지 서서히 줄인다 */
export const dotScale = (x: number, yw = 9): number => cl(Math.min(x - DOT_X0, -DOT_X0 - x) / 0.1) * cl((yw - 0.42) / 0.12);

// ───────────── 표기 ─────────────
export const sgn = (x: number): number => (x > 0 ? 1 : x < 0 ? -1 : 0);
