// 넷째 구역 「우리 땅과 견줌」(작업자 d/) — x 19 ~ 30. 동쪽 벽 문 앞(|z| < 3, x > 28.4)과 나가는 길 패널(동쪽 벽 z −5)은 비워 둔다.
// 남쪽 옛 직기 틀(x 26.8 ~ 28.4, z 9 ~ 10.2, 벨트 포함)·북쪽 손수레(x 19.2 ~ 21.2)와 나무 상자(x 25.1 ~ 26.9)는 주인 소품(room.ts).
// 퀴즈(machine-quiz)는 주인이 지어 두었다(d/quiz.ts). 작업자는 전시대마다 파일(예: d/이름.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 KOREA·COMPARE·QUIZ. 안 지은 전시대는 껍데기.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildQuiz } from './quiz';
import { build as korea } from './korea';
import { build as compare } from './compare';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'machine-korea': korea,
  'machine-compare': compare,
  'machine-quiz': buildQuiz
};

export function buildZoneD(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('D')) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'mc:d:tags');
  return zoneOf(parts, slotsOf('D').length);
}
