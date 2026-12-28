// ★ 셈 — 휴대 전화 거치대의 설계·시제품·시험·생산. 그림도 창도 모르는 순수한 상태(검증은 window.__mnew.dev.report['new-product-game:dry']).
// 치수·판정 범위는 모두 체험용: 폭(작은 휴대 전화 50~70, 큰 휴대 전화 70~90 mm) · 각도 55~70도(55 아래 = 뒤로, 70 위 = 앞으로 넘어짐) · 바닥 판 4~8 mm · 층 두께 0.2 mm 까지 매끈.

export interface Design {
  width: number;
  angle: number;
  base: number;
}
export interface Setup {
  /** 층 두께(0.1 mm 단위 1~3) */
  layer: number;
  support: boolean;
}
export type Fault = 'droop' | 'narrow' | 'wide' | 'front' | 'rear' | 'thin' | 'thick' | 'rough';
/** 시험 표의 줄(X_GAME.table 차례)마다 걸리는 모자란 점 */
export const ROWS: Fault[][] = [['droop'], ['narrow', 'wide'], ['front', 'rear'], ['thin', 'thick'], ['rough']];
/** 설계로 되돌아가야 고칠 수 있는 것 */
const DESIGN: Fault[] = ['narrow', 'wide', 'front', 'rear', 'thin', 'thick'];
/** 쓰는 사람(작은·큰 휴대 전화)마다의 휴대 전화 폭과 알맞은 거치대 폭 */
export const PHONE_W = [60, 80];
export const FIT_W: [number, number][] = [[50, 70], [70, 90]];
export const FIT_A: [number, number] = [55, 70];
export const FIT_B: [number, number] = [4, 8];

export interface Proto extends Design, Setup {
  /** 받침이 아직 붙어 있나 */
  attached: boolean;
  tested: boolean;
}

export function judge(d: Design & Setup, who: number): Fault[] {
  const out: Fault[] = [];
  const [a, b] = FIT_W[Math.max(0, who)]!;
  if (!d.support) out.push('droop');
  if (d.width < a) out.push('narrow');
  if (d.width > b) out.push('wide');
  if (d.angle < FIT_A[0]) out.push('rear');
  if (d.angle > FIT_A[1]) out.push('front');
  if (d.base < FIT_B[0]) out.push('thin');
  if (d.base > FIT_B[1]) out.push('thick');
  if (d.layer > 2) out.push('rough');
  return out;
}

export class Product {
  stage = 0;
  problem = -1;
  who = -1;
  design: Design = { width: 40, angle: 80, base: 2 };
  setup: Setup = { layer: 3, support: false };
  proto: Proto | null = null;
  faults: Fault[] = [];
  /** 설계로 되돌아가거나 다시 쌓은 횟수 */
  backs = 0;
  count = -1;
  way = -1;
  made = -1;

  /** 지금 치수·쌓는 방법 그대로 쌓은 시제품인가 */
  get fresh(): boolean {
    const p = this.proto;
    return !!p && this.sameDesign && p.layer === this.setup.layer && p.support === this.setup.support;
  }
  get sameDesign(): boolean {
    const p = this.proto;
    return !!p && p.width === this.design.width && p.angle === this.design.angle && p.base === this.design.base;
  }
  get passed(): boolean {
    return this.fresh && this.proto!.tested && !this.faults.length;
  }
  get needDesign(): boolean {
    return this.faults.some((f) => DESIGN.includes(f));
  }
  print(): void {
    if (this.proto?.tested && this.faults.length && this.sameDesign) this.backs++;
    this.proto = { ...this.design, ...this.setup, attached: this.setup.support, tested: false };
    this.faults = [];
  }
  test(): Fault[] {
    const p = this.proto!;
    p.tested = true;
    return (this.faults = judge(p, this.who));
  }
  /** 쌓는 데 걸린 시간 막대(0~1): 층이 얇을수록·재료가 많을수록 길다 */
  static time(d: Design & Setup): number {
    const amount = 0.5 + (d.width - 40) / 160 + d.base / 40 + (d.support ? 0.06 : 0);
    return Math.min(1, (amount / d.layer) * 1.05);
  }
}

/** 치수를 모두 훑어 통과하는 짝이 있는지, 막힌 짝에는 늘 까닭이 있는지 센다 */
export function dry(): { all: number; pass: number; wrong: number } {
  let all = 0;
  let pass = 0;
  let wrong = 0;
  for (const who of [0, 1]) for (let width = 40; width <= 100; width += 5) for (let angle = 45; angle <= 85; angle += 5) for (let base = 2; base <= 12; base++) for (const layer of [1, 2, 3]) for (const support of [false, true]) {
    all++;
    const f = judge({ width, angle, base, layer, support }, who);
    const fit = width >= FIT_W[who]![0] && width <= FIT_W[who]![1] && angle >= 55 && angle <= 70 && base >= 4 && base <= 8 && layer < 3 && support;
    if (!f.length) pass++;
    if (fit !== !f.length) wrong++;
  }
  return { all, pass, wrong };
}
