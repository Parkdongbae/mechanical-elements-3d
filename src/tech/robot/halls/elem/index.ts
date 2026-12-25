// 기계·로봇 박물관 — 힘을 옮기는 기계요소의 관. 방 50×24×7.4(나무 들보 천장), 가운데 [0,0]. 로비 문은 서쪽 벽 가운데, 다음 관(스스로 움직이는 장치의 관) 문은 동쪽 벽 가운데
// (그 관이 아직 닫혀 있으면 박물관 로비로 간다). 들어서는 자리 SPAWN(동쪽을 봄). 구역·자리는 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·mech.ts, 약속은 README.md.
// 한 전시대가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isRobotHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS } from './zone';
import { TEXT } from './data';
import { type Ctx, type Part, makeCtx, ELEM_COLOR, ELEM_2 } from './common';
import { DEV, LBL, TITLES, frameOf } from './kit';
import { buildRoom, matteFaces } from './room';
import { buildMachine } from './a/machine';
import { buildLever } from './a/lever';
import { buildPulley } from './a/pulley';
import { buildScrew } from './b/screw';
import { buildShaft } from './b/shaft';
import { buildSpring } from './b/spring';
import { buildAntik } from './c/antik';
import { buildGearYard } from './gear';
import { buildBelts } from './d/belts';
import { buildChoose } from './d/choose';
import { buildQuiz } from './d/quiz';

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

interface DevWindow {
  __elem?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'elem',
    name: TEXT.name,
    color: ELEM_COLOR,
    build(kit: HallKit) {
      const nextOpen = isRobotHallOpen('auto');
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: ELEM_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: ELEM_COLOR,
        color2: ELEM_2,
        pillarEvery: 0,
        reflect: 0.16,
        tile: 2,
        brightWall: 0xf0e8d8,
        brightFloor: 0xd9c4a0,
        doors: [{ ...lobby, wall: 'w' }, nextOpen ? { to: 'auto', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x1f9a8a } : { ...lobby, wall: 'e' }]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[elem] build failed', name, e);
        }
      };
      const c: Ctx = makeCtx(kit, 'elem:statics');
      safe('room', () => buildRoom(c));
      const S = SLOTS;
      safe('machine', () => buildMachine(frameOf(c, S['elem-machine'])));
      safe('lever', () => buildLever(frameOf(c, S['elem-lever'])));
      safe('pulley', () => buildPulley(frameOf(c, S['elem-pulley'])));
      safe('screw', () => buildScrew(frameOf(c, S['elem-screw'])));
      safe('shaft', () => buildShaft(frameOf(c, S['elem-shaft'])));
      safe('spring', () => buildSpring(frameOf(c, S['elem-spring'])));
      safe('antikythera', () => buildAntik(frameOf(c, S['elem-antikythera'])));
      safe('gear', () => buildGearYard(c, S['elem-gear']));
      safe('belt', () => buildBelts(frameOf(c, S['elem-belt-chain'])));
      safe('choose', () => buildChoose(frameOf(c, S['elem-choose'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['elem-quiz'])));
      LBL.flush(kit.root, 'elem:labels');
      TITLES.flush(kit.root, 'elem:titles');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'elem:panels');
      matteFaces(kit.root, 'elem:panels');
      mergePedestals(kit.root, 'elem:pedestals');
      updaters.push(mergeStationPools(kit.root, 'elem:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·들보 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__elem = { kit, dev: DEV };
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      DEV.report = {};
      DEV.fast = 1;
      const w = window as unknown as DevWindow;
      if (w.__elem?.kit === myKit) delete w.__elem;
    }
  };
}
