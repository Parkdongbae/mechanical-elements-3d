// 107 손톱깎이 — 시각 t 만의 닫힌 식(three 를 쓰지 않는 순수 계산). 설계표 docs/modern100-sheets/107.md
// 좌표: 옆에서 본 x–y(앞쪽 날은 −x). 누름 지레는 받침점 PV 둘레로 rotation.z = α.
export const T = 6; // 되풀이(초)
export const DEG = Math.PI / 180;

/** 받침점 = 핀 머리의 뒤 모서리 */
export const PV: readonly [number, number] = [-0.975, 1.18];
/** 혹 끝 원의 중심(지레 로컬 x′, y′)과 반지름 */
export const BUMP_C: readonly [number, number] = [0.45, -0.2797];
export const BUMP_R = 0.06;
/** 누르는 자리 pad 의 x′(오목한 원 바닥 y′ = −0.01) */
export const PAD_X = 2.65;
export const PAD_DENT = 0.01;
/** 윗날 판 윗면(평평할 때) */
export const PLATE_TOP = 0.94;
/** 둘째 지레: 이음(받침점)과 날 끝까지 거리 */
export const XJ = 1.55;
export const DE0 = 3.05;
export const DE_MAX = 0.14; // 날 끝이 내려가는 전체 양

export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
export const mod = (a: number, b: number): number => a - b * Math.floor(a / b);
export const S = (x: number): number => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/** 누른 정도 0~1: 1~3초 누름, 3~3.6 다 누른 채, 3.6~4.8 놓음, 나머지 쉼 */
export const uOf = (c: number): number => (c < 3.6 ? S((c - 1) / 2) : 1 - S((c - 3.6) / 1.2));

/** 휨의 무차별 거리 ξ(x): 이음 x 1.55 에서 0, 날 끝 x −1.50 에서 1 */
export const xiOf = (x: number): number => clamp((XJ - x) / DE0, 0, 1);
/** 끝에 힘을 받은 판의 식 f(ξ) = ξ²(3−ξ)/2 */
export const fBend = (xi: number): number => (xi * xi * (3 - xi)) / 2;
/** 윗날 판 윗면의 내려간 양 */
export const plateDrop = (x: number, de: number): number => de * fBend(xiOf(x));
/** 윗날 판 윗면의 y */
export const plateY = (x: number, de: number): number => PLATE_TOP - plateDrop(x, de);

/** 가운데 손톱 조각의 높이(윗날 끝 바닥 0.76 − de 에 맞춰 줄어든다) */
export const hmOf = (de: number): number => clamp(0.76 - de - 0.62, 0, 0.05);
/** 자름 정도: 날이 손톱 윗면 0.67 에 닿는 de 0.09 부터 1 */
export const cutOf = (de: number): number => clamp((de - 0.09) / 0.05, 0, 1);
/** 잘린 조각의 투명도: c 4.8~5.3 사라짐, 5.3~5.9 다시 나타남 */
export const fadeOf = (c: number): number => (c < 4.8 ? 1 : c < 5.3 ? 1 - S((c - 4.8) / 0.5) : c < 5.9 ? S((c - 5.3) / 0.6) : 1);

/** 혹 원심의 세계 x (α로 돌린 자리) */
export const bumpX = (a: number): number => PV[0] + BUMP_C[0] * Math.cos(a) - BUMP_C[1] * Math.sin(a);
/** 혹 원심의 세계 y */
export const bumpY = (a: number): number => PV[1] + BUMP_C[0] * Math.sin(a) + BUMP_C[1] * Math.cos(a);
/** pad 오목 원 바닥의 세계 x */
export const padX = (a: number): number => PV[0] + PAD_X * Math.cos(a) + PAD_DENT * Math.sin(a);
/** pad 오목 원 바닥의 세계 y */
export const padY = (a: number): number => PV[1] + PAD_X * Math.sin(a) - PAD_DENT * Math.cos(a);

/** 지레 맞춤: 혹이 늘 윗날 판 윗면에 닿게 하는 각(거리 = BUMP_R). 남는 곳에서 이분법 40번 */
export function alphaOf(de: number): number {
  const g = (a: number): number => bumpY(a) - plateY(bumpX(a), de) - BUMP_R;
  let lo = 0.5 * DEG;
  let hi = 20 * DEG;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (g(m) < 0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

export interface Pose {
  alpha: number; // 지레 각(rad)
  cx: number; // 혹 원심(세계)
  cy: number;
  px: number; // pad 바닥(세계)
  py: number;
  b: number; // 받침점 → 혹
  L: number; // 받침점 → 누르는 자리
  dE: number; // 이음 → 혹
  ma: number; // 힘의 배수 (L/b)·(dE/DE0)
  n: number; // 날 판이 누르는 힘(화면 단위)
  f: number; // 손가락이 누르는 힘
}

/** 날이 손톱을 누르고 있는가(설계표의 0.09 < de < 0.14). 다 잘린 뒤 날을 올릴 때는 d107 이 false 를 넘긴다 */
export const nailPushes = (de: number): boolean => de > 0.09 && de < DE_MAX;

/** de(날 끝 내려간 양) 하나로 정해지는 지레 자세와 힘. nail = 손톱이 버티는 중 */
export function poseOf(de: number, out: Pose, nail: boolean = nailPushes(de)): Pose {
  const a = alphaOf(de);
  const cx = bumpX(a);
  const cy = bumpY(a);
  const b = cx - PV[0];
  const px = padX(a);
  const L = px - PV[0];
  const dE = XJ - cx;
  const ma = (L / b) * (dE / DE0);
  const n = (0.15 * de) / DE_MAX + (nail ? 1 : 0);
  out.alpha = a;
  out.cx = cx;
  out.cy = cy;
  out.px = px;
  out.py = padY(a);
  out.b = b;
  out.L = L;
  out.dE = dE;
  out.ma = ma;
  out.n = n;
  out.f = n / ma;
  return out;
}

export const newPose = (): Pose => ({ alpha: 0, cx: 0, cy: 0, px: 0, py: 0, b: 1, L: 1, dE: 1, ma: 1, n: 0, f: 0 });
