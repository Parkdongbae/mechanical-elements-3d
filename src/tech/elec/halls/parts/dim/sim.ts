// ★ 저항 바꿔 밝기 견주기의 셈(값 표 E2-040·060~064, R-03). 발광 다이오드가 켜지는 전압 2 V, 알맞은 전류 20 mA 는 체험용.
//   전류 = (전지 전압 − 2 V) ÷ (고정 + 가변 저항). 밝기 = 전류 ÷ 20 mA. 전지와 전선의 저항은 무시한다.

export const V_ON = 2;
export const I_MAX = 20;

/** 전지 고르기: 1개 · 2개 직렬 · 3개 직렬 · 2개 병렬 */
export const CELLS: { n: number; par: boolean; v: number }[] = [
  { n: 1, par: false, v: 1.5 },
  { n: 2, par: false, v: 3 },
  { n: 3, par: false, v: 4.5 },
  { n: 2, par: true, v: 1.5 }
];
export const FIXED = [0, 100, 220, 470, 1000];

export interface Setup {
  cell: number;
  fixed: number;
  /** 가변 저항기 0~1000 Ω */
  varr: number;
  /** 발광 다이오드가 거꾸로 */
  rev: boolean;
}

export type Verdict = 'lit' | 'rev' | 'volt' | 'par' | 'zero' | 'over';

export const ohms = (s: Setup): number => FIXED[s.fixed]! + s.varr;
export const voltsOf = (s: Setup): number => CELLS[s.cell]!.v;

/** 스위치를 닫으면 어떻게 되는가 */
export function verdict(s: Setup): Verdict {
  if (s.rev) return 'rev';
  const V = voltsOf(s);
  if (V <= V_ON) return CELLS[s.cell]!.par ? 'par' : 'volt';
  const R = ohms(s);
  if (R <= 0) return 'zero';
  return ((V - V_ON) / R) * 1000 > I_MAX + 1e-6 ? 'over' : 'lit';
}
/** 닫힌 회로에 흐르는 전류(mA). 켜지지 않거나 회로를 끊어야 하는 때는 0 */
export const current = (s: Setup): number => (verdict(s) === 'lit' ? ((voltsOf(s) - V_ON) / ohms(s)) * 1000 : 0);
/** 「약 4.5 mA」 */
export const mA = (v: number): string => {
  const r = v < 0.95 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10;
  return `${Math.abs(r - v) > 0.0005 ? '약 ' : ''}${r} mA`;
};
/** 밝기(%) */
export const percent = (i: number): number => (i / I_MAX) * 100;
export const pct = (i: number): string => {
  const p = percent(i);
  return String(p < 9.95 ? Math.round(p * 10) / 10 : Math.round(p));
};
