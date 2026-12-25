// 넷째 구역 「정하는 곳과 견줌」 — x 19 ~ 26. 전시대 둘: standard-compare(견줌 벽 넷) · standard-quiz(주인이 지어 둔 d/quiz.ts).
// 구역 index 의 꼴은 바꾸지 않는다(README).

import { type Part, type StationBuilder, type Ctx, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as compare } from './compare';
import { buildQuiz } from './quiz';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'standard-compare': compare,
  'standard-quiz': buildQuiz
};

export function buildZoneD(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('D')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[standard] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'sc:d:tags');
  return zoneOf(parts, slotsOf('D').length);
}
