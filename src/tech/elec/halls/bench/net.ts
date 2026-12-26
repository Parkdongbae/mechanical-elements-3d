// 회로 셈 — 부품과 전선을 점과 점 사이의 가지로 보고 마디마다의 전압을 풀어 가지마다의 전류를 얻는다(옴의 법칙, 값 표 E2-040·042~045·060~065).
//   어떻게 이었든 같은 셈을 쓴다: 맞는 짜임이 여럿이면 모두 켜지고, 길이 끊기면 전류가 정확히 0 이다(이어지지 않은 덩어리는 따로 푼다).
//   전선·스위치·전류계·전지 속은 아주 작은 저항(1~2 밀리옴)으로 둔다 — 화면 숫자에는 드러나지 않는다.
//   발광 다이오드: 앞뒤 전압이 2 V 를 넘을 때만 a(긴 다리) → b(짧은 다리)로 흐르고, 거꾸로는 흐르지 않는다.

export type ElKind = 'bat' | 'res' | 'led' | 'link';

export interface El {
  id: string;
  k: ElKind;
  /** 전지는 a = −, b = +. 발광 다이오드는 a = 긴 다리(+) */
  a: string;
  b: string;
  /** 전지 전압(V) */
  v?: number;
  /** 저항(Ω) */
  r?: number;
  /** 끊긴 가지(열린 스위치, 뺀 전구) */
  off?: boolean;
}

/** 켜지는 전압(V)과 알맞은 전류(A) — 체험용 */
export const V_ON = 2;
export const I_LED = 0.02;
/** 이보다 큰 전류가 전지에서 나오면 부품을 거치지 않는 길이 있는 것 */
const I_SHORT = 2;
const R_BAT = 0.002;
const R_LINK = 0.001;

export interface Sol {
  /** 가지마다 a → b 로 흐르는 전류(A). 끊긴 가지는 0 */
  i: Record<string, number>;
  /** 점마다의 전압(V). 서로 이어지지 않은 덩어리끼리는 견줄 수 없다 */
  v: Record<string, number>;
  /** 'short' = 합선, 'over' = 발광 다이오드에 알맞은 전류를 넘음 */
  fault: '' | 'short' | 'over';
}

function pass(els: El[], ledOn: Set<string>): { i: Record<string, number>; v: Record<string, number>; group: Map<string, number> } {
  const live = els.filter((e) => !e.off && (e.k !== 'led' || ledOn.has(e.id)));
  const at = new Map<string, number>();
  for (const e of els) for (const n of [e.a, e.b]) if (!at.has(n)) at.set(n, at.size);
  const names = [...at.keys()];
  // 이어진 덩어리
  const root = names.map((_, k) => k);
  const find = (k: number): number => {
    while (root[k] !== k) k = root[k] = root[root[k]!]!;
    return k;
  };
  for (const e of live) root[find(at.get(e.a)!)] = find(at.get(e.b)!);
  const n = names.length;
  const A = Array.from({ length: n }, () => new Float64Array(n + 1));
  const gOf = (e: El): number => 1 / (e.k === 'bat' ? R_BAT : e.k === 'res' ? e.r! : R_LINK);
  const eOf = (e: El): number => (e.k === 'bat' ? e.v! : e.k === 'led' ? -V_ON : 0);
  for (const e of live) {
    const a = at.get(e.a)!;
    const b = at.get(e.b)!;
    if (a === b) continue;
    const g = gOf(e);
    const s = g * eOf(e);
    A[a]![a]! += g;
    A[b]![b]! += g;
    A[a]![b]! -= g;
    A[b]![a]! -= g;
    A[a]![n]! -= s;
    A[b]![n]! += s;
  }
  // 덩어리마다 한 점을 0 V 로
  for (let k = 0; k < n; k++)
    if (find(k) === k) {
      A[k]!.fill(0);
      A[k]![k] = 1;
    }
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r;
    [A[c], A[p]] = [A[p]!, A[c]!];
    const d = A[c]![c]!;
    if (Math.abs(d) < 1e-12) continue;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r]![c]! / d;
      if (f) for (let q = c; q <= n; q++) A[r]![q]! -= f * A[c]![q]!;
    }
  }
  const v: Record<string, number> = {};
  names.forEach((nm, k) => (v[nm] = Math.abs(A[k]![k]!) < 1e-12 ? 0 : A[k]![n]! / A[k]![k]!));
  const i: Record<string, number> = {};
  for (const e of els) i[e.id] = 0;
  for (const e of live) {
    const q = e.a === e.b ? 0 : gOf(e) * (v[e.a]! - v[e.b]! + eOf(e));
    // 셈 끝자리의 찌꺼기는 0 으로(끊긴 길에 알갱이가 남지 않게)
    i[e.id] = Math.abs(q) < 1e-6 ? 0 : q;
  }
  return { i, v, group: new Map(names.map((nm, k) => [nm, find(k)])) };
}

export function solve(els: El[]): Sol {
  const leds = els.filter((e) => e.k === 'led' && !e.off);
  const on = new Set<string>();
  let r = pass(els, on);
  // 발광 다이오드가 꺼져 있어도 전지에서 큰 전류가 나오면 합선이다
  if (els.some((e) => e.k === 'bat' && Math.abs(r.i[e.id]!) > I_SHORT)) return { i: r.i, v: r.v, fault: 'short' };
  for (let k = 0; k < 6; k++) {
    let moved = false;
    for (const e of leds) {
      if (on.has(e.id)) {
        if (r.i[e.id]! < 0) {
          on.delete(e.id);
          moved = true;
        }
      } else if (r.group.get(e.a) === r.group.get(e.b) && r.v[e.a]! - r.v[e.b]! > V_ON + 1e-6) {
        on.add(e.id);
        moved = true;
      }
    }
    if (!moved) break;
    r = pass(els, on);
  }
  const over = leds.some((e) => r.i[e.id]! > I_LED * 1.01);
  return { i: r.i, v: r.v, fault: over ? 'over' : '' };
}

/** 두 점이 전선·스위치·부품을 거쳐 이어져 있는가(전지는 빼고). 까닭을 찾을 때 쓴다 */
export function reaches(els: El[], from: string, to: string, skip: (e: El) => boolean = () => false): boolean {
  const seen = new Set([from]);
  const todo = [from];
  while (todo.length) {
    const n = todo.pop()!;
    if (n === to) return true;
    for (const e of els) {
      if (e.off || e.k === 'bat' || skip(e)) continue;
      const m = e.a === n ? e.b : e.b === n ? e.a : null;
      if (m && !seen.has(m)) {
        seen.add(m);
        todo.push(m);
      }
    }
  }
  return false;
}
