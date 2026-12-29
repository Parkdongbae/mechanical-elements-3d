// 재료와 제조 박물관 — 돌과 불의 관(첫 관). 방 56×24×6.6, 가운데 [0,0]. 서쪽 문 = 박물관 로비, 동쪽 문 = 다음 관(장인의 관, 닫혀 있으면 로비).
// 들어서는 자리 SPAWN(동쪽을 봄). 구역·자리는 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·shape.ts·fx.ts, 약속은 README.md.
// 한 전시대가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isManuHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS, X_B, X_C, X_D } from './zone';
import { TEXT } from './data';
import { type Ctx, type Part, makeCtx, flushStill, FIRE_COLOR, FIRE_2, PHOTO_TAGS } from './common';
import { DEV, LBL, TITLES, frameOf } from './kit';
import { buildRoom, matteFaces } from './room';
import { buildStone } from './a/stone';
import { buildPotWhy } from './b/potWhy';
import { buildPotBuild } from './b/potBuild';
import { buildClay } from './b/clay';
import { buildMix } from './c/mix';
import { buildCast } from './c/cast';
import { buildIronWhy } from './d/ironWhy';
import { buildBellows } from './d/bellows';
import { buildSmelt } from './smelt';
import { buildIngot } from './d/ingot';
import { buildForge } from './d/forge';
import { buildCompare } from './d/compare';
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
      if (m.geometry.boundingSphere!.radius < 0.14) small.push(m);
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
  __mfire?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const stations: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'fire',
    name: TEXT.name,
    color: FIRE_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, color: FIRE_COLOR };
      const nextOpen = isManuHallOpen('craft');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: FIRE_COLOR,
        color2: FIRE_2,
        pillarEvery: 0,
        reflect: 0.12,
        tile: 2,
        brightWall: 0xf0e2ce,
        brightFloor: 0xdccbb2,
        doors: [
          { ...lobby, wall: 'w', offset: 0 },
          nextOpen ? { to: 'craft', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x3f9a84 } : { ...lobby, wall: 'e', offset: 0 }
        ]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          stations.push(f());
        } catch (e) {
          console.error('[fire] build failed', name, e);
        }
      };
      const c: Ctx = makeCtx(kit);
      safe('room', () => buildRoom(c, nextOpen));
      const S = SLOTS;
      safe('stone', () => buildStone(frameOf(c, S['fire-stone'])));
      safe('potWhy', () => buildPotWhy(frameOf(c, S['fire-pot-why'])));
      safe('potBuild', () => buildPotBuild(frameOf(c, S['fire-pot-build'])));
      safe('clay', () => buildClay(frameOf(c, S['fire-clay-game'])));
      safe('mix', () => buildMix(frameOf(c, S['fire-bronze-mix'])));
      safe('cast', () => buildCast(frameOf(c, S['fire-bronze-cast'])));
      safe('ironWhy', () => buildIronWhy(frameOf(c, S['fire-iron-why'])));
      safe('bellows', () => buildBellows(frameOf(c, S['fire-bellows'])));
      safe('smelt', () => buildSmelt(c, S['fire-iron-game']));
      safe('ingot', () => buildIngot(frameOf(c, S['fire-ingot'])));
      safe('forge', () => buildForge(frameOf(c, S['fire-forge'])));
      safe('compare', () => buildCompare(frameOf(c, S['fire-compare'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['fire-quiz'])));
      flushStill(c, [-100, X_B, X_C, X_D, 13, 100]);
      LBL.flush(kit.root, 'mfire:labels');
      TITLES.flush(kit.root, 'mfire:titles');
      PHOTO_TAGS.flush(kit.root, 'mfire:photoTags');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'mfire:panels');
      matteFaces(kit.root, 'mfire:panels');
      mergePedestals(kit.root, 'mfire:pedestals');
      updaters.push(mergeStationPools(kit.root, 'mfire:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·보·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS || o.name === 'mfire:yard')));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__mfire = { kit, dev: DEV };
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of stations) p.update?.(dt, t);
    },
    dispose() {
      for (const p of stations) p.dispose?.();
      stations.length = 0;
      updaters.length = 0;
      LBL.clear();
      TITLES.clear();
      PHOTO_TAGS.clear();
      DEV.report = {};
      DEV.fast = 1;
      // 흐름 화살촉(InstancedMesh)의 자리 버퍼는 모양·재질과 따로 버려야 한다
      myKit?.root.traverse((o) => {
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
      const w = window as unknown as DevWindow;
      if (w.__mfire?.kit === myKit) delete w.__mfire;
      myKit = null;
    }
  };
}
