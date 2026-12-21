// 휴대전화관 다음 세대 구역(주인, x −25~3): 전시대 8개 — 첫 휴대전화, 산이 많은 땅에서 잘 터지게, 불량품을 태운 날,
// 신호 나누어 쓰기, 화면이 컬러가 되려면, 손가락을 아는 화면, 펜으로 쓰는 전화기, 접으면 작아지는 화면(퀴즈는 room.ts).
// 북쪽 줄(z ≈ −8.2) 서→동: first · anycall · quality · share / 남쪽 줄(z ≈ 2.6): color · touch · pen · fold-first.
// 움직이지 않는 이름표는 모두 모아 한 장(tagSheet, 그리기 호출 1)으로 만든다.

import { type Ctx, type TagItem, tagSheet } from '../common';
import { buildFirst } from './first';
import { buildAnycall } from './anycall';
import { buildQuality } from './quality';
import { buildShare } from './share';
import { buildColor } from './color';
import { buildTouch } from './touch';
import { buildPen } from './pen';
import { buildFoldFirst } from './foldFirst';

type Upd = { update(dt: number, t: number): void };

export function buildEarly(c: Ctx): Upd {
  const list: Upd[] = [];
  const tags: TagItem[] = [];
  const add = (f: () => Upd | void, name: string): void => {
    try {
      const r = f();
      if (r) list.push(r);
    } catch (e) {
      console.error(`[phone] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  add(() => buildFirst(c, tags), 'first');
  add(() => buildAnycall(c, tags), 'anycall');
  add(() => buildQuality(c, tags), 'quality');
  add(() => buildShare(c, tags), 'share');
  add(() => buildColor(c, tags), 'color');
  add(() => buildTouch(c, tags), 'touch');
  add(() => buildPen(c, tags), 'pen');
  add(() => buildFoldFirst(c, tags), 'fold-first');
  if (tags.length) {
    const sheet = tagSheet(tags, 0.05);
    sheet.name = 'phone:earlyTags';
    c.kit.root.add(sheet);
  }
  return {
    update(dt, t) {
      for (const u of list) u.update(dt, t);
    }
  };
}
