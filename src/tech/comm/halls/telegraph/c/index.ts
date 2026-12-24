// 전신관 C 구역 「바다를 건너다」(1850 ~ 1869) — 구역 작업자 몫. 지금은 빈 껍데기(주인이 만듦).
//
// ── 지킬 약속(주인이 정함, 지우지 말고 아래에 덧붙인다) ──
// - 꼴: `export function buildZoneC(c: Ctx): Zone` (Ctx 는 ../common.ts, Zone 은 ../zone.ts). stations = 이 구역이 단 본 전시대 수(3).
// - 자리: x 12.7 ~ 21.3, z −13.4 ~ 13.4 (방 64×28×7, 가운데 [0,0], 북쪽 = −z, 시간은 서 → 동). 이 밖에 물체·충돌을 두지 않는다.
//   비워 둘 곳(주인이 쓴다): 가운데 통로 z −2.4 ~ 2.4 / 바닥 띠 x 12 ± 0.7, x 22 ± 0.7 / 구역 입구 패널 x 12 ~ 13, z 9.0 ~ 11.8 /
//   천장 y 6.3 위 / 북·남 벽 위쪽 y 4.6 ~ 5.4(관 전체를 따라 걸린 전신 기둥과 선). 벽 패널은 y 4.4 아래로.
// - 전시대 id 와 권하는 자리(바꿔도 되지만 통로·빈자리 규칙은 지킨다):
//   telegraph-cable-insulation [14.6, -6.5] · telegraph-cable-signal [17.0, 6.5] · telegraph-cable-atlantic [19.6, -7.0](배와 바다 모형이 크면 북쪽 벽 쪽으로)
//   등록은 c.kit.station({...}) 로 직접(받침 없는 전시대는 ../common.ts 의 addStation·Exp 를 써도 된다). 가까이 갔을 때 맞는 전시대가 열리게 reach 를 맞춘다.
// - 글: 화면 글은 모두 ../data.ts 의 `C` 묶음(C.insulation·C.signal·C.atlantic)에서 읽는다. 이 폴더에 화면 글을 쓰지 않는다.
//   글을 고쳐야 하면 고치지 말고 보고한다.
//   판정(docs/tech-text/comm/_rulings.md 둘째 묶음): 거울 검류계의 감은 틀·눈금자, 케이블 통·풀어내는 바퀴 같은 값 표에 없는 부품 이름은 쓰지 않는다
//   (이름표는 data.ts 의 labels 만). 「적어도 100달러」처럼 글쓴이가 새로 계산한 값은 글로 쓰지 않는다 — 체험 화면의 요금 셈(낱말 수 × 10달러,
//   열 낱말보다 적으면 열 낱말 값)은 체험 계산이므로 noteEl('exp') 를 붙여 보여 준다. 약속 부호 예시 낱말은 이 폴더에서 영문·한글 없이 만들지 말고
//   data.ts 에 넣어 달라고 보고하거나, 낱말 「수」만으로 체험을 짠다. 번짐 그림·새는 정도에는 noteEl/note3d('simple' 또는 data.ts 의 model 문장).
// - 공용 부품: 기둥 발명품(해저 케이블) — 여섯 물음 카드 src/tech/shared/sixCard.ts(sixCard(x.panel.body, C.….six, …)),
//   분해 보기 src/tech/shared/explode.ts(케이블 단면: 쇠줄 → 삼베 → 구타페르카 → 구리선을 바깥부터), 꼬리표 src/tech/shared/note.ts,
//   사진은 src/tech/shared/photo.ts 의 photosFor(COMM_PHOTOS, 전시대 id) 로 걸어 두기만 한다(표에 없으면 보이지 않는다).
// - 재질·도우미: ../common.ts(Ctx·M(copper·gutta·hemp·iron·current…)·roundPlinth·boxPlinth·deskPlinth·light·tagSheet·TagBag·Board·Exp·addStation·pickOn·fitView·rod·wire).
//   common.ts 는 고치지 말고 모자라면 이 폴더에 만든다. 구역 색 C_COLOR(바다 청록), 빛 SEA.
//   움직이지 않는 메시는 c.statics 에 넣는다 — 주인이 buildZoneC 뒤에 합친다(mergeStatic + collapseStatics).
//   움직이는 것은 c.kit.root 에 따로 단다. kit.panel 패널·받침·바닥 빛은 주인이 마지막에 합친다.
//   정적 이름표는 TagBag 하나에 모아 구역마다 한 번 flush(그리기 호출 1).
// - 그리기 호출: 이 구역 60 안쪽(위 시점 기준, 관 전체 300 이하). 그림자 조명은 쓰지 않는다. 전시 조명은 light(c, …) 로 4개 안쪽.
// - 분위기: 1850~1860년대 케이블 공장·배 — 쇠줄 감은 케이블 뭉치, 밧줄, 바다빛. 실물 비례: 그레이트 이스턴호는 길이 약 211 m(V1-161)에 맞춘 축소 모형,
//   바다 폭은 크게 줄였다는 C.atlantic.seaNote, 케이블 굵기는 C.insulation.sizeNote 를 3D 꼬리표로.
// - 체험: 조작 → 눈에 보이는 결과 → 실패하면 까닭(data.ts 의 fail… 문장) → 성공 글. 쉬움/보통, 「시범 보기」. 폰 390×844 에서 모형과 조작 칸이 함께 보이게.
// - 오개념 금지: 전류는 가운데 구리선을 따라 흐르고 새는 전류는 감싸개를 지나 물로, 단면 순서는 안 → 밖(구리선·구타페르카·삼베·쇠줄).
// - 체험 exit() 에서 바꾼 것을 모두 되돌린다. 밝은/어두운 두 모드는 c.bright 로 고른다.
// - 다른 폴더(주인 파일·a/·d/·b/·office/)는 고치지 않는다.

import type { Ctx } from '../common';
import type { Zone } from '../zone';
import { buildDress } from './dress';
import { buildInsulation } from './insulation';
import { buildSignal } from './signal';
import { buildAtlantic } from './atlantic';

type Part = { stations: number; update(dt: number, t: number): void };

/** 전시 하나가 짓다가 멈춰도 구역은 열리게 하나씩 감싼다 */
export function buildZoneC(c: Ctx): Zone {
  const parts: Part[] = [];
  const safe = (f: () => Part, name: string): void => {
    try {
      parts.push(f());
    } catch (e) {
      console.error(`[전신관 바다 구역] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  safe(() => ({ stations: 0, ...buildDress(c) }), 'dress');
  safe(() => buildInsulation(c), 'insulation');
  safe(() => buildSignal(c), 'signal');
  safe(() => buildAtlantic(c), 'atlantic');
  return {
    stations: parts.reduce((s, p) => s + p.stations, 0),
    update(dt, t) {
      for (const p of parts) p.update(dt, t);
    },
    dispose() {
      parts.length = 0;
    }
  };
}
