// 셋째 구역 「바다와 우리 땅」(작업자 c/) — x 12 ~ 21.
// 전시대마다 파일(ship.ts·korea.ts)이 export function build(c, slot, tags): Part 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 SHIP·KOREA.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { build as buildShip } from './ship';
import { build as buildKorea } from './korea';
import { slotsOf, type StationId, type Zone } from '../zone';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'steam-ship': buildShip,
  'steam-korea': buildKorea
};

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('C')) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'steam:c:tags');
  return zoneOf(parts, slotsOf('C').length);
}
