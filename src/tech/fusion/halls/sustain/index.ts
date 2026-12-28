// 융합 기술 박물관 — 이어 가는 지속가능한 기술의 관. 방 50×24×7.4(나무 서까래 맞배지붕), 가운데 [0,0]. 서쪽 벽 가운데 문 = 앞 관(똑똑해진 공장·건물·농장의 관, 닫혀 있으면 로비),
// 동쪽 벽 가운데 문 = 박물관 로비. 들어서는 자리 SPAWN(동쪽을 봄). 구역·자리는 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·geo.ts·things.ts, 약속은 README.md.
// 한 전시대가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isFusionHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS, type StationId } from './zone';
import { TEXT } from './data';
import { type Ctx, type Part, makeCtx, SUS_COLOR, SUS_2, PHOTO_TAGS } from './common';
import { DEV, type Frame, LBL, TITLES, frameOf } from './kit';
import { buildRoom, matteFaces } from './room';
import { buildMean } from './a/mean';
import { buildGoals } from './a/goals';
import { buildReduce } from './b/reduce';
import { buildReuse } from './b/reuse';
import { buildUpcycle } from './b/upcycle';
import { buildLoop } from './loop';
import { buildRevisit } from './c/revisit';
import { buildAppro } from './d/appro';
import { buildBuild } from './d/build';
import { buildIdea } from './d/idea';
import { buildQuiz } from './d/quiz';

const BUILT: [StationId, (f: Frame) => Part][] = [
  ['sustain-mean', buildMean],
  ['sustain-goals', buildGoals],
  ['sustain-reduce', buildReduce],
  ['sustain-reuse', buildReuse],
  ['sustain-upcycle', buildUpcycle],
  ['sustain-revisit', buildRevisit],
  ['sustain-appro', buildAppro],
  ['sustain-build', buildBuild],
  ['sustain-idea', buildIdea],
  ['sustain-quiz', buildQuiz]
];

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
  __sustain?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  let ctx: Ctx | null = null;
  return {
    id: 'sustain',
    name: TEXT.name,
    color: SUS_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: SUS_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: SUS_COLOR,
        color2: SUS_2,
        pillarEvery: 0,
        reflect: 0.18,
        tile: 2,
        brightWall: 0xf3ecda,
        brightFloor: 0xe2d6bc,
        doors: [isFusionHallOpen('smart') ? { to: 'smart', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x2a9aa8 } : { ...lobby, wall: 'w' }, { ...lobby, wall: 'e' }]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[sustain] build failed', name, e);
        }
      };
      const c = (ctx = makeCtx(kit));
      safe('room', () => buildRoom(c));
      for (const [id, make] of BUILT) safe(id, () => make(frameOf(c, SLOTS[id])));
      safe('sustain-loop', () => buildLoop(c, SLOTS['sustain-loop']));
      LBL.flush(kit.root, 'sustain:labels');
      TITLES.flush(kit.root, 'sustain:titles');
      PHOTO_TAGS.flush(kit.root, 'sustain:photoTags');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'sustain:panels');
      matteFaces(kit.root, 'sustain:panels');
      mergePedestals(kit.root, 'sustain:pedestals');
      updaters.push(mergeStationPools(kit.root, 'sustain:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS || o.name === 'sustain:yard')));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__sustain = { kit, dev: DEV };
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      ctx?.P.dispose();
      ctx = null;
      DEV.report = {};
      DEV.fast = 1;
      const w = window as unknown as DevWindow;
      if (w.__sustain?.kit === myKit) delete w.__sustain;
    }
  };
}
