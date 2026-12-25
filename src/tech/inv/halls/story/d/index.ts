// 넷째 구역 「우리 생활 속 발명」(작업자 d/) — x 19 ~ 28. 동쪽 벽 문 앞(|z| < 3, x > 26.4)과 나가는 길 패널(동쪽 벽 z −5.4)은 비워 둔다.
// 북쪽 벽 앞 낮은 책장(x 20.3 ~ 22.1)·읽는 의자([26.4, −10.4])·남쪽 책 더미([26.6, 10.4])·한글 타자기 활자판 사진 액자(x 22.6 남쪽 벽)는 주인 소품(room.ts).
// 퀴즈(story-quiz)는 주인이 지어 두었다(d/quiz.ts). 작업자는 전시대마다 파일(예: d/life.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 LIFE·QUIZ. 안 지은 전시대는 껍데기.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildQuiz } from './quiz';
import { build as buildLife } from './life';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'story-life': buildLife,
  'story-quiz': buildQuiz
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
      console.error('[story] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'sr:d:tags');
  return zoneOf(parts, slotsOf('D').length);
}
