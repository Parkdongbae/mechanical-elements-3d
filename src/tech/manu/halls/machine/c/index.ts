// 셋째 구역 「정밀하게 깎고 맞춰요」(작업자 c/ + 주인 ★ 공작실) — x 2 ~ 19.
// ★ machine-lathe-game 「선반으로 깎기」 공작실(북쪽 벽 앞 x 7.6 ~ 14.0, z −13 ~ −5.6)은 주인 것(../lathe/) — 작업자는 고치지 않는다.
// 남쪽 벽 앞 공구 선반(x 12.3 ~ 14.5)·옛 탁상 드릴(x 15.4 ~ 16.4, z 7.9 ~ 8.9, 벨트 포함)은 주인 소품(room.ts).
// 작업자는 전시대마다 파일(예: c/이름.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 MOUD·INTER·MEASURE·SCREW. 안 지은 전시대는 껍데기.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { SLOTS, slotsOf, type StationId, type Zone } from '../zone';
import { buildLatheShop } from '../lathe';
import { build as moudslay } from './moudslay';
import { build as interchange } from './interchange';
import { build as measure } from './measure';
import { build as screwStandard } from './screwStandard';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'machine-moudslay': moudslay,
  'machine-interchange': interchange,
  'machine-measure': measure,
  'machine-screw-standard': screwStandard
};

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('C')) {
    if (s.id === 'machine-lathe-game') continue;
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  try {
    parts.push(buildLatheShop(c, SLOTS['machine-lathe-game']));
  } catch (e) {
    console.error('[machine] build failed', 'lathe', e);
  }
  tags.flush(c.kit.root, 'mc:c:tags');
  return zoneOf(parts, slotsOf('C').length);
}
