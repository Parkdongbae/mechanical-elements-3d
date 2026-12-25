// 첫째 구역 「우리 땅의 오래된 발명」(주인) — x −24 ~ −14. 전시대 둘: 금속 활자와 『직지』(type) · 측우기와 거중기(rain). 자리는 zone.ts 의 SLOTS.
// 공통 틀은 a/base.ts. 검증 훅: 체험 중에는 window.__srA(state()·fast·전시대별 함수).
// 벽 사진 액자(『직지』 책·옛 금속 활자 — 북쪽 벽, 측우기 둘 — 남쪽 벽)는 room.ts 가 건다.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as type } from './type';
import { build as rain } from './rain';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'story-type': type,
  'story-rain': rain
};

export function buildZoneA(c: Ctx): Zone {
  const tags = new TagBag(0.075);
  const parts: Part[] = [];
  for (const s of slotsOf('A')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[story] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'sr:a:tags');
  return zoneOf(parts, slotsOf('A').length);
}
