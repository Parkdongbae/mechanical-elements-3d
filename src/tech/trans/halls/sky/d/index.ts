// 넷째 구역 「더 멀리 더 빠르게」(작업자 d/) — x 12 ~ 30. 동쪽 벽 문 앞(|z| < 3, x > 28.4)은 비워 둔다.
// 퀴즈(sky-quiz)는 주인이 지어 두었다(d/quiz.ts). 나머지 여섯: sky-engine · sky-helicopter · sky-airliner · sky-airport · sky-korea · sky-compare.
// 작업자는 전시대마다 파일(예: d/engine.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 ENGINE·HELI·AIRLINER·AIRPORT·KOREA·COMPARE·QUIZ.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildQuiz } from './quiz';
import { build as engine } from './engine';
import { build as heli } from './heli';
import { build as airliner } from './airliner';
import { build as airport } from './airport';
import { build as korea } from './korea';
import { build as compare } from './compare';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'sky-engine': engine,
  'sky-helicopter': heli,
  'sky-airliner': airliner,
  'sky-airport': airport,
  'sky-korea': korea,
  'sky-compare': compare,
  'sky-quiz': buildQuiz
};

export function buildZoneD(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('D')) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'sky:d:tags');
  return zoneOf(parts, slotsOf('D').length);
}
