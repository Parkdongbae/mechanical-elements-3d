// 026 카메라 셔터 — 시각만의 닫힌 식과 조각 윤곽(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/026.md
// 좌표: 세계 좌표, 앞(카메라 쪽)이 +z. 두 막은 모두 위(2.46)에서 아래(0.94)로 움직인다.
// 첫째 막(앞)의 위 끝 yF 와 둘째 막(뒤)의 아래 끝 yR 이 빛의 경계다. 두 막은 같은 w 식을 쓴다(다르면 줄마다 노출 시간이 달라진다).

export type V2 = [number, number];

export const T = 16; // 되풀이 주기(초)
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** x²(3−2x): 시작과 끝이 부드러운 0→1 */
export const S = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
export const ramp = (c: number, a: number, b: number): number => S((c - a) / (b - a));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

// ── 찍을 때의 움직임 w(u): 처음 q 만큼은 일정하게 빨라지고 그 뒤로는 일정한 빠르기(V). 처음과 끝이 정확히 0 과 1 ──
export const Q = 0.077;
export const VQ = 1 / (1 - Q / 2);
export const w = (u: number): number => {
  const x = clamp01(u);
  return x < Q ? (VQ * x * x) / (2 * Q) : VQ * (x - Q / 2);
};
/** w 의 거꾸로: 값 v(0~1)에 닿는 u */
export const winv = (v: number): number => (v <= (VQ * Q) / 2 ? Math.sqrt((2 * Q * v) / VQ) : v / VQ + Q / 2);

// ── 창과 두 막 ──
export const Y_TOP = 2.46; // 두 막이 쉬는 자리(맨 위)
export const Y_BOT = 0.94; // 다 내려온 자리
export const TRAVEL = Y_TOP - Y_BOT; // 1.52
export const WIN = { x0: -0.45, x1: 1.55, y0: 1.0, y1: 2.4 };
export const LJ: readonly number[] = [1.52, 1.1575, 0.795, 0.4325]; // 팔 위 핀의 거리 = 조각 j 의 몫
export const H = 0.4325; // 조각의 높이
export const TH = 0.012; // 조각의 두께
export const ZF: readonly number[] = [0.301, 0.279, 0.257, 0.235]; // 첫째 막 조각 j 의 z 가운데
export const ZR: readonly number[] = [0.166, 0.144, 0.122, 0.1]; // 둘째 막
export const COS30 = 0.866025;
export const AXX = -2.05; // 네 팔의 축 x
export const AXY = { A1: 1.14, A2: 1.32, B1: 2.26, B2: 2.08 }; // 첫째 막 아래·위 팔, 둘째 막 위·아래 팔
export const ARM = { len: 1.55, w: 0.06, zF0: 0.325, zF1: 0.34, zR0: 0.19, zR1: 0.205 };
export const PIN = { r: 0.018, zFTop: 0.345, zRTop: 0.21 };
export const ROLL = { r: 0.025, dF: 0.6, dR: 0.4, zFTop: 0.41, zRTop: 0.41 };
export const SPRING = {
  turnsF: 8,
  turnsR: 24,
  r: 0.05,
  wire: 0.014,
  z: 0.42,
  anchorF: [-1.22, 0.34] as V2,
  anchorR: [-0.93, 0.34] as V2,
  dF: 0.9, // 첫째 막 용수철이 아래 팔에 걸리는 거리
  dR: 1.2 // 둘째 막 용수철이 위 팔에 걸리는 거리
};
/** 두 팔과 멈춤 핀이 만나는 자리 */
export const STOP = { x: -1.8202, yF: 0.938, yR: 1.878, r: 0.03 };
/** 줄 28 개 */
export const ROWS = 28;
export const rowY = (j: number): number => 1.025 + 0.05 * j;
export const ROW_H = 0.048;

/** 첫째 막 조각 j 의 윗면, 둘째 막 조각 j 의 아랫면 */
export const topF = (j: number, F: number): number => Y_BOT + LJ[j]! * (0.5 + F);
export const botR = (j: number, R: number): number => Y_TOP - LJ[j]! * (0.5 - R);
export const cosOf = (v: number): number => Math.sqrt(Math.max(0, 1 - v * v));
/** 빛의 경계: 첫째 막의 위 끝, 둘째 막의 아래 끝 */
export const yFOf = (F: number): number => Y_BOT + TRAVEL * (0.5 + F);
export const yROf = (R: number): number => Y_TOP - TRAVEL * (0.5 - R);

// ── 장전 막대 ──
export const BAR = { up: 0.6, lagR: 0.2, z0: 0.36, z1: 0.4 };
export function barB(c: number): number {
  return 0.6 * (ramp(c, 5.2, 6.4) - ramp(c, 6.6, 7.4) + ramp(c, 13.2, 14.4) - ramp(c, 14.6, 15.4));
}

/** 시각 t 의 모든 값(새 객체 없이 채운다) */
export interface State {
  c: number;
  b: number;
  /** F = sin α(첫째 막), R = sin α(둘째 막) */
  F: number;
  R: number;
  yF: number;
  yR: number;
  /** 전자석이 켜졌는가(식 그대로) */
  onF: boolean;
  onR: boolean;
  /** 전자석 불빛(켜짐/꺼짐이 0.12초 동안 부드럽게 바뀜) */
  mF: number;
  mR: number;
}
export const newState = (): State => ({ c: 0, b: 0, F: 0.5, R: 0.5, yF: Y_TOP, yR: Y_TOP, onF: true, onR: true, mF: 1, mR: 1 });

export function state(t: number, o: State): State {
  const c = mod(t, T);
  o.c = c;
  const b = barB(c);
  o.b = b;
  let F = 0.5;
  let R = 0.5;
  if (c < 1.0) {
    // 찍을 준비
  } else if (c < 5.2) {
    F = 0.5 - w(c - 1.0);
    R = c < 3.4 ? 0.5 : 0.5 - w(c - 3.4);
  } else if (c < 6.4) {
    F = -0.5 + b / 0.6;
    R = -0.5 + Math.max(0, b - 0.2) / 0.4;
  } else if (c < 9.0) {
    // 두 막이 위에서 전자석에 붙어 있다
  } else if (c < 13.2) {
    F = 0.5 - w(c - 9.0);
    R = c < 9.35 ? 0.5 : 0.5 - w(c - 9.35);
  } else if (c < 14.4) {
    F = -0.5 + b / 0.6;
    R = -0.5 + Math.max(0, b - 0.2) / 0.4;
  }
  o.F = F;
  o.R = R;
  o.yF = yFOf(F);
  o.yR = yROf(R);
  o.onF = c < 1.0 || (c >= 6.3 && c < 9.0) || c >= 14.3;
  o.onR = c < 3.4 || (c >= 6.3 && c < 9.35) || c >= 14.3;
  const fade = 0.12;
  o.mF = 1 - S((c - 1.0) / fade) + S((c - 6.3) / fade) - S((c - 9.0) / fade) + S((c - 14.3) / fade);
  o.mR = 1 - S((c - 3.4) / fade) + S((c - 6.3) / fade) - S((c - 9.35) / fade) + S((c - 14.3) / fade);
  return o;
}

// ── 센서에 쌓인 빛(시각만의 식) ──
export const EXP_SLOW = 2.4;
export const EXP_FAST = 0.35;
/** 한 줄(y)이 받은 시간. 출발 시각 p, 늦음 D. 닫혀 있는 동안에만(8.2~8.6, 15.4~15.8) 지운다 */
export function exposure(c: number, y: number): number {
  const first = c < 9.0;
  const p = first ? 1.0 : 9.0;
  const D = first ? EXP_SLOW : EXP_FAST;
  const tau = winv((Y_TOP - y) / TRAVEL);
  let e = Math.max(0, Math.min(D, c - p - tau));
  const e0 = first ? 8.2 : 15.4;
  if (c >= e0 + 0.4) e = 0;
  else if (c >= e0) e *= 1 - S((c - e0) / 0.4);
  return e;
}
/** 그림의 밝기(0~1): 0.35초의 사진도 보이게 제곱근 */
export const brightness = (e: number): number => Math.sqrt(Math.min(1, e / EXP_SLOW));
export const COLOR_DARK = 0x14202b;
export const COLOR_LIGHT = 0xfff3b0;

// ── 센서 앞에서 빛이 멈추는 z ──
export const LIGHT_Z0 = 1.4;
export const LIGHT_SENSOR = 0.01;
const STOP_GAP = 0.003;
/** 높이 y 의 빛이 닿는 가장 앞 조각의 앞면 + 0.003. 첫째 막이 가리면 첫째 막(앞), 아니면 둘째 막, 아니면 센서 */
export function lightEndZ(y: number, F: number, R: number): number {
  if (y <= yFOf(F)) {
    for (let j = 0; j < 4; j++) if (y >= topF(j, F) - H && y <= topF(j, F)) return ZF[j]! + TH / 2 + STOP_GAP;
    return ZF[3]! + TH / 2 + STOP_GAP;
  }
  if (y >= yROf(R)) {
    for (let j = 0; j < 4; j++) if (y >= botR(j, R) && y <= botR(j, R) + H) return ZR[j]! + TH / 2 + STOP_GAP;
    return ZR[3]! + TH / 2 + STOP_GAP;
  }
  return LIGHT_SENSOR;
}

// ── 조각의 윤곽(막마다 네 조각, 본체와 꼬리를 합친 바깥 선 하나) ──
const dedupe = (p: V2[]): V2[] => p.filter((q, i) => {
  const n = p[(i + 1) % p.length]!;
  return Math.abs(q[0] - n[0]) > 1e-9 || Math.abs(q[1] - n[1]) > 1e-9;
});
export const XL = -2.12; // 왼쪽 끝(그룹 로컬)
export const XTAIL = -1.98; // 꼬리의 오른쪽 끝
export const xRight = (j: number): number => 1.61 - COS30 * LJ[j]!;
export const HOLE_R = 0.0195;
export interface Piece {
  pts: V2[];
  /** 핀 구멍의 가운데(그룹 로컬) */
  holes: V2[];
}
/** 첫째 막(second=false)과 둘째 막(second=true, 위아래 거울이지만 새 좌표로) 조각 j */
export function piece(second: boolean, j: number): Piece {
  const l = LJ[j]!;
  const xr = xRight(j);
  if (!second) {
    const p1 = AXY.A1 - Y_BOT - l / 2;
    const p2 = AXY.A2 - Y_BOT - l / 2;
    const ymin = Math.min(-H, p1 - 0.05);
    const ymax = Math.max(0, p2 + 0.05);
    const pts: V2[] = dedupe([
      [XL, ymin],
      [XTAIL, ymin],
      [XTAIL, -H],
      [xr, -H],
      [xr, 0],
      [XTAIL, 0],
      [XTAIL, ymax],
      [XL, ymax]
    ]);
    return { pts, holes: [[AXX, p1], [AXX, p2]] };
  }
  const q1 = AXY.B1 - Y_TOP + l / 2;
  const q2 = AXY.B2 - Y_TOP + l / 2;
  const ymin = Math.min(0, q2 - 0.05);
  const ymax = Math.max(H, q1 + 0.05);
  const pts: V2[] = dedupe([
    [XL, ymin],
    [XTAIL, ymin],
    [XTAIL, 0],
    [xr, 0],
    [xr, H],
    [XTAIL, H],
    [XTAIL, ymax],
    [XL, ymax]
  ]);
  return { pts, holes: [[AXX, q1], [AXX, q2]] };
}

// ── 전자석(위 팔을 30° 올린 자리의 로컬 좌표) ──
// 둘째 막의 전자석은 쉬는 자리의 맨 안쪽 조각(왼쪽 끝 x −1.7454)과 z 가 겹치므로, 아래 오른쪽 모서리를 cut 만큼 깎는다
export const MAG = { d0: 0.2, d1: 0.4, n0: 0.052, n1: 0.25, zF1: 0.355, zR1: 0.25, z0: 0.06, rise: 0.006, cut: 0.045 };
/** 전자석 옆모양(d, n) — 반시계. 아래 오른쪽 모서리를 깎은 오각형 */
export const magnetProfile = (): V2[] => [
  [MAG.d0, MAG.n0],
  [MAG.d1 - MAG.cut, MAG.n0],
  [MAG.d1, MAG.n0 + MAG.cut],
  [MAG.d1, MAG.n1],
  [MAG.d0, MAG.n1]
];
/** 볼록한 반시계 다각형을 안쪽으로 e 만큼 줄인 다각형 */
export function insetPoly(pts: V2[], e: number): V2[] {
  const n = pts.length;
  const ln = pts.map((p, i) => {
    const q = pts[(i + 1) % n]!;
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const L = Math.hypot(dx, dy);
    return { px: p[0] - (dy / L) * e, py: p[1] + (dx / L) * e, dx, dy };
  });
  return pts.map((_, i) => {
    const a = ln[(i - 1 + n) % n]!;
    const b = ln[i]!;
    const det = a.dx * b.dy - a.dy * b.dx;
    const s = ((b.px - a.px) * b.dy - (b.py - a.py) * b.dx) / det;
    return [a.px + s * a.dx, a.py + s * a.dy] as V2;
  });
}
export const ARMATURE = { d0: 0.22, d1: 0.38, n0: 0.03, n1: 0.052 };
export const BAR_X = { x0: -2.16, x1: -2.11 }; // 장전 막대의 세로 막대

// ── 화살표가 보이는 때 ──
export const loadingOn = (c: number): boolean => (c >= 5.25 && c < 6.35) || (c >= 13.25 && c < 14.35);

// ── 글 ──
export function nowText(c: number): string {
  if (c < 1.0) return '찍을 준비';
  if (c < 2.0) return '느린 셔터: 첫째 막이 여는 중';
  if (c < 3.4) return '센서가 활짝 열림';
  if (c < 4.4) return '둘째 막이 닫는 중';
  if (c < 5.2) return '창이 닫힘';
  if (c < 6.4) return '두 막을 겹쳐 장전하는 중';
  if (c < 7.4) return '전자석이 두 막을 붙잡음';
  if (c < 8.2) return '사진 확인';
  if (c < 8.6) return '센서를 지우는 중';
  if (c < 9.0) return '빠른 셔터 준비';
  if (c < 10.35) return '좁은 틈이 훑는 중';
  if (c < 13.2) return '창이 닫힘: 쌓인 빛을 비교하세요';
  if (c < 14.4) return '두 막을 겹쳐 장전하는 중';
  if (c < 15.4) return '전자석이 두 막을 붙잡음';
  return '센서를 지우고 다시 준비';
}

// ─────────────────────────────────────────────────────────────────────────────
// 조작(2026-12-02): 학생이 셔터 빠르기를 고르고 단추를 눌러 한 번 찍는다.
// 한 번 찍는 동안의 시각 u(단추를 누른 순간이 0)와 둘째 막의 늦음 D 만으로 정하는 식. 위 자동 식과 같은 w·b·S·exposure 의 모양이다.
// D = 2.40 이면 자동 움직임의 첫 사진(c = 1.0 + u), D = 0.35 이면 둘째 사진(c = 9.0 + u)의 찍는 부분과 같다.
// ─────────────────────────────────────────────────────────────────────────────
/** 셔터 빠르기 단계: 1/n 초. D = 한 줄이 빛을 받는 시간(느린 그림의 초) = 2.40·30/n (맨 위 단계는 자동의 빠른 사진 0.35 에 맞춤) */
export const SHUTTER_LEVELS: readonly { n: number; D: number }[] = [
  { n: 30, D: 2.4 },
  { n: 60, D: 1.2 },
  { n: 125, D: 0.576 },
  { n: 200, D: 0.35 }
];
export const shutterLabel = (lv: number): string => `1/${SHUTTER_LEVELS[Math.max(0, Math.min(SHUTTER_LEVELS.length - 1, lv - 1))]!.n}초`;
export const shutterD = (lv: number): number => SHUTTER_LEVELS[Math.max(0, Math.min(SHUTTER_LEVELS.length - 1, lv - 1))]!.D;

/** 한 번 찍는 일의 시각 표: 둘째 막이 다 닫힌 E, 장전 시작 L0, 장전 끝 L1, 사진을 지우기 시작 EX, 끝 DONE */
export const shotE = (D: number): number => D + 1;
export const shotL0 = (D: number): number => D + 1 + 0.8;
export const shotL1 = (D: number): number => D + 1 + 0.8 + 1.2;
export const shotEx = (D: number): number => shotL1(D) + 1.8;
export const shotDone = (D: number): number => shotL1(D) + 2.6;

/** 장전 막대가 올라간 거리(찍은 뒤 u 의 식) */
export const barShot = (u: number, D: number): number => {
  const L0 = shotL0(D);
  return 0.6 * (ramp(u, L0, L0 + 1.2) - ramp(u, L0 + 1.4, L0 + 2.2));
};

/** 한 번 찍는 동안의 값. u < 0 이나 다 끝난 뒤는 찍을 준비 자세(두 막이 위, 전자석 둘 다 켬). o.c 에는 u 를 둔다 */
export function stateShot(u: number, D: number, o: State): State {
  const L0 = shotL0(D);
  const L1 = shotL1(D);
  const idle = u < 0 || u >= shotDone(D);
  o.c = idle ? -1 : u;
  const b = idle ? 0 : barShot(u, D);
  o.b = b;
  let F = 0.5;
  let R = 0.5;
  if (!idle) {
    if (u < L0) {
      F = 0.5 - w(u);
      R = u < D ? 0.5 : 0.5 - w(u - D);
    } else if (u < L1) {
      F = -0.5 + b / 0.6;
      R = -0.5 + Math.max(0, b - 0.2) / 0.4;
    }
  }
  o.F = F;
  o.R = R;
  o.yF = yFOf(F);
  o.yR = yROf(R);
  const on1 = L1 - 0.1;
  o.onF = idle || u >= on1;
  o.onR = idle || u < D || u >= on1;
  const fade = 0.12;
  if (idle) {
    o.mF = 1;
    o.mR = 1;
  } else {
    o.mF = 1 - S(u / fade) + S((u - on1) / fade);
    o.mR = 1 - S((u - D) / fade) + S((u - on1) / fade);
  }
  return o;
}

/** 한 번 찍은 뒤 한 줄(y)이 받은 시간. 사진을 지우는 때(EX~EX+0.4)에는 막이 닫혀 있다 */
export function exposureShot(u: number, D: number, y: number): number {
  if (u < 0) return 0;
  const tau = winv((Y_TOP - y) / TRAVEL);
  let e = Math.max(0, Math.min(D, u - tau));
  const e0 = shotEx(D);
  if (u >= e0 + 0.4) e = 0;
  else if (u >= e0) e *= 1 - S((u - e0) / 0.4);
  return e;
}

export const loadingOnShot = (u: number, D: number): boolean => u >= shotL0(D) + 0.05 && u < shotL1(D) - 0.05;

/** 조작 중 「지금」 글(u < 0 이면 단추를 기다림) */
export function nowTextShot(u: number, D: number): string {
  if (u < 0) return '찍을 준비: 셔터 단추를 눌러요';
  const E = shotE(D);
  const L1 = shotL1(D);
  if (D > 1.0) {
    if (u < 1.0) return '느린 셔터: 첫째 막이 여는 중';
    if (u < D) return '센서가 활짝 열림';
    if (u < E) return '둘째 막이 닫는 중';
  } else {
    if (u < D) return '첫째 막이 여는 중';
    if (u < E) return '빠른 셔터: 좁은 틈이 훑는 중';
  }
  if (u < shotL0(D)) return '창이 닫힘: 쌓인 빛을 보세요';
  if (u < L1) return '두 막을 겹쳐 장전하는 중';
  if (u < L1 + 1.0) return '전자석이 두 막을 붙잡음';
  if (u < L1 + 1.8) return '사진 확인';
  if (u < L1 + 2.2) return '센서를 지우는 중';
  return '다시 준비';
}
