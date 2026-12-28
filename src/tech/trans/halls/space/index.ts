// 수송과 물류 박물관 — 우주의 관. 방 54×24×7(별이 그려진 평평한 천장), 가운데 [0,0]. 서쪽 벽 가운데 = 하늘의 관 문, 동쪽 벽 가운데 = 전기와 물류의 관 문
// (그 관이 아직 닫혀 있으면 그 문은 박물관 로비로 간다). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역·자리는 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·mech.ts·props.ts, 궤도 셈은 orbit.ts, 약속은 README.md.
// 한 전시대가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isTransHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS } from './zone';
import { TEXT } from './data';
import { type Ctx, type Part, makeCtx, SPACE_COLOR, SPACE_2, PHOTO_TAGS } from './common';
import { DEV, LBL, TITLES, frameOf } from './kit';
import { buildRoom, matteFaces } from './room';
import { buildSingi } from './a/singijeon';
import { buildRecoil } from './a/recoil';
import { buildNozzle } from './a/nozzle';
import { buildGoddard } from './a/goddard';
import { buildThrow } from './b/throw';
import { buildFloat } from './b/float';
import { buildSputnik } from './c/sputnik';
import { buildNuri } from './c/nuri';
import { buildFirst } from './c/first';
import { buildStages } from './stages';
import { buildPeople } from './d/people';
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
  __space?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'space',
    name: TEXT.name,
    color: SPACE_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: SPACE_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: SPACE_COLOR,
        color2: SPACE_2,
        pillarEvery: 0,
        reflect: 0.2,
        tile: 2,
        brightWall: 0xe7e6f0,
        brightFloor: 0xd2d2de,
        doors: [
          isTransHallOpen('sky') ? { to: 'sky', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x4f9fd8 } : { ...lobby, wall: 'w' },
          isTransHallOpen('now') ? { to: 'now', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x2bb39a } : { ...lobby, wall: 'e' }
        ]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[space] build failed', name, e);
        }
      };
      const c: Ctx = makeCtx(kit);
      safe('room', () => buildRoom(c));
      const S = SLOTS;
      safe('singijeon', () => buildSingi(frameOf(c, S['space-singijeon'])));
      safe('recoil', () => buildRecoil(frameOf(c, S['space-recoil'])));
      safe('nozzle', () => buildNozzle(frameOf(c, S['space-nozzle'])));
      safe('goddard', () => buildGoddard(frameOf(c, S['space-goddard'])));
      safe('throw', () => buildThrow(frameOf(c, S['space-orbit-throw'])));
      safe('float', () => buildFloat(frameOf(c, S['space-float'])));
      safe('sputnik', () => buildSputnik(frameOf(c, S['space-sputnik'])));
      safe('nuri', () => buildNuri(frameOf(c, S['space-nuri-table'])));
      safe('stages', () => buildStages(c, S['space-stages']));
      safe('first', () => buildFirst(frameOf(c, S['space-nuri-first'])));
      safe('people', () => buildPeople(frameOf(c, S['space-people'])));
      safe('compare', () => buildCompare(frameOf(c, S['space-compare'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['space-quiz'])));
      LBL.flush(kit.root, 'space:labels');
      TITLES.flush(kit.root, 'space:titles');
      PHOTO_TAGS.flush(kit.root, 'space:photoTags');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'space:panels');
      matteFaces(kit.root, 'space:panels');
      mergePedestals(kit.root, 'space:pedestals');
      updaters.push(mergeStationPools(kit.root, 'space:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS || o.name === 'space:yard')));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__space = { kit, dev: DEV };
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
      // 점 무리의 자리·색 묶음은 kit.dispose 가 버리지 않으므로 여기서 버린다
      myKit?.root.traverse((o) => {
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
      const w = window as unknown as DevWindow;
      if (w.__space?.kit === myKit) delete w.__space;
      myKit = null;
    }
  };
}
