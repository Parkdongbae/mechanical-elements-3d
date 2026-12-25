// 첫째 구역 「기관에 불이 붙어요」(주인) — x −26 ~ −9. 전시대 셋: 가스 기관에서 4행정 기관으로 · 4행정 기관을 뜯어 봐요 ·
// ★ 4행정 순서 맞추기(북쪽 벽 엔진 시험실, stroke/). 자리는 zone.ts 의 SLOTS.

import { type Ctx, type Part, type StationBuilder, TagBag, zoneOf } from '../common';
import { SLOTS, slotsOf, type StationId, type Zone } from '../zone';
import { build as history } from './history';
import { build as model } from './model';
import { buildStrokeBooth } from '../stroke';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'car-engine-history': history,
  'car-engine-model': model
};

export function buildZoneA(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('A')) {
    if (s.id === 'car-four-stroke') continue;
    const b = BUILT[s.id];
    if (!b) continue;
    try {
      parts.push(b(c, s, tags));
    } catch (e) {
      console.error('[car] build failed', s.id, e);
    }
  }
  try {
    parts.push(buildStrokeBooth(c, SLOTS['car-four-stroke']));
  } catch (e) {
    console.error('[car] build failed', 'stroke', e);
  }
  tags.flush(c.kit.root, 'car:a:tags');
  return zoneOf(parts, slotsOf('A').length);
}
