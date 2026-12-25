// 둘째 구역 「달리는 차」(작업자 b/) — x −9 ~ 6.
// 지금은 전시대 모두 껍데기(받침 + 제목 이름표 + 설명 카드)다.
// 작업자는 전시대마다 파일(예: b/이름.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 BENZ·CHASSIS·GEAR·DIFF.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as benz } from './benz';
import { build as chassis } from './chassis';
import { build as gear } from './gear';
import { build as diff } from './diff';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'car-benz': benz,
  'car-chassis': chassis,
  'car-gear': gear,
  'car-differential': diff
};

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('B')) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'car:b:tags');
  return zoneOf(parts, slotsOf('B').length);
}
