// 셋째 구역 「돛배」(작업자 c/ + ★ 주인 sail/) — x −1 ~ 18.
// 전시대 넷(boat.ts · sailhow.ts · panok.ts · joun.ts)은 작업자가 끝까지 지었다(공통 도우미 kit.ts). ★ 바다 마당(wheel-sail-game)은 주인이 sail/ 에 지었다.
// 작업자는 전시대마다 파일을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 BOAT·SAILHOW·PANOK·JOUN.
// wheel-sail-game 자리를 건너뛰고 buildSailPool 을 부르는 줄은 지우지 않는다.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { SLOTS, slotsOf, type StationId, type Zone } from '../zone';
import { buildSailPool } from '../sail';
import { buildBoat } from './boat';
import { buildSailHow } from './sailhow';
import { buildPanok } from './panok';
import { buildJoun } from './joun';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'wheel-boat-why': buildBoat,
  'wheel-sail-how': buildSailHow,
  'wheel-panokseon': buildPanok,
  'wheel-joun': buildJoun
};

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('C')) {
    if (s.id === 'wheel-sail-game') continue;
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[wheel] build failed', s.id, e);
    }
  }
  try {
    parts.push(buildSailPool(c, SLOTS['wheel-sail-game']));
  } catch (e) {
    console.error('[wheel] build failed', 'sail', e);
  }
  tags.flush(c.kit.root, 'wh:c:tags');
  return zoneOf(parts, slotsOf('C').length);
}
