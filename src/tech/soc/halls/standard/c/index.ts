// 셋째 구역 「그 마을에 맞는 기술」 — x 3 ~ 19. 전시대 넷: standard-appro(조건 다섯 칸 바퀴) · standard-cool(단면 모형 둘) ·
// standard-carry(작은 모형 셋) · ★ standard-village(마을 모형 탁자 — 주인 village/).
// 구역 index 의 꼴은 바꾸지 않는다(README). ★ 자리는 건너뛰고 buildVillage 를 부른다(이 줄은 지우지 않는다).

import { type Part, type StationBuilder, type Ctx, TagBag, shellStation, zoneOf } from '../common';
import { SLOTS, slotsOf, type StationId, type Zone } from '../zone';
import { build as appro } from './appro';
import { build as cool } from './cool';
import { build as carry } from './carry';
import { buildVillage } from '../village';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'standard-appro': appro,
  'standard-cool': cool,
  'standard-carry': carry
};

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('C')) {
    if (s.id === 'standard-village') continue;
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[standard] build failed', s.id, e);
    }
  }
  try {
    parts.push(buildVillage(c, SLOTS['standard-village'], tags));
  } catch (e) {
    console.error('[standard] build failed standard-village', e);
  }
  tags.flush(c.kit.root, 'sc:c:tags');
  return zoneOf(parts, slotsOf('C').length);
}
