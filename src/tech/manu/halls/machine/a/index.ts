// 첫째 구역 「실을 여러 가닥 자아요」(주인) — x −26 ~ −8. 전시대 넷: 물레는 한 번에 한 가닥(spinWhy) · 제니 방적기(jenny) ·
// 롤러로 늘이는 수력 방적기(waterframe — 천장 긴 축의 벨트가 이 모형 풀리로 내려온다) · 크럼퍼드 공장과 뮬(cromford). 자리는 zone.ts 의 SLOTS.
// 공통 틀은 a/base.ts. 검증 훅: 체험 중에는 window.__mcA(state()·fast·전시대별 함수).

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as spinWhy } from './spinWhy';
import { build as jenny } from './jenny';
import { build as waterframe } from './waterframe';
import { build as cromford } from './cromford';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'machine-spin-why': spinWhy,
  'machine-jenny': jenny,
  'machine-waterframe': waterframe,
  'machine-cromford': cromford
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
      console.error('[machine] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'mc:a:tags');
  return zoneOf(parts, slotsOf('A').length);
}
