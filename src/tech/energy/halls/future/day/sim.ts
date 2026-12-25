// ★ 마을의 하루 전기 맞추기의 셈(docs/tech-values-energy-2.md ★3 규칙 + _rulings.md 판정 5·18·「future 관 마지막 검증」). 숫자는 모두 체험용 숫자다.
// 하루 네 칸(아침·낮·저녁·밤)마다 만든 전기와 쓸 전기를 견준다. 남으면 양수 발전소가 물을 퍼 올려 모으고(한 곳에 8까지, 두 곳까지),
// 모자라면 모은 것의 80%(EV1-065, 소수는 버림)까지 내보낸다. 모아 둘 곳이 없거나 가득 차면 버려진다. 하루는 빈 못에서 시작한다.
// 숫자는 세 갈래(화력을 넣은 짜임 · 원자력을 넣은 짜임 · 둘 다 없이 재생 에너지와 저장)가 저마다 여럿이 되게 맞췄다. 어느 갈래도 꼭 있어야 하는 것이 되면 안 된다.

export type Kind = 'solar' | 'wind' | 'hydro' | 'geo' | 'fire' | 'nuclear' | 'pumped';
export const KINDS: Kind[] = ['solar', 'wind', 'hydro', 'geo', 'fire', 'nuclear', 'pumped'];
export type Mix = Record<Kind, number>;

export const LAND = 10;
export const NEED = [4, 6, 8, 4];
/** 양수 발전소 한 곳이 모을 수 있는 전기 */
export const STORE_MAX = 8;
/** 돌려받는 몫 — EV1-065 */
export const BACK = 0.8;
export const COST: Mix = { solar: 1, wind: 1, hydro: 2, geo: 1, fire: 1, nuclear: 2, pumped: 2 };
/** 가장 많이 놓을 수 있는 수(없으면 땅이 허락하는 만큼) */
export const MAX: Mix = { solar: 10, wind: 10, hydro: 2, geo: 1, fire: 10, nuclear: 1, pumped: 2 };
/** 화력 1기가 하루에 내는 이산화 탄소 막대 */
export const CO2_PER = 3;

/** 날씨 카드: 0 맑고 바람 셈 · 1 흐리고 바람 셈 · 2 맑고 바람 약함 */
export interface Weather {
  cloudy: boolean;
  windy: boolean;
}
export const WEATHERS: Weather[] = [
  { cloudy: false, windy: true },
  { cloudy: true, windy: true },
  { cloudy: false, windy: false }
];

const SOLAR = [2, 4, 0, 0];

/** 한 기가 그 칸에 만드는 전기 */
export function makes(k: Kind, slot: number, w: Weather): number {
  if (k === 'solar') return SOLAR[slot]! * (w.cloudy ? 0.5 : 1);
  if (k === 'wind') return w.windy ? 2 : 0.5;
  if (k === 'hydro') return 2;
  if (k === 'geo') return 1;
  if (k === 'fire') return 2;
  if (k === 'nuclear') return 4;
  return 0;
}

export const land = (m: Mix): number => KINDS.reduce((a, k) => a + m[k] * COST[k], 0);
export const empty = (): Mix => ({ solar: 0, wind: 0, hydro: 0, geo: 0, fire: 0, nuclear: 0, pumped: 0 });

export interface SlotRow {
  need: number;
  /** 종류마다 만든 전기 */
  by: Mix;
  made: number;
  /** 못에 모은 전기 */
  saved: number;
  /** 못에서 돌려받은 전기 */
  back: number;
  /** 버린 전기 */
  waste: number;
  /** 모자란 전기 */
  short: number;
  /** 이 칸이 끝났을 때 못에 남은 전기(두 곳이면 더한 값) */
  pond: number;
}

const EPS = 1e-6;

export function dayOf(m: Mix, w: Weather): SlotRow[] {
  let pond = 0;
  return NEED.map((need, i) => {
    const by = empty();
    for (const k of KINDS) by[k] = m[k] * makes(k, i, w);
    const made = KINDS.reduce((a, k) => a + by[k], 0);
    let saved = 0;
    let back = 0;
    let waste = 0;
    let short = 0;
    if (made >= need - EPS) {
      const extra = Math.max(0, made - need);
      saved = Math.min(extra, STORE_MAX * m.pumped - pond);
      waste = extra - saved;
      pond += saved;
    } else {
      const lack = need - made;
      back = m.pumped ? Math.min(lack, Math.floor(pond * BACK + EPS)) : 0;
      pond = Math.max(0, pond - back / BACK);
      short = lack - back;
      if (short < EPS) short = 0;
    }
    return { need, by, made, saved, back, waste, short, pond };
  });
}

export const okDay = (rows: SlotRow[]): boolean => rows.every((r) => r.short <= 0);

/** 화면에 적는 수: 소수 한 자리까지(끝의 0은 지움) */
export const num = (v: number): string => String(Math.round(v * 10) / 10);
