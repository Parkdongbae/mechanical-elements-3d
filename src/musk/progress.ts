// 박물관 진행(localStorage 'musk-progress-v1'): 관별로 본 전시대, 관 전시대 수, 퀴즈 별, 배지

import { HALLS } from './registry';

const KEY = 'musk-progress-v1';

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

function empty(): MuskProgress {
  return { v: 1, seen: {}, stations: {}, titles: {}, quizTotal: {}, quiz: {}, badges: [] };
}

let cache: MuskProgress | null = null;

export function loadMuskProgress(): MuskProgress {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<MuskProgress>;
      if (p && p.v === 1) {
        cache = { v: 1, seen: p.seen ?? {}, stations: p.stations ?? {}, titles: p.titles ?? {}, quizTotal: p.quizTotal ?? {}, quiz: p.quiz ?? {}, badges: p.badges ?? [] };
        return cache;
      }
    }
  } catch {
    void 0;
  }
  cache = empty();
  return cache;
}

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(loadMuskProgress()));
  } catch {
    void 0;
  }
}

/** 관을 지을 때 집계 대상 전시대 목록을 기록한다 */
export function registerStations(hallId: string, list: { id: string; title: string }[], quizTotal = 0): void {
  const p = loadMuskProgress();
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
  save();
}

export function isSeen(hallId: string, stationId: string): boolean {
  return loadMuskProgress().seen[hallId]?.includes(stationId) ?? false;
}

/** 본 것으로 표시. 새로 봤으면 true, 이번에 배지를 받았으면 badge: true */
export function markSeen(hallId: string, stationId: string): { fresh: boolean; badge: boolean } {
  const p = loadMuskProgress();
  const list = (p.seen[hallId] ??= []);
  if (list.includes(stationId)) return { fresh: false, badge: false };
  list.push(stationId);
  let badge = false;
  const all = p.stations[hallId] ?? [];
  if (hallId !== 'lobby' && all.length > 0 && !p.badges.includes(hallId) && all.every((id) => list.includes(id))) {
    p.badges.push(hallId);
    badge = true;
  }
  save();
  return { fresh: all.includes(stationId), badge };
}

export function recordQuiz(hallId: string, correct: number): void {
  const p = loadMuskProgress();
  p.quiz[hallId] = Math.max(p.quiz[hallId] ?? 0, correct);
  save();
}

export function hallStats(hallId: string): { seen: number; total: number; badge: boolean; quiz: number } {
  const p = loadMuskProgress();
  const all = p.stations[hallId] ?? [];
  const seen = (p.seen[hallId] ?? []).filter((id) => all.includes(id)).length;
  return { seen, total: all.length, badge: p.badges.includes(hallId), quiz: p.quiz[hallId] ?? 0 };
}

/** 홈 카드: 7개 관(로비 제외)의 본 전시 수 / 전체, 배지 수 */
export function museumStats(): { seen: number; total: number; badges: number } {
  const p = loadMuskProgress();
  let seen = 0;
  let total = 0;
  for (const h of HALLS) {
    const st = hallStats(h.id);
    seen += st.seen;
    total += p.stations[h.id] ? st.total : h.stations;
  }
  // 로비 전시(연표 조형물 등)도 본 전시에 넣는다 — 한 번도 안 들어갔으면 1개로 센다
  const lb = hallStats('lobby');
  seen += lb.seen;
  total += p.stations.lobby ? lb.total : 1;
  return { seen, total, badges: p.badges.filter((b) => HALLS.some((h) => h.id === b)).length };
}

/** 개발·검증용: 진행 지우기 */
export function clearMuskProgress(): void {
  cache = empty();
  save();
}
