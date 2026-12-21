// 전기·부품관 부품 구역(주인): 창업 세대 전시대 4개 + 지금 구역 남쪽 절반 전시대 3개.
// parts-tv-parts · parts-crt-tube · parts-crt-glass · parts-capacitor(창업 세대, x −22~−4)
// parts-capacitor-stack ★ · parts-camera-actuator · parts-board(지금, x 6~22, z 0~14)
// 움직이지 않는 이름표는 모두 모아 한 장(tagSheet, 그리기 호출 1)으로 만든다.

import * as THREE from 'three';
import { type Ctx, type TagItem, tagLeaders, tagSheet } from '../common';
import { buildTvParts } from './tvParts';
import { buildCrtTube } from './crtTube';
import { buildCrtGlass } from './crtGlass';
import { buildCapacitor } from './capacitor';
import { buildStack } from './stack';
import { buildCamera } from './camera';
import { buildBoard } from './board';

type Upd = { update(dt: number, t: number): void };

export function buildCap(c: Ctx): Upd {
  const list: Upd[] = [];
  const tags: TagItem[] = [];
  const add = (f: () => Upd | void, name: string): void => {
    try {
      const r = f();
      if (r) list.push(r);
    } catch (e) {
      console.error(`[parts] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  add(() => buildTvParts(c, tags), 'tv-parts');
  add(() => buildCrtTube(c, tags), 'crt-tube');
  add(() => buildCrtGlass(c, tags), 'crt-glass');
  add(() => buildCapacitor(c, tags), 'capacitor');
  add(() => buildStack(c, tags), 'capacitor-stack');
  add(() => buildCamera(c, tags), 'camera-actuator');
  add(() => buildBoard(c, tags), 'board');
  if (tags.length) {
    const sheet = tagSheet(tags, 0.072);
    sheet.name = 'parts:capTags';
    c.kit.root.add(sheet);
    // 떠 있는 이름표가 무엇을 가리키는지 끌어낸 선(정적 묶음 — 합쳐진다)
    const leaders = tagLeaders(tags, 0.072, c.P.get('pt:leader', () => new THREE.MeshBasicMaterial({ color: c.bright ? 0x5a636e : 0xc9d3e2 })));
    if (leaders) c.statics.add(leaders);
  }
  return {
    update(dt, t) {
      for (const u of list) u.update(dt, t);
    }
  };
}
