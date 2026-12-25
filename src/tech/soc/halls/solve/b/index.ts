// 둘째 구역 「생각을 넓히고 좁혀요」(작업자) — x −10 ~ 2. 전시대 둘: 생각 넓히기(diverge) · 생각 좁히기(converge). 자리는 zone.ts 의 SLOTS.
// 검증 훅: 체험 중에는 window.__svB(state()·전시대별 함수).

import { type Part, type StationBuilder, type Ctx, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as diverge } from './diverge';
import { build as converge } from './converge';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'solve-diverge': diverge,
  'solve-converge': converge
};

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.1);
  const parts: Part[] = [];
  for (const s of slotsOf('B')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[solve] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'sv:b:tags');
  return zoneOf(parts, slotsOf('B').length);
}
