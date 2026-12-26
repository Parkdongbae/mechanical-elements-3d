// 융합 기술 박물관 — 똑똑해진 공장·건물·농장의 관. 방 52×24×7.6(유리 온실 지붕을 얹은 일터), 가운데 [0,0]. 서쪽 벽 가운데 문 = 합쳐서 새로워지는 기술의 관,
// 동쪽 벽 가운데 문 = 이어 가는 지속가능한 기술의 관(아직 닫혀 있으면 박물관 로비). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): A 공장과 창고 a/ → B 건물 b/ → C 농장 c/ + ★ 온실 house/ → D 사람과 일 d/(퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·pipes.ts·models.ts, 약속은 README.md.
// 전시대 하나가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 움직이지 않는 것은 모두 한 묶음으로 합친다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isFusionHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS, type StationId } from './zone';
import { STATIONS, TEXT } from './data';
import { PHOTO_TAGS, SMART_2, SMART_COLOR, TagBag, makeCtx, type Part, type StationBuilder } from './common';
import { SMALL } from './kit';
import { pipePost } from './pipes';
import { buildRoom, matteFaces } from './room';
import { build as factory } from './a/factory';
import { build as plan } from './a/plan';
import { build as fulfill } from './a/fulfill';
import { build as building } from './b/building';
import { build as energy } from './b/energy';
import { build as farm } from './c/farm';
import { build as model } from './c/model';
import { build as ai } from './c/ai';
import { buildHouseYard } from './house';
import { build as think } from './d/think';
import { build as quiz } from './d/quiz';

const BUILT: [StationId, StationBuilder][] = [
  ['smart-factory', factory],
  ['smart-plan', plan],
  ['smart-fulfill', fulfill],
  ['smart-building', building],
  ['smart-energy', energy],
  ['smart-farm', farm],
  ['smart-house', buildHouseYard],
  ['smart-model', model],
  ['smart-ai', ai],
  ['smart-think', think],
  ['smart-quiz', quiz]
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
    id: 'smart',
    name: TEXT.name,
    color: SMART_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: SMART_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: SMART_COLOR,
        color2: SMART_2,
        pillarEvery: 0,
        reflect: 0.16,
        tile: 2,
        brightWall: 0xeaf2f3,
        brightFloor: 0xd9e2e4,
        doors: [
          isFusionHallOpen('blend') ? { to: 'blend', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0xc8507e } : { ...lobby, wall: 'w' },
          isFusionHallOpen('sustain') ? { to: 'sustain', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x7a9a2e } : { ...lobby, wall: 'e' }
        ]
      });
      const c = makeCtx(kit);
      const safe = (f: () => Part, name: string): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[smart] build failed', name, e);
        }
      };
      SMALL.bag = new TagBag(0.055);
      const tags = new TagBag(0.09);
      safe(() => buildRoom(c), 'room');
      for (const [id, f] of BUILT) safe(() => f(c, SLOTS[id], tags), id);
      // 전시대마다 합쳐진 갈래의 관 기둥(★ 는 온실 마당 왼쪽 앞에)
      for (const T of Object.values(STATIONS)) safe(() => (T.id === 'smart-house' ? pipePost(c, SLOTS[T.id], T.mix.bands, -3.45, -3.3) : pipePost(c, SLOTS[T.id], T.mix.bands, 1.6, -0.95, T.id === 'smart-energy' ? 0.3 : 0), {}), `${T.id} pipe`);
      tags.flush(kit.root, 'smart:tags');
      SMALL.bag.flush(kit.root, 'smart:smallTags');
      PHOTO_TAGS.flush(kit.root, 'smart:photoTags');
      c.statics.traverse((o) => o.updateMatrix());
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'smart:panels');
      matteFaces(kit.root, 'smart:panels');
      mergePedestals(kit.root, 'smart:pedestals');
      updaters.push(mergeStationPools(kit.root, 'smart:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·보 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __smartkit?: HallKit }).__smartkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __smartkit?: HallKit };
      if (import.meta.env.DEV && w.__smartkit === myKit) delete w.__smartkit;
    }
  };
}
