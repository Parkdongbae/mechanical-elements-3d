// 넷째 구역 「우리나라의 길과 차」(작업자 d/) — x 17 ~ 30. 동쪽 벽 문 앞(|z| < 3, x > 28.4)과 건널목 자리(x 22.9 ~ 25.1, 주행로)는 비워 둔다.
// 퀴즈(car-quiz)는 주인이 지어 두었다(d/quiz.ts). 나머지 셋: korea.ts(우리나라의 자동차) · road.ts(길과 신호) · compare.ts(견줌 벽). 공통 도우미는 ../c/base.ts.
// 작업자는 전시대마다 파일(예: d/이름.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 KOREA·ROAD·COMPARE·QUIZ.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildQuiz } from './quiz';
import { build as korea } from './korea';
import { build as road } from './road';
import { build as compare } from './compare';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'car-korea': korea,
  'car-road': road,
  'car-compare': compare,
  'car-quiz': buildQuiz
};

export function buildZoneD(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('D')) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'car:d:tags');
  return zoneOf(parts, slotsOf('D').length);
}
