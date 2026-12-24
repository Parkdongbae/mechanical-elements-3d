// 이동 통신·위성관 하늘에서 길 찾기 구역(주인): ★ 위성 거리로 내 자리 찾기.
// 한 전시가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 정적 이름표는 TagBag 하나에 모아 한 판으로.

import { type Ctx, type Part, TagBag } from '../common';
import type { Zone } from '../zone';
import { buildPosition } from './position';

export function buildNav(c: Ctx): Zone {
  const tags = new TagBag(0.075, 'mobile:tagsC');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error(`[이동 통신·위성관] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  safe(buildPosition, 'position');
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
