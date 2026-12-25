// 첫째 구역 「발견과 발명」(주인 a/) — x −21 ~ −11. 발견일까 발명일까(find.ts) · 서로 돕고, 사회를 바꿔요(effect.ts).
// 북쪽 벽 코르크 판(x −17.4)·병 선반(x −13.0)과 들어가는 곳의 큰 전구 조형은 방 꾸밈(room.ts).
// 검증 훅: 체험을 여는 동안 window.__ideaFind · window.__ideaEffect.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as find } from './find';
import { build as effect } from './effect';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'idea-find': find,
  'idea-effect': effect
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
      console.error('[idea] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'iv:a:tags');
  return zoneOf(parts, slotsOf('A').length);
}
