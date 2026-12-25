// 셋째 구역 「빌려 오고 다르게 써요」(작업자 c/ + 주인 ★) — x 1 ~ 14. 북쪽 벽 앞 ★ 발명 작업실(x 5.4 ~ 11.4, z −12 ~ −7.9)은 주인 것(match/).
// 북쪽 벽 구멍 판·종이 상자 더미(x 2.6)와 남쪽 벽 코르크 판(x 7.4)도 주인 것(room.ts).
// 작업자는 전시대마다 파일(예: c/borrow.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md). 글은 data.ts 의 BORROW·REUSE. **idea-match 자리는 건너뛰고 buildMatchShop 을 부르는 줄은 지우지 않는다.**

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { buildMatchShop } from '../match';
import { build as borrow } from './borrow';
import { build as reuse } from './reuse';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = { 'idea-borrow': borrow, 'idea-reuse': reuse };

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('C')) {
    try {
      if (s.id === 'idea-match') {
        parts.push(buildMatchShop(c, s, tags));
        continue;
      }
      const b = BUILT[s.id];
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[idea] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'iv:c:tags');
  return zoneOf(parts, slotsOf('C').length);
}
