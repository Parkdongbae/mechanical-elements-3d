// 첫째 구역 「표준이란 무엇일까요」 — x −22 ~ −13. 전시대 하나: standard-what(생활 속 표준 거리). 자리는 zone.ts 의 SLOTS.
// 구역 index 의 꼴은 바꾸지 않는다(README). 전시대 파일은 build(c, slot, tags): Part 하나를 내보낸다.

import { type Part, type StationBuilder, type Ctx, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as what } from './what';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'standard-what': what
};

export function buildZoneA(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('A')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[standard] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'sc:a:tags');
  return zoneOf(parts, slotsOf('A').length);
}
