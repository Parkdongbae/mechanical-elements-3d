// 건설 박물관 — 도시와 미래 건설의 관(마지막 관). 방 56×24×7, 가운데 [0,0]. 서쪽 벽 가운데 = 다리와 터널의 관 문, 동쪽 벽 가운데 = 로비 문.
// 들어서는 자리 SPAWN(동쪽을 봄). 구역·자리는 zone.ts, 글은 data.ts·labs.ts, 셈은 force.ts·shake/sim.ts, 공통 도우미는 common.ts·kit.ts·mech.ts, 약속은 README.md.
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
import { type Ctx, type Part, makeCtx, CITY_COLOR, CITY_2, PHOTO_TAGS } from './common';
import { DEV, LBL, TITLES, frameOf } from './kit';
import { join } from './mech';
import { buildRoom, matteFaces } from './room';
import { buildWater } from './a/water';
import { buildTreat } from './a/treat';
import { buildSewage } from './a/sewage';
import { buildWhy } from './b/why';
import { buildThree } from './b/three';
import { buildToday } from './b/today';
import { buildYard } from './shake';
import { buildProcess } from './c/process';
import { buildBim } from './c/bim';
import { buildFuture } from './c/future';
import { buildEnergy } from './d/energy';
import { buildInfra } from './d/infra';
import { buildThink } from './d/think';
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
 * 멀리서는 작은 부품(손바닥만 한 것)과 모형 이름표·힘 화살표를 그리지 않는다. 11m 밖에서는 화면에서 몇 점밖에 되지 않는다.
 * visible 은 전시대가 스스로 쓰므로 건드리지 않고 layers 로만 끈다.
 */
function smallPartsFar(kit: HallKit, groups: THREE.Object3D[]): () => void {
  const list = groups.map((g) => {
    const small: THREE.Object3D[] = [];
    g.traverse((o) => {
      const m = o as THREE.InstancedMesh;
      if (!m.isMesh) return;
      if (m.isInstancedMesh) {
        if (m.renderOrder === 2) small.push(m); // 화살표·구슬 무리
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
  __city?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'city',
    name: TEXT.name,
    color: CITY_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: CITY_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: CITY_COLOR,
        color2: CITY_2,
        pillarEvery: 0,
        reflect: 0.2,
        tile: 2,
        brightWall: 0xeae7f2,
        brightFloor: 0xd3cede,
        doors: [isBuildHallOpen('bridge') ? { to: 'bridge', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x2a9d8f } : { ...lobby, wall: 'w' }, { ...lobby, wall: 'e' }]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[city] build failed', name, e);
        }
      };
      const c: Ctx = makeCtx(kit);
      safe('room', () => buildRoom(c));
      const S = SLOTS;
      safe('water', () => buildWater(frameOf(c, S['city-water-why'])));
      safe('treat', () => buildTreat(frameOf(c, S['city-water-treat'])));
      safe('sewage', () => buildSewage(frameOf(c, S['city-sewage'])));
      safe('why', () => buildWhy(frameOf(c, S['city-quake-why'])));
      safe('three', () => buildThree(frameOf(c, S['city-quake-three'])));
      safe('yard', () => buildYard(c, S['city-quake-game']));
      safe('today', () => buildToday(frameOf(c, S['city-quake-today'])));
      safe('process', () => buildProcess(frameOf(c, S['city-process'])));
      safe('bim', () => buildBim(frameOf(c, S['city-bim'])));
      safe('future', () => buildFuture(frameOf(c, S['city-future-build'])));
      safe('energy', () => buildEnergy(frameOf(c, S['city-energy'])));
      safe('infra', () => buildInfra(frameOf(c, S['city-infra-map'])));
      safe('think', () => buildThink(frameOf(c, S['city-think'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['city-quiz'])));
      const models = new THREE.Mesh(join(c.painted), c.M.vc);
      models.name = 'ct:models';
      models.receiveShadow = true;
      kit.root.add(models);
      c.painted.length = 0;
      LBL.flush(kit.root, 'ct:labels');
      TITLES.flush(kit.root, 'ct:titles');
      PHOTO_TAGS.flush(kit.root, 'ct:photoTags');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'ct:panels');
      matteFaces(kit.root, 'ct:panels');
      mergePedestals(kit.root, 'ct:pedestals');
      updaters.push(mergeStationPools(kit.root, 'ct:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS || o.name === 'ct:yard')));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__city = { kit, dev: DEV };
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
      // 막대·상자·화살표 무리의 자리·색 묶음은 kit.dispose 가 버리지 않으므로 여기서 버린다
      myKit?.root.traverse((o) => {
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
      const w = window as unknown as DevWindow;
      if (w.__city?.kit === myKit) delete w.__city;
      myKit = null;
    }
  };
}
