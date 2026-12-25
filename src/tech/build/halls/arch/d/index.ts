// 넷째 구역 「우리 땅의 홍예와 견줌」(작업자 d/) — x 18 ~ 30. 동쪽 벽 문 앞(|z| < 3, x > 28.4)은 비워 둔다.
// 퀴즈(arch-quiz)는 주인이 지어 두었다(d/quiz.ts). 나머지 넷: 우리나라의 홍예다리 · 석빙고의 홍예 천장 · 첨성대의 쌓은 구조 · 그때 → 지금(견줌).
// 작업자는 전시대마다 파일(예: d/korea.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 KOREA·ICEHOUSE·CHEOM·COMPARE·QUIZ.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildQuiz } from './quiz';
import { build as buildKorea } from './korea';
import { build as buildIce } from './ice';
import { build as buildCheom } from './cheom';
import { build as buildCompare } from './compare';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'arch-korea-bridge': buildKorea,
  'arch-icehouse': buildIce,
  'arch-cheomseongdae': buildCheom,
  'arch-compare': buildCompare,
  'arch-quiz': buildQuiz
};

export function buildZoneD(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('D')) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'arch:d:tags');
  return zoneOf(parts, slotsOf('D').length);
}
