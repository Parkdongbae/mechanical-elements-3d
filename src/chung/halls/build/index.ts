// 정주영 박물관 — 건설관. 방 68×32×9, 가운데 [0,0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 13.5].
// 구역: 길·댐(road/·dam/, x −34~−6, 주인) / 주베일(jubail/, x −6~8) / 유조선 공법(tanker/, x 8~22) / 지금의 현대건설(now/, x 22~34, 주인).
// x = 22 바닥에 「2001 → 지금」 띠와 구역 입구 패널(주인). 조명: 그때 따뜻한 색, 지금 밝고 차가운 색.

import * as THREE from 'three';
import type { Hall } from '../../../musk/types';
import type { HallKit } from '../../../musk/kit/hallkit';
import { mergeStatic } from '../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../mergePanels';
import { buildJubail } from './jubail';
import { buildTanker } from './tanker';
import { buildRoad } from './road';
import { buildDam } from './dam';
import { buildNow } from './now';
import { buildDecor } from './decor';
import { buildQuiz } from './quiz';
import { TEXT } from './data';
import { makeCtx, BUILD_COLOR, GRAY, W, D, H, type Zone } from './common';

export default function createHall(): Hall {
  let zones: Zone[] = [];
  let pools: () => void = () => {};
  return {
    id: 'build',
    name: TEXT.name,
    color: BUILD_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: W,
        depth: D,
        height: H,
        color: BUILD_COLOR,
        color2: GRAY,
        pillarEvery: 6,
        reflect: 0.45,
        tile: 2,
        doors: [{ to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorKicker, wall: 's', offset: 0 }]
      });
      const c = makeCtx(kit);
      // 주인 구역(그때 길·댐, 지금, 방 장식, 퀴즈). 다른 두 구역은 각자 폴더의 작업자가 만든다
      const mine = [buildDecor(c), buildRoad(c), buildDam(c), buildNow(c), buildQuiz(c)];
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      zones = [...mine, buildJubail(kit), buildTanker(kit)];
      mergePedestals(kit.root, 'build:pedestals');
      mergeKitPanels(kit.root, 'build:panels');
      pools = mergeStationPools(kit.root, 'build:pools');
      if (import.meta.env.DEV) (window as unknown as { __buildkit?: HallKit }).__buildkit = kit;
      kit.spawn(0, 13.5, Math.PI);
    },
    update(dt, t) {
      for (const z of zones) z.update(dt, t);
      pools();
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones = [];
      pools = () => {};
      if (import.meta.env.DEV) delete (window as unknown as { __buildkit?: HallKit }).__buildkit;
    }
  };
}

export { THREE };
