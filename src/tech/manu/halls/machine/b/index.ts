// 둘째 구역 「공장을 돌리는 힘」(작업자 b/) — x −8 ~ 2. 남쪽 벽 앞 수차(x −6.2 ~ −2.8, z 10.8 ~ 13)와 그 벨트, 천장 긴 축은 주인 것(room.ts).
// 작업자는 전시대마다 파일(예: b/이름.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 SHAFT·BELT. 안 지은 전시대는 껍데기(받침 + 제목 + 설명 카드).

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as shaft } from './shaft';
import { build as belt } from './belt';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'machine-shaft': shaft,
  'machine-belt': belt
};

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('B')) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'mc:b:tags');
  return zoneOf(parts, slotsOf('B').length);
}
