// 전파관 첫째 구역 「보이지 않는 물결」(주인): 보이지 않는 물결(맥스웰·파장과 주파수) · ★ 헤르츠의 불꽃.
// 한 전시가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 정적 이름표는 TagBag 하나에 모아 한 판으로.

import { type Ctx, type Part, TagBag } from '../common';
import type { Zone } from '../zone';
import { buildWave } from './wave';
import { buildHertz } from './hertz';

export function buildA(c: Ctx): Zone {
  const tags = new TagBag(0.075, 'radio:tagsA');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error(`[전파관] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  safe(buildWave, 'wave');
  safe(buildHertz, 'hertz');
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
