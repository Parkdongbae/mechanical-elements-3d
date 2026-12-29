// 재료와 제조 박물관 — 반도체와 자동화의 관. 방 60×24×6.6(네모 칸 천장), 가운데 [0,0]. 서쪽 벽 가운데 = 대량 생산의 관 문, 동쪽 벽 가운데 = 새 제조의 관 문
// (그 관이 아직 닫혀 있으면 그 문은 박물관 로비로 간다). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역·자리는 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·mech.ts·props.ts, 회로 새기기는 wafer/, 약속은 README.md.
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
import { type Ctx, type Part, makeCtx, dropCss, CHIP_COLOR, CHIP_2, PHOTO_TAGS } from './common';
import { DEV, LBL, TITLES, clearLists, flushStill, frameOf } from './kit';
import { buildRoom, matteFaces } from './room';
import { buildTube } from './a/tube';
import { buildWho } from './a/who';
import { buildHow } from './a/how';
import { buildIc } from './b/ic';
import { buildClean } from './b/clean';
import { buildSmaller } from './b/smaller';
import { buildWafer } from './wafer';
import { buildNcWho } from './c/ncWho';
import { buildNcCoord } from './c/ncCoord';
import { buildArm } from './c/arm';
import { buildFeedback } from './d/feedback';
import { buildWarehouse } from './d/warehouse';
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
 * 멀리서는 작은 부품(손바닥보다 작은 것)과 점 무리를 그리지 않는다. 13m 밖에서는 화면에서 몇 점밖에 되지 않는다.
 * visible 은 전시대가 스스로 쓰므로 건드리지 않고 layers 로만 끈다.
 */
function smallPartsFar(kit: HallKit, groups: THREE.Object3D[]): () => void {
  const list = groups.map((g) => {
    const small: THREE.Object3D[] = [];
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if ((m as THREE.InstancedMesh).isInstancedMesh) {
        small.push(m);
        return;
      }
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
  __chip?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'chip',
    name: TEXT.name,
    color: CHIP_COLOR,
    build(kit: HallKit) {
      clearLists();
      PHOTO_TAGS.clear();
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: CHIP_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: CHIP_COLOR,
        color2: CHIP_2,
        pillarEvery: 0,
        reflect: 0.15,
        tile: 2,
        brightWall: 0xeef2f7,
        brightFloor: 0xd4dde8,
        doors: [
          isManuHallOpen('mass') ? { to: 'mass', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x6a7f96 } : { ...lobby, wall: 'w' },
          isManuHallOpen('new') ? { to: 'new', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x8a5fd2 } : { ...lobby, wall: 'e' }
        ]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[chip] build failed', name, e);
        }
      };
      const c: Ctx = makeCtx(kit);
      safe('room', () => buildRoom(c));
      const S = SLOTS;
      safe('tube', () => buildTube(frameOf(c, S['chip-tube-why'])));
      safe('who', () => buildWho(frameOf(c, S['chip-transistor-who'])));
      safe('how', () => buildHow(frameOf(c, S['chip-transistor-how'])));
      safe('ic', () => buildIc(frameOf(c, S['chip-ic-who'])));
      safe('wafer', () => buildWafer(c, S['chip-wafer-game']));
      safe('clean', () => buildClean(frameOf(c, S['chip-cleanroom'])));
      safe('smaller', () => buildSmaller(frameOf(c, S['chip-smaller'])));
      safe('ncWho', () => buildNcWho(frameOf(c, S['chip-nc-who'])));
      safe('ncCoord', () => buildNcCoord(frameOf(c, S['chip-nc-coord'])));
      safe('arm', () => buildArm(frameOf(c, S['chip-robot-arm'])));
      safe('feedback', () => buildFeedback(frameOf(c, S['chip-feedback'])));
      safe('warehouse', () => buildWarehouse(frameOf(c, S['chip-warehouse'])));
      safe('compare', () => buildCompare(frameOf(c, S['chip-compare'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['chip-quiz'])));
      flushStill(c);
      LBL.flush(kit.root, 'chip:labels');
      TITLES.flush(kit.root, 'chip:titles');
      PHOTO_TAGS.flush(kit.root, 'chip:photoTags');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'chip:panels');
      matteFaces(kit.root, 'chip:panels');
      mergePedestals(kit.root, 'chip:pedestals');
      updaters.push(mergeStationPools(kit.root, 'chip:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS)));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__chip = { kit, dev: DEV };
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      clearLists();
      PHOTO_TAGS.clear();
      dropCss();
      DEV.report = {};
      DEV.fast = 1;
      // 점·상자 무리의 자리·색 묶음은 kit.dispose 가 버리지 않으므로 여기서 버린다
      myKit?.root.traverse((o) => {
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
      const w = window as unknown as DevWindow;
      if (w.__chip?.kit === myKit) delete w.__chip;
      myKit = null;
    }
  };
}
