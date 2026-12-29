// 181 줄 넷에 매달린 카메라 — 식(three 없음). 설계표 docs/modern100-sheets/181.md
// 네 모서리 감개가 줄 길이를 바꾸면 팽팽한 줄 넷이 카메라 자리를 옮겨준다.
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const mod = (a: number, b: number): number => ((a % b) + b) % b;

export const T = 10;         // 자동 주기(초)
export const R_DRUM = 0.045; // 감개 반지름
export const X_SPAN = 0.17;  // 카메라 좌우 절반 폭

/** 감개 몸통 안 가장자리의 줄 시작점 넷(축에서 0.042 — 반지름 0.045 안에 묻어 붙고, 기둥 안면 x 0.36 을 피한다) */
export const CABLE_START: [number, number, number][] = [
  [-0.338, 0.925, -0.26], [0.338, 0.925, -0.26],
  [-0.338, 0.925, 0.26], [0.338, 0.925, 0.26],
];

/** 진행 변수 u(0~1) — 시간 또는 조작 */
export function uOf(t: number): number {
  return (1 - Math.cos((2 * Math.PI * mod(t, T)) / T)) / 2;
}

/** 받침판 가운데 (px, py) */
export function camPos(u: number): { px: number; py: number } {
  return { px: -X_SPAN + 2 * X_SPAN * u, py: 0.54 - 0.05 * Math.sin(2 * Math.PI * u) };
}

/** 받침 모서리 점(줄이 매달리는 점) — 판 아래면을 뚫어 고정(감개와 같은 대각 순서) */
export function attachAt(px: number, py: number, k: number): [number, number, number] {
  const sx = k % 2 === 0 ? -1 : 1;
  const sz = k < 2 ? -1 : 1;
  return [px + 0.05 * sx, py, 0.05 * sz];
}

/** 줄 길이 — 감개 테 안점→받침 모서리 직선 */
export function cableLen(px: number, py: number, k: number): number {
  const a = attachAt(px, py, k);
  const c = CABLE_START[k]!;
  return Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
}

export interface Pose181 {
  px: number; py: number;
  lens: number[];               // 줄 길이 넷
  phi: number[];                // 감개 각 넷(쉼 기준, 짧아지면 감는다)
}

/** 자세 — 쉼(u 0.5, px 0) 줄 길이에서의 감개 각 포함 */
export function state181(u: number): Pose181 {
  const { px, py } = camPos(u);
  const lens: number[] = [];
  const phi: number[] = [];
  for (let k = 0; k < 4; k++) {
    const L = cableLen(px, py, k);
    const L0 = cableLen(0, 0.54, k);
    lens.push(L);
    phi.push((L0 - L) / R_DRUM);
  }
  return { px, py, lens, phi };
}
