// 셋째 구역 「전기와 먼 곳」(작업자 c/) — x 6 ~ 18. 전시대 둘: 전구와 전기(power) · 먼 곳이 가까워져요(near).
// 다 지은 전시대는 BUILT 표에 한 줄 넣는다. 표에 없는 자리는 shellStation 이 채운다. 검증 훅: window.__cgC.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as buildPower } from './power';
import { build as buildNear } from './near';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'change-power': buildPower,
  'change-near': buildNear
};

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('C')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[change] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'cg:c:tags');
  return zoneOf(parts, slotsOf('C').length);
}
