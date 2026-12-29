// 힘의 셈(순수한 함수) — 지레·비탈·끌기·돌 보. 숫자는 모두 체험용이고(「사람 몫」 단위, kg 없음) 커지고 작아지는 방향과 비율만 참이다. 식은 README.md.

/** 덮개돌의 무게(돌 몫) — 한 사람이 1 을 낸다 */
export const STONE = 24;

/** 지레: 팔 비 = 받침점~누르는 곳 ÷ 받침점~짐 */
export const ARMS = [6, 4, 2, 1, 0.5] as const;
/** 짐팔·힘팔(지레 길이 len 을 비 r 로 나눔) */
export function arms(r: number, len: number): { load: number; effort: number } {
  const load = len / (1 + r);
  return { load, effort: len - load };
}
/** 누르는 힘 = 돌 몫 ÷ 팔 비 */
export const leverNeed = (r: number): number => STONE / r;
/** 돌이 h 올라갈 때 누르는 쪽이 내려가는 거리 = h × 팔 비(힘 × 거리는 늘 같다) */
export const leverMove = (r: number, h: number): number => h * r;

/** 비탈: 비 = 비탈 길이 ÷ 높이 */
export const RAMPS = [2, 4, 8] as const;
/** 비탈 겉의 마찰 보태기(체험용): 통나무를 깖 · 그대로 · 울퉁불퉁 */
export const DRAG = [1, 2, 6] as const;
/** 끄는 힘 = 돌 몫 ÷ 비탈 비 + 마찰 */
export const rampNeed = (r: number, drag: number): number => STONE / r + drag;

export const ROAD = { FLAT: 0, ROUGH: 1, SAND: 2 } as const;
export const WAY = { SLED: 0, ROLLER: 1, PINNED: 2, WET: 3 } as const;
export type HaulStop = '' | 'rollRough' | 'rollSand' | 'pinRough' | 'pinSand' | 'wetEarth';
/** 평평한 길에서 끌기: 필요한 사람 몫과, 애초에 맞지 않는 짝이면 그 까닭 */
export function haul(road: number, way: number): { need: number; stop: HaulStop } {
  if (way === WAY.WET) return road === ROAD.SAND ? { need: 6, stop: '' } : { need: 0, stop: 'wetEarth' };
  if (way === WAY.ROLLER && road !== ROAD.FLAT) return { need: 0, stop: road === ROAD.ROUGH ? 'rollRough' : 'rollSand' };
  if (way === WAY.PINNED && road !== ROAD.FLAT) return { need: 0, stop: road === ROAD.ROUGH ? 'pinRough' : 'pinSand' };
  if (way === WAY.SLED) return { need: [8, 10, 12][road]!, stop: '' };
  return { need: 6, stop: '' };
}

/** 돌 보: 걸친 칸 수(기둥을 더 세우면 짧아진다) */
export const spanOf = (len: number, posts: number): number => len / (posts + 1);
/** 가운데 아래쪽을 당기는 힘 ∝ 고른 짐 × 걸친 길이² (짐이 없으면 제 무게만 = 절반) */
export const beamPull = (len: number, posts: number, load: boolean): number => (load ? 1 : 0.5) * spanOf(len, posts) ** 2;
/** 이만큼을 넘으면 아래쪽에 금이 간다(체험용) */
export const CRACK = 5;
