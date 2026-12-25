// 첫째 구역 「권리의 갈래」 — x −17 ~ −5. 전시대 셋: 지식재산과 지식재산권(what) · 산업재산권 네 갈래(types) · 저작권은 언제 생길까(copy).

import { type Ctx, type Part, type StationBuilder, TagBag, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as what } from './what';
import { build as types } from './types';
import { build as copy } from './copy';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'right-what': what,
  'right-types': types,
  'right-copy': copy
};

export function buildZoneA(c: Ctx): Zone {
  const tags = new TagBag(0.085);
  const parts: Part[] = [];
  for (const s of slotsOf('A')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
    } catch (e) {
      console.error('[right] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'ir:a:tags');
  return zoneOf(parts, slotsOf('A').length);
}
