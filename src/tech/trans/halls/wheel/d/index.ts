// 넷째 구역 「길 찾기와 견줌」(작업자 d/) — x 18 ~ 30. 퀴즈(wheel-quiz)는 주인이 d/quiz.ts 에 지어 두었다.
// 전시대 둘(navigate.ts · compare.ts)을 모두 지었다(도우미는 ../b/local.ts). 전시대마다 파일 하나를
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 NAV·COMPARE.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildQuiz } from './quiz';
import { buildNavigate } from './navigate';
import { buildCompare } from './compare';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'wheel-quiz': buildQuiz,
  'wheel-navigate': buildNavigate,
  'wheel-compare': buildCompare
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
      console.error('[wheel] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'wh:d:tags');
  return zoneOf(parts, slotsOf('D').length);
}
