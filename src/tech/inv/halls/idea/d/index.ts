// 넷째 구역 「문제를 푸는 길」(작업자 d/) — x 14 ~ 25. 남쪽 벽 「여섯 걸음」 패널(x 21.4)·도면 탁자(x 23.0)·나가는 길 패널(동쪽 벽 z −4.4)은 주인 것(room.ts).
// 작업자는 전시대마다 파일(예: d/steps.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md). 글은 data.ts 의 STEPS·CONFLICT. 퀴즈(idea-quiz)는 주인이 d/quiz.ts 로 지어 두었다(등록 꼴은 그대로 둔다).

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildQuiz } from './quiz';
import { build as steps } from './steps';
import { build as conflict } from './conflict';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'idea-steps': steps,
  'idea-conflict': conflict,
  'idea-quiz': buildQuiz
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
      console.error('[idea] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'iv:d:tags');
  return zoneOf(parts, slotsOf('D').length);
}
