// 건설 박물관 — 다리와 터널의 관. 방 56×24×7(평평한 천장), 가운데 [0,0]. 서쪽 벽 가운데 = 철과 콘크리트의 관 문,
// 동쪽 벽 가운데 = 도시와 미래 건설의 관 문(아직 닫혀 있으면 로비 문).
// 들어서는 자리 SPAWN(동쪽을 봄). 구역·자리는 zone.ts, 글은 data.ts·labs.ts, 힘의 셈은 force.ts, 공통 도우미는 common.ts·kit.ts·mech.ts·spans.ts, 약속은 README.md.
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
import { type Ctx, type Part, makeCtx, BRIDGE_COLOR, BRIDGE_2, PHOTO_TAGS } from './common';
import { DEV, LBL, TITLES, frameOf } from './kit';
import { join } from './mech';
import { buildRoom, matteFaces } from './room';
import { buildBeam } from './a/beam';
import { buildArch } from './a/arch';
import { buildTypes } from './a/types';
import { buildWhy } from './b/why';
import { buildCable } from './b/cable';
import { buildNam } from './b/nam';
import { buildShield } from './c/shield';
import { buildDig } from './c/dig';
import { buildToday } from './c/today';
import { buildDam } from './d/dam';
import { buildKorea } from './d/korea';
import { buildCompare } from './d/compare';
import { buildQuiz } from './d/quiz';
import { buildSpanYard } from './span';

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
      // 막대 무리(다리 뼈대)는 멀리서도 보인다. 화살표·구슬 무리(renderOrder 2)는 끈다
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
  __bridge?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'bridge',
    name: TEXT.name,
    color: BRIDGE_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: BRIDGE_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: BRIDGE_COLOR,
        color2: BRIDGE_2,
        pillarEvery: 0,
        reflect: 0.2,
        tile: 2,
        brightWall: 0xe3edec,
        brightFloor: 0xcfdad9,
        doors: [
          isBuildHallOpen('steel') ? { to: 'steel', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x7d8894 } : { ...lobby, wall: 'w' },
          isBuildHallOpen('city') ? { to: 'city', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x8a6fd0 } : { ...lobby, wall: 'e' }
        ]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[bridge] build failed', name, e);
        }
      };
      const c: Ctx = makeCtx(kit);
      safe('room', () => buildRoom(c));
      const S = SLOTS;
      safe('force', () => buildBeam(frameOf(c, S['bridge-force'])));
      safe('arch', () => buildArch(frameOf(c, S['bridge-arch'])));
      safe('types', () => buildTypes(frameOf(c, S['bridge-cable-types'])));
      safe('build', () => buildSpanYard(c, S['bridge-build']));
      safe('why', () => buildWhy(frameOf(c, S['bridge-susp-why'])));
      safe('cable', () => buildCable(frameOf(c, S['bridge-susp-cable'])));
      safe('nam', () => buildNam(frameOf(c, S['bridge-susp-nam'])));
      safe('shield', () => buildShield(frameOf(c, S['bridge-tunnel-why'])));
      safe('dig', () => buildDig(frameOf(c, S['bridge-tunnel-dig'])));
      safe('today', () => buildToday(frameOf(c, S['bridge-tunnel-today'])));
      safe('dam', () => buildDam(frameOf(c, S['bridge-dam'])));
      safe('korea', () => buildKorea(frameOf(c, S['bridge-korea'])));
      safe('compare', () => buildCompare(frameOf(c, S['bridge-compare'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['bridge-quiz'])));
      const models = new THREE.Mesh(join(c.painted), c.M.vc);
      models.name = 'br:models';
      models.receiveShadow = true;
      kit.root.add(models);
      c.painted.length = 0;
      LBL.flush(kit.root, 'br:labels');
      TITLES.flush(kit.root, 'br:titles');
      PHOTO_TAGS.flush(kit.root, 'br:photoTags');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'br:panels');
      matteFaces(kit.root, 'br:panels');
      mergePedestals(kit.root, 'br:pedestals');
      updaters.push(mergeStationPools(kit.root, 'br:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS || o.name === 'br:yard')));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__bridge = { kit, dev: DEV };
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
      // 막대·화살표 무리의 자리·색 묶음은 kit.dispose 가 버리지 않으므로 여기서 버린다
      myKit?.root.traverse((o) => {
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
      const w = window as unknown as DevWindow;
      if (w.__bridge?.kit === myKit) delete w.__bridge;
      myKit = null;
    }
  };
}
