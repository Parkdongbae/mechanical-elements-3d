// 쇠 부리기 셈(그림 없음) — 바람에 따른 온도, 숯이 타는 빠르기, 광석이 바뀐 정도, 고인 쇠찌꺼기, 끝난 뒤의 까닭.
// 모든 빠르기는 체험용으로 정한 숫자다. 사실로 쓰는 것은 띠(1,000~1,300 ℃)와 쇠가 녹는 온도(약 1,538 ℃)뿐이고, 온도는 언제나 1,538 ℃ 보다 낮다.

export const BAND: [number, number] = [1000, 1300];
export const MELT = 1538;
/** 바람 0~4 단에서 숯이 넉넉할 때 다가가는 온도 */
export const TEQ = [450, 780, 1120, 1250, 1450];
/** 바람마다 1초에 타는 숯(바구니) */
const BURN = [0.004, 0.012, 0.022, 0.034, 0.06];
export const MAX_ORE = 3;
/** 노에 들어가는 만큼(숯 바구니 1, 광석 바구니 0.75) */
const ROOM = 7;
/** 처음 숯불을 피울 때 넣는 숯(바구니) */
export const BASE = 3;

export type Fail = 'raw' | 'cold' | 'weak' | 'ore' | 'fast' | 'carbon' | 'slag';
export interface Charge {
  kind: 'coal' | 'ore';
  /** 처음 양(숯) */
  size: number;
  /** 남은 만큼 1 → 0 (숯 = 타고 남은 것, 광석 = 아직 바뀌지 않은 것) */
  left: number;
}

export class Smelt {
  roasted = false;
  lit = false;
  wind = 0;
  T = 20;
  charges: Charge[] = [];
  coalN = 0;
  oreN = 0;
  /** 숯이 거의 다 타서 채워 넣은 바구니(「숯이 너무 많다」로 세지 않는다) */
  refill = 0;
  /** 광석에서 나왔지만 아직 쇠와 섞여 있는 찌꺼기 / 아래에 고인 것 / 흘려 뺀 것 */
  mixed = 0;
  pool = 0;
  tapped = 0;
  burning = false;
  burnt = false;
  out = false;
  beats = 0;
  rawOre = false;
  coldOre = false;
  /** 탄소를 많이 먹은 정도(초) */
  over = 0;
  /** 광석을 넣은 뒤 가장 뜨거웠던 온도 */
  peak = 0;

  /** 넣은 숯으로 바뀔 수 있는 광석의 몫: 광석에 견주어 숯이 모자라면 가스도 모자란다 */
  get cap(): number {
    return Math.min(1, (this.coalN + 1.2) / Math.max(1, this.oreN));
  }
  /** 숯이 다 탔나 */
  get spent(): boolean {
    return this.lit && this.coal <= 0.13;
  }

  get coal(): number {
    return this.charges.reduce((a, c) => a + (c.kind === 'coal' ? c.size * c.left : 0), 0);
  }
  get bulk(): number {
    return this.charges.reduce((a, c) => a + (c.kind === 'coal' ? c.size * c.left : 0.75 * c.left), 0);
  }
  /** 바뀐 광석(바구니) = 얻은 쇠의 양 */
  get iron(): number {
    return this.charges.reduce((a, c) => a + (c.kind === 'ore' ? 1 - c.left : 0), 0);
  }
  get full(): boolean {
    return this.bulk > ROOM - 0.75;
  }
  get inBand(): boolean {
    return this.T >= BAND[0] && this.T <= BAND[1];
  }
  /** 숯에서 가스가 생기고 있나 */
  get gas(): boolean {
    return this.lit && this.coal > 0.12 && this.T > 700 && !this.out;
  }
  light(): void {
    this.lit = true;
    this.T = Math.max(this.T, 320);
    this.charges.push({ kind: 'coal', size: BASE, left: 1 });
  }
  addCoal(): void {
    if (this.coal <= 0.5) this.refill++;
    this.coalN++;
    this.charges.push({ kind: 'coal', size: 1, left: 1 });
  }
  addOre(): void {
    this.oreN++;
    if (!this.roasted) this.rawOre = true;
    if (this.T < 650) this.coldOre = true;
    this.charges.push({ kind: 'ore', size: 1, left: 1 });
  }
  tap(): void {
    this.tapped += this.pool;
    this.pool = 0;
  }
  step(dt: number): void {
    const has = this.coal > 0.12;
    const eq = !this.lit || this.out ? 20 : has ? TEQ[this.wind]! : 200;
    this.T += (eq - this.T) * (1 - Math.exp(-dt / (eq > this.T ? 3.6 : 7)));
    if (this.lit && !this.out && has) {
      let use = BURN[this.wind]! * dt * (this.burning && this.wind ? 16 : 1);
      for (const c of this.charges) {
        if (c.kind !== 'coal' || c.left <= 0 || use <= 0) continue;
        const u = Math.min(use, c.size * c.left);
        c.left -= u / c.size;
        use -= u;
      }
    }
    if (this.burning && !this.burnt && this.spent) this.burnt = true;
    if (this.oreN) this.peak = Math.max(this.peak, this.T);
    if (this.gas) {
      const cap = this.cap;
      const rate = Math.min(1, Math.max(0, (this.T - 700) / 350)) * 0.1 * dt;
      for (const c of this.charges) {
        if (c.kind !== 'ore' || c.left <= 1 - cap) continue;
        const u = Math.min(rate, c.left - (1 - cap));
        c.left -= u;
        this.mixed += u;
      }
      if (this.T > BAND[1] && this.iron > 0.1) this.over += dt;
    }
    // 뜨거워야 찌꺼기가 녹아 아래로 흘러내린다
    if (this.T >= BAND[0] - 40 && this.mixed > 0) {
      const u = Math.min(this.mixed, 0.45 * dt);
      this.mixed -= u;
      this.pool += u;
    }
  }
  /** 꺼냈을 때의 까닭(좋으면 null). beaten = 두드렸나까지 본다 */
  judge(beaten: boolean): Fail | null {
    if (this.rawOre) return 'raw';
    if (this.coldOre) return 'cold';
    if (this.mixed > 0.25 * this.oreN) return 'weak';
    // 덜 바뀐 까닭: 숯이 모자랐거나, 끝까지 덜 뜨거웠거나, 바뀌기 전에 숯을 다 태웠거나
    if (this.iron < 0.8 * this.oreN) return this.cap < 0.8 ? 'ore' : this.peak < BAND[0] - 40 ? 'weak' : 'fast';
    if (this.over > 9 || this.coalN - this.refill > this.oreN + 2) return 'carbon';
    if (this.pool > 0.3 || (beaten && this.beats < 3)) return 'slag';
    return null;
  }
}

/** 화면 없이 여러 방법으로 한 판씩 해 본 결과(검증용) */
export function dry(): Record<string, unknown> {
  const run = (o: { wind?: number; roast?: boolean; wait?: boolean; idle?: number; seq?: string; hold?: number; tap?: boolean; beat?: boolean }): unknown => {
    const s = new Smelt();
    let maxT = 0;
    const go = (sec: number): void => {
      for (let i = 0; i < sec * 50; i++) {
        s.step(0.02);
        maxT = Math.max(maxT, s.T);
      }
    };
    s.roasted = o.roast ?? true;
    s.light();
    s.wind = o.wind ?? 2;
    if (o.wait ?? true) go(o.idle ?? 12);
    for (const k of o.seq ?? 'ocococ') {
      if (k === 'o') s.addOre();
      else s.addCoal();
      go(2);
    }
    go(o.hold ?? 14);
    if (o.tap ?? true) s.tap();
    s.burning = true;
    let t = 0;
    while (!s.burnt && t < 200) {
      go(1);
      t++;
    }
    if (o.tap ?? true) s.tap();
    if (o.beat ?? true) s.beats = 3;
    return { 까닭: s.judge(true), 쇠: +s.iron.toFixed(2), 가장뜨거움: Math.round(maxT), 태운초: t };
  };
  return {
    알맞게: run({}),
    조금세게: run({ wind: 3 }),
    약하게: run({ wind: 1 }),
    아주세게: run({ wind: 4 }),
    안볶음: run({ roast: false }),
    차가운채: run({ wait: false }),
    숯모자람: run({ seq: 'ooo' }),
    숯너무많음: run({ seq: 'ocococccc' }),
    바로태움: run({ seq: 'ocococ', wind: 4, hold: 0 }),
    숯남기지않고태움: run({ seq: 'ccooo', wind: 4, idle: 40, hold: 0 }),
    약하고바로태움: run({ wind: 1, hold: 0 }),
    안뺌: run({ tap: false }),
    안두드림: run({ beat: false })
  };
}
