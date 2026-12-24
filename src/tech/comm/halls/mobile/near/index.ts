// 이동 통신·위성관 가까운 무선과 앞으로 구역(구역 작업자 near/ 몫): 닿는 거리 줄자 · 생각 카드 · 퀴즈.
// 약속(주인의 index.ts 가 부른다): export function buildNear(c: Ctx): Zone — 전시대 3개(mobile-near · mobile-now · mobile-quiz).
// 자리·반지름은 ../zone.ts 의 SLOTS, 글은 ../data.ts 의 TEXT.near·now·quiz(+ 이 폴더의 text.ts 보태는 글).
// 분위기: 밝은 지금의 거실·교실 — 밝은 나무 책상, 따뜻한 빛(D_COLOR·D_LAMP). 이름표는 TagBag 한 판.
import { type Ctx, type Part, TagBag } from '../common';
import type { Zone } from '../zone';
import { buildNearRuler } from './near';
import { buildNow } from './now';
import { buildQuiz } from './quiz';

export function buildNear(c: Ctx): Zone {
  const tags = new TagBag(0.1, 'mobile:neartags');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error('[이동 통신·위성관] 가까운 무선과 앞으로 구역의 전시를 짓지 못했어요', name, e);
    }
  };
  safe(buildNearRuler, 'near');
  safe(buildNow, 'now');
  safe(buildQuiz, 'quiz');
  tags.flush(c.kit.root);
  return {
    stations: parts.reduce((n, p) => n + p.stations, 0),
    update(dt, t) {
      for (const p of parts) p.update(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
    }
  };
}
