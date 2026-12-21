// 건설관 주인 구역(서쪽 다음 세대, x −17~−2.4): build-heights · build-core · build-concrete · build-wind + 선 패널 넷(walls.ts).
// 움직이지 않는 이름표는 전시대마다 한 장(tagSheet, 그리기 호출 1)으로 만든다.

import { type Ctx, type TagItem, tagSheet } from '../common';
import { MINE } from '../data';
import type { Disp } from '../ui';
import { buildHeights, HEIGHTS_POS } from './heights';
import { buildCore, CORE_POS } from './core';
import { buildConcrete, CONCRETE_POS } from './concrete';
import { buildWind, WIND_POS } from './wind';
import { buildWalls } from './walls';

type Upd = { update(dt: number, t: number): void };

export function buildWest(c: Ctx): Upd {
  const list: Disp[] = [];
  const V = MINE.common.verbs;
  const place = (
    id: string,
    T: { title: string; desc: string[] },
    pos: [number, number],
    make: (cc: Ctx, tags: TagItem[]) => Disp,
    tagH: number,
    verb: string,
    reach: number,
    bubbleY: number
  ): void => {
    try {
      const tags: TagItem[] = [];
      const d = make(c, tags);
      c.kit.station({ id, title: T.title, pos, object: d.object, pedestal: 'none', collide: 0, spot: false, reach, bubbleY, verb, desc: T.desc.filter(Boolean), experience: d.experience });
      list.push(d);
      if (tags.length) {
        const sheet = tagSheet(tags, tagH);
        sheet.name = `build:${id}:tags`;
        c.kit.root.add(sheet);
      }
    } catch (e) {
      console.error(`[build] ${id} 전시를 짓지 못했어요`, e);
    }
  };
  place('build-heights', MINE.heights, HEIGHTS_POS, buildHeights, 0.14, V.compare, 6.2, 11.2);
  place('build-core', MINE.core, CORE_POS, buildCore, 0.1, V.play, 4.0, 4.1);
  place('build-concrete', MINE.concrete, CONCRETE_POS, buildConcrete, 0.1, V.play, 4.0, 9.2);
  place('build-wind', MINE.wind, WIND_POS, buildWind, 0.09, V.play, 3.8, 2.8);
  try {
    buildWalls(c);
  } catch (e) {
    console.error('[build] 벽 패널을 짓지 못했어요', e);
  }
  return {
    update(dt, t) {
      for (const d of list) d.update(dt, t);
    }
  };
}
