// 둘째 구역 「기관이 쇠길을 달려요」(작업자 b/) — x −6 ~ 12. 바닥 레일(z −5.3 ~ −2.5)은 주인 room.ts 몫이라 그 위에는 짓지 않는다.
// 지금은 네 전시대 모두 껍데기(받침 + 제목 이름표 + 설명 카드)다. 작업자는 전시대마다 파일(예: b/trevithick.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 TREV·RAINHILL·RAILWAY·FLANGE.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { build as trevithick } from './trevithick';
import { build as rainhill } from './rainhill';
import { build as railway } from './railway';
import { build as flange } from './flange';
import { slotsOf, type StationId, type Zone } from '../zone';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'steam-trevithick': trevithick,
  'steam-rainhill': rainhill,
  'steam-railway': railway,
  'steam-flange': flange
};

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('B')) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'steam:b:tags');
  return zoneOf(parts, slotsOf('B').length);
}
