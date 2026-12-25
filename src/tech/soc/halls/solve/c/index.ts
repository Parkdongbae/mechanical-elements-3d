// 셋째 구역 「그리고 만들고 돌아봐요」(작업자 + 주인 ★) — x 2 ~ 19. 전시대: 그려서 나타내요(draw) · 만들고 시험해요(make) · 돌아보고 평가해요(judge)
// + ★ 종이 다리 시험실(solve-bridge, 주인 bridge/ — 이 구역 index 는 그 자리를 건너뛰고 buildLab 을 부른다. 이 줄은 지우지 않는다).
// 검증 훅: 체험 중에는 window.__svC(state()·전시대별 함수), 시험실은 window.__solveBridge.

import { type Part, type StationBuilder, type Ctx, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, SLOTS, type StationId, type Zone } from '../zone';
import { buildLab } from '../bridge';
import { build as buildDraw } from './draw';
import { build as buildMake } from './make';
import { build as buildJudge } from './judge';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'solve-draw': buildDraw,
  'solve-make': buildMake,
  'solve-judge': buildJudge
};

export function buildZoneC(c: Ctx): Zone {
  const tags = new TagBag(0.1);
  const parts: Part[] = [];
  for (const s of slotsOf('C')) {
    if (s.id === 'solve-bridge') continue;
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[solve] build failed', s.id, e);
    }
  }
  try {
    parts.push(buildLab(c, SLOTS['solve-bridge'], tags));
  } catch (e) {
    console.error('[solve] build failed', 'solve-bridge', e);
  }
  tags.flush(c.kit.root, 'sv:c:tags');
  return zoneOf(parts, slotsOf('C').length);
}
