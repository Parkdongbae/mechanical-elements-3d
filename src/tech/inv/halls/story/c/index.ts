// 셋째 구역 「쓸모가 늦게 열린 발명」(작업자 c/ + 주인 ★ 이야기 길) — x 3 ~ 19.
// ★ story-note 「실패에서 발명으로: 붙였다 떼는 쪽지」 이야기 길 모형(북쪽, x 9.8 ~ 16.6, z −9.0 ~ −5.4, 앞 z −5.4 ~ −3.0 은 보는 자리)은
// 주인 것(../note/) — 작업자는 고치지 않는다. 남쪽 벽 패널 「쓸 곳을 찾아 바뀐 발명」(x 13.55 ~ 16.45)·찍찍이 사진 액자(x 9.0 남쪽 벽)·
// 남쪽 벽 앞 낮은 책장(x 17.1 ~ 18.9)·북쪽 벽 앞 책 더미([4.4, −10.6])도 주인 것이다.
// 작업자는 전시대마다 파일(예: c/straw.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 STRAW·VELCRO. 안 지은 전시대는 껍데기.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { SLOTS, slotsOf, type StationId, type Zone } from '../zone';
import { buildNote } from '../note';
import { build as buildStraw } from './straw';
import { build as buildVelcro } from './velcro';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'story-straw': buildStraw,
  'story-velcro': buildVelcro
};

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('C')) {
    if (s.id === 'story-note') continue;
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[story] build failed', s.id, e);
    }
  }
  try {
    parts.push(buildNote(c, SLOTS['story-note']));
  } catch (e) {
    console.error('[story] build failed', 'note', e);
  }
  tags.flush(c.kit.root, 'sr:c:tags');
  return zoneOf(parts, slotsOf('C').length);
}
