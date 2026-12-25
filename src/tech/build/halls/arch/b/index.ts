// 둘째 구역 「아치를 쌓고 받쳐요」 — x −12 ~ 6. ★ 아치 쌓기 마당(arch-build)은 주인이 stack/ 에 지었다(a/index.ts 에서 짓는다 — 여기서는 건너뛴다).
// 작업자 몫: 옆으로 미는 힘과 받침(arch-thrust) · 버팀벽(arch-buttress). 지금은 껍데기(받침 + 제목 이름표 + 설명 카드)다.
// 작업자는 전시대마다 파일(예: b/thrust.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 THRUST·BUTTRESS.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';

import { build as buildThrust } from './thrust';
import { build as buildButtress } from './buttress';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'arch-thrust': buildThrust,
  'arch-buttress': buildButtress
};

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  const mine = slotsOf('B').filter((s) => s.owner === 'worker');
  for (const s of mine) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'arch:b:tags');
  return zoneOf(parts, mine.length);
}
