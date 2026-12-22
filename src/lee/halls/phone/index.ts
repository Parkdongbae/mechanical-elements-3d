// 이병철·이건희 박물관 — 휴대전화관. 방 50×30×7, 가운데 [0,0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 12.5].
// 구역(서쪽 → 동쪽): 다음 세대(x −25~3, 주인: room.ts·early/) / ★ 전화가 이어지는 길(cell/, x 3~15) / 지금(now/, x 15~25).
// 이 관에는 창업 세대 구역이 없다(「1987」 띠 대신 들어가는 글에 「1987년 뒤의 일부터」 한 번). 「2020 → 지금」 띠(x = 15), 구역 입구 패널 셋은 주인이 만든다.
// 조명: 다음 세대 중간 색(MID) → 체험 청록 흰빛 → 지금 밝고 차가운 색(COOL).

import type { Hall } from '../../../musk/types';
import type { HallKit } from '../../../musk/kit/hallkit';
import { mergeStatic } from '../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../mergePanels';
import { ceilingHider } from '../ceilingHide';
import { buildCell } from './cell';
import { buildNow } from './now';
import { buildEarly } from './early';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H } from './zone';
import { TEXT } from './data';
import { childCtx, makeCtx, PHONE_COLOR, PHONE_COLOR2, type Ctx } from './common';
import { buildRoomDecor, guidePanel, trimDrawCalls } from './room';

export default function createHall(): Hall {
  let zones: Zone[] = [];
  let myKit: HallKit | null = null;
  const updaters: ((dt: number, t: number) => void)[] = [];
  return {
    id: 'phone',
    name: TEXT.name,
    color: PHONE_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: PHONE_COLOR,
        color2: PHONE_COLOR2,
        pillarEvery: 6,
        reflect: 0.4,
        tile: 2,
        doors: [{ to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorKicker, wall: 's', offset: 0 }]
      });
      const c = makeCtx(kit);
      // 주인 구역(방 꾸밈 + 다음 세대) — 전시 하나가 짓다가 멈춰도 나머지는 선다
      const own = (f: () => { update(dt: number, t: number): void } | void, name: string): void => {
        try {
          const r = f();
          if (r) updaters.push((dt, t) => r.update(dt, t));
        } catch (e) {
          console.error(`[phone] ${name} 을(를) 짓지 못했어요`, e);
        }
      };
      own(() => buildRoomDecor(c), 'room');
      own(() => buildEarly(c), 'early');
      // 다른 작업자 구역 — 구역마다 정적 묶음을 따로 준다. 한 구역이 오류를 내도 관은 열린다
      const safe = (f: (cc: Ctx) => Zone, name: string): Zone => {
        const cc = childCtx(c, `phone:${name}:statics`);
        try {
          const z = f(cc);
          mergeStatic(cc.statics);
          collapseStatics(cc.statics);
          return z;
        } catch (e) {
          console.error(`[phone] ${name} 구역을 짓지 못했어요`, e);
          return { stations: 0, update() {}, dispose() {} };
        }
      };
      zones = [safe(buildCell, 'cell'), safe(buildNow, 'now')];
      // 안내도는 모든 구역의 전시대 자리를 찍으므로 구역을 다 지은 뒤에
      own(() => guidePanel(c), 'guide');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      trimDrawCalls(kit.root);
      mergePedestals(kit.root, 'phone:pedestals');
      mergeKitPanels(kit.root, 'phone:panels');
      updaters.push(mergeStationPools(kit.root, 'phone:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      kit.spawn(0, 12.5, Math.PI);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __phonekit?: HallKit }).__phonekit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones = [];
      updaters.length = 0;
      const w = window as unknown as { __phonekit?: HallKit };
      if (import.meta.env.DEV && w.__phonekit === myKit) delete w.__phonekit;
    }
  };
}
