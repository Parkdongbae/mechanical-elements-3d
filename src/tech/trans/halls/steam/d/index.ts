// 넷째 구역 「철도가 바꾼 것」(작업자 d/) — x 21 ~ 30. 동쪽 벽 문 앞(|z| < 3, x > 28.4)은 비워 둔다.
// 퀴즈(steam-quiz)는 주인이 지어 두었다(d/quiz.ts). 철도와 시각·그때 → 지금은 껍데기(받침 + 제목 이름표 + 설명 카드)다.
// 작업자는 전시대마다 파일(예: d/time.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 TIME·COMPARE·QUIZ.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildQuiz } from './quiz';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'steam-quiz': buildQuiz
};

export function buildZoneD(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('D')) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'steam:d:tags');
  return zoneOf(parts, slotsOf('D').length);
}
