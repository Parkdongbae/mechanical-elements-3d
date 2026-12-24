// 전파관 둘째 구역 「선 없이 보내는 글」(주인, 기둥 무선 전신): 왜·누가 · 불꽃 송신기와 코히러 · 바다를 건너다 · 에스오에스 보내기.
// 한 전시가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 정적 이름표는 TagBag 하나에 모아 한 판으로.

import { type Ctx, type Part, TagBag } from '../common';
import type { Zone } from '../zone';
import { buildWhy } from './why';
import { buildBuild } from './build';
import { buildFirst } from './first';
import { buildSos } from './sos';

export function buildB(c: Ctx): Zone {
  const tags = new TagBag(0.075, 'radio:tagsB');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error(`[전파관] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  safe(buildWhy, 'wt-why');
  safe(buildBuild, 'wt-build');
  safe(buildFirst, 'wt-first');
  safe(buildSos, 'sos');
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
