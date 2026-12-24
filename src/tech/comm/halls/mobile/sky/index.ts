// 이동 통신·위성관 하늘 위의 중계기 구역(주인): 바다를 건너는 길 · 첫 통신 위성들과 텔스타 · ★ 정지 궤도 높이 맞추기 ·
// 신호가 위성을 오가는 시간 · 우리나라의 위성. 다섯 전시대가 기둥 발명품 「통신 위성」의 여섯 물음(TEXT.satSix)을 나누어 맡는다.
// 한 전시가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 정적 이름표는 TagBag 하나에 모아 한 판으로.

import { type Ctx, type Part, TagBag } from '../common';
import type { Zone } from '../zone';
import { buildWhy } from './why';
import { buildFirst } from './first';
import { buildGeo } from './geo';
import { buildDelay } from './delay';
import { buildKorea } from './korea';

export function buildSky(c: Ctx): Zone {
  const tags = new TagBag(0.075, 'mobile:tagsB');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error(`[이동 통신·위성관] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  safe(buildWhy, 'why');
  safe(buildFirst, 'first');
  safe(buildGeo, 'geo');
  safe(buildDelay, 'delay');
  safe(buildKorea, 'korea');
  tags.flush(c.kit.root);
  return {
    stations: parts.reduce((s, p) => s + p.stations, 0),
    update(dt, t) {
      for (const p of parts) p.update(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
    }
  };
}
