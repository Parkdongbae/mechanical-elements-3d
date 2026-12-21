// 화면·가전관 창업 세대 구역(주인, x −23~−3): 전시대 5개 + 퀴즈(room.ts).
// screen-bw-tv · screen-scan ★ · screen-color-dots · screen-fridge · screen-washer.
// 움직이지 않는 이름표는 모두 모아 한 장(tagSheet, 그리기 호출 1)으로 만든다.

import { type Ctx, type TagItem, tagSheet } from '../common';
import { buildBwTv } from './bwTv';
import { buildScan } from './scan';
import { buildColorDots } from './colorDots';
import { buildFridge } from './fridge';
import { buildWasher } from './washer';

type Upd = { update(dt: number, t: number): void };

export function buildEarly(c: Ctx): Upd {
  const list: Upd[] = [];
  const tags: TagItem[] = [];
  const add = (f: () => Upd | void, name: string): void => {
    try {
      const r = f();
      if (r) list.push(r);
    } catch (e) {
      console.error(`[screen] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  add(() => buildBwTv(c, tags), 'bw-tv');
  add(() => buildScan(c, tags), 'scan');
  add(() => buildColorDots(c, tags), 'color-dots');
  add(() => buildFridge(c, tags), 'fridge');
  add(() => buildWasher(c, tags), 'washer');
  if (tags.length) {
    const sheet = tagSheet(tags, 0.062);
    sheet.name = 'screen:earlyTags';
    c.kit.root.add(sheet);
  }
  return {
    update(dt, t) {
      for (const u of list) u.update(dt, t);
    }
  };
}
