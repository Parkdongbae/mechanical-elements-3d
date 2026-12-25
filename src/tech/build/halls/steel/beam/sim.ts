// ★ 철근 콘크리트 보 만들기 — 휨 꼴과 버티는 짐(체험용 어림 숫자, 설계식 아님).
// 휨 꼴은 재료 역학의 처짐 곡선 그대로(가장 큰 처짐을 1로):
//   두 끝을 받친 보, 가운데 짐: w(x) = (3 L² x − 4 x³) ÷ L³ (x ≤ L/2, 반대쪽은 대칭) → 휨은 가운데에서 가장 크다(가운데가 아래로 볼록 — 윗면 눌림, 아랫면 당김, B2-156).
//   한쪽 끝만 붙든 보, 끝에 짐: w(x) = (3 L x² − x³) ÷ (2 L³) → 휨은 벽 쪽에서 가장 크다(위로 볼록 — 윗면 당김, 아랫면 눌림, B2-161 끌어낸 원리).
// 늘고 줄어드는 정도 = 휨 × 중립축에서의 거리(B2-157·B2-158).

export type Mode = 'simple' | 'cantilever';
/** 철근 자리: 0 위쪽 · 1 가운데 · 2 아래쪽 */
export type Place = 0 | 1 | 2;

/** 철근 없는 보가 버티는 짐(칸) */
export const BARE = 2;
export const MAX_LOAD = 12;

/** 처짐 꼴(0~1). s = 0~1 은 보의 왼쪽 끝에서 오른쪽 끝 */
export function sag(mode: Mode, s: number): number {
  if (mode === 'simple') {
    const x = s <= 0.5 ? s : 1 - s;
    return 3 * x - 4 * x * x * x;
  }
  return (3 * s * s - s * s * s) / 2;
}

/** 처짐 꼴의 기울기 dw/ds */
export function slope(mode: Mode, s: number): number {
  if (mode === 'simple') {
    const x = s <= 0.5 ? s : 1 - s;
    const d = 3 - 12 * x * x;
    return s <= 0.5 ? d : -d;
  }
  return (6 * s - 3 * s * s) / 2;
}

/** 휨의 크기(0~1): 두 끝을 받친 보는 가운데, 내민 보는 벽 쪽에서 1 */
export function moment(mode: Mode, s: number): number {
  return mode === 'simple' ? 2 * Math.min(s, 1 - s) : 1 - s;
}

/**
 * 어느 높이 v(−1 아랫면 ~ +1 윗면)에서 늘어나는 정도(+ 당겨짐, − 눌림). 겉면에서 가장 크고 가운데(중립축)에서 0.
 */
export function strain(mode: Mode, s: number, v: number): number {
  return (mode === 'simple' ? -v : v) * moment(mode, s);
}

/** 버티는 짐(칸). 당겨지는 쪽에 넣은 철근만 크게 돕는다 */
export function capacity(mode: Mode, place: Place, count: number): number {
  if (count <= 0) return BARE;
  const pulled: Place = mode === 'simple' ? 2 : 0;
  if (place === pulled) return BARE + 3 * count;
  if (place === 1) return BARE + (count >= 2 ? 1 : 0);
  return BARE;
}

export interface Cast {
  place: Place;
  /** 물시멘트비 */
  wc: number;
  vib: boolean;
  /** 양생한 날의 비율 0~1 */
  cured: number;
}
export type CastFail = 'top' | 'wet' | 'novib' | 'nocure' | '';

/** 3단계에서 만든 보: 버티는 짐과 가장 큰 까닭 */
export function castResult(b: Cast, count: number): { hold: number; fail: CastFail } {
  let hold = capacity('simple', b.place, count);
  let fail: CastFail = b.place === 0 ? 'top' : '';
  if (b.wc > 0.601) {
    hold *= 0.6;
    fail ||= 'wet';
  }
  if (!b.vib) {
    hold *= 0.7;
    fail ||= 'novib';
  }
  if (b.cured < 0.5) {
    hold *= 0.5;
    fail ||= 'nocure';
  }
  return { hold: Math.max(1, Math.floor(hold)), fail };
}
