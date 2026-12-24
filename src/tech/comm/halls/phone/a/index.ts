// 전화관 구역 A(주인): 실 전화 · 왜 전화가 필요했나 · 전화기 속을 열어 보면 · 노트에 남은 첫 통화 · 탄소 송화기.
// 한 전시가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 정적 이름표는 TagBag 하나에 모아 한 판으로.

import { type Ctx, TagBag } from '../common';
import type { Zone } from '../zone';
import { buildString } from './string';
import { buildWhy } from './why';
import { buildBuild } from './build';
import { buildFirst } from './first';
import { buildCarbon } from './carbon';

export interface Part {
  stations: number;
  update(dt: number, t: number): void;
  dispose?(): void;
}

export function buildA(c: Ctx): Zone {
  const tags = new TagBag(0.075, 'phone:tagsA');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error(`[전화관] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  safe(buildString, 'string');
  safe(buildWhy, 'why');
  safe(buildBuild, 'build');
  safe(buildFirst, 'first');
  safe(buildCarbon, 'carbon');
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
