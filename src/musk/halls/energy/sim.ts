// 「하루 전기 맞추기」의 계산. 발전·사용 곡선은 이 전시의 예시 값이다(실제 마을 값 아님).
// 같은 하루가 날마다 되풀이된다고 보고, 하루를 시작할 때의 저장량이 더 바뀌지 않을 때까지(배터리가 하루 순환에 자리 잡을 때까지) 돌려 그날을 보여 준다.
// 그래서 하루 동안 「발전 − 사용 = 버림 − 정전분」(저장 변화 0)이 늘 맞는다 — 배터리에 전기가 날마다 쌓여 사라지는 일이 없다.

export const SIM = {
  /** 한낮 최대 발전량(MW, 예시) — 하루 발전량이 사용량보다 조금만 많게(약 0.7 MWh) */
  peak: 5.2,
  /** 메가팩 한 대 용량(MWh) — 사실 문서: 메가팩 3 한 대 약 5 MWh */
  packMWh: 5,
  /** 메가팩 한 대가 넣고 빼는 최대 전력(MW, 예시) */
  packMW: 2.5,
  maxPacks: 8,
  /** 계산 간격(시간) */
  step: 0.05,
  /** 그래프 시작 시각(시) */
  startHour: 6
};

const bump = (x: number, m: number, s: number): number => Math.exp(-(((x - m) / s) ** 2));

/** 해가 떠 있는 동안의 발전량(MW). h = 하루 중 시각(0~24) */
export function genAt(h: number): number {
  const x = ((h % 24) + 24) % 24;
  if (x < 6 || x > 18) return 0;
  return SIM.peak * Math.pow(Math.sin((Math.PI * (x - 6)) / 12), 1.3);
}

/** 마을 전기 사용량(MW): 밤에도 조금, 아침·저녁에 늘어요 */
export function useAt(h: number): number {
  const x = ((h % 24) + 24) % 24;
  return 1.0 + 1.2 * bump(x, 7.5, 1.2) + 2.0 * bump(x, 20, 2.0) + 0.4 * bump(x, 13, 3);
}

export interface Sample {
  /** 시작(6시)부터 지난 시간(0~24) */
  t: number;
  /** 하루 중 시각(0~24) */
  hour: number;
  gen: number;
  use: number;
  /** 마을이 실제로 받은 전기(MW) */
  served: number;
  /** 배터리 저장량(MWh) */
  soc: number;
  charge: number;
  discharge: number;
  /** 버리는 전기(MW) */
  waste: number;
  /** 모자라서 못 받는 전기(MW) */
  short: number;
}

export interface DayResult {
  packs: number;
  cap: number;
  samples: Sample[];
  wasteMWh: number;
  outageH: number;
  maxUse: number;
}

export function simulate(packs: number): DayResult {
  const cap = packs * SIM.packMWh;
  const maxP = packs * SIM.packMW;
  const dt = SIM.step;
  let soc = 0;
  let samples: Sample[] = [];
  let wasteMWh = 0;
  let outageH = 0;
  for (let day = 0; day < 60; day++) {
    const startSoc = soc;
    samples = [];
    wasteMWh = 0;
    outageH = 0;
    const n = Math.round(24 / dt);
    for (let i = 0; i <= n; i++) {
      const t = i * dt;
      const hour = (SIM.startHour + t) % 24;
      const gen = genAt(hour);
      const use = useAt(hour);
      const direct = Math.min(gen, use);
      const surplus = gen - direct;
      const deficit = use - direct;
      const charge = Math.min(surplus, maxP, Math.max(0, (cap - soc) / dt));
      soc += charge * dt;
      const discharge = Math.min(deficit, maxP, soc / dt);
      soc -= discharge * dt;
      const waste = surplus - charge;
      const short = Math.max(0, deficit - discharge);
      if (i < n) {
        wasteMWh += waste * dt;
        if (short > 0.001) outageH += dt;
      }
      samples.push({ t, hour, gen, use, served: direct + discharge, soc, charge, discharge, waste, short });
    }
    // 하루 끝의 저장량 = 마지막 표본 직전(i = n 은 다음 날 6시와 같은 자리라 한 번 더 계산된다)
    const endSoc = samples[n - 1]!.soc;
    soc = endSoc;
    if (day > 0 && Math.abs(endSoc - startSoc) < 1e-3) break;
  }
  return { packs, cap, samples, wasteMWh, outageH, maxUse: 4.5 };
}

/** 시작부터 t 시간 뒤의 표본 */
export function sampleAt(r: DayResult, t: number): Sample {
  const i = Math.max(0, Math.min(r.samples.length - 1, Math.round(t / SIM.step)));
  return r.samples[i]!;
}
