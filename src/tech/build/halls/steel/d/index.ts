// 넷째 구역 「우리 땅과 견줌」(작업자 d/) — x 19 ~ 30. 동쪽 벽 문 앞(|z| < 3, x > 28.4)은 비워 둔다.
// 퀴즈(steel-quiz)는 주인이 지어 두었다(d/quiz.ts). 나머지 둘: 우리나라의 시멘트와 아파트 · 그때 → 지금(견줌).
// 작업자는 전시대마다 파일을 만들어 export function build(c: Ctx, slot: Slot, tags: TagBag): Part 꼴로 짓고 아래 BUILT 표에 넣는다.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildQuiz } from './quiz';
import { build as buildKorea } from './korea';
import { build as buildCompare } from './compare';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'steel-korea': buildKorea,
  'steel-compare': buildCompare,
  'steel-quiz': buildQuiz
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
      console.error('[steel] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'steel:d:tags');
  return zoneOf(parts, slotsOf('D').length);
}
