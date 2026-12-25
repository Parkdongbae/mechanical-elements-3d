// 첫째 구역 「시멘트로 붙여요」(작업자 a/) — x −26 ~ −11. 전시대 넷: 로마의 화산재에서 포틀랜드 시멘트까지 · 시멘트 가마를 뜯어 봐요 ·
// 시멘트·모래·자갈·물 섞기 · 거푸집과 굳히기. 자리는 zone.ts 의 SLOTS, 약속은 README.md.
// 작업자는 전시대마다 파일(예: a/why.ts)을 만들어 export function build(c: Ctx, slot: Slot, tags: TagBag): Part 꼴로 짓고 아래 BUILT 표에 넣는다.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { LBL } from './kit';
import { build as why } from './why';
import { build as kiln } from './kiln';
import { build as mix } from './mix';
import { build as form } from './form';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'steel-cement-why': why,
  'steel-cement-build': kiln,
  'steel-mix': mix,
  'steel-formwork': form
};

export function buildZoneA(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('A')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[steel] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'steel:a:tags');
  // 모형 이름표(작은 글자)도 한 판으로
  LBL.flush(c.kit.root, 'steel:a:labels');
  return zoneOf(parts, slotsOf('A').length);
}
