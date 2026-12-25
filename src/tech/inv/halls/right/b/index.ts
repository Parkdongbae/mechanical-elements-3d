// 둘째 구역 「가려내고 놓아 봐요」 — x −5 ~ 8. ★ 출원 창구(star/, 북쪽) · 보호 기간 맞추기(period) · 특허를 받으려면(need).

import { type Ctx, type Part, type StationBuilder, TagBag, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as star } from '../star';
import { build as period } from './period';
import { build as need } from './need';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'right-star': star,
  'right-period': period,
  'right-need': need
};

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.085);
  const parts: Part[] = [];
  for (const s of slotsOf('B')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
    } catch (e) {
      console.error('[right] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'ir:b:tags');
  return zoneOf(parts, slotsOf('B').length);
}
