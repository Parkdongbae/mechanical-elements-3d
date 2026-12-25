// 첫째 구역 「기술이란 무엇일까요」(작업자) — x −16 ~ −4. 전시대 셋: 기술이란 무엇일까요(what) · 기술의 다섯 갈래와 합쳐지는 기술(fields) ·
// 기술의 다섯 가지 특성(traits). 자리는 zone.ts 의 SLOTS. 다 지은 전시대는 BUILT 표에 한 줄씩 넣는다(없는 자리는 shellStation 이 채운다).

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as what } from './what';
import { build as fields } from './fields';
import { build as traits } from './traits';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'meaning-what': what,
  'meaning-fields': fields,
  'meaning-traits': traits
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
      console.error('[meaning] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'mn:a:tags');
  return zoneOf(parts, slotsOf('A').length);
}
