// 셋째 구역 「좋은 영향과 나쁜 영향」(작업자) — x 6 ~ 20. 전시대: 기술의 좋은 영향(good) · 기술의 나쁜 영향과 고친 일(bad) — 둘이 큰 영향 저울
// (zone.ts SCALE_X·SCALE_Z, scale.ts)을 함께 쓴다 — · 생각해 보기: 영향을 미리 내다봐요(think) · 주인이 지어 둔 퀴즈(quiz.ts).
// 다 지은 전시대는 BUILT 표에 한 줄씩 넣는다(없는 자리는 shellStation 이 채운다). 퀴즈 줄은 지우지 않는다.
// 저울은 전시대가 아니라 함께 쓰는 모형이라 먼저 한 번 짓고, good·bad 짓는 함수에 넘긴다(저울을 못 지으면 두 자리는 껍데기로).

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildQuiz } from './quiz';
import { buildScale, type Scale } from './scale';
import { build as buildGood } from './good';
import { build as buildBad } from './bad';
import { build as buildThink } from './think';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'meaning-think': buildThink,
  'meaning-quiz': buildQuiz
};

/** 저울을 함께 쓰는 전시대 */
const ON_SCALE: Partial<Record<StationId, (c: Ctx, s: Parameters<StationBuilder>[1], t: TagBag, sc: Scale) => Part>> = {
  'meaning-good': buildGood,
  'meaning-bad': buildBad
};

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  let scale: Scale | null = null;
  try {
    scale = buildScale(c, tags);
    parts.push(scale);
  } catch (e) {
    console.error('[meaning] build failed', 'scale', e);
  }
  for (const s of slotsOf('C')) {
    const b = BUILT[s.id];
    const o = ON_SCALE[s.id];
    try {
      if (o && scale) parts.push(o(c, s, tags, scale));
      else if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[meaning] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'mn:c:tags');
  return zoneOf(parts, slotsOf('C').length);
}
