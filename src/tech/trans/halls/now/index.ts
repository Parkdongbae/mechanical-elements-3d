// 수송과 물류 박물관 — 전기와 물류의 관(마지막 관). 방 56×24×7(평평한 천장), 가운데 [0,0]. 서쪽 벽 가운데 = 우주의 관 문, 동쪽 벽 가운데 = 박물관 로비 문.
// 들어서는 자리 SPAWN(동쪽을 봄). 구역·자리는 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·mech.ts·props.ts, 약속은 README.md.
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
import { type Ctx, type Part, makeCtx, NOW_COLOR, NOW_2, PHOTO_TAGS } from './common';
import { DEV, LBL, TITLES, frameOf } from './kit';
import { buildRoom, matteFaces } from './room';
import { buildEv } from './a/ev';
import { buildMotor } from './a/motor';
import { buildBattery } from './a/battery';
import { buildPower } from './a/power';
import { buildRail } from './b/rail';
import { buildMaglev } from './b/maglev';
import { buildLock } from './b/lock';
import { buildWhy } from './c/why';
import { buildBox } from './c/box';
import { buildLogi } from './logi';
import { buildSensors } from './d/sensors';
import { buildDrone } from './d/drone';
import { buildFuture } from './d/future';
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
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh) return;
      m.geometry.computeBoundingSphere();
      // 이름표는 그리는 차례(renderOrder 3)로, 화살표는 묶음 이름으로 알아본다(화살표의 모양은 크기 1 을 줄여 쓴다)
      if (m.geometry.boundingSphere!.radius < 0.2 || m.renderOrder === 3 || m.parent?.name === 'now:arrow') small.push(m);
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
  __now?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'now',
    name: TEXT.name,
    color: NOW_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: NOW_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: NOW_COLOR,
        color2: NOW_2,
        pillarEvery: 0,
        reflect: 0.2,
        tile: 2,
        brightWall: 0xe4eeeb,
        brightFloor: 0xd0dbd7,
        doors: [
          isTransHallOpen('space') ? { to: 'space', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x7a6ae0 } : { ...lobby, wall: 'w' },
          { ...lobby, wall: 'e' }
        ]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[now] build failed', name, e);
        }
      };
      const c: Ctx = makeCtx(kit);
      safe('room', () => buildRoom(c));
      const S = SLOTS;
      safe('ev', () => buildEv(frameOf(c, S['now-ev-history'])));
      safe('motor', () => buildMotor(frameOf(c, S['now-motor'])));
      safe('battery', () => buildBattery(frameOf(c, S['now-battery'])));
      safe('power', () => buildPower(frameOf(c, S['now-powertrain'])));
      safe('rail', () => buildRail(frameOf(c, S['now-rail'])));
      safe('lock', () => buildLock(frameOf(c, S['now-lock'])));
      safe('maglev', () => buildMaglev(frameOf(c, S['now-maglev'])));
      safe('why', () => buildWhy(frameOf(c, S['now-container-why'])));
      safe('box', () => buildBox(frameOf(c, S['now-container-box'])));
      safe('logi', () => buildLogi(c, S['now-logistics']));
      safe('sensors', () => buildSensors(frameOf(c, S['now-sensors'])));
      safe('drone', () => buildDrone(frameOf(c, S['now-drone'])));
      safe('future', () => buildFuture(frameOf(c, S['now-future-think'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['now-quiz'])));
      LBL.flush(kit.root, 'now:labels');
      TITLES.flush(kit.root, 'now:titles');
      PHOTO_TAGS.flush(kit.root, 'now:photoTags');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'now:panels');
      matteFaces(kit.root, 'now:panels');
      mergePedestals(kit.root, 'now:pedestals');
      updaters.push(mergeStationPools(kit.root, 'now:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS || o.name === 'now:yard')));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__now = { kit, dev: DEV };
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
      if (w.__now?.kit === myKit) delete w.__now;
      myKit = null;
    }
  };
}
