// 기술실(PRD 4-2 C) 배치: 세 줄로 전시대를 놓는다(로켓 정원 남쪽, x −21…5).
//  A줄 z −1.5: 랩터 단면 · 엔진 33기 · 탱크 단면     B줄 z 5: 핫 스테이징 · 벨리 플롭 · 열 차폐 타일
//  동쪽: 그리드 핀 [2.5, 3] · 메카질라 [4, −5.5]       C줄: 재사용 [−20, 11]

import type { Ctx, Zone } from './common';
import { RaptorExhibit } from './raptor';
import { BellyFlop, Engines33, GridFinExhibit, HeatTiles, HotStaging, Mechazilla, Reuse, TankCutaway, type Exhibit } from './exhibits';

export function buildTech(c: Ctx): Zone {
  const list: Exhibit[] = [
    new RaptorExhibit(c, [-20, -1.5]),
    new Engines33(c, [-13.5, -1.5]),
    new TankCutaway(c, [-7, -1.5]),
    new HotStaging(c, [-20, 5]),
    new BellyFlop(c, [-13.5, 5]),
    new HeatTiles(c, [-7, 5]),
    new GridFinExhibit(c, [2.5, 3]),
    new Mechazilla(c, [4, -5.5]),
    new Reuse(c, [-20, 11])
  ];
  return {
    stations: list.length,
    update(dt, t) {
      for (const e of list) e.update(dt, t);
    },
    dispose() {
      list.length = 0;
    }
  };
}
