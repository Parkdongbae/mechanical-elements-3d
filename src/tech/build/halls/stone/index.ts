// 건설 박물관 — 흙과 돌의 관(첫 관). 방 56×24×7(평평한 천장), 가운데 [0,0]. 서쪽 벽 가운데 = 박물관 로비 문, 동쪽 벽 가운데 = 아치와 돔의 관 문.
// 들어서는 자리 SPAWN(동쪽을 봄). 구역·자리는 zone.ts, 글은 data.ts·labs.ts, 힘의 셈은 force.ts, 공통 도우미는 common.ts·kit.ts·mech.ts, 약속은 README.md.
// 한 전시대가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isBuildHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS } from './zone';
import { TEXT } from './data';
import { type Ctx, type Part, makeCtx, STONE_COLOR, STONE_2, PHOTO_TAGS } from './common';
import { DEV, LBL, TITLES, frameOf } from './kit';
import { join } from './mech';
import { buildRoom, matteFaces } from './room';
import { buildHouse } from './a/house';
import { buildHut } from './a/build';
import { buildBrick } from './a/brick';
import { buildDolmen } from './b/megalith';
import { buildQuarry } from './b/quarry';
import { buildPyramid } from './b/pyramid';
import { buildMoveYard } from './move';
import { buildBeam } from './c/beam';
import { buildHenge } from './c/henge';
import { buildWall } from './c/wall';
import { buildFort } from './d/fortress';
import { buildLevel } from './d/level';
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
 * 멀리서는 작은 부품(손바닥만 한 것)과 모형 이름표·힘 화살표·구슬을 그리지 않는다. 11m 밖에서는 화면에서 몇 점밖에 되지 않는다.
 * visible 은 전시대가 스스로 쓰므로 건드리지 않고 layers 로만 끈다.
 */
function smallPartsFar(kit: HallKit, groups: THREE.Object3D[]): () => void {
  const list = groups.map((g) => {
    const small: THREE.Object3D[] = [];
    g.traverse((o) => {
      const m = o as THREE.InstancedMesh;
      if (!m.isMesh) return;
      // 덩어리 무리(돌·기둥)는 멀리서도 보인다. 화살표·구슬 무리(renderOrder 2)는 끈다
      if (m.isInstancedMesh) {
        if (m.renderOrder === 2) small.push(m);
        return;
      }
      m.geometry.computeBoundingSphere();
      if (m.geometry.boundingSphere!.radius < 0.2 || m.renderOrder === 3) small.push(m);
    });
    return { at: g.getWorldPosition(new THREE.Vector3()), small, near: true };
  });
  return () => {
    for (const e of list) {
      const near = kit.camera.position.distanceTo(e.at) < 11;
      if (near === e.near) continue;
      e.near = near;
      for (const o of e.small) o.layers.mask = near ? 1 : 0;
    }
  };
}

interface DevWindow {
  __stone?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'stone',
    name: TEXT.name,
    color: STONE_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: STONE_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: STONE_COLOR,
        color2: STONE_2,
        pillarEvery: 0,
        reflect: 0.2,
        tile: 2,
        brightWall: 0xefe7da,
        brightFloor: 0xdcd3c4,
        doors: [
          { ...lobby, wall: 'w' },
          isBuildHallOpen('arch') ? { to: 'arch', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0xd08a3a } : { ...lobby, wall: 'e' }
        ]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[stone] build failed', name, e);
        }
      };
      const c: Ctx = makeCtx(kit);
      safe('room', () => buildRoom(c));
      const S = SLOTS;
      safe('house', () => buildHouse(frameOf(c, S['stone-pit-house'])));
      safe('hut', () => buildHut(frameOf(c, S['stone-pit-build'])));
      safe('brick', () => buildBrick(frameOf(c, S['stone-brick'])));
      safe('dolmen', () => buildDolmen(frameOf(c, S['stone-megalith'])));
      safe('quarry', () => buildQuarry(frameOf(c, S['stone-quarry'])));
      safe('move', () => buildMoveYard(c, S['stone-move']));
      safe('pyramid', () => buildPyramid(frameOf(c, S['stone-pyramid'])));
      safe('beam', () => buildBeam(frameOf(c, S['stone-beam'])));
      safe('henge', () => buildHenge(frameOf(c, S['stone-henge'])));
      safe('wall', () => buildWall(frameOf(c, S['stone-wall'])));
      safe('fort', () => buildFort(frameOf(c, S['stone-fortress'])));
      safe('level', () => buildLevel(frameOf(c, S['stone-level'])));
      safe('compare', () => buildCompare(frameOf(c, S['stone-compare'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['stone-quiz'])));
      const models = new THREE.Mesh(join(c.painted), c.M.vc);
      models.name = 'st:models';
      models.receiveShadow = true;
      kit.root.add(models);
      c.painted.length = 0;
      LBL.flush(kit.root, 'st:labels');
      TITLES.flush(kit.root, 'st:titles');
      PHOTO_TAGS.flush(kit.root, 'st:photoTags');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'st:panels');
      matteFaces(kit.root, 'st:panels');
      mergePedestals(kit.root, 'st:pedestals');
      updaters.push(mergeStationPools(kit.root, 'st:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS)));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__stone = { kit, dev: DEV };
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
      for (const b of [LBL, TITLES, PHOTO_TAGS]) b.clear();
      // 덩어리·화살표 무리의 자리·색 묶음은 kit.dispose 가 버리지 않으므로 여기서 버린다
      myKit?.root.traverse((o) => {
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
      const w = window as unknown as DevWindow;
      if (w.__stone?.kit === myKit) delete w.__stone;
      myKit = null;
    }
  };
}
