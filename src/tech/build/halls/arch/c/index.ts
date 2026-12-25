// 셋째 구역 「로마의 물길·콘크리트·돔」(작업자 c/) — x 6 ~ 18. 수도교(arch-aqueduct) · 로마 콘크리트(arch-concrete) · 판테온 돔(arch-dome).
// 지금은 전시대 모두 껍데기(받침 + 제목 이름표 + 설명 카드)다.
// 작업자는 전시대마다 파일(예: c/aqueduct.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 AQUEDUCT·CONCRETE·DOME.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';

import { build as buildAqueduct } from './aqueduct';
import { build as buildConcrete } from './concrete';
import { build as buildDome } from './dome';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'arch-aqueduct': buildAqueduct,
  'arch-concrete': buildConcrete,
  'arch-dome': buildDome
};

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('C')) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'arch:c:tags');
  return zoneOf(parts, slotsOf('C').length);
}
