// 둘째 구역 「날개로 나는 길」(작업자 b/) — x −13 ~ 1. 전시대 셋: sky-glider(글라이더) · sky-wright-tunnel(라이트 형제의 바람 굴) · sky-wright-flyer(1903년의 비행기).
// 작업자는 전시대마다 파일(예: b/glider.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 GLIDER·TUNNEL·FLYER.
// 표에 없는 자리는 shellStation 이 받침·제목 이름표·설명 카드로 채운다.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as glider } from './glider';
import { build as tunnel } from './tunnel';
import { build as flyer } from './flyer';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'sky-glider': glider,
  'sky-wright-tunnel': tunnel,
  'sky-wright-flyer': flyer
};

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('B')) {
    const b = BUILT[s.id];
    if (b) parts.push(b(c, s, tags));
    else shellStation(c, s, tags);
  }
  tags.flush(c.kit.root, 'sky:b:tags');
  return zoneOf(parts, slotsOf('B').length);
}
