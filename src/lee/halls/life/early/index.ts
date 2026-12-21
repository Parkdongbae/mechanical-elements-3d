// 생활 산업관 창업 세대 구역(주인, x −22~3): 전시대 6개 + 퀴즈(room.ts).
// life-sanghoe · life-noodle · life-sugar-flow · life-sugar-spin ★ · life-wool-yarn · life-loom ★.
// 줄(작은 공장) 셋: 국수 z −10.3 · 설탕 z −3.2 · 옷감 z 5.4. 움직이지 않는 이름표는 모아 한 장(tagSheet, 그리기 호출 1)으로 만든다.

import { type Ctx, type TagItem, tagSheet } from '../common';
import { buildLoom } from './loom';
import { buildNoodle } from './noodle';
import { buildSanghoe } from './sanghoe';
import { buildSpin } from './spin';
import { buildSugar } from './sugar';
import { buildWalls } from './walls';
import { buildYarn } from './yarn';

type Upd = { update(dt: number, t: number): void };

export function buildEarly(c: Ctx): Upd {
  const list: Upd[] = [];
  const tags: TagItem[] = [];
  const add = (f: () => Upd | void, name: string): void => {
    try {
      const r = f();
      if (r) list.push(r);
    } catch (e) {
      console.error(`[life] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  add(() => buildSanghoe(c, tags), 'sanghoe');
  add(() => buildNoodle(c, tags), 'noodle');
  add(() => buildSugar(c, tags), 'sugar');
  add(() => buildSpin(c, tags), 'spin');
  add(() => buildYarn(c, tags), 'yarn');
  add(() => buildLoom(c, tags), 'loom');
  add(() => buildWalls(c), 'walls');
  if (tags.length) {
    const sheet = tagSheet(tags, 0.07);
    sheet.name = 'life:earlyTags';
    c.kit.root.add(sheet);
  }
  return {
    update(dt, t) {
      for (const u of list) u.update(dt, t);
    }
  };
}
