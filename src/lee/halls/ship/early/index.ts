// 조선관 창업 세대 구역(주인, x −27~−19): ship-origin 전시대. 둘레 소품은 room.ts.
// 움직이지 않는 이름표는 모두 모아 한 장(tagSheet, 그리기 호출 1)으로 만든다.

import { type Ctx, type TagItem, tagSheet } from '../common';
import { buildOrigin } from './origin';

type Upd = { update(dt: number, t: number): void };

export function buildEarly(c: Ctx): Upd {
  const list: Upd[] = [];
  const tags: TagItem[] = [];
  const add = (f: () => Upd | void, name: string): void => {
    try {
      const r = f();
      if (r) list.push(r);
    } catch (e) {
      console.error(`[ship] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  add(() => buildOrigin(c, tags), 'origin');
  if (tags.length) {
    const sheet = tagSheet(tags, 0.062);
    sheet.name = 'ship:earlyTags';
    c.kit.root.add(sheet);
  }
  return {
    update(dt, t) {
      for (const u of list) u.update(dt, t);
    }
  };
}
