// 에너지 박물관 — 에너지 문제 해결 작업실. 방 50×24×7.2(하루가 흐르는 작업실), 가운데 [0,0]. 서쪽 벽 가운데 문 = 새 에너지와 저장의 관,
// 동쪽 벽 가운데 문 = 박물관 로비. 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): A 문제를 알고 방법을 골라요 a/ → B 그리고 만들어요 b/ + ★ 낮·밤 발전 장치 회로 잇기 board/ → C 돌아보고 나눠요 c/ → D 내일을 생각해요 d/(퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·gear.ts·write.ts, 약속은 README.md.
// 전시대 하나가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 움직이지 않는 것은 모두 한 묶음으로 합친다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isEnergyHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS, type StationId } from './zone';
import { TEXT } from './data';
import { PHOTO_TAGS, HALL_2, HALL_COLOR, TagBag, makeCtx, type Part, type StationBuilder } from './common';
import { PROBES, SMALL, checkProbes } from './kit';
import { buildRoom, matteFaces } from './room';
import { build as problem } from './a/problem';
import { build as info } from './a/info';
import { build as choose } from './a/choose';
import { buildBoardYard } from './board';
import { build as make } from './b/make';
import { build as evaluate } from './c/eval';
import { build as card } from './c/card';
import { build as tomorrow } from './d/tomorrow';
import { build as quiz } from './d/quiz';

const BUILT: [StationId, StationBuilder][] = [
  ['lab-problem', problem],
  ['lab-info', info],
  ['lab-choose', choose],
  ['lab-design', buildBoardYard],
  ['lab-make', make],
  ['lab-eval', evaluate],
  ['lab-card', card],
  ['lab-tomorrow', tomorrow],
  ['lab-quiz', quiz]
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

type DevWin = { __labkit?: HallKit; __labProbe?: typeof PROBES };

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'lab',
    name: TEXT.name,
    color: HALL_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: HALL_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: HALL_COLOR,
        color2: HALL_2,
        pillarEvery: 0,
        reflect: 0.2,
        tile: 2,
        brightWall: 0xece6f5,
        brightFloor: 0xd8d0e2,
        doors: [isEnergyHallOpen('future') ? { to: 'future', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x3f7fc4 } : { ...lobby, wall: 'w' }, { ...lobby, wall: 'e' }]
      });
      const c = makeCtx(kit);
      const safe = (f: () => Part, name: string): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[lab] build failed', name, e);
        }
      };
      PROBES.list = [];
      PROBES.checks = PROBES.dead = 0;
      PROBES.leaks = {};
      SMALL.bag = new TagBag(0.055);
      const tags = new TagBag(0.09);
      safe(() => buildRoom(c), 'room');
      for (const [id, f] of BUILT) safe(() => f(c, SLOTS[id], tags), id);
      tags.flush(kit.root, 'lab:tags');
      SMALL.bag.flush(kit.root, 'lab:smallTags');
      PHOTO_TAGS.flush(kit.root, 'lab:photoTags');
      c.statics.traverse((o) => o.updateMatrix());
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'lab:panels');
      matteFaces(kit.root, 'lab:panels');
      mergePedestals(kit.root, 'lab:pedestals');
      updaters.push(mergeStationPools(kit.root, 'lab:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) {
        const w = window as unknown as DevWin;
        w.__labkit = kit;
        w.__labProbe = PROBES;
      }
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
      if (import.meta.env.DEV) checkProbes();
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      PROBES.list = []; // 점검 목록이 나간 관의 모형을 붙들지 않게
      const w = window as unknown as DevWin;
      if (import.meta.env.DEV && w.__labkit === myKit) delete w.__labkit;
    }
  };
}
