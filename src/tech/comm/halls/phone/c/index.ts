// 전화관 구역 C(구역 C 작업자 몫): 누름 단추 전화 · 전화관 퀴즈.
// ───────── 약속(주인이 정함 — 바꾸려면 주인과 먼저 맞춘다) ─────────
// 내보낼 함수: export function buildC(c: Ctx): Zone
//   - c 는 주인이 index.ts 에서 makeCtx(kit, 'phone:c') 로 만들어 넘긴다. 움직이지 않는 것은 c.statics 에 넣으면
//     주인이 다 지은 뒤 합친다(mergeStatic + collapseStatics). 움직이는 것은 c.kit.root 또는 자기 묶음에.
//   - 돌려주는 Zone.stations = 이 구역이 단 본 전시대 수(다 지으면 2). 짓다가 멈춘 전시대는 빼고 센다.
//   - 전시대마다 try/catch 로 감싸 하나가 멈춰도 관이 뜨게 한다.
// 전시대 2개(id·자리는 zone.ts 의 SLOTS — 자리 반지름 r 안에, 가운데 통로 |z| < AISLE 밖에):
//   phone-tone SLOTS['phone-tone'] [17.4, −6.2] r 1.7  남쪽(+z)을 봄   글 TEXT.tone
//   phone-quiz SLOTS['phone-quiz'] [19.8, 6.2]  r 1.4  북쪽(−z)을 봄   글 TEXT.quiz(6문제, 정답 자리 2·4·1·3·4·2 그대로)
//     퀴즈는 kit.station({ id, title, pos, object, pedestal: 'none', verb: TEXT.quiz.verb, quiz: TEXT.quiz.items, … }) 로 단다
//     (본보기: src/lee/halls/chip/room.ts 의 quizStation).
// 글 묶음: data.ts 의 TEXT.tone·TEXT.quiz 는 이 작업자 몫(묶음 안에서는 고쳐도 됨 — 글 초안 docs/tech-text/comm/phone.md 와
//   판정 _rulings.md 안에서, 새 사실 금지). 공용 낱말은 TEXT.ui(읽기만). 다른 묶음은 고치지 않는다.
// 도우미: ../common 의 Exp·hangPhoto·panelPhotos·addStation·statusLine·holdButton·levelChoice·Demo·pickOn·Board·TagBag·woodPlinth·light·frontView,
//   재질 c.M, 색 C_COLOR·C_LAMP·CURRENT·SOUND. 공용 부품 src/tech/shared(sixCard·note·explode·photo).
//   사진은 photosFor(COMM_PHOTOS, '<전시대 id>') 로 걸어 두기만(표에 없으면 나오지 않음).
// 분위기: 1960년대 — 밝은 플라스틱·형광등빛(C_LAMP). 소리를 내면 학생이 단추를 누를 때만(저절로 울리지 않게), 소리 없이도 막대·물결로 알 수 있게.
// 그리기 호출: 이 구역 전체 40 안쪽(위 시점, 합친 뒤).
// 주인 몫(여기서 하지 않음): 방 벽·바닥·조명·「1963」 띠·구역 입구 패널·나가는 패널과 전파관 문.
// ──────────────────────────────────────────────────────────────
import { type Ctx, TagBag } from '../common';
import type { Zone } from '../zone';
import type { Part } from '../b2/util';
import { buildTone } from './tone';
import { buildQuiz } from './quiz';

export function buildC(c: Ctx): Zone {
  const tags = new TagBag(0.1, 'phone:ctags');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error('[전화관] 단추 구역의 전시를 짓지 못했어요', name, e);
    }
  };
  safe(buildTone, 'tone');
  safe(buildQuiz, 'quiz');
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
