// 둘째 구역 「맞춰서 끼워 봐요」 — x −13 ~ 3. 전시대 셋: standard-fit(끼워 보는 탁자) · standard-paper(접히는 큰 종이) · standard-move(선로 맞대기·항구).
// 구역 index 의 꼴은 바꾸지 않는다(README). 전시대 파일은 build(c, slot, tags): Part 하나를 내보낸다.

import { type Part, type StationBuilder, type Ctx, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as fit } from './fit';
import { build as paper } from './paper';
import { build as move } from './move';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'standard-fit': fit,
  'standard-paper': paper,
  'standard-move': move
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
      console.error('[standard] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'sc:b:tags');
  return zoneOf(parts, slotsOf('B').length);
}
