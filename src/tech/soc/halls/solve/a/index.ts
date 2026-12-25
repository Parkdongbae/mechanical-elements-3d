// 첫째 구역 「문제를 알아내요」(작업자) — x −22 ~ −10. 전시대 둘: 여섯 걸음의 길(flow) · 문제 확인과 정보 수집(find). 자리는 zone.ts 의 SLOTS.
// 검증 훅: 체험 중에는 window.__svA(state()·전시대별 함수).

import { type Part, type StationBuilder, type Ctx, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as flow } from './flow';
import { build as find } from './find';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'solve-flow': flow,
  'solve-find': find
};

export function buildZoneA(c: Ctx): Zone {
  const tags = new TagBag(0.1);
  const parts: Part[] = [];
  for (const s of slotsOf('A')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[solve] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'sv:a:tags');
  return zoneOf(parts, slotsOf('A').length);
}
