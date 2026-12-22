// 이병철·이건희 박물관 — 건설관. 방 48×30×14, 가운데 [0,0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 13.5].
// 구역(서쪽 → 동쪽): 창업 세대(x −24~−17) / 다음 세대(x −17~15) / 지금(x 15~24). 바닥 「1987」 띠(x = −17), 「2020 → 지금」 띠(x = 15).
// 작업 구역: 주인(x −24~−2.4: room.ts·early/·west/ — build-origin·heights·core·concrete·wind + 퀴즈) / tall/(x −2.4~24 — 다른 작업자 몫, 껍데기 머리 주석에 약속).
// 방 꾸밈·구역 입구 패널 셋·퀴즈 전시대·관 안내도·서쪽 벽 배경 그림은 주인이 만든다.
// 조명: 창업 세대 따뜻한 색(WARM) → 다음 세대 중간 색(MID) → 지금 밝고 차가운 색(COOL).

import type { Hall } from '../../../musk/types';
import type { HallKit } from '../../../musk/kit/hallkit';
import { mergeStatic } from '../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../mergePanels';
import { ceilingHider } from '../ceilingHide';
import { buildTall } from './tall';
import { buildEarly } from './early';
import { buildWest } from './west';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H } from './zone';
import { TEXT } from './data';
import { childCtx, makeCtx, BUILD_COLOR, BUILD_COLOR2, type Ctx } from './common';
import { buildRoomDecor, guidePanel, trimDrawCalls } from './room';

export default function createHall(): Hall {
  let zones: Zone[] = [];
  let myKit: HallKit | null = null;
  const updaters: ((dt: number, t: number) => void)[] = [];
  return {
    id: 'build',
    name: TEXT.name,
    color: BUILD_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: BUILD_COLOR,
        color2: BUILD_COLOR2,
        pillarEvery: 6,
        reflect: 0.4,
        tile: 2,
        doors: [{ to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorKicker, wall: 's', offset: 0 }]
      });
      const c = makeCtx(kit);
      // 주인 구역 — 전시 하나가 짓다가 멈춰도 나머지는 선다
      const own = (f: () => { update(dt: number, t: number): void } | void, name: string): void => {
        try {
          const r = f();
          if (r) updaters.push((dt, t) => r.update(dt, t));
        } catch (e) {
          console.error(`[build] ${name} 을(를) 짓지 못했어요`, e);
        }
      };
      own(() => buildRoomDecor(c), 'room');
      own(() => buildEarly(c), 'early');
      own(() => buildWest(c), 'west');
      // 다른 작업자 구역 — 구역마다 정적 묶음을 따로 준다. 한 구역이 오류를 내도 관은 열린다
      const safe = (f: (cc: Ctx) => Zone, name: string): Zone => {
        const cc = childCtx(c, `build:${name}:statics`);
        try {
          const z = f(cc);
          mergeStatic(cc.statics);
          collapseStatics(cc.statics);
          return z;
        } catch (e) {
          console.error(`[build] ${name} 구역을 짓지 못했어요`, e);
          return { stations: 0, update() {}, dispose() {} };
        }
      };
      zones = [safe(buildTall, 'tall')];
      // 안내도는 모든 구역의 전시대 자리를 찍으므로 구역을 다 지은 뒤에
      own(() => guidePanel(c), 'guide');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      trimDrawCalls(kit.root);
      mergePedestals(kit.root, 'build:pedestals');
      mergeKitPanels(kit.root, 'build:panels');
      updaters.push(mergeStationPools(kit.root, 'build:pools'));
      updaters.push(ceilingHider(kit, ROOM_H, 12.8)); // 위에서 내려다볼 때 천장 것 숨기기
      kit.spawn(0, 13.5, Math.PI);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __buildkit?: HallKit }).__buildkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones = [];
      updaters.length = 0;
      const w = window as unknown as { __buildkit?: HallKit };
      if (import.meta.env.DEV && w.__buildkit === myKit) delete w.__buildkit;
    }
  };
}
