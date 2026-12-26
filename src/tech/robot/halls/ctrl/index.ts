// 기계·로봇 박물관 — 되먹임과 제어의 관. 방 48×24×7.2(톱날 지붕), 가운데 [0,0]. 서쪽 벽에 문 둘: 가운데 = 앞 관(스스로 움직이는 장치의 관, 닫혀 있으면 로비), 북쪽 = 박물관 로비.
// 동쪽 벽 가운데 = 다음 관(로봇의 관, 닫혀 있으면 로비). 들어서는 자리 SPAWN(동쪽을 봄). 구역·자리는 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·mech.ts, 약속은 README.md.
// 한 전시대가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isRobotHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS, DOOR_LOBBY_Z } from './zone';
import { TEXT } from './data';
import { type Ctx, type Part, makeCtx, CTRL_COLOR, CTRL_2, PHOTO_TAGS } from './common';
import { DEV, LBL, TITLES, frameOf } from './kit';
import { buildRoom, matteFaces } from './room';
import { buildIntro } from './a/intro';
import { buildGovernor } from './a/governor';
import { buildMaxwell } from './a/maxwell';
import { buildMotor } from './b/motor';
import { buildSensor } from './b/sensor';
import { buildSequence } from './c/sequence';
import { buildLine } from './lab';
import { buildFlow } from './d/flow';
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

/**
 * 멀리서는 작은 부품(손바닥보다 작은 것)을 그리지 않는다. 13m 밖에서는 화면에서 몇 점밖에 되지 않는다.
 * visible 은 전시대가 스스로 쓰므로 건드리지 않고 layers 로만 끈다.
 */
function smallPartsFar(kit: HallKit, groups: THREE.Object3D[]): () => void {
  const list = groups.map((g) => {
    const small: THREE.Object3D[] = [];
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh) return;
      m.geometry.computeBoundingSphere();
      if (m.geometry.boundingSphere!.radius < 0.12) small.push(m);
    });
    return { at: g.getWorldPosition(new THREE.Vector3()), small, near: true };
  });
  return () => {
    for (const e of list) {
      const near = kit.camera.position.distanceTo(e.at) < 13;
      if (near === e.near) continue;
      e.near = near;
      for (const o of e.small) o.layers.mask = near ? 1 : 0;
    }
  };
}

interface DevWindow {
  __ctrl?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'ctrl',
    name: TEXT.name,
    color: CTRL_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, color: CTRL_COLOR };
      const prevOpen = isRobotHallOpen('auto');
      const nextOpen = isRobotHallOpen('bot');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: CTRL_COLOR,
        color2: CTRL_2,
        pillarEvery: 0,
        reflect: 0.2,
        tile: 2,
        brightWall: 0xe6ebf1,
        brightFloor: 0xd9dfe6,
        doors: [
          { ...lobby, wall: 'w', offset: DOOR_LOBBY_Z },
          prevOpen ? { to: 'auto', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x1f9a8a } : { ...lobby, wall: 'w', offset: 0 },
          nextOpen ? { to: 'bot', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0xe0702a } : { ...lobby, wall: 'e', offset: 0 }
        ]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[ctrl] build failed', name, e);
        }
      };
      const c: Ctx = makeCtx(kit, 'ctrl:statics');
      safe('room', () => buildRoom(c));
      const S = SLOTS;
      safe('intro', () => buildIntro(frameOf(c, S['ctrl-intro'])));
      safe('governor', () => buildGovernor(frameOf(c, S['ctrl-governor'])));
      safe('maxwell', () => buildMaxwell(frameOf(c, S['ctrl-maxwell'])));
      safe('motor', () => buildMotor(frameOf(c, S['ctrl-motor'])));
      safe('sensor', () => buildSensor(frameOf(c, S['ctrl-sensor'])));
      safe('sequence', () => buildSequence(frameOf(c, S['ctrl-sequence'])));
      safe('line', () => buildLine(c, S['ctrl-line']));
      safe('flow', () => buildFlow(frameOf(c, S['ctrl-flow'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['ctrl-quiz'])));
      LBL.flush(kit.root, 'ctrl:labels');
      TITLES.flush(kit.root, 'ctrl:titles');
      PHOTO_TAGS.flush(kit.root, 'ctrl:photoTags');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'ctrl:panels');
      matteFaces(kit.root, 'ctrl:panels');
      mergePedestals(kit.root, 'ctrl:pedestals');
      updaters.push(mergeStationPools(kit.root, 'ctrl:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS || o.name === 'ctrl:yard')));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__ctrl = { kit, dev: DEV };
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
      if (w.__ctrl?.kit === myKit) delete w.__ctrl;
    }
  };
}
