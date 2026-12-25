// 첫째 구역 「탄광의 물을 퍼내요」(주인) — x −26 ~ −6. 전시대 다섯: 탄광에 물이 차올라요 · 뉴커먼 기관을 뜯어 봐요 · 와트와 식는 실린더 ·
// 와트 기관을 뜯어 봐요 · ★ 증기 기관 움직이기(북쪽 벽 벽돌 기관실, engine/). 자리는 zone.ts 의 SLOTS.

import { type Ctx, type Part, type StationBuilder, TagBag, zoneOf } from '../common';
import { SLOTS, slotsOf, type StationId, type Zone } from '../zone';
import { build as mine } from './mine';
import { build as newcomen } from './newcomen';
import { build as wattWhy } from './wattWhy';
import { build as wattBuild } from './wattBuild';
import { buildEngineBooth } from '../engine';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'steam-mine-why': mine,
  'steam-newcomen-build': newcomen,
  'steam-watt-why': wattWhy,
  'steam-watt-build': wattBuild
};

export function buildZoneA(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('A')) {
    if (s.id === 'steam-engine-game') continue;
    const b = BUILT[s.id];
    if (!b) continue;
    try {
      parts.push(b(c, s, tags));
    } catch (e) {
      console.error('[steam] build failed', s.id, e);
    }
  }
  try {
    parts.push(buildEngineBooth(c, SLOTS['steam-engine-game']));
  } catch (e) {
    console.error('[steam] build failed', 'engine', e);
  }
  tags.flush(c.kit.root, 'steam:a:tags');
  return zoneOf(parts, slotsOf('A').length);
}
