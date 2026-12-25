// 에너지 박물관 — 땅·물·바람·햇빛의 관. 방 52×24×7.6(들판의 유리 온실), 가운데 [0,0]. 서쪽 벽 가운데 문 = 불에서 전기까지의 관,
// 동쪽 벽 가운데 문 = 새 에너지와 저장의 관(아직 닫혀 있으면 박물관 로비). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): A 햇빛 a/ + ★ 태양 전지판 마당 pv/ → B 물과 바람 b/ → C 땅속 열과 생물 c/ → D 우리나라와 낮과 밤 d/(퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·power.ts, 약속은 README.md.
// 전시대 하나가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 움직이지 않는 것은 모두 한 묶음으로 합친다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isEnergyHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS, type StationId } from './zone';
import { TEXT } from './data';
import { PHOTO_TAGS, RENEW_2, RENEW_COLOR, TagBag, makeCtx, type Part, type StationBuilder } from './common';
import { SMALL } from './kit';
import { buildRoom, matteFaces } from './room';
import { build as what } from './a/what';
import { build as thermal } from './a/thermal';
import { buildPvYard } from './pv';
import { build as hydro } from './b/hydro';
import { build as windpower } from './b/wind';
import { build as ocean } from './b/ocean';
import { build as geo } from './c/geo';
import { build as bio } from './c/bio';
import { build as korea } from './d/korea';
import { build as limit } from './d/limit';
import { build as quiz } from './d/quiz';

const BUILT: [StationId, StationBuilder][] = [
  ['renew-what', what],
  ['renew-pv', buildPvYard],
  ['renew-thermal', thermal],
  ['renew-hydro', hydro],
  ['renew-windpower', windpower],
  ['renew-ocean', ocean],
  ['renew-geo', geo],
  ['renew-bio', bio],
  ['renew-korea', korea],
  ['renew-limit', limit],
  ['renew-quiz', quiz]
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
    id: 'renew',
    name: TEXT.name,
    color: RENEW_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: RENEW_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: RENEW_COLOR,
        color2: RENEW_2,
        pillarEvery: 0,
        reflect: 0.16,
        tile: 2,
        brightWall: 0xdfe9da,
        brightFloor: 0xd3dcc6,
        doors: [
          isEnergyHallOpen('fire') ? { to: 'fire', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0xd0642a } : { ...lobby, wall: 'w' },
          isEnergyHallOpen('future') ? { to: 'future', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x3a78c4 } : { ...lobby, wall: 'e' }
        ]
      });
      const c = makeCtx(kit);
      const safe = (f: () => Part, name: string): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[renew] build failed', name, e);
        }
      };
      SMALL.bag = new TagBag(0.055);
      const tags = new TagBag(0.09);
      safe(() => buildRoom(c), 'room');
      for (const [id, f] of BUILT) safe(() => f(c, SLOTS[id], tags), id);
      tags.flush(kit.root, 'renew:tags');
      SMALL.bag.flush(kit.root, 'renew:smallTags');
      PHOTO_TAGS.flush(kit.root, 'renew:photoTags');
      c.statics.traverse((o) => o.updateMatrix());
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'renew:panels');
      matteFaces(kit.root, 'renew:panels');
      mergePedestals(kit.root, 'renew:pedestals');
      updaters.push(mergeStationPools(kit.root, 'renew:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·보 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __renewkit?: HallKit }).__renewkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __renewkit?: HallKit };
      if (import.meta.env.DEV && w.__renewkit === myKit) delete w.__renewkit;
    }
  };
}
