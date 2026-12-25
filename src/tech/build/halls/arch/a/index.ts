// 첫째 구역 「돌 보 다음의 걸치기」(주인) — x −26 ~ −12. 전시대 셋: 보 다음에 아치가 나왔어요(why.ts) · 보와 아치 견줌(vsbeam.ts) ·
// 줄을 거꾸로 세우면 아치(chain.ts). ★ 아치 쌓기 마당(arch-build, 둘째 구역 북쪽 벽 앞)도 주인이 여기서 함께 짓는다(stack/).
// 자리는 zone.ts 의 SLOTS.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { SLOTS, slotsOf, type StationId, type Zone } from '../zone';
import { build as why } from './why';
import { build as vsbeam } from './vsbeam';
import { build as chain } from './chain';
import { buildStackYard } from '../stack';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'arch-why': why,
  'arch-vs-beam': vsbeam,
  'arch-chain': chain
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
      console.error('[arch] build failed', s.id, e);
    }
  }
  try {
    parts.push(buildStackYard(c, SLOTS['arch-build']));
  } catch (e) {
    console.error('[arch] build failed', 'stack', e);
  }
  tags.flush(c.kit.root, 'arch:a:tags');
  // 전시대 수: 첫째 구역 셋 + ★ 아치 쌓기 마당
  return zoneOf(parts, slotsOf('A').length + 1);
}
