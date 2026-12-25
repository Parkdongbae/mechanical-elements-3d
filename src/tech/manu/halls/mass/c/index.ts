// 셋째 구역 「흐름으로 많이 만들어요」(작업자 c/ + ★ 주인) — x 2 ~ 19. 전시대: mass-line-why · mass-line-build · ★ mass-line-game(주인 line/) · mass-quality.
// 작업자는 전시대마다 파일(예: c/lineWhy.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 LWHY·LBUILD·QUALITY.
// ★ 자리(mass-line-game)는 건너뛰고 buildLineShop(주인)을 부른다 — 이 줄은 지우지 않는다.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, SLOTS, type StationId, type Zone } from '../zone';
import { buildLineShop } from '../line';
import { build as lineWhy } from './lineWhy';
import { build as lineBuild } from './lineBuild';
import { build as quality } from './quality';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = { 'mass-line-why': lineWhy, 'mass-line-build': lineBuild, 'mass-quality': quality };

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('C')) {
    if (s.id === 'mass-line-game') continue;
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[mass] build failed', s.id, e);
    }
  }
  try {
    parts.push(buildLineShop(c, SLOTS['mass-line-game'], tags));
  } catch (e) {
    console.error('[mass] build failed', 'mass-line-game', e);
  }
  tags.flush(c.kit.root, 'ms:c:tags');
  return zoneOf(parts, slotsOf('C').length);
}
