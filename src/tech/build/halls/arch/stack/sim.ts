// ★ 아치 쌓기 계산(그림 없이 규칙만) — 돌 자리 차례, 틀을 뺀 뒤 결과, 받침이 벌어질 때 반쪽 아치가 도는 각(세 곳 벌어짐).
// 단순하게 그린 모형의 체험용 규칙이다(돌 아홉 개 반원 아치 · 받침 셋 · 버팀 셋). 값 표의 숫자가 아니다.

/** 돌 번호: 0~3 왼쪽(맨 아래 → 넷째), 4 이맛돌, 5~8 오른쪽(넷째 → 맨 아래) */
export const N_STONES = 9;
export const KEY = 4;
/** 반원 아치 크기(장면 m): 안 반지름·돌 두께·앞뒤 깊이 */
export const R_IN = 1.0;
export const THICK = 0.36;
export const DEPTH = 0.5;
/** 돌 하나가 차지하는 각(rad) */
export const STEP = Math.PI / N_STONES;

export type Side = 'L' | 'R';
export type AbutKind = 0 | 1 | 2; // 두껍고 단단한 · 조금 얇은 · 아주 얇은
export type Shape = 'wedge' | 'square';
export type Brace = 0 | 1 | 2; // 없음 · 버팀벽 · 옆 아치

/** 한쪽의 k 번째(0 = 맨 아래) 자리의 돌 번호 */
export function stoneOf(side: Side, k: number): number {
  return side === 'L' ? k : N_STONES - 1 - k;
}

/** 돌 번호의 쪽과 아래에서 몇 번째인지 */
export function slotOf(i: number): { side: Side | 'K'; k: number } {
  if (i === KEY) return { side: 'K', k: 4 };
  return i < KEY ? { side: 'L', k: i } : { side: 'R', k: N_STONES - 1 - i };
}

/** 돌 i 의 가운데 각(rad, 오른쪽 수평 = 0) */
export function midAngle(i: number): number {
  return Math.PI - (i + 0.5) * STEP;
}

export type PlaceResult = { ok: true } | { ok: false; why: 'key' | 'top' | 'oneSide'; slideTo?: number };

/**
 * 돌 놓기 규칙(체험용): 맨 위 가운데는 비워 두고, 한쪽은 아래에서부터 차례로, 두 쪽 수의 차이는 1 을 넘지 않게.
 * placed = 놓인 돌(번호별)
 */
export function canPlace(placed: boolean[], i: number): PlaceResult {
  if (i === KEY) return { ok: false, why: 'key' };
  const { side, k } = slotOf(i);
  const s = side as Side;
  const count = (q: Side): number => [0, 1, 2, 3].filter((j) => placed[stoneOf(q, j)]).length;
  const mine = count(s);
  if (k !== mine) return { ok: false, why: 'top', slideTo: stoneOf(s, mine) };
  const other = count(s === 'L' ? 'R' : 'L');
  if (mine + 1 - other > 1) return { ok: false, why: 'oneSide' };
  return { ok: true };
}

/** 쉬움 단계의 다음 자리(적은 쪽 먼저, 같으면 왼쪽) — 다 놓았으면 −1 */
export function nextSlot(placed: boolean[]): number {
  const cnt = (q: Side): number => [0, 1, 2, 3].filter((j) => placed[stoneOf(q, j)]).length;
  const l = cnt('L');
  const r = cnt('R');
  if (l >= 4 && r >= 4) return -1;
  if (l <= r && l < 4) return stoneOf('L', l);
  return stoneOf('R', r);
}

export type Outcome = 'stand' | 'thin' | 'very' | 'square' | 'wall' | 'arch2';

/** 틀을 뺀 뒤의 결과 */
export function outcome(kind: AbutKind, shape: Shape, brace: Brace): Outcome {
  if (shape === 'square') return 'square';
  if (kind === 0) return 'stand';
  if (brace === 1) return 'wall';
  if (brace === 2) return 'arch2';
  return kind === 1 ? 'thin' : 'very';
}

/** 화면 계기의 칸: 0 서요 · 1 세 곳 벌어짐 · 2 네 곳 꺾임 */
export function gaugeOf(o: Outcome): number {
  return o === 'thin' ? 1 : o === 'very' || o === 'square' ? 2 : 0;
}

/**
 * 받침이 δ 만큼 벌어질 때 세 곳 벌어짐(양 끝 안쪽 + 꼭대기 바깥쪽이 돌쩌귀): 왼쪽 반쪽이 안쪽 밑점을 축으로 도는 각(시계 방향이 음수)과 꼭대기가 내려앉는 양.
 * 꼭대기 점(0, R+T)이 가운데 줄 x = 0 에 머문다는 조건으로 푼다.
 */
export function threeHinge(delta: number): { theta: number; drop: number } {
  const A = R_IN;
  const B = R_IN + THICK;
  const L = Math.hypot(A, B);
  const phi = Math.atan2(B, A);
  const k = Math.min(1, (R_IN + delta) / L);
  const theta = Math.acos(k) - phi;
  const y = A * Math.sin(theta) + B * Math.cos(theta);
  return { theta, drop: y - B };
}
