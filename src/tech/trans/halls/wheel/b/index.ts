// 둘째 구역 「우리 수레와 길」(작업자 b/) — x −13 ~ −1.
// 전시대 셋(cart.ts · road.ts · station.ts)을 모두 지었다(공통 도우미 local.ts). 전시대마다 파일 하나를
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 CART·ROAD·STATION.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildCart } from './cart';
import { buildRoad } from './road';
import { buildStationPost } from './station';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'wheel-korea-cart': buildCart,
  'wheel-road-layers': buildRoad,
  'wheel-station': buildStationPost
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
      console.error('[wheel] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'wh:b:tags');
  return zoneOf(parts, slotsOf('B').length);
}
