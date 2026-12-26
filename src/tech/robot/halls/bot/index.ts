// 기계·로봇 박물관 — 로봇의 관(마지막 관). 방 48×24×6.6(평평한 천장), 가운데 [0,0]. 서쪽 벽에 문 둘: 가운데 = 앞 관(되먹임과 제어의 관, 닫혀 있으면 로비), 북쪽 = 박물관 로비.
// 동쪽 벽 가운데도 박물관 로비로 나간다. 들어서는 자리 SPAWN(동쪽을 봄). 구역·자리는 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·mech.ts·arm.ts, 약속은 README.md.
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
import { type Ctx, type Part, makeCtx, BOT_COLOR, BOT_2, PHOTO_TAGS } from './common';
import { DEV, LBL, TITLES, frameOf } from './kit';
import { buildRoom, matteFaces } from './room';
import { buildWord } from './a/word';
import { buildBody } from './a/body';
import { buildFactory } from './b/factory';
import { buildArmLab } from './lab';
import { buildAgv } from './b/agv';
import { buildService } from './c/service';
import { buildSpace } from './c/space';
import { buildMedical } from './c/medical';
import { buildHubo } from './d/hubo';
import { buildTogether } from './d/together';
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
  __bot?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'bot',
    name: TEXT.name,
    color: BOT_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, color: BOT_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: BOT_COLOR,
        color2: BOT_2,
        pillarEvery: 0,
        reflect: 0.2,
        tile: 2,
        brightWall: 0xf0eae1,
        brightFloor: 0xe2dbd0,
        doors: [
          { ...lobby, wall: 'w', offset: DOOR_LOBBY_Z },
          isRobotHallOpen('ctrl') ? { to: 'ctrl', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x3f6fd0 } : { ...lobby, wall: 'w', offset: 0 },
          { ...lobby, wall: 'e', offset: 0 }
        ]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[bot] build failed', name, e);
        }
      };
      const c: Ctx = makeCtx(kit);
      safe('room', () => buildRoom(c));
      const S = SLOTS;
      safe('word', () => buildWord(frameOf(c, S['bot-word'])));
      safe('body', () => buildBody(frameOf(c, S['bot-parts'])));
      safe('factory', () => buildFactory(frameOf(c, S['bot-arm'])));
      safe('lab', () => buildArmLab(c, S['bot-arm-lab']));
      safe('agv', () => buildAgv(frameOf(c, S['bot-agv'])));
      safe('service', () => buildService(frameOf(c, S['bot-service'])));
      safe('space', () => buildSpace(frameOf(c, S['bot-space'])));
      safe('medical', () => buildMedical(frameOf(c, S['bot-medical'])));
      safe('hubo', () => buildHubo(frameOf(c, S['bot-hubo'])));
      safe('together', () => buildTogether(frameOf(c, S['bot-together'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['bot-quiz'])));
      LBL.flush(kit.root, 'bot:labels');
      TITLES.flush(kit.root, 'bot:titles');
      PHOTO_TAGS.flush(kit.root, 'bot:photoTags');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'bot:panels');
      matteFaces(kit.root, 'bot:panels');
      mergePedestals(kit.root, 'bot:pedestals');
      updaters.push(mergeStationPools(kit.root, 'bot:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS || o.name === 'bot:yard')));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__bot = { kit, dev: DEV };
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
      if (w.__bot?.kit === myKit) delete w.__bot;
    }
  };
}
