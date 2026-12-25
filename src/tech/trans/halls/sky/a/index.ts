// 첫째 구역 「공기보다 가벼운 풍선」(주인) — x −26 ~ −13. 전시대 둘: 몽골피에의 열기구(balloon.ts) · 열기구 띄우기(lift.ts). 자리는 zone.ts 의 SLOTS.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as balloon } from './balloon';
import { build as lift } from './lift';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'sky-balloon': balloon,
  'sky-balloon-lift': lift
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
      console.error('[sky] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'sky:a:tags');
  return zoneOf(parts, slotsOf('A').length);
}
