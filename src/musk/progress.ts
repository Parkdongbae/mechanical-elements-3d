// 박물관 진행(localStorage): 관별로 본 전시대, 관 전시대 수, 퀴즈 별, 배지.
// 박물관마다 저장 키가 따로다 — 일론 머스크 박물관 'musk-progress-v1'(예전 그대로), 정주영 박물관 'chung-progress-v1'.
// 전시대(kit/station)는 지금 들어가 있는 박물관의 진행(setActiveProgress)을 읽는다.

import { HALLS } from './registry';

export interface MuskProgress {
  v: 1;
  /** 관 id → 본 전시대 id 목록 */
  seen: Record<string, string[]>;
  /** 관 id → 집계 대상 전시대 id 목록(관을 지을 때 기록) */
  stations: Record<string, string[]>;
  /** 관 id → 전시대 이름(stations 와 같은 순서, 수첩용) */
  titles: Record<string, string[]>;
  /** 관 id → 퀴즈 문제 수 */
  quizTotal: Record<string, number>;
  /** 관 id → 퀴즈 최고 맞힌 수 */
  quiz: Record<string, number>;
  /** 배지를 받은 관 id */
  badges: string[];
}

/** 박물관 진행 저장소(저장 키 하나) */
export class ProgressStore {
  private cache: MuskProgress | null = null;

  /** halls: 관 id 와 「한 번도 안 열었을 때 쓰는」 전시대 수(홈 카드 분모) */
  constructor(
    readonly key: string,
    private halls: () => { id: string; stations: number }[],
    /** 기술 박물관: 로비를 합계에서 빼고, 관 분모는 관 목록의 전시대 수(기록이 비었거나 옛 기록이면 목록 값)로 센다 */
    private opts: { hallsOnly?: boolean } = {}
  ) {}

  private empty(): MuskProgress {
    return { v: 1, seen: {}, stations: {}, titles: {}, quizTotal: {}, quiz: {}, badges: [] };
  }

  load(): MuskProgress {
    if (this.cache) return this.cache;
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) {
        const p = JSON.parse(raw) as Partial<MuskProgress>;
        if (p && p.v === 1) {
          this.cache = { v: 1, seen: p.seen ?? {}, stations: p.stations ?? {}, titles: p.titles ?? {}, quizTotal: p.quizTotal ?? {}, quiz: p.quiz ?? {}, badges: p.badges ?? [] };
          return this.cache;
        }
      }
    } catch {
      void 0;
    }
    this.cache = this.empty();
    return this.cache;
  }

  private save(): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.load()));
    } catch {
      void 0;
    }
  }

  /** 관을 지을 때 집계 대상 전시대 목록을 기록한다 */
  registerStations(hallId: string, list: { id: string; title: string }[], quizTotal = 0): void {
    const p = this.load();
    const ids = list.map((s) => s.id);
    const titles = list.map((s) => s.title);
    const prev = p.stations[hallId];
    const prevT = p.titles[hallId];
    if (prev && prevT && prev.join('\n') === ids.join('\n') && prevT.join('\n') === titles.join('\n') && (p.quizTotal[hallId] ?? 0) === quizTotal) return;
    p.stations[hallId] = ids;
    p.titles[hallId] = titles;
    p.quizTotal[hallId] = quizTotal;
    // 모두 이미 봤다면(전시대가 줄어든 경우 등) 배지 상태를 다시 맞춘다
    const seen = p.seen[hallId] ?? [];
    const has = p.badges.includes(hallId);
    const all = ids.length > 0 && ids.every((id) => seen.includes(id));
    if (all && !has && hallId !== 'lobby') p.badges.push(hallId);
    if (!all && has) p.badges = p.badges.filter((b) => b !== hallId);
    this.save();
  }

  isSeen(hallId: string, stationId: string): boolean {
    return this.load().seen[hallId]?.includes(stationId) ?? false;
  }

  /** 본 것으로 표시. 새로 봤으면 true, 이번에 배지를 받았으면 badge: true */
  markSeen(hallId: string, stationId: string): { fresh: boolean; badge: boolean } {
    const p = this.load();
    const list = (p.seen[hallId] ??= []);
    if (list.includes(stationId)) return { fresh: false, badge: false };
    list.push(stationId);
    let badge = false;
    const all = p.stations[hallId] ?? [];
    if (hallId !== 'lobby' && all.length > 0 && !p.badges.includes(hallId) && all.every((id) => list.includes(id))) {
      p.badges.push(hallId);
      badge = true;
    }
    this.save();
    return { fresh: all.includes(stationId), badge };
  }

  recordQuiz(hallId: string, correct: number): void {
    const p = this.load();
    p.quiz[hallId] = Math.max(p.quiz[hallId] ?? 0, correct);
    this.save();
  }

  hallStats(hallId: string): { seen: number; total: number; badge: boolean; quiz: number } {
    const p = this.load();
    const all = p.stations[hallId] ?? [];
    const seen = (p.seen[hallId] ?? []).filter((id) => all.includes(id)).length;
    return { seen, total: all.length, badge: p.badges.includes(hallId), quiz: p.quiz[hallId] ?? 0 };
  }

  /** 홈 카드: 관(로비 제외)의 본 전시 수 / 전체, 배지 수 */
  museumStats(): { seen: number; total: number; badges: number } {
    const p = this.load();
    const halls = this.halls();
    let seen = 0;
    let total = 0;
    for (const h of halls) {
      const st = this.hallStats(h.id);
      seen += st.seen;
      if (this.opts.hallsOnly) total += st.total > 0 ? Math.max(st.total, h.stations) : h.stations;
      else total += p.stations[h.id] ? st.total : h.stations;
    }
    if (this.opts.hallsOnly) return { seen: Math.min(seen, total), total, badges: p.badges.filter((b) => halls.some((h) => h.id === b)).length };
    // 로비 전시(연표 조형물 등)도 본 전시에 넣는다 — 한 번도 안 들어갔으면 1개로 센다
    const lb = this.hallStats('lobby');
    seen += lb.seen;
    total += p.stations.lobby ? lb.total : 1;
    return { seen, total, badges: p.badges.filter((b) => halls.some((h) => h.id === b)).length };
  }

  /** 개발·검증용: 진행 지우기 */
  clear(): void {
    this.cache = this.empty();
    this.save();
  }
}

/** 일론 머스크 박물관 진행(저장 키는 처음 그대로) */
export const MUSK_PROGRESS = new ProgressStore('musk-progress-v1', () => HALLS);

let active: ProgressStore = MUSK_PROGRESS;

/** Museum 이 들어갈 때 정한다(전시대가 「본 것」 표시를 읽을 저장소) */
export function setActiveProgress(store: ProgressStore): void {
  active = store;
}

/** 지금 박물관에서 본 전시대인가(kit/station 이 쓴다) */
export function isSeen(hallId: string, stationId: string): boolean {
  return active.isSeen(hallId, stationId);
}

// ── 일론 머스크 박물관용 예전 함수(홈 카드 등) ──

export function loadMuskProgress(): MuskProgress {
  return MUSK_PROGRESS.load();
}

export function museumStats(): { seen: number; total: number; badges: number } {
  return MUSK_PROGRESS.museumStats();
}

export function clearMuskProgress(): void {
  MUSK_PROGRESS.clear();
}
