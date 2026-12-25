// 넷째 구역 「생각해 보기와 퀴즈」(작업자 + 주인 퀴즈) — x 19 ~ 26. 전시대: 내 문제를 같은 차례로 풀어 보기(think) · 퀴즈(quiz — 주인이 d/quiz.ts 로 지어 둠).
// 검증 훅: 체험 중에는 window.__svD(state()·전시대별 함수).

import { type Part, type StationBuilder, type Ctx, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildQuiz } from './quiz';
import { build as buildThink } from './think';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'solve-quiz': buildQuiz,
  'solve-think': buildThink
};

export function buildZoneD(c: Ctx): Zone {
  const tags = new TagBag(0.1);
  const parts: Part[] = [];
  for (const s of slotsOf('D')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[solve] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'sv:d:tags');
  return zoneOf(parts, slotsOf('D').length);
}
