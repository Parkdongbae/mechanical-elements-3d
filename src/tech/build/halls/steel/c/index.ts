// 셋째 구역 「오르내리고 높이 올려요」(작업자 c/) — x 3 ~ 19. 전시대 넷: 줄이 끊어져도 멈추는 승강대 · 철골 뼈대 세우기 · 유리와 커튼월 · 타워 크레인의 균형.
// 작업자는 전시대마다 파일을 만들어 export function build(c: Ctx, slot: Slot, tags: TagBag): Part 꼴로 짓고 아래 BUILT 표에 넣는다.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { SMALL } from './kit';
import { build as buildElevator } from './elevator';
import { build as buildFrame } from './frame';
import { build as buildCurtain } from './curtain';
import { build as buildCrane } from './crane';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'steel-elevator': buildElevator,
  'steel-frame': buildFrame,
  'steel-curtain': buildCurtain,
  'steel-crane': buildCrane
};

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('C')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[steel] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'steel:c:tags');
  SMALL.bag.flush(c.kit.root, 'steel:c:tags2');
  return zoneOf(parts, slotsOf('C').length);
}
