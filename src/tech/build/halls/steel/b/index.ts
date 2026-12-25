// 둘째 구역 「철근으로 당겨요」(작업자 b/) — x −11 ~ 3. 작업자 몫 둘: 쇠를 넣은 콘크리트(steel-rebar-why) · 세모의 힘 — 트러스(steel-truss).
// ★ 철근 콘크리트 보 만들기(steel-beam, 북쪽 벽 앞 보 마당)는 주인이 beam/ 에서 짓는다 — 여기서는 owner 'worker' 자리만 돈다.
// 작업자는 전시대마다 파일을 만들어 export function build(c: Ctx, slot: Slot, tags: TagBag): Part 꼴로 짓고 아래 BUILT 표에 넣는다.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as buildRebar } from './rebar';
import { build as buildTruss } from './truss';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'steel-rebar-why': buildRebar,
  'steel-truss': buildTruss
};

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  const mine = slotsOf('B').filter((s) => s.owner === 'worker');
  for (const s of mine) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[steel] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'steel:b:tags');
  return zoneOf(parts, mine.length);
}
