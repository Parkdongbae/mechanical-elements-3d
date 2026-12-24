// 전파관 구역 D 「그림을 싣다」(구역 D 작업자 몫): ★ 그림을 줄로 나누어 보내기(닙코 원판) · 텔레비전, 보내는 쪽의 발달 ·
// 우리나라 텔레비전의 시작 · 전파관 퀴즈.
// ───────── 약속(주인이 정함 — 바꾸려면 주인과 먼저 맞춘다) ─────────
// 내보낼 함수: export function buildD(c: Ctx): Zone
//   - c 는 주인이 index.ts 에서 makeCtx(kit, 'radio:d') 로 만들어 넘긴다. 움직이지 않는 것은 c.statics 에 넣으면
//     주인이 다 지은 뒤 합친다(mergeStatic + collapseStatics). 움직이는 것은 c.kit.root 또는 자기 묶음에.
//   - 돌려주는 Zone.stations = 이 구역이 단 본 전시대 수(다 지으면 4). 짓다가 멈춘 전시대는 빼고 센다.
//   - 전시대마다 try/catch 로 감싸 하나가 멈춰도 관이 뜨게 한다(본보기: ../a/index.ts 의 safe).
// 전시대 4개(id·자리는 ../zone.ts 의 SLOTS — 자리 반지름 r 안에, 가운데 통로 |z| < AISLE(2.2) 밖에):
//   radio-scan       SLOTS['radio-scan']       [22.0, −7.6] r 2.8  남쪽(+z)을 봄   글 TEXT.scan       ★ 주인공 체험(전용 장면: 닙코 원판 실험대)
//   radio-tv-history SLOTS['radio-tv-history'] [20.8, 7.0]  r 1.9  북쪽(−z)을 봄   글 TEXT.tvHistory  사진 전시 + 연표 끌기
//   radio-kr-tv      SLOTS['radio-kr-tv']      [25.0, 7.0]  r 1.8  북쪽(−z)을 봄   글 TEXT.krTv       사진 전시 + 연표 끌기
//   radio-quiz       SLOTS['radio-quiz']       [27.0, −6.8] r 1.4  남쪽(+z)을 봄   글 TEXT.quiz(6문제, 정답 자리 2·4·1·3·2·3 그대로)
//     퀴즈는 kit.station({ id, title, pos, object, pedestal: 'none', verb: TEXT.quiz.verb, quiz: TEXT.quiz.items, … }) 로 단다
//     (본보기: src/lee/halls/chip/room.ts 의 quizStation, src/tech/comm/halls/phone/c/quiz.ts).
// 글 묶음: ../data.ts 의 TEXT.scan·tvHistory·krTv·quiz 는 이 작업자 몫(묶음 안에서는 고쳐도 됨 — 글 초안 docs/tech-text/comm/radio.md 와
//   판정 _rulings.md 안에서, 새 사실 금지). 공용 낱말은 TEXT.ui(읽기만), 다른 묶음은 고치지 않는다.
//   8줄·16줄은 체험용 숫자(꼬리표 「체험용 숫자예요」). 브라운관 속은 이병철·이건희 박물관 화면·가전관으로 잇고 여기서 그리지 않는다.
//   사람 장면은 얼굴을 그리지 않는다(common 의 person 인형). 인물 초상 사진 금지.
// 도우미: ../common 의 Exp·Part·testHook·hangPhoto·panelPhotos·addStation·statusLine·holdButton·levelChoice·subHead·addNote·Demo·pickOn·
//   Board·creamBack·inkCss·TagBag·tagSheet·woodPlinth·roundPlinth·light·frontView·rod·ease·smooth·rng·person·beep·WaveRings·waveTex,
//   재질 c.M(frame·iron·ebonite·glass·glowD·current·wave …), 색 D_COLOR·D_LAMP·CURRENT·WAVE·OK_COLOR·BAD_COLOR.
//   공용 부품 src/tech/shared(sixCard·note·explode·photo). 사진은 photosFor(COMM_PHOTOS, '<전시대 id>') 로 걸어 두기만(표에 없으면 나오지 않음).
//   검증 훅은 testHook('<전시대 id>', { 단계: 함수 }) → window.__radio.
// 분위기: 1930년대 뒤 텔레비전 실험실 — 검은 철·형광등빛(D_LAMP)·화면의 푸른빛. 소리는 학생이 누를 때만.
// 그리기 호출: 이 구역 전체 70 안쪽(위 시점, 합친 뒤).
// 주인 몫(여기서 하지 않음): 방 벽·바닥·천장 등·「그림을 싣다」 주제 띠·구역 입구 패널·벽 패널(「그림을 줄로 나누어요」 북쪽 벽 x 18.8)·
//   촬영 조명 소품(남쪽 벽 x 28.4)·나가는 패널과 컴퓨터·인터넷관 문(동쪽 벽 가운데 — x > 28 의 |z| < 3 은 비워 둘 것).
// ──────────────────────────────────────────────────────────────
import { type Ctx, type Part, TagBag } from '../common';
import type { Zone } from '../zone';
import { decorD } from '../decor';
import { buildScan } from './scan';
import { buildTvHistory } from './tvhistory';
import { buildKrTv } from './krtv';
import { buildQuiz } from './quiz';

export function buildD(c: Ctx): Zone {
  const tags = new TagBag(0.075, 'radio:dtags');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error('[전파관] 그림 구역의 전시를 짓지 못했어요', name, e);
    }
  };
  safe(buildScan, 'scan');
  safe(buildTvHistory, 'tvHistory');
  safe(buildKrTv, 'krTv');
  safe(buildQuiz, 'quiz');
  try {
    decorD(c); // 벽가 시대 소품(검증 담당이 더함 — ../decor.ts)
  } catch (e) {
    console.error('[전파관] 벽가 소품을 짓지 못했어요', e);
  }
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
