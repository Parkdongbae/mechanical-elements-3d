// 이병철·이건희 박물관 — 생활 산업관. 방 44×28×7, 가운데 [0,0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 12.5].
// 구역(서쪽 → 동쪽): 창업 세대(x −22~3, 주인: room.ts·early/) / 1987~2020 사이 길(x 3~6.5, 전시대 없음) / 지금(x 6.5~22, bio/ 작업자).
// 바닥 「1987」 띠(x = 3), 「2020 → 지금」 띠(x = 6.5), 구역 입구 패널 둘, 퀴즈 전시대, 관 안내도는 주인이 만든다.
// 조명: 창업 세대 따뜻한 색(WARM) → 사이 길 중간 색(MID) → 지금 밝고 차가운 색(COOL).
// 전시대 id — 주인: life-sanghoe · life-noodle · life-sugar-flow · life-sugar-spin ★ · life-wool-yarn · life-loom ★ · life-quiz (창업 세대 6 + 퀴즈)
//            bio/ 작업자: life-bio-flow · life-bio-scale · life-cdmo (지금 3)

import * as THREE from 'three';
import type { Hall } from '../../../musk/types';
import type { HallKit } from '../../../musk/kit/hallkit';
import { mergeStatic } from '../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../mergePanels';
import { ceilingHider } from '../ceilingHide';
import { buildBio } from './bio';
import { buildEarly } from './early';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H } from './zone';
import { TEXT } from './data';
import { childCtx, makeCtx, LIFE_COLOR, LIFE_COLOR2, type Ctx } from './common';
import { buildRoomDecor, guidePanel, trimDrawCalls } from './room';

export default function createHall(): Hall {
  let zones: Zone[] = [];
  let myKit: HallKit | null = null;
  const updaters: ((dt: number, t: number) => void)[] = [];
  return {
    id: 'life',
    name: TEXT.name,
    color: LIFE_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: LIFE_COLOR,
        color2: LIFE_COLOR2,
        pillarEvery: 6,
        reflect: 0.4,
        tile: 2,
        doors: [{ to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorKicker, wall: 's', offset: 0 }]
      });
      const c = makeCtx(kit);
      // 주인 구역(방 꾸밈 + 창업 세대) — 전시 하나가 짓다가 멈춰도 나머지는 선다
      const own = (f: () => { update(dt: number, t: number): void } | void, name: string): void => {
        try {
          const r = f();
          if (r) updaters.push((dt, t) => r.update(dt, t));
        } catch (e) {
          console.error(`[life] ${name} 을(를) 짓지 못했어요`, e);
        }
      };
      own(() => buildRoomDecor(c), 'room');
      own(() => buildEarly(c), 'early');
      // 다른 작업자 구역 — 구역마다 정적 묶음을 따로 준다. 한 구역이 오류를 내도 관은 열린다
      const safe = (f: (cc: Ctx) => Zone, name: string): Zone => {
        const cc = childCtx(c, `life:${name}:statics`);
        try {
          const z = f(cc);
          mergeStatic(cc.statics);
          collapseStatics(cc.statics);
          return z;
        } catch (e) {
          console.error(`[life] ${name} 구역을 짓지 못했어요`, e);
          return { stations: 0, update() {}, dispose() {} };
        }
      };
      zones = [safe(buildBio, 'bio')];
      // 안내도는 모든 구역의 전시대 자리를 찍으므로 구역을 다 지은 뒤에
      own(() => guidePanel(c), 'guide');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      trimDrawCalls(kit.root);
      // 벽·선 패널 글 면(키트 panelMesh: 거칠기 0.25)은 천장 등이 하얗게 비쳐 글을 가려서, 이 관에서는 덜 반짝이게 한다
      kit.root.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial && m.map && m.roughness === 0.25 && m.metalness === 0 && m.emissiveIntensity === 0) m.roughness = 0.8;
      });
      mergePedestals(kit.root, 'life:pedestals');
      mergeKitPanels(kit.root, 'life:panels');
      updaters.push(mergeStationPools(kit.root, 'life:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      kit.spawn(0, 12.5, Math.PI);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __lifekit?: HallKit }).__lifekit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones = [];
      updaters.length = 0;
      const w = window as unknown as { __lifekit?: HallKit };
      if (import.meta.env.DEV && w.__lifekit === myKit) delete w.__lifekit;
    }
  };
}
