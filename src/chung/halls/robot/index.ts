// 정주영 박물관 — 로보틱스관(「지금」만 있는 관). 방 40×26×7, 가운데 [0,0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 10.5].
// 구역: 다리 로봇(x −20~4, 주인: legs/ — 네 발 로봇 시험장·밀어 보기, 두 발 사람형 로봇과 액추에이터 단면, ★ 걷기 가르치기, 입구·퀴즈)
//       / 그 밖의 로봇(others/, x 4~20 — 물류·착용·이동 플랫폼·충전·주차).

import type { Hall } from '../../../musk/types';
import type { HallKit } from '../../../musk/kit/hallkit';
import { mergeStatic } from '../../../musk/kit/merge';
import { buildOthers } from './others';
import { ROOM_W, ROOM_D, ROOM_H, type Zone } from './zone';
import { TEXT } from './data';
import { makeCtx, ROBOT_COLOR, ROBOT_COLOR2, mergeLabels, mergePedestals, singlePassFlat } from './common';
import { buildRoomDecor } from './room';
import { buildLegs } from './legs';
import { mergeStationPools } from '../mergePanels';

export default function createHall(): Hall {
  let zones: Zone[] = [];
  let myKit: HallKit | null = null;
  const updaters: ((dt: number, t: number) => void)[] = [];
  const disposers: (() => void)[] = [];
  return {
    id: 'robot',
    name: TEXT.name,
    color: ROBOT_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: ROBOT_COLOR,
        color2: ROBOT_COLOR2,
        pillarEvery: 6,
        reflect: 0.4,
        tile: 2,
        doors: [{ to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorKicker, wall: 's', offset: 0 }]
      });
      const c = makeCtx(kit);
      // 주인 구역 — 전시 하나가 짓다가 멈춰도 나머지는 선다
      const own = (f: () => { update(dt: number, t: number): void; dispose?(): void } | void, name: string): void => {
        try {
          const r = f();
          if (r) {
            updaters.push((dt, t) => r.update(dt, t));
            if (r.dispose) disposers.push(() => r.dispose!());
          }
        } catch (e) {
          console.error(`[robot] ${name} 전시를 짓지 못했어요`, e);
        }
      };
      own(() => buildRoomDecor(c), 'room');
      own(() => buildLegs(c), 'legs');
      mergeStatic(c.statics);
      // 그리기 호출 줄이기는 주인 것만(others 구역을 짓기 전에 — 그 구역의 물체는 건드리지 않는다)
      mergePedestals(kit.root);
      // 전시대 바닥 빛(숨 쉬듯 밝아짐)은 이름표 아틀라스에 들어가면 움직임이 멈추므로 따로 합친다
      updaters.push(mergeStationPools(kit.root, 'robot:pools'));
      mergeLabels(kit.root);
      singlePassFlat(kit.root);
      // 다른 작업자 구역 — 한 구역이 짓다가 오류를 내도 관은 열린다(오류는 콘솔에 남긴다)
      const safe = (f: (k: HallKit) => Zone, name: string): Zone => {
        try {
          return f(kit);
        } catch (e) {
          console.error(`[robot] ${name} 구역을 짓지 못했어요`, e);
          return { stations: 0, update() {}, dispose() {} };
        }
      };
      zones = [safe(buildOthers, 'others')];
      kit.spawn(0, 10.5, Math.PI);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __robotkit?: HallKit }).__robotkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const d of disposers) d();
      disposers.length = 0;
      for (const z of zones) z.dispose();
      zones = [];
      updaters.length = 0;
      const w = window as unknown as { __robotkit?: HallKit };
      if (import.meta.env.DEV && w.__robotkit === myKit) delete w.__robotkit;
    }
  };
}
