// 둘째 구역 「옷과 책상과 부엌과 방의 발명」(작업자 b/) — x −14 ~ 3. 남쪽 벽 앞 낮은 책장(x −13.2 ~ −11.6)은 주인 소품(room.ts).
// 벽 사진 액자(안전핀 특허 도면 x −10.8 북쪽 벽, 지퍼 특허 도면 x −7.2 남쪽 벽, 따개 특허 도면 x −3.4 북쪽 벽, 탄소 필라멘트 전구 x 0 남쪽 벽)와
// 북쪽 벽 패널 「여섯 물음으로 발명품을 읽어요」(x −8.45 ~ −5.55)도 주인 것이다.
// 작업자는 전시대마다 파일(예: b/zipper.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 SMALL·ZIPPER·CAN·BULB. 안 지은 전시대는 껍데기(받침 + 제목 + 설명 카드).

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { titleBag } from './base';
import { build as small } from './small';
import { build as zipper } from './zipper';
import { build as can } from './can';
import { build as bulb } from './bulb';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'story-small': small,
  'story-zipper': zipper,
  'story-can': can,
  'story-bulb': bulb
};

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.052);
  const parts: Part[] = [];
  for (const s of slotsOf('B')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[story] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'sr:b:tags');
  titleBag.flush(c.kit.root, 'sr:b:titles');
  return zoneOf(parts, slotsOf('B').length);
}
