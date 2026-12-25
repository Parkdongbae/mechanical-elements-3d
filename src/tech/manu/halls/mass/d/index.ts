// 넷째 구역 「우리 땅의 제철소와 견줌」(작업자 d/) — x 19 ~ 30. 전시대: mass-korea-steel · mass-compare · mass-quiz(주인이 지어 둠, d/quiz.ts).
// 작업자는 전시대마다 파일(예: d/korea.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 KOREA·COMPARE.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildQuiz } from './quiz';
import { build as korea } from './korea';
import { build as compare } from './compare';

/** 지은 전시대(없으면 껍데기). 퀴즈는 주인 몫 */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'mass-korea-steel': korea,
  'mass-compare': compare,
  'mass-quiz': buildQuiz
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
      console.error('[mass] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'ms:d:tags');
  return zoneOf(parts, slotsOf('D').length);
}
