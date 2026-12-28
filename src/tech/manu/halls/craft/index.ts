// 재료와 제조 박물관 — 장인의 관. 방 58×24×6.6(서까래 천장), 가운데 [0,0]. 서쪽 벽 가운데 = 돌과 불의 관 문, 동쪽 벽 가운데 = 기계와 공장의 관 문
// (그 관이 아직 닫혀 있으면 그 문은 박물관 로비로 간다). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역·자리는 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·mech.ts·props.ts, 베틀은 weave/, 약속은 README.md.
// 한 전시대가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isManuHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS } from './zone';
import { TEXT } from './data';
import { type Ctx, type Part, makeCtx, CRAFT_COLOR, CRAFT_2, PHOTO_TAGS } from './common';
import { DEV, LBL, TITLES, flushStill, frameOf } from './kit';
import { buildRoom, matteFaces } from './room';
import { buildSpin } from './a/spin';
import { buildLoomParts } from './weave/build';
import { buildWeave } from './weave';
import { buildWheel } from './b/wheel';
import { buildCelWhy } from './b/celadonWhy';
import { buildKiln } from './b/kiln';
import { buildInlay } from './b/inlay';
import { buildRuler } from './c/ruler';
import { buildWood } from './d/wood';
import { buildJoint } from './d/joint';
import { buildBangjja } from './d/bangjja';
import { buildHanji } from './d/hanji';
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
  __craft?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'craft',
    name: TEXT.name,
    color: CRAFT_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: CRAFT_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: CRAFT_COLOR,
        color2: CRAFT_2,
        pillarEvery: 0,
        reflect: 0.15,
        tile: 2,
        brightWall: 0xf0e8d6,
        brightFloor: 0xdcc6a2,
        doors: [
          isManuHallOpen('fire') ? { to: 'fire', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0xd0542c } : { ...lobby, wall: 'w' },
          isManuHallOpen('machine') ? { to: 'machine', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0xb8892e } : { ...lobby, wall: 'e' }
        ]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[craft] build failed', name, e);
        }
      };
      const c: Ctx = makeCtx(kit);
      safe('room', () => buildRoom(c));
      const S = SLOTS;
      safe('spin', () => buildSpin(frameOf(c, S['craft-spin'])));
      safe('loomParts', () => buildLoomParts(frameOf(c, S['craft-loom-build'])));
      safe('weave', () => buildWeave(c, S['craft-loom-game']));
      safe('wheel', () => buildWheel(frameOf(c, S['craft-wheel'])));
      safe('celWhy', () => buildCelWhy(frameOf(c, S['craft-celadon-why'])));
      safe('kiln', () => buildKiln(frameOf(c, S['craft-celadon-build'])));
      safe('inlay', () => buildInlay(frameOf(c, S['craft-inlay'])));
      safe('ruler', () => buildRuler(frameOf(c, S['craft-ruler'])));
      safe('wood', () => buildWood(frameOf(c, S['craft-wood'])));
      safe('joint', () => buildJoint(frameOf(c, S['craft-joint'])));
      safe('bangjja', () => buildBangjja(frameOf(c, S['craft-bangjja'])));
      safe('hanji', () => buildHanji(frameOf(c, S['craft-hanji'])));
      safe('compare', () => buildCompare(frameOf(c, S['craft-compare'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['craft-quiz'])));
      flushStill(c);
      LBL.flush(kit.root, 'craft:labels');
      TITLES.flush(kit.root, 'craft:titles');
      PHOTO_TAGS.flush(kit.root, 'craft:photoTags');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'craft:panels');
      matteFaces(kit.root, 'craft:panels');
      mergePedestals(kit.root, 'craft:pedestals');
      updaters.push(mergeStationPools(kit.root, 'craft:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS)));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__craft = { kit, dev: DEV };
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
      // 공 무리·인형 팔다리의 자리·색 묶음은 kit.dispose 가 버리지 않으므로 여기서 버린다
      myKit?.root.traverse((o) => {
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
      const w = window as unknown as DevWindow;
      if (w.__craft?.kit === myKit) delete w.__craft;
      myKit = null;
    }
  };
}
