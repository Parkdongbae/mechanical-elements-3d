// ★ 지진에 견디는 건물의 판정(순수한 셈). 같은 뼈대에 방법을 달고, 같은 땅 흔들림을 끝까지 돌려 가장 크게 흔들린 값을 읽는다.
// 화면의 움직임도 같은 셈(Chain · quake)을 같은 걸음으로 돌린 것이라, 보이는 것과 판정이 어긋나지 않는다.

import { Chain, FLOORS, STOP, quake, type Frame4 } from '../force';

/** 0 아무것도 안 함 · 1 내진 · 2 면진 · 3 제진 */
export type Method = 0 | 1 | 2 | 3;
export interface Cfg {
  method: Method;
  /** 땅 흔들림의 세기 0 약함 · 1 보통 · 2 강함 */
  level: number;
  /** 땅 흔들림의 빠르기 1 느림 ~ 5 빠름 */
  speed: number;
  /** 내진: 벽과 빗대 / 기둥 감싸기 */
  walls: boolean;
  wrap: boolean;
  /** 면진: 받침 둘레의 틈 */
  gap: boolean;
  /** 제진: 댐퍼(없으면 빗대만) / 옥상의 큰 추 */
  damper: boolean;
  mass: boolean;
}
export const START: Cfg = { method: 0, level: 2, speed: 3, walls: false, wrap: false, gap: false, damper: false, mass: false };

/** 한 번 흔드는 시간(초) */
export const LEN = 7.5;
export const DT = 0.0025;
export const AMP = [0.008, 0.022, 0.036];
export const TG = [1.7, 1.35, 1.0, 0.75, 0.55];

export function frameOf4(q: Cfg): Frame4 {
  const m = q.method;
  return {
    stiff: m === 1 && q.walls ? 3 : m === 3 ? 1.15 : 1,
    damp: m === 3 && q.damper ? 0.24 : 0.05,
    iso: m === 2,
    gap: q.gap,
    tmd: m === 3 && q.mass
  };
}

export interface Out {
  /** 층 사이가 가장 크게 어긋난 값 */
  drift: number;
  /** 옥상이 받은 가장 큰 흔들림(가속도) */
  acc: number;
  /** 받침이 가장 크게 움직인 거리 */
  base: number;
  /** 금: 0 없음 · 1 가는 금 · 2 굵은 금 */
  crack: 0 | 1 | 2;
}
/** 금이 가기 시작하는 어긋남 · 굵은 금이 되는 어긋남(체험용) */
export const CRACK1 = 0.007;
export const CRACK2 = 0.03;

/** 지금까지의 가장 큰 어긋남으로 금의 정도. 기둥을 감싸지 않은 내진은 같은 어긋남에도 금이 굵어진다 */
export function crackOf(q: Cfg, drift: number): 0 | 1 | 2 {
  const k = q.method === 1 && !q.wrap ? 3.6 : 1;
  return drift * k > CRACK2 ? 2 : drift > CRACK1 ? 1 : 0;
}
export const driftOf = (c: Chain): number => {
  let d = 0;
  for (let i = 1; i <= FLOORS; i++) d = Math.max(d, Math.abs(c.x[i]! - c.x[i - 1]!));
  return d;
};

export function run(q: Cfg): Out {
  const c = new Chain(frameOf4(q));
  let drift = 0;
  let acc = 0;
  let base = 0;
  for (let t = 0; t < LEN; t += DT) {
    const [g, gv] = quake(t, AMP[q.level]!, TG[q.speed - 1]!, LEN);
    c.step(DT, g, gv);
    drift = Math.max(drift, driftOf(c));
    acc = Math.max(acc, Math.abs(c.acc));
    base = Math.max(base, Math.abs(c.x[0]! - g));
  }
  return { drift, acc, base, crack: crackOf(q, drift) };
}

export type Verdict = 'bare' | 'bareWeak' | 'noWalls' | 'noWrap' | 'resist' | 'noGap' | 'gapUnseen' | 'isolate' | 'noDamper' | 'damp' | 'stillDeep';
export function verdict(q: Cfg, o: Out): Verdict {
  if (q.method === 0) return o.crack === 2 ? 'bare' : 'bareWeak';
  if (q.method === 1) return !q.walls ? 'noWalls' : !q.wrap ? 'noWrap' : o.crack === 2 ? 'stillDeep' : 'resist';
  if (q.method === 2) return !q.gap ? (o.base > STOP ? 'noGap' : 'gapUnseen') : o.crack === 2 ? 'stillDeep' : 'isolate';
  return !q.damper && !q.mass ? 'noDamper' : o.crack === 2 ? 'stillDeep' : 'damp';
}

/** 검증 표 */
export function dry(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const sets: [string, Partial<Cfg>][] = [
    ['안 함', { method: 0 }],
    ['내진 벽만', { method: 1, walls: true }],
    ['내진 감싸기만', { method: 1, wrap: true }],
    ['내진', { method: 1, walls: true, wrap: true }],
    ['면진 틈 없음', { method: 2 }],
    ['면진', { method: 2, gap: true }],
    ['제진 빗대만', { method: 3 }],
    ['제진 댐퍼', { method: 3, damper: true }],
    ['제진 추', { method: 3, mass: true }],
    ['제진 둘 다', { method: 3, damper: true, mass: true }]
  ];
  for (const [name, p] of sets)
    for (const level of [0, 1, 2])
      out[`${name} ${['약', '보통', '강'][level]}`] = [1, 2, 3, 4, 5].map((speed) => {
        const q = { ...START, ...p, level, speed };
        const o = run(q);
        return `${speed}: 어긋남 ${(o.drift * 1000).toFixed(1)} 가속 ${o.acc.toFixed(2)} 받침 ${(o.base * 1000).toFixed(0)} 금 ${o.crack} ${verdict(q, o)}`;
      });
  return out;
}
