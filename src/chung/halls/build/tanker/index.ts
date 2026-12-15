// 정주영 박물관 건설관 — 유조선 공법(서산) 구역, x 8~22. 방 벽·바닥·조명은 주인(index.ts)이 만든다.
// 전시대: build-seosan-gap(틈과 물살 수조), build-seosan-tanker(축소 모형 → ★ 전용 장면 체험), build-ballast(부력 수조).
// 북쪽 벽(z = -16) 패널 셋: 공법 세 단계, 큰 돌도 떠내려가요, 결과(값 표 B16~B19).

import type { HallKit } from '../../../../musk/kit/hallkit';
import { BALLAST, DIORAMA, GAP, PANELS } from './data';
import { GapExp, buildGapTank } from './gapTank';
import { BallastExp, buildBallastTank } from './ballastTank';
import { buildDiorama } from './diorama';
import { TankerScene } from './scene';
import { drawResult, drawSteps, drawStone } from './panels';

export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

const NORTH = -16 + 0.06;
const POS_GAP: [number, number] = [11.6, -7.2];
const POS_TANKER: [number, number] = [17.6, -2.6];
const POS_BALLAST: [number, number] = [12.2, 6.4];

export function buildTanker(kit: HallKit): Zone {
  const color = kit.color;

  // ① 틈과 물살
  const gap = buildGapTank(kit);
  const gapExp = new GapExp(gap);
  gapExp.handle = kit.station({
    id: GAP.id,
    title: GAP.title,
    pos: POS_GAP,
    object: gap.group,
    pedestal: 'square',
    size: 1.45,
    height: 0.78,
    verb: GAP.verb,
    desc: GAP.desc,
    experience: gapExp,
    reach: 3.4,
    bubbleY: 1.75
  });

  // ★ 축소 모형 → 전용 장면
  const dio = buildDiorama(kit);
  const scene = new TankerScene(kit);
  kit.station({
    id: DIORAMA.id,
    title: DIORAMA.title,
    pos: POS_TANKER,
    object: dio.group,
    pedestal: 'round',
    size: 2.25,
    height: 0.5,
    verb: DIORAMA.verb,
    desc: DIORAMA.desc,
    experience: scene,
    reach: 4.1,
    bubbleY: 1.55,
    spot: false,
    view: { pos: [POS_TANKER[0] + 0.6, 2.9, POS_TANKER[1] + 4.2], target: [POS_TANKER[0], 0.6, POS_TANKER[1]] }
  });
  kit.spot({ target: [POS_TANKER[0], 0.6, POS_TANKER[1]], from: [POS_TANKER[0] + 1.5, kit.ceiling - 0.4, POS_TANKER[1] + 3], angle: 0.42, intensity: 900, shadow: false });

  // ③ 부력 수조
  const bal = buildBallastTank(kit);
  const balExp = new BallastExp(bal);
  balExp.handle = kit.station({
    id: BALLAST.id,
    title: BALLAST.title,
    pos: POS_BALLAST,
    object: bal.group,
    pedestal: 'square',
    size: 0.95,
    height: 0.86,
    verb: BALLAST.verb,
    desc: BALLAST.desc,
    experience: balExp,
    reach: 2.9,
    bubbleY: 1.6
  });

  // 북쪽 벽 패널
  kit.panel({ title: PANELS.steps.title, kicker: PANELS.steps.kicker, body: PANELS.steps.body, color, pos: [11.2, NORTH], rotY: 0, y: 2.75, width: 3.5, ratio: 0.74, draw: drawSteps, drawAt: 'bottom' });
  kit.panel({ title: PANELS.stone.title, kicker: PANELS.stone.kicker, body: PANELS.stone.body, color, pos: [15.0, NORTH], rotY: 0, y: 2.75, width: 3.3, ratio: 0.62, draw: drawStone });
  kit.panel({ title: PANELS.result.title, kicker: PANELS.result.kicker, body: PANELS.result.body, color, pos: [18.9, NORTH], rotY: 0, y: 2.75, width: 3.5, ratio: 0.74, draw: drawResult, drawAt: 'bottom' });

  return {
    stations: 3,
    update(dt, t) {
      gap.update(dt, t);
      bal.update(dt, t);
      dio.update(dt, t);
    },
    dispose() {}
  };
}
