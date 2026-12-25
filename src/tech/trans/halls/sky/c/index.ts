// 셋째 구역 「나는 힘과 조종」 — x 1 ~ 12. 작업자 c/ 의 전시대는 sky-control(세 축으로 조종해요) 하나다.
// ★ sky-wing-test(날개 바람 시험, 북쪽 벽 바람 굴 시험실 x 2.8 ~ 9.2, z −13 ~ −7.9)는 주인이 wing/ 에서 짓는다 — 이 파일은 건너뛴다.
// 작업자는 전시대마다 파일(예: c/control.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 CONTROL.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as control } from './control';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = { 'sky-control': control };

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  const mine = slotsOf('C').filter((s) => s.owner === 'worker');
  for (const s of mine) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'sky:c:tags');
  return zoneOf(parts, mine.length);
}
