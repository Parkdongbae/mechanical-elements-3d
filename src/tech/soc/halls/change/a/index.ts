// 첫째 구역 「돌과 불과 농사」(작업자 a/) — x −28 ~ −14. 전시대 둘: 돌과 불과 토기(tool) · 농사와 마을(farm). 자리는 zone.ts 의 SLOTS.
// 다 지은 전시대는 BUILT 표에 한 줄 넣는다. 표에 없는 자리는 shellStation(받침 + 이름표 + 설명 카드)이 채운다.
// 검증 훅: 체험 중에는 window.__cgA(state()·fast).

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as buildTool } from './tool';
import { build as buildFarm } from './farm';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'change-tool': buildTool,
  'change-farm': buildFarm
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
      console.error('[change] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'cg:a:tags');
  return zoneOf(parts, slotsOf('A').length);
}
