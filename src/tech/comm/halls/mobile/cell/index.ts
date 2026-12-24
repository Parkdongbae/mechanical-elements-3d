// 이동 통신·위성관 셀과 세대 구역(구역 작업자 cell/ 몫): 땅을 칸으로 나누기 · 손에 드는 전화 · 세대 견줌판.
// 약속(주인의 index.ts 가 부른다): export function buildCell(c: Ctx): Zone — 전시대 3개(mobile-cell · mobile-handheld · mobile-generations).
// 자리·반지름은 ../zone.ts 의 SLOTS, 글은 ../data.ts 의 TEXT.cell·handheld·generations(+ 이 폴더의 text.ts 보태는 글).
// 분위기: 도시 옥상 — 콘크리트 판, 쇠 안테나, 해 질 녘 주황빛(A_COLOR·A_LAMP). 이름표는 TagBag 한 판.
import { type Ctx, type Part, TagBag } from '../common';
import type { Zone } from '../zone';
import { buildCellStand } from './cell';
import { buildHandheld } from './handheld';
import { buildGenerations } from './generations';

export function buildCell(c: Ctx): Zone {
  const tags = new TagBag(0.1, 'mobile:celltags');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error('[이동 통신·위성관] 셀과 세대 구역의 전시를 짓지 못했어요', name, e);
    }
  };
  safe(buildCellStand, 'cell');
  safe(buildHandheld, 'handheld');
  safe(buildGenerations, 'generations');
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
