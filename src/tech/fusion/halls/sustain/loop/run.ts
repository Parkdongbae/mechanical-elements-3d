// ★ 고리 규칙(judge)과 물건이 길을 따라가는 차례(Runner). 규칙은 체험용으로 단순하게 만든 것이다 — 글은 data.ts 의 X_LOOP.
// 길 카드 차례: 0 다시 쓰기 · 1 고쳐 쓰기 · 2 재활용 · 3 새활용 · 4 버리기. 하는 일도 같은 차례. 돌아갈 곳: 0 쓰기 · 1 만들기 · 2 잇지 않음. 고르지 않은 칸은 −1.

import { X_LOOP as X, fill } from '../data';
import { AT, WAYS, type EdgeKey, type Form, type LoopMap } from './scene';

export interface Plan {
  thing: number;
  way: number;
  work: number;
  dest: number;
}
export type End = 'fork' | 'way' | 'done' | 'bag' | 'closed';
export interface Verdict {
  /** 어디까지 가나: 갈림길 · 작업장(일을 못 함) · 작업장(일은 마침) · 봉투 · 고리가 닫힘 */
  end: End;
  kind: 'ok' | 'bad' | 'info';
  text: string;
}

export function judge(p: Plan): Verdict {
  if (p.way < 0) return { end: 'fork', kind: 'bad', text: X.noWay };
  const cell = X.table[p.thing]![p.way]!;
  const bad = (end: End, text: string): Verdict => ({ end, kind: 'bad', text });
  if (cell.no) return bad('way', cell.no);
  if (p.work < 0) return bad('way', fill(X.noWork, { 길: X.ways[p.way]! }));
  if (p.work !== p.way) return bad('way', X.wrongWork[p.way]![p.work]!);
  if (p.way === 4) {
    if (p.dest < 0) return bad('bag', X.noDest);
    if (p.dest < 2) return bad('bag', X.destBag);
    return { end: 'bag', kind: 'info', text: p.thing === 2 ? X.endedChair : X.ended };
  }
  if (p.dest < 0) return bad('done', X.noDest);
  if (p.dest === 2) return bad('done', X.destCut);
  if (p.way === 2 && p.dest === 0) return bad('done', X.destUse);
  if (p.way !== 2 && p.dest === 1) return bad('done', X.destMake);
  return { end: 'closed', kind: 'ok', text: `${fill(p.way === 2 ? X.okMade : X.okLoop, { 뒤: cell.after! })} ${X.leakHead}${cell.leak!}` };
}

/** 고리가 닫혔을 때의 길 */
export const loopEdges = (w: number): EdgeKey[] => (w === 2 ? ['out', 'go2', 'back2', 'make'] : ['out', `go${w}` as EdgeKey, `back${w}` as EdgeKey]);
/** 지금까지 고른 카드로 그려지는 길 */
export function chosenEdges(p: Plan): EdgeKey[] {
  if (p.way < 0) return [];
  if (p.way === 4) return ['out', 'bag'];
  const right = p.way === 2 ? 1 : 0;
  return p.dest === right ? loopEdges(p.way) : ['out', `go${p.way}` as EdgeKey];
}

type Step = { edge: EdgeKey } | { wait: number } | { do: () => void };
const SPEED = 1.7;

export class Runner {
  on = false;
  private steps: Step[] = [];
  private i = 0;
  private k = 0;
  constructor(readonly map: LoopMap) {}
  /** 물건을 「쓰기」에 되돌리고 길을 비운다 */
  home(thing: number, warm: EdgeKey[] = []): void {
    this.on = false;
    const m = this.map;
    m.set(thing, 'old');
    m.place(AT.use[0], AT.use[1]);
    m.paint([], warm);
    m.stream([]);
    m.cut(null);
    m.leak(0, AT.use);
    m.feed(false);
  }
  go(p: Plan, end: (v: Verdict) => void): void {
    const m = this.map;
    const v = judge(p);
    this.home(p.thing, chosenEdges(p));
    const s: Step[] = [{ edge: 'out' }];
    const turn = (f: Form): Step => ({ do: () => m.set(p.thing, f) });
    if (v.end !== 'fork') {
      s.push({ edge: p.way === 4 ? 'bag' : (`go${p.way}` as EdgeKey) });
      if (v.end !== 'way') {
        s.push({ wait: 0.8 }, turn(p.way === 4 ? 'bag' : p.way === 2 ? 'raw' : (p.way as Form)));
        const n = X.table[p.thing]![p.way]!.chips ?? 0;
        if (n) s.push({ do: () => m.leak(n, AT.way[p.way]!) });
        s.push({ wait: 1 });
      }
      if (v.end === 'closed' && p.way === 2) s.push({ edge: 'back2' }, { do: () => m.feed(true) }, { wait: 1.3 }, turn(2), { wait: 0.7 }, { edge: 'make' });
      else if (v.end === 'closed') s.push({ edge: `back${p.way}` as EdgeKey });
    }
    s.push({
      do: () => {
        if (v.end === 'closed') {
          m.paint(loopEdges(p.way));
          m.stream(loopEdges(p.way));
        } else if (v.kind === 'info') m.paint([]);
        else m.cut([m.at.x + (v.end === 'fork' ? 0 : 0.3), m.at.z + (v.end === 'fork' ? 0.36 : 0.12)]);
        this.on = false;
        end(v);
      }
    });
    this.steps = s;
    this.i = 0;
    this.k = 0;
    this.on = true;
  }
  update(dt: number): void {
    this.map.tick(dt);
    let left = dt;
    while (this.on && left > 0) {
      const s = this.steps[this.i];
      if (!s) {
        this.on = false;
        return;
      }
      if ('do' in s) s.do();
      else {
        const full = 'edge' in s ? WAYS[s.edge].len / SPEED : s.wait;
        const use = Math.min(left, full - this.k);
        this.k += use;
        left -= use;
        if ('edge' in s) {
          const [x, z] = WAYS[s.edge].at(this.k * SPEED);
          this.map.place(x, z, 0.034 + Math.abs(Math.sin(this.k * 9)) * 0.03 * Math.min(1, (full - this.k) * 6));
        }
        if (this.k < full - 1e-6) return;
      }
      this.i++;
      this.k = 0;
    }
  }
}
