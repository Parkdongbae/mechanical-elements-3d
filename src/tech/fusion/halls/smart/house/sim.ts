// ★ 온실 하루 셈 — 아침 6시부터 24시간을 10분마다 재고, 견주고, 움직인다. 그림과 떨어진 셈만 있다.
// 교과서 값은 알맞은 띠(낮 25~28 ℃ · 밤 15~18 ℃, FV-032)뿐이고, 바깥 온도·햇빛에 데워지는 빠르기·흙이 마르는 빠르기는 체험용 숫자다.
// 바깥은 7~20 ℃ — 바깥이 띠보다 시원해야 창을 열어 식힐 수 있다.

export const STEPS = 144;
/** 성공으로 보는 시간(체험용) */
export const PASS = 20;
/** 띠에서 이만큼 벗어난 것까지는 안쪽으로 친다(℃) */
export const SLACK = 0.5;
export const BAND = { day: [25, 28], night: [15, 18] } as const;

/** 걸음 번호 → 시각(0~24) */
export const hourOf = (i: number): number => (6 + i / 6) % 24;
export const isDay = (h: number): boolean => h >= 7 && h < 19;

export function outside(h: number): number {
  const a = h < 5 ? h + 24 : h;
  return a < 14 ? 7 + 6.5 * (1 - Math.cos((Math.PI * (a - 5)) / 9)) : 7 + 6.5 * (1 + Math.cos((Math.PI * (a - 14)) / 15));
}
export const sunAt = (h: number): number => (h > 6 && h < 19 ? Math.sin((Math.PI * (h - 6)) / 13) : 0);

/** 규칙: [낮 창, 낮 난방, 밤 창, 밤 난방] 의 기준 온도(null = 규칙 없음) */
export type Rules = (number | null)[];

export interface Step {
  h: number;
  t: number;
  vent: boolean;
  heat: boolean;
  water: boolean;
  soil: number;
  ok: boolean;
}

export interface Day {
  steps: Step[];
  /** 띠 안에 있던 시간 */
  hours: number;
  why: 'ok' | 'overlap' | 'once' | 'dayAtNight' | 'noVent' | 'noHeat' | 'high' | 'low' | 'hot' | 'close' | 'dry' | 'wet';
  /** 까닭이 낮의 일인가 */
  day: boolean;
}

/** water: 0 규칙 없음 · 1 흙이 마르면 · 2 한 시간마다. useWater 가 거짓이면 흙은 견주지 않는다 */
export function runDay(r: Rules, again: boolean, water: number, useWater: boolean): Day {
  let T = 16.5;
  let m = 0.5;
  let lock = false;
  const steps: Step[] = [];
  for (let i = 0; i < STEPS; i++) {
    const h = hourOf(i);
    const day = isDay(h);
    const v = day ? r[0]! : r[2]!;
    const q = day ? r[1]! : r[3]!;
    let vent = v !== null && T > v;
    let heat = q !== null && T < q;
    if (!again) {
      if (lock) {
        vent = true;
        heat = false;
      } else if (vent) lock = true;
    }
    const s = sunAt(h);
    const to = outside(h);
    T += (4.5 * s + 0.12 * (to - T) + (vent ? 0.9 * (to - T) : 0) + (heat ? 4 : 0)) / 6;
    const w = useWater && (water === 1 ? m < 0.4 : water === 2 ? i % 6 === 0 : false);
    if (useWater) m = Math.min(1, Math.max(0, m - (0.02 + 0.035 * s) / 6 + (w ? 0.15 : 0)));
    const [lo, hi] = day ? BAND.day : BAND.night;
    steps.push({ h, t: T, vent, heat, water: w, soil: m, ok: T >= lo - SLACK && T <= hi + SLACK });
  }
  const n = (f: (s: Step) => boolean): number => steps.filter(f).length;
  const hours = n((s) => s.ok) / 6;
  const out = (day: boolean, high: boolean): number => n((s) => isDay(s.h) === day && !s.ok && (high ? s.t > BAND[day ? 'day' : 'night'][1] : s.t < BAND[day ? 'day' : 'night'][0]));
  const make = (why: Day['why'], day = true): Day => ({ steps, hours, why, day });
  const both = steps.filter((s) => s.vent && s.heat);
  if (both.length) return make('overlap', isDay(both[0]!.h));
  if (hours < PASS) {
    if (lock) return make('once', false); // 창이 정말 한 번 열린 채 남았을 때만
    // 24 ℃ 부터는 낮의 기준을 그대로 쓴 것으로 본다. 그 아래는 난방 기준이 밤 띠보다 높은 것
    if ((r[3] ?? 0) > BAND.night[1] && out(false, true) > 12) return make(r[3]! >= 24 ? 'dayAtNight' : 'hot', false);
    // 낮에 오른 열이 밤까지 남은 것이므로 낮의 까닭을 먼저 말한다
    if (r[0] === null && out(true, true) > 12) return make('noVent');
    // 가장 많이 벗어난 까닭을 고른다
    const list = [
      { day: true, high: true },
      { day: true, high: false },
      { day: false, high: true },
      { day: false, high: false }
    ].map((k) => ({ ...k, n: out(k.day, k.high) }));
    const w = list.sort((a, b) => b.n - a.n)[0]!;
    const v = r[w.day ? 0 : 2]!;
    const q = r[w.day ? 1 : 3]!;
    const [lo, hi] = w.day ? BAND.day : BAND.night;
    if (w.high && q !== null && q > hi) return make('hot', w.day);
    // 두 기준이 붙어 있으면 식힌 온도가 곧바로 난방 기준 아래로 떨어져 두 장치가 번갈아 움직인다
    if (v !== null && q !== null && v - q <= 1 && (w.high ? v <= hi : q >= lo)) return make('close', w.day);
    const rule = w.high ? v : q;
    return make(rule === null ? (w.high ? 'noVent' : 'noHeat') : w.high ? 'high' : 'low', w.day);
  }
  if (useWater) {
    if (n((s) => s.soil < 0.35) > 12) return make('dry');
    if (n((s) => s.soil > 0.75) > 12) return make('wet');
  }
  return make('ok');
}
