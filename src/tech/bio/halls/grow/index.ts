// 생명기술 박물관 — 기르고 발효하는 관. 방 44×22×7.2(밭과 장독대 마당을 덮은 온실), 가운데 [0,0]. 서쪽 벽 가운데 문 = 박물관 로비,
// 동쪽 벽 가운데 문 = 작은 생명과 감염병의 관(아직 닫혀 있으면 박물관 로비). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): A 옛날부터 이어 온 일 a/ → B 작은 생물과 유전의 규칙 b/ + ★ 완두 마당 pea/ → C 씨앗과 유전자 c/ → D 환경과 에너지 d/(퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts, 식물·그릇 꼴은 plants.ts, 약속은 README.md.
// 전시대 하나가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 움직이지 않는 것은 모두 한 묶음으로 합친다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isBioHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS, type StationId } from './zone';
import { TEXT } from './data';
import { PHOTO_TAGS, GROW_2, GROW_COLOR, TagBag, makeCtx, type Part, type StationBuilder } from './common';
import { PAINTED, SMALL, flushPaint } from './kit';
import { buildRoom, matteFaces } from './room';
import { build as farm } from './a/farm';
import { build as kimchi } from './a/kimchi';
import { build as pasteur } from './b/pasteur';
import { buildPeaYard } from './pea';
import { build as woo } from './c/woo';
import { build as gmo } from './c/gmo';
import { build as eco } from './d/eco';
import { build as quiz } from './d/quiz';

const BUILT: [StationId, StationBuilder][] = [
  ['grow-farm', farm],
  ['grow-kimchi', kimchi],
  ['grow-pasteur', pasteur],
  ['grow-pea', buildPeaYard],
  ['grow-woo', woo],
  ['grow-gmo', gmo],
  ['grow-eco', eco],
  ['grow-quiz', quiz]
];

/** 그리기 호출 줄이기: 판(글자·그림처럼 평평한 것)은 양면 반투명이라도 한 번에 그리게 한다(겉모습은 같다) */
function singlePassFlat(root: THREE.Object3D): void {
  const flat = new Set(['PlaneGeometry', 'ShapeGeometry', 'BufferGeometry', 'CircleGeometry', 'RingGeometry']);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !flat.has(m.geometry.type)) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (mat.transparent && mat.side === THREE.DoubleSide) mat.forceSinglePass = true;
    }
  });
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'grow',
    name: TEXT.name,
    color: GROW_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: GROW_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: GROW_COLOR,
        color2: GROW_2,
        pillarEvery: 0,
        reflect: 0.12,
        tile: 2,
        brightWall: 0xe9dcc2,
        brightFloor: 0xd8c6a4,
        doors: [
          { ...lobby, wall: 'w' },
          isBioHallOpen('germ') ? { to: 'germ', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x2a9a86 } : { ...lobby, wall: 'e' }
        ]
      });
      const c = makeCtx(kit);
      const safe = (f: () => Part, name: string): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[grow] build failed', name, e);
        }
      };
      SMALL.bag = new TagBag(0.055);
      PAINTED.list = [];
      const tags = new TagBag(0.09);
      safe(() => buildRoom(c), 'room');
      for (const [id, f] of BUILT) safe(() => f(c, SLOTS[id], tags), id);
      tags.flush(kit.root, 'grow:tags');
      SMALL.bag.flush(kit.root, 'grow:smallTags');
      PHOTO_TAGS.flush(kit.root, 'grow:photoTags');
      flushPaint(c);
      c.statics.traverse((o) => o.updateMatrix());
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'grow:panels');
      matteFaces(kit.root, 'grow:panels');
      mergePedestals(kit.root, 'grow:pedestals');
      updaters.push(mergeStationPools(kit.root, 'grow:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·보 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __growkit?: HallKit }).__growkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __growkit?: HallKit };
      if (import.meta.env.DEV && w.__growkit === myKit) delete w.__growkit;
    }
  };
}
