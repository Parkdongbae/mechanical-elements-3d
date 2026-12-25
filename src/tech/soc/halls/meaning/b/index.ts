// 둘째 구역 「과학과 기술」 — x −4 ~ 6. 작업자 몫은 한 기술이 바뀌어 온 길: 카메라(camera). ★ 과학일까 기술일까 가려내기(meaning-sort)는
// 주인이 sort/ 에서 짓는다(index.ts 가 따로 부른다 — 이 구역은 그 자리를 건너뛴다). 다 지은 전시대는 BUILT 표에 한 줄씩 넣는다.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as camera } from './camera';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'meaning-camera': camera
};

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  const list = slotsOf('B').filter((s) => s.id !== 'meaning-sort');
  for (const s of list) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[meaning] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'mn:b:tags');
  return zoneOf(parts, list.length);
}
