// 둘째 구역 「인쇄와 기계의 시대」(작업자 b/) — x −14 ~ 6. 전시대 셋: 금속 활자와 인쇄(print) · 증기 기관과 공장(steam) · 철도와 조립 줄(rail).
// 다 지은 전시대는 BUILT 표에 한 줄 넣는다. 표에 없는 자리는 shellStation 이 채운다. 검증 훅: window.__cgB.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';

import { build as buildPrint } from './print';
import { build as buildSteam } from './steam';
import { build as buildRail } from './rail';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'change-print': buildPrint,
  'change-steam': buildSteam,
  'change-rail': buildRail
};

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('B')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[change] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'cg:b:tags');
  return zoneOf(parts, slotsOf('B').length);
}
