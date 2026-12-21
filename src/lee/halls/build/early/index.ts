// 건설관 창업 세대 구역(주인, x −24~−17): 전시대 1개 + 방 꾸밈(room.ts).
// build-origin. 움직이지 않는 이름표는 모아 한 장(tagSheet, 그리기 호출 1)으로 만든다.

import { type Ctx, type TagItem, tagSheet } from '../common';
import { MINE } from '../data';
import { buildOrigin, ORIGIN_POS } from './origin';
import type { Disp } from '../ui';

type Upd = { update(dt: number, t: number): void };

export function buildEarly(c: Ctx): Upd {
  const list: Disp[] = [];
  const tags: TagItem[] = [];
  try {
    const d = buildOrigin(c, tags);
    const T = MINE.origin;
    c.kit.station({ id: 'build-origin', title: T.title, pos: ORIGIN_POS, object: d.object, pedestal: 'none', collide: 0, spot: false, reach: 3.6, bubbleY: 2.5, verb: MINE.common.verbs.look, desc: T.desc.filter(Boolean), experience: d.experience });
    list.push(d);
  } catch (e) {
    console.error('[build] origin 전시를 짓지 못했어요', e);
  }
  if (tags.length) {
    const sheet = tagSheet(tags, 0.07);
    sheet.name = 'build:earlyTags';
    c.kit.root.add(sheet);
  }
  return {
    update(dt, t) {
      for (const d of list) d.update(dt, t);
    },
  };
}
