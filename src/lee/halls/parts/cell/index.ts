// 전기·부품관 「전지」 구역 — cell/ 작업자 몫(주인이 만든 빈 껍데기). 이 폴더 밖은 고치지 않는다. (주인은 이 파일을 더 고치지 않는다.)
//
// 약속(docs/lee-halls-plan.md 전기·부품관 표, docs/lee-text/parts.md, docs/lee-text/_fixes.md):
// - 범위: 다음 세대 북쪽(x −3.2~5.2, z −13.2~−1) + 지금 구역 북쪽 절반(x 6.8~21.4, z −13.2~−0.8). 경계(x = −4, x = 6)의 양쪽 0.8 m(BAND_KEEP)는 주인의
//   바닥 띠·입구 패널 자리라 비워 둔다. 방 벽·바닥·천장·조명·구역 표지·퀴즈·안내도는 주인이 만든다. 남쪽 절반(z > 0.8)은 주인의 부품 구역.
//   북쪽 벽(z = −14)의 x 6~22 구간은 이 구역 몫 — 벽 패널 「이온과 전자의 길」(글은 CELL.wall, `parts-wall-cell`). 서쪽·동쪽 벽은 비어 있다.
// - 꼴: `export function buildCell(c: Ctx): Zone` — c 는 주인이 넘기는 이 구역 전용 Ctx(재질 모음 c.P·c.M 은 관 공용, c.statics 는 이 구역 전용).
//   움직이지 않는 것은 c.statics 에 넣는다(주인이 구역을 다 지은 뒤 mergeStatic + collapseStatics 로 합친다 — 합친 뒤에는 재질 값을 바꿔도 안 바뀐다).
//   움직이거나 색이 바뀌는 것은 c.kit.root 에 직접 붙인다. 돌려주는 Zone.stations = 이 구역이 세운 전시대 수(extra 제외).
//   공용 도우미: ../common(boxPlinth·roundPlinth·light·tagSheet·canvasTex·rod·person …), 체험 글 순서·시범 도우미: ../cap/ui(head·tail·Demo·demoButton — 가져다 써도 된다).
// - 전시대 4개(id 는 이 이름 그대로 — 홈 카드 수·진행 저장에 쓰인다):
//     parts-battery-first  처음 나온 둥근 전지(다음 세대)  — 자리 [1.2, −7.5]
//     parts-battery-flow   ★ 충전·방전 체험(지금)          — 자리 [14.0, −8.5] (가장 큰 전시. 이온 길(파랑 BLUE)·전자 길(주황 ORANGE))
//     parts-battery-shapes 전지의 꼴과 큰 묶음(지금)       — 자리 [10.4, −3.2]
//     parts-solid-state    고체 전해질 전지(계획, 지금)    — 자리 [19.0, −3.4]
//   자리는 범위 안에서 옮겨도 된다. 이 껍데기는 설명 카드(받침만)로 네 전시대를 세워 두었다 — 작업자가 이 파일들을 실제 전시와 체험으로 바꾼다.
// - 글: data.ts 의 `CELL` 묶음만 쓰고 고친다(조작 단추 글도 CELL 에 더한다). TEXT·CAP 묶음은 고치지 않는다. 숫자·날짜는 CELL 에 있는 것(값 표 채택 값)만.
//   판정: 각형 전지는 「가스가 빠져나가는 안전 구멍」까지만(열 폭주 문구 없음) · 전고체는 「계획」 표시를 항상 붙임 · 점 개수는 줄였다고 밝힘 · 체험 숫자는 「모형 값」.
// - 그리기 호출: 관 전체 위 시점 300 이하 — 이 구역에 90쯤 남겼다. 반복 물체는 InstancedMesh, 글자 판은 tagSheet 로 묶는다.
// - 오개념 금지: 충전·방전 모두 이온은 전해질로, 전자는 바깥 회로로(PRD 0절). 흐름은 끝까지 잇고, 틀렸을 때 까닭을 보여 준다.
//
// ── 만든 것(cell/ 작업자) ──
// 전시대 넷(자리는 범위 안에서 옮겼다):
//   parts-battery-first  [1.2, −7.5]   first.ts   — 받침대 위: 키운 통(말린 띠, 「띠 길이」·「펼쳐 보기」) + 실물 크기 원통형 전지·노트북 전지 묶음·노트북
//   parts-battery-flow ★ [14.0, −7.6]  flow.ts·flowExp.ts·cellModel.ts — 사람 키만 한 전지 단면 + 바깥 회로(충전기/전구, 스위치) + 충전량 막대, 체험(쉬움/보통, 시범 보기, 틀린 까닭)
//   parts-battery-shapes [10.0, −3.4]  shapes.ts  — 원통형·각형·주머니형 단면 셋, 빈틈 판, 직렬/병렬 묶음 도해, 북쪽 벽 가까이 컨테이너 크기 저장 장치 모형
//   parts-solid-state    [18.8, −3.4]  solid.ts   — 액체 전해질 단면과 고체 전해질 단면을 나란히(「계획」·「목표」 표지판), 저절로 도는 충전·방전
// 벽 패널 하나(walls.ts, `parts-wall-cell`)와 바닥 구획(floor.ts). 도우미 util.ts. 검증 훅 `window.__battery`(scripts/lee-parts-cell.mjs 가 쓴다).

import type { Ctx } from '../common';
import type { Zone } from '../zone';
import { CELL } from '../data';
import type { Disp } from './util';
import { buildFirst, FIRST_POS } from './first';
import { buildFlow, FLOW_POS } from './flow';
import { buildShapes, SHAPES_POS } from './shapes';
import { buildSolid, SOLID_POS } from './solid';
import { buildWalls } from './walls';
import { buildFloor } from './floor';

export function buildCell(c: Ctx): Zone {
  const kit = c.kit;
  const disps: Disp[] = [];
  let stations = 0;
  // front: 전시대를 알아보는 자리(가까움 판정·「가기」 자리)를 받침 앞쪽으로 당기는 거리. 모형은 제자리에 둔다.
  // side: 알아보는 자리를 동쪽(+x)으로 옮기는 거리(모형은 제자리) — 「가기」 때 뒤따르는 카메라가 옆 전시 너머로 보지 않게
  const place = (id: string, T: { title: string; desc: string[] }, verb: string, pos: [number, number], make: () => Disp, reach: number, bubbleY: number, front = 0, side = 0): void => {
    try {
      const d = make();
      d.object.position.z -= front;
      d.object.position.x -= side;
      kit.station({ id, title: T.title, pos: [pos[0] + side, pos[1] + front], object: d.object, pedestal: 'none', collide: 0, spot: false, reach, bubbleY, verb, desc: T.desc, experience: d.experience });
      disps.push(d);
      stations++;
    } catch (e) {
      console.error(`[parts/cell] ${id} 전시를 짓지 못했어요`, e);
    }
  };
  const V = CELL.verbs;
  try {
    buildFloor(c);
  } catch (e) {
    console.error('[parts/cell] 바닥 구획을 짓지 못했어요', e);
  }
  place('parts-battery-first', CELL.batteryFirst, V.play, FIRST_POS, () => buildFirst(c), 4.2, 1.9);
  // 큰 전지 단면은 받침이 넓어 가운데 자리가 사람이 서는 곳에서 멀다 — 알아보는 자리를 앞으로 2 m 당기고 거리를 줄여,
  // 앞에 선 사람에게 옆 전시(전지의 꼴)보다 먼저 잡히게 한다.
  // 「가기」 자리는 받침 앞 조금 동쪽으로(서남쪽 「전지의 꼴」 전시의 검은 판이 카메라와 사람 사이에 끼지 않게)
  place('parts-battery-flow', CELL.batteryFlow, V.play, FLOW_POS, () => buildFlow(c), 2.6, 3.4, 2.0, 1.2);
  place('parts-battery-shapes', CELL.batteryShapes, V.play, SHAPES_POS, () => buildShapes(c), 4.6, 1.9);
  place('parts-solid-state', CELL.solidState, V.look, SOLID_POS, () => buildSolid(c), 4.4, 2.2);
  try {
    buildWalls(c);
  } catch (e) {
    console.error('[parts/cell] 벽 패널을 짓지 못했어요', e);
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
