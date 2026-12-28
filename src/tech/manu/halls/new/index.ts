// 재료와 제조 박물관 — 새 제조의 관(여섯째 관, 마지막). 방 56×24×6.4, 가운데 [0,0]. 서쪽 문 = 앞 관(반도체와 자동화의 관, 닫혀 있으면 로비), 동쪽 문 = 박물관 로비.
// 들어서는 자리 SPAWN(동쪽을 봄). 구역·자리는 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·mech.ts·print.ts·stand.ts, 약속은 README.md.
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
import { type Ctx, type Part, makeCtx, flushStill, dropCss, NEW_COLOR, NEW_2, PHOTO_TAGS } from './common';
import { DEV, LBL, TITLES, frameOf } from './kit';
import { buildRoom, matteFaces } from './room';
import { buildAddCut } from './a/addVsCut';
import { buildResin } from './a/resin';
import { buildMelt } from './a/melt';
import { buildLayer } from './b/layer';
import { buildCad } from './b/cad';
import { buildProduct } from './product';
import { buildFiberWhy } from './c/fiberWhy';
import { buildFiberLab } from './c/fiberLab';
import { buildFiberUse } from './c/fiberUse';
import { buildSmart } from './d/smart';
import { buildRecycle } from './d/recycle';
import { buildThink } from './d/think';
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
      if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || !m.geometry.attributes.position) return;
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
  __mnew?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const stations: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'new',
    name: TEXT.name,
    color: NEW_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, color: NEW_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: NEW_COLOR,
        color2: NEW_2,
        pillarEvery: 0,
        reflect: 0.12,
        tile: 2,
        brightWall: 0xeae6f3,
        brightFloor: 0xd8d4e2,
        doors: [
          isManuHallOpen('chip') ? { to: 'chip', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x3c7fd6 } : { ...lobby, wall: 'w', offset: 0 },
          { ...lobby, wall: 'e', offset: 0 }
        ]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          stations.push(f());
        } catch (e) {
          console.error('[new] build failed', name, e);
        }
      };
      const c: Ctx = makeCtx(kit);
      safe('room', () => buildRoom(c));
      const S = SLOTS;
      safe('addCut', () => buildAddCut(frameOf(c, S['new-add-vs-cut'])));
      safe('resin', () => buildResin(frameOf(c, S['new-resin'])));
      safe('melt', () => buildMelt(frameOf(c, S['new-melt'])));
      safe('layer', () => buildLayer(frameOf(c, S['new-layer'])));
      safe('cad', () => buildCad(frameOf(c, S['new-cad'])));
      safe('product', () => buildProduct(c, S['new-product-game']));
      safe('fiberWhy', () => buildFiberWhy(frameOf(c, S['new-fiber-why'])));
      safe('fiberLab', () => buildFiberLab(frameOf(c, S['new-fiber-lab'])));
      safe('fiberUse', () => buildFiberUse(frameOf(c, S['new-fiber-use'])));
      safe('smart', () => buildSmart(frameOf(c, S['new-smart'])));
      safe('recycle', () => buildRecycle(frameOf(c, S['new-recycle'])));
      safe('think', () => buildThink(frameOf(c, S['new-think'])));
      safe('compare', () => buildCompare(frameOf(c, S['new-compare'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['new-quiz'])));
      flushStill(c, [-100, X_B, X_C, X_D, 100]);
      LBL.flush(kit.root, 'mnew:labels');
      TITLES.flush(kit.root, 'mnew:titles');
      PHOTO_TAGS.flush(kit.root, 'mnew:photoTags');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'mnew:panels');
      matteFaces(kit.root, 'mnew:panels');
      mergePedestals(kit.root, 'mnew:pedestals');
      updaters.push(mergeStationPools(kit.root, 'mnew:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·보·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS || o.name === 'mnew:yard')));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__mnew = { kit, dev: DEV };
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
      dropCss();
      DEV.report = {};
      DEV.fast = 1;
      // 만든 제품(InstancedMesh)의 자리 버퍼는 모양·재질과 따로 버려야 한다
      myKit?.root.traverse((o) => {
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
      const w = window as unknown as DevWindow;
      if (w.__mnew?.kit === myKit) delete w.__mnew;
      myKit = null;
    }
  };
}
