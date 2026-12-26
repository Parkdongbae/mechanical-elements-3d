// ★ 낮·밤 발전 장치 회로 잇기 — 셈(그림 없음). 전선을 어떻게 이었는지만 보고 전류를 푼다.
// 정답 전선 목록과 견주지 않는다: 이은 그대로 회로를 풀어 부품마다 흐르는 전류를 얻고, 「낮에 할 일·밤에 할 일을 했나」만 판정한다. 그래서 맞는 짜임이 여럿이면 모두 통한다.
// 푸는 법: 단자마다 전압 하나(마디 전압법). 전선·붙은 스위치는 아주 작은 저항, 전원은 전압 + 안쪽 저항, 한쪽으로만 흐르는 것(발광 다이오드·다이오드·빈 충전지·꽉 찬 충전지·
// 어두운 태양 전지)은 흐름/막힘을 바꿔 가며 앞뒤가 맞는 짜임을 찾는다. 닫힌 길이 아니면 전류는 저절로 0 이 된다.
// 전류의 방향: 전원의 + 에서 나와 − 로 돌아온다. 부품 전류 i 는 「+ 단자로 들어가 − 단자로 나오는 쪽」이 양수다(전원은 내보낼 때 음수).
// 숫자는 모두 체험용이다(value: 화면에 쓰지 않고 「빠르게·느리게·켜짐·꺼짐」으로만 보여 준다).

export type PartId = 'solar' | 'wind' | 'fan' | 'led' | 'batt' | 'diode' | 'sw';
/** 단자 이름: <부품><끝>. 스위치는 c(가운데)·d(낮)·n(밤), 켜고 끄는 스위치는 c·n */
export type Term = 'solar+' | 'solar-' | 'wind+' | 'wind-' | 'fan+' | 'fan-' | 'led+' | 'led-' | 'batt+' | 'batt-' | 'diode+' | 'diode-' | 'swc' | 'swd' | 'swn';
export type Wire = [Term, Term];
/** 단계: 0 낮·밤 회로(교과서 실습) · 1 낮에 모으고 밤에 쓰기 · 2 거꾸로 흐름 막기 */
export type Stage = 0 | 1 | 2;
/** 없음 · 약함 · 셈 */
export type Level = 0 | 1 | 2;

export const STAGE_PARTS: PartId[][] = [
  ['solar', 'wind', 'sw', 'fan', 'led'],
  ['solar', 'batt', 'sw', 'led'],
  ['solar', 'diode', 'batt', 'sw', 'led']
];
export const TERMS_OF: Record<PartId, Term[]> = {
  solar: ['solar+', 'solar-'],
  wind: ['wind+', 'wind-'],
  fan: ['fan+', 'fan-'],
  led: ['led+', 'led-'],
  batt: ['batt+', 'batt-'],
  diode: ['diode+', 'diode-'],
  sw: ['swc', 'swd', 'swn']
};
/** 이 단계의 단자(셋째 단계의 스위치는 켜고 끄는 두 단자짜리) */
export const termsOf = (p: PartId, st: Stage): Term[] => (p === 'sw' && st === 2 ? ['swc', 'swn'] : TERMS_OF[p]);
export const stageTerms = (st: Stage): Term[] => STAGE_PARTS[st]!.flatMap((p) => termsOf(p, st));
export const partOf = (t: Term): PartId => (t.startsWith('sw') ? 'sw' : (t.slice(0, -1) as PartId));

/** 맞는 짜임 가운데 하나(시범·검사용) */
export const EXAMPLE: Wire[][] = [
  [['solar+', 'fan+'], ['fan-', 'swd'], ['swc', 'solar-'], ['wind+', 'led+'], ['led-', 'swn'], ['swc', 'wind-']],
  [['solar+', 'swd'], ['swc', 'batt+'], ['swn', 'led+'], ['solar-', 'batt-'], ['batt-', 'led-']],
  [['solar+', 'diode+'], ['diode-', 'batt+'], ['solar-', 'batt-'], ['batt+', 'swc'], ['swn', 'led+'], ['led-', 'batt-']]
];
/** 쉬움에서 미리 이어 두는 전선(그 단계 EXAMPLE 의 번호) */
export const GIVEN: number[][] = [[0, 2, 4], [0, 3], [1, 2, 5]];
/** 전선 수 한도 */
export const MAX_WIRES = 9;

export interface World {
  stage: Stage;
  wires: Wire[];
  /** 스위치: true = 낮 쪽(셋째 단계는 true = 꺼짐) */
  day: boolean;
  sun: Level;
  wind: Level;
  /** 충전지에 모은 전기 0~1 */
  q: number;
}

export interface Sol {
  /** 부품마다 + → − 로 지나는 전류 */
  i: Record<PartId, number>;
  /** 전선마다 앞 단자 → 뒤 단자로 흐르는 전류 */
  w: number[];
}

/** 이보다 작으면 흐르지 않는 것으로 본다 */
export const EPS = 0.004;
const LED_DROP = 2.0;
const BATT_V = 2.6;
/** 선풍기 날개가 도는 가장 작은 전류 */
export const FAN_MIN = 0.05;
/** 「빠르게」 도는 전류 */
export const FAN_FAST = 0.2;

interface El {
  p: PartId | null;
  wire: number;
  a: string;
  b: string;
  /** a 가 b 보다 이만큼 높을 때 전류 0(전원의 전압, 발광 다이오드의 문턱) */
  v: number;
  r: number;
  /** 1 = a→b 로만, −1 = b→a 로만, 0 = 양쪽 */
  one: 0 | 1 | -1;
}

function elements(s: World): El[] {
  const list: El[] = [];
  const two = (p: PartId, v: number, r: number, one: El['one'] = 0): void => void list.push({ p, wire: -1, a: `${p}+`, b: `${p}-`, v, r, one });
  for (const p of STAGE_PARTS[s.stage]!) {
    if (p === 'solar') s.sun ? two(p, s.sun === 2 ? 4 : 3.2, s.sun === 2 ? 2 : 14) : two(p, 0, 6, 1);
    else if (p === 'wind') two(p, [0, 1, 3.6][s.wind]!, 3);
    else if (p === 'fan') two(p, 0, 10);
    else if (p === 'led') two(p, LED_DROP, 20, 1);
    else if (p === 'diode') two(p, 0.2, 0.1, 1);
    else if (p === 'batt') two(p, BATT_V, 0.4, s.q <= 0 ? 1 : s.q >= 1 ? -1 : 0);
    else {
      const to = s.stage === 2 ? (s.day ? null : 'swn') : s.day ? 'swd' : 'swn';
      if (to) list.push({ p: 'sw', wire: -1, a: 'swc', b: to, v: 0, r: 0.01, one: 0 });
    }
  }
  s.wires.forEach(([a, b], k) => list.push({ p: null, wire: k, a, b, v: 0, r: 0.01, one: 0 }));
  return list;
}

/** A x = b (가우스 소거, 가장 큰 축 고르기) */
function gauss(A: number[][], b: number[]): number[] {
  const n = b.length;
  for (let k = 0; k < n; k++) {
    let m = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(A[i]![k]!) > Math.abs(A[m]![k]!)) m = i;
    [A[k], A[m]] = [A[m]!, A[k]!];
    [b[k], b[m]] = [b[m]!, b[k]!];
    const d = A[k]![k]! || 1e-12;
    for (let i = k + 1; i < n; i++) {
      const f = A[i]![k]! / d;
      if (!f) continue;
      for (let j = k; j < n; j++) A[i]![j]! -= f * A[k]![j]!;
      b[i]! -= f * b[k]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let v = b[i]!;
    for (let j = i + 1; j < n; j++) v -= A[i]![j]! * x[j]!;
    x[i] = v / (A[i]![i]! || 1e-12);
  }
  return x;
}

export function solve(s: World): Sol {
  const els = elements(s);
  const names = stageTerms(s.stage) as string[];
  const id = new Map(names.map((t, k) => [t, k]));
  const n = names.length;
  const ways = els.map((e, k) => (e.one ? k : -1)).filter((k) => k >= 0);
  let best: { bad: number; cur: number[] } | null = null;
  for (let m = 0; m < 1 << ways.length; m++) {
    const on = els.map((e, k) => !e.one || !!((m >> ways.indexOf(k)) & 1));
    const A = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    const b = new Array<number>(n).fill(0);
    for (let k = 0; k < n; k++) A[k]![k] = 1e-7; // 떠 있는 단자가 있어도 풀리게
    els.forEach((e, k) => {
      if (!on[k]) return;
      const i = id.get(e.a)!;
      const j = id.get(e.b)!;
      const c = 1 / e.r;
      A[i]![i]! += c;
      A[j]![j]! += c;
      A[i]![j]! -= c;
      A[j]![i]! -= c;
      b[i]! += c * e.v;
      b[j]! -= c * e.v;
    });
    const x = gauss(A, b);
    let bad = 0;
    const cur = els.map((e, k) => {
      const d = x[id.get(e.a)!]! - x[id.get(e.b)!]! - e.v;
      const i = d / e.r;
      if (e.one && on[k]) bad = Math.max(bad, -i * e.one);
      if (e.one && !on[k]) bad = Math.max(bad, d * e.one);
      return on[k] ? i : 0;
    });
    if (!best || bad < best.bad - 1e-9) best = { bad, cur };
    if (bad < 1e-6) break;
  }
  const i = { solar: 0, wind: 0, fan: 0, led: 0, batt: 0, diode: 0, sw: 0 } as Sol['i'];
  const w = s.wires.map(() => 0);
  els.forEach((e, k) => {
    const v = Math.abs(best!.cur[k]!) < EPS ? 0 : best!.cur[k]!;
    if (e.p) i[e.p] = v;
    else w[e.wire] = v;
  });
  return { i, w };
}

/** 부품을 거치지 않고 한 부품의 두 끝을 곧장 잇는 전선인가(스위치를 어느 쪽에 두어도) — 그런 전선은 놓지 않게 막는다 */
export function shorts(st: Stage, wires: Wire[], add: Wire): boolean {
  const pos: (Term | null)[] = st === 2 ? [null, 'swn'] : ['swd', 'swn'];
  return pos.some((to) => {
    const up = new Map<string, string>();
    const root = (t: string): string => {
      let r = t;
      while (up.has(r)) r = up.get(r)!;
      return r;
    };
    const join = (a: string, b: string): void => {
      const [p, q] = [root(a), root(b)];
      if (p !== q) up.set(p, q);
    };
    for (const [a, b] of [...wires, add]) join(a, b);
    if (to) join('swc', to);
    return STAGE_PARTS[st]!.some((p) => p !== 'sw' && root(`${p}+`) === root(`${p}-`));
  });
}

export const same = (a: Wire, b: Wire): boolean => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);

// ───────── 판정 ─────────

/** 시험: 낮(스위치 낮 · 햇빛 셈 · 바람 셈) → 밤(스위치 밤 · 햇빛 없음 · 바람 셈). 둘째·셋째 단계의 밤은 낮에 모은 전기로 시작한다 */
export const TEST = {
  day: { day: true, sun: 2 as Level, wind: 2 as Level },
  night: { day: false, sun: 0 as Level, wind: 2 as Level }
};

export type Why =
  | 'ok'
  | 'dayOpen'
  | 'fanBack'
  | 'fanSlow'
  | 'dayLed'
  | 'nightOpen'
  | 'ledBack'
  | 'nightFan'
  | 'noCharge'
  | 'battBack'
  | 'diodeBack'
  | 'ledAlways'
  | 'leak'
  | 'dayTogether';

/** 부품 하나의 두 끝을 바꿔 이은 전선 */
export function flip(wires: Wire[], p: PartId): Wire[] {
  const f = (t: Term): Term => (partOf(t) !== p ? t : ((t.endsWith('+') ? `${p}-` : `${p}+`) as Term));
  return wires.map(([a, b]) => [f(a), f(b)]);
}

export function judge(st: Stage, wires: Wire[], night: boolean): Why {
  const cond = night ? TEST.night : TEST.day;
  const q = night ? 0.8 : 0.3;
  const at = (ws: Wire[]): Sol => solve({ stage: st, wires: ws, q, ...cond });
  const s = at(wires);
  const lit = (x: Sol): boolean => x.i.led > EPS;
  if (st === 0) {
    if (!night) {
      if (s.i.fan < -FAN_MIN) return 'fanBack';
      if (s.i.fan <= FAN_MIN) return 'dayOpen';
      if (lit(s)) return 'dayLed';
      return s.i.fan < FAN_FAST ? 'fanSlow' : 'ok';
    }
    if (!lit(s)) return lit(at(flip(wires, 'led'))) ? 'ledBack' : 'nightOpen';
    return Math.abs(s.i.fan) > FAN_MIN ? 'nightFan' : 'ok';
  }
  const charge = (x: Sol): boolean => x.i.batt > EPS && x.i.solar < -EPS;
  if (!night) {
    if (!charge(s)) {
      if (st === 2 && charge(at(flip(wires, 'diode')))) return 'diodeBack';
      if (charge(at(flip(wires, 'batt')))) return 'battBack';
      return 'noCharge';
    }
    if (lit(s)) return st === 2 ? 'ledAlways' : 'dayTogether';
    return 'ok';
  }
  if (s.i.solar > EPS) return 'leak';
  if (!lit(s)) return lit(at(flip(wires, 'led'))) ? 'ledBack' : 'nightOpen';
  return 'ok';
}

/** 하루를 다 보낸 결과(낮이 먼저) */
export function judgeAll(st: Stage, wires: Wire[]): { night: boolean; why: Why } {
  const d = judge(st, wires, false);
  if (d !== 'ok') return { night: false, why: d };
  return { night: true, why: judge(st, wires, true) };
}

/** 아직 전선이 닿지 않은 단자 */
export const loose = (st: Stage, wires: Wire[]): Term[] => stageTerms(st).filter((t) => !wires.some((w) => w.includes(t)));
