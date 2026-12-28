// 나무 집의 관 힘의 셈(README 「힘의 셈」 과 같다). 화면에는 체험용 숫자로만 쓴다. 다른 코드에 기대지 않는 순수한 식만 둔다.

// ───────── 도르래 ─────────

/** 돌의 무게(힘 눈금, 체험용) */
export const STONE = 8;
/** 줄 한 끝을 당기는 힘 = 짐의 무게 ÷ 짐을 받치는 줄의 가닥 수(마찰 없음) */
export const pullForce = (load: number, strands: number): number => load / strands;
/** 짐이 h 만큼 오를 때 줄어드는 줄의 길이(두 끝으로 나눠 감으면 두 끝의 합) */
export const ropeLen = (h: number, strands: number): number => strands * h;
/** 일 = 힘 × 당긴 줄 길이(가닥 수와 상관없이 load × h) */
export const work = (load: number, strands: number, h: number): number => pullForce(load, strands) * ropeLen(h, strands);
/** 한 사람이 힘 눈금 1칸을 낸다고 칠 때 필요한 사람 수. ends = 당기는 줄 끝의 수(끝마다 같은 힘으로 당겨야 한다) */
export const people = (load: number, strands: number, ends = 1): number => Math.ceil(pullForce(load, strands) - 1e-9) * ends;

// ───────── 처마와 햇빛 ─────────

/** 체험용 집: 처마 끝 높이, 문 위 끝 높이, 방 깊이(m) — 방바닥에서 잰다 */
export const EAVE_H = 2.4;
export const DOOR_H = 1.9;
export const ROOM_DEEP = 3.8;
/** 체험용 해의 높이(도): 여름 · 겨울 */
export const SUN = [75, 30] as const;
/** 겨울 햇빛이 이만큼은 들어와야 「방 안까지」(m) */
export const WINTER_NEED = 2.4;
/** 처마 끝을 스친 햇빛이 문(벽)을 지나는 높이. 0 이하면 방에 들지 않는다 */
export const lightAtDoor = (eave: number, deg: number): number => EAVE_H - eave * Math.tan((deg * Math.PI) / 180);
/** 방바닥에 햇빛이 닿는 깊이(문에서 안쪽으로, m) = min(문을 지나는 높이, 문 높이) ÷ tan(해의 높이) */
export function sunDepth(eave: number, deg: number): number {
  const h = Math.min(DOOR_H, lightAtDoor(eave, deg));
  return h <= 0 ? 0 : Math.min(ROOM_DEEP, h / Math.tan((deg * Math.PI) / 180));
}

// ───────── 뼈대 ─────────

/** 가운데(또는 두 곳)에 무게를 받는 보의 휨: 보 길이 비율 u(0~1)에서의 휨 모멘트(가장 큰 곳 = 1). 위는 눌리고 아래는 당겨진다 */
export function beamMoment(u: number, at: readonly number[]): number {
  // 두 끝을 받친 보, at 자리마다 같은 무게 1
  const M = (x: number): number => at.reduce((s, a) => s + (x < a ? x * (1 - a) : a * (1 - x)), 0);
  return M(u) / Math.max(...at.map(M));
}

/** 공포가 받칠 수 있는 처마 길이(0~3 칸, 체험용): 없음 · 익공 · 주심포 · 다포 */
export const GONGPO_REACH = [1, 2, 3, 3] as const;

/** 빗물이 흘러내리는 가장 완만한 물매(손잡이 1~5 가운데, 체험용 문턱) */
export const PITCH_MIN = 3;
/** 손잡이 1~5 의 지붕 기울기(도, 모형용 — 화면에 쓰지 않는다) */
export const pitchDeg = (s: number): number => 8 + (s - 1) * 6;
