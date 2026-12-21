// 조선관 가스 구역 — gas/ 작업자 몫(주인이 만든 빈 껍데기). 이 폴더 밖은 고치지 않는다(글은 data.ts 의 GAS 묶음만).
//
// 약속(docs/lee-halls-plan.md 조선관 표, docs/lee-text/ship.md, docs/lee-text/_fixes.md):
// - 방: 폭(x) 54 m × 깊이(z) 32 m, 높이 12 m, 가운데 [0,0]. 로비 문은 남쪽 벽(z = 16) 가운데(x = 0), 들어서는 자리 [0, 14.2].
//   zone.ts 의 상수: X0 −27 · X1 27 · Z0 −16 · Z1 16 · NEXT_X −19 · NOW_X 17 · GAS_X0 −1.
// - 범위: **x −1~27**(방의 동쪽 절반 남짓), z −16~16. 경계 양쪽 0.8 m(BAND_KEEP)는 주인의 바닥 띠·입구 패널 자리라 비워 둔다
//   (x = 17 근처 z 8~15 에 「2020 → 지금」 입구 패널, 바닥 띠가 x 16.2~17.8). 문 앞 x −2~2, z 11~16 은 걷는 길이라 비워 둔다.
//   x = −1 ~ 17 은 「다음 세대」 구역(LNG 운반선·화물창), x = 17 ~ 27 은 「지금」 구역(색은 밝고 차가운 빛). 서쪽 x < −1 은 주인 구역.
//   동쪽 벽(x = 27)은 가스 구역 몫: 배경 그림 `/lee/bg/sea.jpg`(2:1, 없으면 뒤판 색만 — 파일 유무는 fetch HEAD 로 확인) + 아래 구석에 TEXT 대신 GAS.seaNote.
//   북쪽 벽(z = −16)의 x −1~27 구간, 남쪽 벽(z = 16)의 x 2~27 구간에 벽 패널(GAS.walls) 다섯 장을 둘 수 있다.
// - 꼴: `export function buildGas(c: Ctx): Zone` — c 는 주인이 넘기는 이 구역 전용 Ctx(재질 모음 c.P·c.M 은 관 공용, c.statics 는 이 구역 전용).
//   움직이지 않는 것은 c.statics 에 넣는다(주인이 구역을 다 지은 뒤 mergeStatic + collapseStatics 로 합친다 — 합친 뒤에는 재질 값을 바꿔도 안 바뀐다).
//   움직이거나 색이 바뀌는 것은 c.kit.root 에 직접 붙인다. 돌려주는 Zone.stations = 이 구역이 세운 전시대 수(extra 제외).
// - 전시대 7개(id 는 `ship-<이름>`): ship-lng-why · ship-lng-tank · ship-lng-twofold · ship-boil-off · ship-flng-flow · ship-flng-prelude · ship-now-flng.
//   (주인 구역 전시대: ship-origin · ship-dp-why · ship-force-add · ship-dp ★ · ship-quiz. 시추선 자리 지키기 ★ 체험은 주인 몫이라 여기서 만들지 않는다.)
//   등록: `c.kit.station({ id, title, pos: [x, z], object, experience?, desc?, … })` 그대로(musk-kit-guide.md 4절). 글은 `GAS.why` 같은 묶음에서.
//   다음 세대 쪽(x −1~17)에는 처음 여섯, 지금(x 17~27)에는 ship-now-flng 를 둔다. 주인의 안내도는 `c.kit.stations` 를 읽어 점을 찍는다.
// - 글: data.ts 의 `GAS` 묶음만 쓰고 고친다(StationText 꼴: title·lead·desc[설명, 원리, 알아두기]·how, 벽 패널 글은 GAS.walls, 조작 단추 글도 GAS 에 더한다).
//   TEXT·WEST 묶음은 고치지 않는다. 숫자·문장은 docs/lee-text/ship.md 그대로(판정: 액화 천연가스 「약 영하 162 ℃」, 화물창 순서 1차 막 → 단열 패널 → 2차 막 → 단열 패널 → 선체).
// - 그리기 호출: 관 전체 위 시점 300 이하 — 가스 구역 몫은 130쯤. 반복 물체는 InstancedMesh, 글자 판은 `tagSheet`(common.ts), 패널·받침·바닥 빛은 주인이 index.ts 에서 합친다.
// - 공통 도우미(common.ts): Ctx · roundPlinth · boxPlinth · light · tag · tagSheet · canvasTex · floorDecal · person · lectern · rod · roundedSlab · disposeTree.
//   색: SHIP_COLOR(바다색) · SHIP_COLOR2(주황) · SEA_DEEP · SEA_TOP · HULL_RED · HULL_GREY · F_* (힘 화살표). 구역 빛 색: MID(다음 세대) · COOL(지금).
// - 같은 평면에 면을 포개지 않는다(WALL_DECOR_FRONT 규칙 — src/musk/kit/room.ts). 밝은/어두운 두 모드를 모두 확인한다(kit.bright).

import type { Ctx } from '../common';
import type { Zone } from '../zone';
import { GAS } from '../data';
import { buildWhy } from './carrier';
import { buildTank } from './tank';
import { buildTwofold } from './twofold';
import { buildBoil } from './boil';
import { buildFlow } from './flow';
import { buildPrelude } from './prelude';
import { buildNow } from './nowflng';
import { buildWalls } from './walls';
import { SPOT, type Disp } from './util';

export function buildGas(c: Ctx): Zone {
  const kit = c.kit;
  const disps: Disp[] = [];
  let stations = 0;
  const add = (id: string, title: string, verb: string, sp: { x: number; z: number; hw: number; hd: number }, make: () => Disp, bubbleY: number): void => {
    try {
      const d = make();
      kit.station({ id, title, pos: [sp.x, sp.z], object: d.object, pedestal: 'none', collide: 0, reach: Math.min(Math.max(sp.hw, sp.hd) + 1.6, 4.2), spot: false, verb, bubbleY, experience: d.experience });
      disps.push(d);
      stations++;
    } catch (e) {
      console.error(`[ship:gas] ${id} 을(를) 짓지 못했어요`, e);
    }
  };
  add('ship-lng-why', GAS.why.title, GAS.ui.why.verb, SPOT.why, () => buildWhy(c), 3.2);
  add('ship-lng-tank', GAS.tank.title, GAS.ui.tank.verb, SPOT.tank, () => buildTank(c), 3.3);
  add('ship-lng-twofold', GAS.twofold.title, GAS.ui.twofold.verb, SPOT.twofold, () => buildTwofold(c), 2.85);
  add('ship-boil-off', GAS.boil.title, GAS.ui.boil.verb, SPOT.boil, () => buildBoil(c), 3.0);
  add('ship-flng-flow', GAS.flow.title, GAS.ui.flow.verb, SPOT.flow, () => buildFlow(c), 3.0);
  add('ship-flng-prelude', GAS.prelude.title, GAS.ui.prelude.verb, SPOT.prelude, () => buildPrelude(c), 3.0);
  add('ship-now-flng', GAS.now.title, GAS.ui.now.verb, SPOT.now, () => buildNow(c), 3.0);
  try {
    buildWalls(c);
  } catch (e) {
    console.error('[ship:gas] 벽 패널·바다 그림을 짓지 못했어요', e);
  }
  return {
    stations,
    update(dt, t) {
      for (const d of disps) d.update(dt, t);
    },
    dispose() {
      disps.forEach((d) => d.dispose());
      disps.length = 0;
    }
  };
}
