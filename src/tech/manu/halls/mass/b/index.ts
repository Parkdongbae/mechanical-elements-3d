// 둘째 구역 「쇠와 플라스틱을 모양 지어요」(작업자 b/) — x −9 ~ 2. 전시대 셋: mass-shape(눌러 펴고 찍어요) · mass-weld(용접) · mass-plastic(플라스틱과 사출 성형).
// 작업자는 전시대마다 파일(예: b/shape.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 SHAPE·WELD·PLASTIC. 안 지은 전시대는 껍데기(받침 + 제목 + 설명 카드 + 사진 액자).

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as shape } from './shape';
import { build as weld } from './weld';
import { build as plastic } from './plastic';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = { 'mass-shape': shape, 'mass-weld': weld, 'mass-plastic': plastic };

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('B')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[mass] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'ms:b:tags');
  return zoneOf(parts, slotsOf('B').length);
}
