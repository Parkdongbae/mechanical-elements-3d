// 신호와 글의 관 구역 B 「글과 인쇄」(구역 B 작업자 몫 — 지금은 빈 껍데기라 관은 이 구역 없이 열린다).
// ───────── 약속(주인이 정함 — 바꾸려면 주인과 먼저 맞춘다) ─────────
// 내보낼 함수: export function buildPrint(c: Ctx): Zone
//   - c 는 주인이 index.ts 에서 makeCtx(kit, 'signal:print') 로 만들어 넘긴다. 움직이지 않는 것은 c.statics 에 넣으면
//     주인이 다 지은 뒤 합친다(mergeStatic + collapseStatics). 움직이는 것은 c.kit.root 또는 자기 묶음에.
//   - 돌려주는 Zone.stations = 이 구역이 단 본 전시대 수(다 지으면 4). 짓다가 멈춘 전시대는 빼고 센다.
//   - 전시대마다 try/catch 로 감싸 하나가 멈춰도 관이 뜨게 한다(본보기: src/tech/comm/halls/phone/b2/index.ts).
// 전시대 4개(id·자리는 zone.ts 의 SLOTS — 자리 반지름 r 안에, 가운데 통로 |z| < AISLE(2.2) 밖에):
//   signal-type-wax     SLOTS['signal-type-wax']     [−3.0, −6.4] r 1.9  남쪽(+z)을 봄  글 TEXT.typeWax     금속 활자 기둥 1/3(왜·누가·언제·어떻게 만들었나, 순서 맞추기 체험, 분해 보기)
//   signal-type-press ★ SLOTS['signal-type-press']   [0.8, 6.8]   r 2.4  북쪽(−z)을 봄  글 TEXT.typePress   금속 활자 기둥 2/3(주인공 체험: 판 짜기·먹 바르기·찍기·풀어 닦기,
//                                                                                                     거꾸로 새기는 까닭, 쉬움/보통·시범·실패 넷 — 활자 체험 낱말 「소식」)
//   signal-type-compare SLOTS['signal-type-compare'] [3.6, −6.4]  r 1.9  남쪽(+z)을 봄  글 TEXT.typeCompare 금속 활자 기둥 3/3(연도 막대 끌기, 손 주형 분해 보기)
//   signal-news         SLOTS['signal-news']         [6.6, 6.4]   r 1.6  북쪽(−z)을 봄  글 TEXT.news        신문(사진 전시 + 달력 가벼운 조작)
// 글 묶음: data.ts 의 TEXT.typeWax·TEXT.typePress·TEXT.typeCompare·TEXT.news 는 이 작업자 몫(묶음 안에서는 고쳐도 됨 — 글 초안
//   docs/tech-text/comm/signal.md 와 판정 _rulings.md 안에서, 새 사실 금지). 공용 낱말은 TEXT.ui(읽기만). 다른 묶음은 고치지 않는다.
//   판정: 『직지』와 구텐베르크의 영향 관계는 쓰지 않고 연도 막대 위에 나란히 보여 주기만. 「~는 쓰지 않았어요」 같은 내부 지침 문장은 화면에 넣지 않는다.
//   크기 근거가 없는 모형에는 꼬리표 noteEl('size')(「크기는 실제와 달라요」), 체험용 낱말에는 noteEl('practice').
// 사진(src/tech/comm/photos.ts — 표에 있는 것만 나온다): signal-jikji-replica-plate·signal-metal-type → signal-type-press,
//   signal-jikji-pages·signal-gutenberg-press → signal-type-compare. hangPhoto(c, '<전시대 id>', …)·panelPhotos(p, '<전시대 id>') 로 건다.
// 도우미: ../common 의 Exp·hangPhoto·panelPhotos·addStation·statusLine·holdButton·levelChoice·Demo·pickOn·Board·TagBag·woodPlinth·light·frontView·
//   person·rod·canvasTex·creamBack·inkCss, 재질 c.M(wood·woodLight·hanji·sumi·brass·copper·iron·paper·stone …), 색 B_COLOR·B_LAMP.
//   공용 부품 src/tech/shared(sixCard·note·explode·photo). 주인공 체험의 전용 장면은 x.isolate(group) 으로(본보기: ../fire/play.ts, 방 밖 자리 [0, 0, 120] 은 이 구역 몫).
// 분위기: 인쇄소 — 짙은 붉은 나무 작업대·활자 상자·한지 더미·먹 단지, 등잔빛(B_LAMP). 장난감처럼 보이지 않게 실물 비례.
// 그리기 호출: 이 구역 전체 75 안쪽(위 시점, 합친 뒤). 이름표는 TagBag 한 판으로, 같은 재질은 c.P.get 같은 이름으로,
//   분해 보기 부품처럼 따로 그려야 하는 것은 체험 중에만 보이게(걷는 동안은 합친 겉모습).
// 주인 몫(여기서 하지 않음): 방 벽·바닥·조명·구역 B 바닥 띠(x = −6)·구역 입구 패널(x −5.1, z 4.7)·벽 패널·벽 무늬.
// ──────────────────────────────────────────────────────────────
//
// ── 구역 B 작업자가 지은 것 ──
// wax.ts(직지의 금속 활자 만들기) · press.ts(★ 활자 짜고 먹 바르고 찍기) · compare.ts(직지와 구텐베르크 견주기) · news.ts(신문) ·
// util.ts(far/ 도우미 다시 내보내기) · text.ts(data.ts 에 없는 단추 이름·안내). 전시대마다 try/catch.
import { type Ctx, TagBag } from '../common';
import type { Zone } from '../zone';
import type { Part } from './util';
import { buildWax } from './wax';
import { buildPress } from './press';
import { buildCompareType } from './compare';
import { buildNews } from './news';

export function buildPrint(c: Ctx): Zone {
  const tags = new TagBag(0.08, 'signal:print:tags');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error('[신호와 글의 관] 글과 인쇄 구역의 전시를 짓지 못했어요', name, e);
    }
  };
  safe(buildWax, 'wax');
  safe(buildPress, 'press');
  safe(buildCompareType, 'compare');
  safe(buildNews, 'news');
  tags.flush(c.kit.root);
  return {
    stations: parts.reduce((n, p) => n + p.stations, 0),
    update(dt, t) {
      for (const p of parts) p.update(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
    }
  };
}
