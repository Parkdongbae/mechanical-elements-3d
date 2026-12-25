// 에너지 박물관 — 불에서 전기까지의 관. 방 52×24×7.6(붉은 벽돌 기관실), 가운데 [0,0]. 서쪽 벽 가운데 문 = 박물관 로비(이 관이 첫 관),
// 동쪽 벽 가운데 문 = 땅·물·바람·햇빛의 관(아직 닫혀 있으면 박물관 로비). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): A 불과 물과 바람 a/ → B 증기와 화석 연료 b/ → C 움직임이 전기로 c/ + ★ 발전기 마당 gen/ → D 우리나라의 불빛과 다음 d/(퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts, 약속은 README.md.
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
import { FIRE_2, FIRE_COLOR, TagBag, makeCtx, type Part, type StationBuilder } from './common';
import { SMALL } from './kit';
import { buildRoom, matteFaces } from './room';
import { build as what } from './a/what';
import { build as flame } from './a/flame';
import { build as water } from './a/water';
import { build as wind } from './a/wind';
import { build as steam } from './b/steam';
import { build as fossil } from './b/fossil';
import { build as grid } from './c/grid';
import { buildGenYard } from './gen';
import { build as korea } from './d/korea';
import { build as problem } from './d/problem';
import { build as quiz } from './d/quiz';

const BUILT: [StationId, StationBuilder][] = [
  ['fire-what', what],
  ['fire-flame', flame],
  ['fire-water', water],
  ['fire-wind', wind],
  ['fire-steam', steam],
  ['fire-fossil', fossil],
  ['fire-gen', buildGenYard],
  ['fire-grid', grid],
  ['fire-korea', korea],
  ['fire-problem', problem],
  ['fire-quiz', quiz]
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
    id: 'fire',
    name: TEXT.name,
    color: FIRE_COLOR,
    build(kit: HallKit) {
      const nextOpen = isEnergyHallOpen('renew');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: FIRE_COLOR,
        color2: FIRE_2,
        pillarEvery: 0,
        reflect: 0.16,
        tile: 2,
        brightWall: 0xd9b8a4,
        brightFloor: 0xcfc4b4,
        doors: [
          { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: 0, color: FIRE_COLOR },
          nextOpen
            ? { to: 'renew', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x3f9a4c }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: FIRE_COLOR }
        ]
      });
      const c = makeCtx(kit);
      const safe = (f: () => Part, name: string): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[fire] build failed', name, e);
        }
      };
      SMALL.bag = new TagBag(0.055);
      const tags = new TagBag(0.09);
      safe(() => buildRoom(c), 'room');
      for (const [id, f] of BUILT) safe(() => f(c, SLOTS[id], tags), id);
      tags.flush(kit.root, 'fire:tags');
      SMALL.bag.flush(kit.root, 'fire:smallTags');
      c.statics.traverse((o) => o.updateMatrix());
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'fire:panels');
      matteFaces(kit.root, 'fire:panels');
      mergePedestals(kit.root, 'fire:pedestals');
      updaters.push(mergeStationPools(kit.root, 'fire:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·쇠 보 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __firekit?: HallKit }).__firekit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __firekit?: HallKit };
      if (import.meta.env.DEV && w.__firekit === myKit) delete w.__firekit;
    }
  };
}
