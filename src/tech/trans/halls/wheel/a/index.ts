// 첫째 구역 「끌기에서 굴리기로」(주인) — x −26 ~ −13. 전시대 셋: 끌기와 굴리기 · 가장 오래된 나무 바퀴 · 통바퀴에서 살바퀴로.
// 검증 훅(개발 중): window.__whDrag · __whOldest · __whAxle (state(), fast, 조작 함수).

import { type Ctx, type Part, TagBag, zoneOf } from '../common';
import { SLOTS, type Zone } from '../zone';
import { buildDragRoll } from './dragRoll';
import { buildOldest } from './oldest';
import { buildAxle } from './axle';

export function buildZoneA(c: Ctx): Zone {
  const tags = new TagBag(0.075);
  const parts: Part[] = [];
  const list: [() => Part, string][] = [
    [() => buildDragRoll(c, SLOTS['wheel-drag-roll'], tags), 'drag-roll'],
    [() => buildOldest(c, SLOTS['wheel-oldest'], tags), 'oldest'],
    [() => buildAxle(c, SLOTS['wheel-axle'], tags), 'axle']
  ];
  for (const [f, name] of list) {
    try {
      parts.push(f());
    } catch (e) {
      console.error('[wheel] build failed', name, e);
    }
  }
  tags.flush(c.kit.root, 'wh:a:tags');
  return zoneOf(parts, 3);
}
