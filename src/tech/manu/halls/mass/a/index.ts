// 첫째 구역 「선철에서 강철로」(주인) — x −26 ~ −9. 전시대 넷: 선철과 강철은 달라요(steelWhy) · 베서머의 전로를 뜯어 봐요(bessemer) ·
// 전로에 공기 불어 넣기(blow) · 한계를 넘은 강철(after). 자리는 zone.ts 의 SLOTS. 글은 data.ts 의 WHY·BESS·BLOW·AFTER.
// 공통 틀은 a/base.ts. 검증 훅: 체험 중에는 window.__msA(state()·fast·전시대별 함수).

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as steelWhy } from './steelWhy';
import { build as bessemer } from './bessemer';
import { build as blow } from './blow';
import { build as after } from './after';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'mass-steel-why': steelWhy,
  'mass-bessemer': bessemer,
  'mass-bessemer-blow': blow,
  'mass-steel-after': after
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
      console.error('[mass] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'ms:a:tags');
  return zoneOf(parts, slotsOf('A').length);
}
