// 셋째 구역 「인터넷이 퍼지다」(구역 작업자 몫) — 우리나라 인터넷 · 월드 와이드 웹 · 광섬유 · 바다 밑 광케이블 · 퀴즈.
//
// ── 약속(주인이 정함) ──
// 내보낼 함수: `export function buildWeb(c: Ctx): Zone`(이름·꼴을 바꾸지 않는다). index.ts 가 makeCtx(kit, 'net:web') 로 만든
//   자기 정적 묶음을 넘기고, 다 지은 뒤 그 묶음을 mergeStatic + collapseStatics 한다(작업자는 합치지 않아도 된다).
// 전시대 다섯(id · 자리는 zone.ts SLOTS 그대로, 자리 반지름 r 안에만 짓는다):
//   'net-korea'     [13.0,  6.2] r 1.9, 남쪽 줄(북쪽을 봄) — 우리나라 인터넷(서울대–구미 연결, 시간 띠, 「시대마다 1초에 보낼 수 있던 양」 막대)
//   'net-web'       [14.6, −6.2] r 1.9, 북쪽 줄(남쪽을 봄) — 월드 와이드 웹(문서 카드·연결 고리, 웹 층/인터넷 층, 「웹일까, 인터넷일까」)
//   'net-fiber'     [18.0,  6.2] r 1.9, 남쪽 줄(북쪽을 봄) — 광섬유: 빛이 갇히는 까닭(들어가는 각도·굴절률 손잡이)
//   'net-submarine' [19.8, −6.2] r 1.9, 북쪽 줄(남쪽을 봄) — 바다 밑 광케이블(위성 견줌은 빼라는 판정)
//   'net-quiz'      [22.8,  6.4] r 1.4, 남쪽 줄(북쪽을 봄) — 퀴즈 전시대(kit.station 의 quiz: TEXT.quiz, 6문제 정답 자리 그대로)
//   돌려주는 Zone.stations = 5. 전자 우편은 따로 전시대를 두지 않는다(net-arpanet-first 의 「그래서」와 net-web 의 분류 카드·@ 주소 만들기가 다룬다).
// 글 묶음: TEXT.web.korea · TEXT.web.web · TEXT.web.fiber · TEXT.web.submarine · TEXT.quiz · TEXT.quizTitle · TEXT.quizId(data.ts). 모자란 낱말은 ./text.ts.
// 파일: korea.ts · web.ts · fiber.ts · submarine.ts · quiz.ts · logic.ts(순수 계산) · text.ts(낱말·문서 글)

import { type Ctx, TagBag } from '../common';
import type { Zone } from '../zone';
import type { Part } from '../bits/util';
import { buildKorea } from './korea';
import { buildWebStation } from './web';
import { buildFiber } from './fiber';
import { buildSubmarine } from './submarine';
import { buildQuiz } from './quiz';

export function buildWeb(c: Ctx): Zone {
  const tags = new TagBag(0.1, 'net:wtags');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error('[컴퓨터·인터넷관] 셋째 구역의 전시를 짓지 못했어요', name, e);
    }
  };
  safe(buildKorea, 'korea');
  safe(buildWebStation, 'web');
  safe(buildFiber, 'fiber');
  safe(buildSubmarine, 'submarine');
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
