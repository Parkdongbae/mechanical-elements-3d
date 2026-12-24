// ★ 패킷 길 찾기 — 그물과 시간(칸)의 셈만 하는 곳(그림·글 없음). 숫자는 모두 체험용으로 정한 것이다(화면에 「체험용 숫자예요」).
// 그물(글 초안): 가 → 라우터 1·2, 라우터 1 → 2·3, 라우터 2 → 4, 라우터 3 → 4·5, 라우터 4 → 나, 라우터 5 → 나. 길은 양쪽으로 다닐 수 있다.
// 시간: 조각은 보낸 차례대로 한 칸씩 늦게 출발한다(첫 조각 0칸, 둘째 1칸 …). 길마다 지나는 데 걸리는 칸 수(len)가 있다.
// 길 하나에는 한 번에 2조각까지(다른 사람 조각 bg + 내 조각). 가득 차면 라우터에서 한 칸 기다린다.
// 한 조각이 지나갈 수 있는 길은 모두 8칸까지 — 넘으면 버려진다. 끊긴 길을 고르면 그 길로 못 가고 한 칸 손해.
// 길 끊김: 셋째로 보낸 조각이 첫 길을 가는 동안(2.5칸) 한 길이 끊긴다. 쉬움은 늘 라우터 2–4(미리 번개 표시),
// 보통은 둘째로 보낸 조각이 그때 지나던 길(깜짝). 그 순간 그 길 위에 있던 조각(그 길로 가려던 조각 포함)은 사라진다.

export type NodeId = 'S' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'D';
export const NODE_IDS: NodeId[] = ['S', 'R1', 'R2', 'R3', 'R4', 'R5', 'D'];

export interface LinkDef {
  id: string;
  a: NodeId;
  b: NodeId;
  /** 지나는 데 걸리는 칸 수 */
  len: number;
}

export const LINKS: LinkDef[] = [
  { id: 'S-R1', a: 'S', b: 'R1', len: 1 },
  { id: 'S-R2', a: 'S', b: 'R2', len: 1 },
  { id: 'R1-R2', a: 'R1', b: 'R2', len: 1 },
  { id: 'R1-R3', a: 'R1', b: 'R3', len: 1 },
  { id: 'R2-R4', a: 'R2', b: 'R4', len: 1 },
  { id: 'R3-R4', a: 'R3', b: 'R4', len: 1 },
  { id: 'R3-R5', a: 'R3', b: 'R5', len: 1 },
  { id: 'R4-D', a: 'R4', b: 'D', len: 2 },
  { id: 'R5-D', a: 'R5', b: 'D', len: 2 }
];

/** 체험용 규칙 */
export const PIECE_MAX = 3;
export const CAP = 2;
export const MAX_DIST = 8;
export const BREAK_T = 2.5;
export const EASY_BREAK = 'R2-R4';
/** 별 3 기준: 마지막 조각 도착 칸 ≤ 조각 수 + 이 값 */
export const STAR_SLACK = 10;

export type Level = 0 | 1;

/** 다른 사람 조각(배경 혼잡): 길 → { 칸: 조각 수 } */
const BG_BASE: Record<string, Record<number, number>> = {
  'S-R1': { 0: 1, 1: 1 },
  'R1-R2': { 3: 2, 4: 1 },
  'R4-D': { 5: 1, 6: 1 },
  'R3-R5': { 5: 1, 6: 1 },
  'R1-R3': { 9: 1 }
};
const BG_NORMAL: Record<string, Record<number, number>> = {
  'R3-R4': { 7: 2, 8: 1 },
  'R5-D': { 9: 2, 10: 1 },
  'S-R2': { 6: 1 }
};

/** 쉬움에만 더하는 혼잡: 깜박이는 길만 따라가도 2번 조각이 라우터 4에서 붐벼 기다리는 사이
 *  3번 조각이 라우터 5 쪽 다른 길로 먼저 닿아 도착 순서가 뒤섞인다(순서 맞추기를 꼭 겪게 — 잃는 조각은 없다) */
const BG_EASY: Record<string, Record<number, number>> = {
  'R1-R3': { 1: 2 },
  'R3-R5': { 5: 1 },
  'R4-D': { 4: 1 }
};

export function linkOf(id: string): LinkDef {
  return LINKS.find((l) => l.id === id)!;
}
export function linksAt(n: NodeId): LinkDef[] {
  return LINKS.filter((l) => l.a === n || l.b === n);
}
export function other(l: LinkDef, n: NodeId): NodeId {
  return l.a === n ? l.b : l.a;
}

export interface Hop {
  link: string;
  from: NodeId;
  to: NodeId;
  /** 길에 들어선 칸 */
  enter: number;
  /** 길을 나온 칸 */
  exit: number;
  /** 들어서기 전에 기다린 칸 */
  waited: number;
}

export type TripState = 'moving' | 'arrived' | 'lost' | 'dropped';

export interface Trip {
  /** 조각 번호(머리표의 순서 번호) */
  num: number;
  /** 다시 보낸 복사본인가 */
  resend: boolean;
  depart: number;
  hops: Hop[];
  at: NodeId;
  /** 지금 자리에 있는 칸 */
  t: number;
  /** 지나온 길 칸 수(기다림 제외) */
  dist: number;
  state: TripState;
  /** 끊긴 길을 고른 횟수 */
  brokenTries: number;
}

export type StepResult =
  | { kind: 'ok'; hop: Hop }
  | { kind: 'wait'; hop: Hop }
  | { kind: 'arrived'; hop: Hop }
  | { kind: 'broken' }
  | { kind: 'dropped'; hop: Hop };

export interface Option {
  link: LinkDef;
  to: NodeId;
  /** 지금 칸의 혼잡(0~2) */
  load: number;
  full: boolean;
  broken: boolean;
}

export class PacketNet {
  broken: string | null = null;
  trips: Trip[] = [];
  /** 지금까지 보낸 조각 수(다시 보낸 것 제외) — 출발 칸 */
  sent = 0;
  readonly level: Level;
  constructor(level: Level) {
    this.level = level;
  }

  bg(link: string, t: number): number {
    const a = BG_BASE[link]?.[t] ?? 0;
    const b = this.level === 1 ? (BG_NORMAL[link]?.[t] ?? 0) : (BG_EASY[link]?.[t] ?? 0);
    return Math.min(CAP, a + b);
  }

  /** 칸 t 에 그 길을 지나는 조각 수(배경 + 내 조각, 끊긴 길에서 사라지기 전까지) */
  load(link: string, t: number, except?: Trip): number {
    let n = this.bg(link, t);
    for (const tr of this.trips) {
      if (tr === except) continue;
      for (const h of tr.hops) if (h.link === link && h.enter <= t && t < h.exit) n++;
    }
    return n;
  }

  newTrip(num: number, resend = false, depart?: number): Trip {
    const d = depart ?? this.sent;
    if (!resend) this.sent++;
    const tr: Trip = { num, resend, depart: d, hops: [], at: 'S', t: d, dist: 0, state: 'moving', brokenTries: 0 };
    this.trips.push(tr);
    return tr;
  }

  options(tr: Trip): Option[] {
    return linksAt(tr.at).map((l) => {
      const load = this.load(l.id, tr.t, tr);
      return { link: l, to: other(l, tr.at), load, full: load >= CAP, broken: this.broken === l.id };
    });
  }

  /** 조각 tr 을 길 linkId 로 한 걸음 보낸다 */
  step(tr: Trip, linkId: string): StepResult {
    const l = linkOf(linkId);
    if (this.broken === linkId) {
      tr.t += 1;
      tr.brokenTries++;
      return { kind: 'broken' };
    }
    let waited = 0;
    while (this.load(linkId, tr.t, tr) >= CAP && waited < 6) {
      tr.t++;
      waited++;
    }
    const hop: Hop = { link: linkId, from: tr.at, to: other(l, tr.at), enter: tr.t, exit: tr.t + l.len, waited };
    tr.dist += l.len;
    if (tr.dist > MAX_DIST) {
      tr.state = 'dropped';
      return { kind: 'dropped', hop };
    }
    tr.hops.push(hop);
    tr.at = hop.to;
    tr.t = hop.exit;
    if (tr.at === 'D') {
      tr.state = 'arrived';
      return { kind: 'arrived', hop };
    }
    return { kind: waited ? 'wait' : 'ok', hop };
  }

  /** 길 끊기: 끊을 길을 정하고, 그 길 위에 있던(그 길로 가려던) 조각을 사라지게 한다. 사라진 조각들을 돌려준다 */
  doBreak(): { link: string; lost: Trip[] } {
    let link = EASY_BREAK;
    if (this.level === 1) {
      const second = this.trips.filter((t) => !t.resend)[1];
      const h = second?.hops.find((x) => x.enter <= BREAK_T && BREAK_T < x.exit) ?? second?.hops.find((x) => x.enter > BREAK_T);
      if (h) link = h.link;
    }
    this.broken = link;
    const lost: Trip[] = [];
    for (const tr of this.trips) {
      const i = tr.hops.findIndex((h) => h.link === link && h.exit > BREAK_T);
      if (i < 0) continue;
      tr.hops = tr.hops.slice(0, i + 1);
      const h = tr.hops[i]!;
      // 사라진 때: 길 위에 있었으면 그 길 위에서
      tr.state = 'lost';
      tr.at = h.from;
      lost.push(tr);
    }
    return { link, lost };
  }

  /**
   * 가장 빨리 닿는 다음 길(쉬움 화살표). 지금 그물(끊긴 길 제외)에서 기다림까지 셈한 도착 칸이 가장 이른 길.
   * avoid: 피할 길(쉬움에서 곧 끊길 길을 미리 피하지 않으려면 비움)
   */
  best(tr: Trip, avoid?: string): string | null {
    // 너비 우선으로 모든 길(8칸까지)을 셈한다 — 그물이 작아서 충분하다
    let bestT = Infinity;
    let bestFirst: string | null = null;
    const walk = (at: NodeId, t: number, dist: number, first: string | null, seen: Set<NodeId>, added: { link: string; enter: number; exit: number }[]): void => {
      if (at === 'D') {
        if (t < bestT) {
          bestT = t;
          bestFirst = first;
        }
        return;
      }
      for (const l of linksAt(at)) {
        if (l.id === this.broken || l.id === avoid) continue;
        const to = other(l, at);
        if (seen.has(to)) continue;
        if (dist + l.len > MAX_DIST) continue;
        let tt = t;
        const loadAt = (k: number): number => this.load(l.id, k, tr) + added.filter((a) => a.link === l.id && a.enter <= k && k < a.exit).length;
        let w = 0;
        while (loadAt(tt) >= CAP && w < 6) {
          tt++;
          w++;
        }
        seen.add(to);
        added.push({ link: l.id, enter: tt, exit: tt + l.len });
        walk(to, tt + l.len, dist + l.len, first ?? l.id, seen, added);
        added.pop();
        seen.delete(to);
      }
    };
    walk(tr.at, tr.t, tr.dist, null, new Set<NodeId>([tr.at]), []);
    return bestFirst;
  }

  arrivedTrips(): Trip[] {
    return this.trips.filter((t) => t.state === 'arrived').sort((a, b) => a.t - b.t || a.depart - b.depart);
  }
  lastArrival(): number {
    return Math.max(0, ...this.trips.filter((t) => t.state === 'arrived').map((t) => t.t));
  }
}

// ───────── 편지 자르기 ─────────

/** 편지 글자(띄어쓰기 뺌)와 낱말 사이 자리(가위선 자리 번호 = 앞 글자 수) */
export function letterChars(letter: string): { chars: string[]; wordCuts: number[] } {
  const chars: string[] = [];
  const wordCuts: number[] = [];
  for (const w of letter.split(' ')) {
    if (chars.length) wordCuts.push(chars.length);
    chars.push(...w);
  }
  return { chars, wordCuts };
}

/** 가위선 자리들로 조각 글 나누기 */
export function cutPieces(chars: string[], cuts: number[]): string[] {
  const cs = [...new Set(cuts)].filter((c) => c > 0 && c < chars.length).sort((a, b) => a - b);
  const out: string[] = [];
  let p = 0;
  for (const c of [...cs, chars.length]) {
    out.push(chars.slice(p, c).join(''));
    p = c;
  }
  return out;
}
