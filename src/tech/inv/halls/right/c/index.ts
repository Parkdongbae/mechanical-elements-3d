// 셋째 구역 「찾고 지켜요」 — x 8 ~ 20. 비슷한 발명이 있는지 찾기(find) · 발명의 날 달력(day) · 생각해 보기: 남의 권리를 지켜요(respect) · 퀴즈(quiz).

import { type Ctx, type Part, type StationBuilder, TagBag, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as find } from './find';
import { build as day } from './day';
import { build as respect } from './respect';
import { build as quiz } from './quiz';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'right-find': find,
  'right-day': day,
  'right-respect': respect,
  'right-quiz': quiz
};

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.085);
  const parts: Part[] = [];
  for (const s of slotsOf('C')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
    } catch (e) {
      console.error('[right] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'ir:c:tags');
  return zoneOf(parts, slotsOf('C').length);
}
