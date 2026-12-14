// 로비의 모든 글(연표·안내판·안내 로봇). 숫자·날짜는 docs/musk-facts.md 에서만 가져왔다.

import type { HallId } from './types';

export interface TimelineEvent {
  year: string;
  title: string;
  note: string;
  /** 이 사건과 이어지는 관(없으면 null) */
  hall: Exclude<HallId, 'lobby'> | null;
}

export const TIMELINE: TimelineEvent[] = [
  { year: '1995', title: 'Zip2 창업', note: '인터넷 지도·안내 회사 Zip2를 세웠어요.', hall: null },
  { year: '1999', title: 'X.com 창업', note: '온라인 결제 회사 X.com을 세웠어요. 뒤에 페이팔이 돼요.', hall: null },
  { year: '2002', title: '스페이스X 설립', note: '다시 쓰는 로켓을 만들려고 우주 회사를 세웠어요.', hall: 'spacex' },
  { year: '2004', title: '테슬라 투자', note: '전기차 회사 테슬라에 투자하고 회장이 됐어요. 2008년에는 CEO가 됐어요.', hall: 'tesla' },
  { year: '2008', title: '팰컨 1 궤도 도달', note: '민간 액체연료 로켓 가운데 처음으로 궤도에 올랐어요. 네 번째 시도였어요.', hall: 'spacex' },
  { year: '2013', title: '하이퍼루프 구상', note: '공기를 거의 뺀 관 속을 달리는 교통 구상을 발표했어요. 아직 구상이에요.', hall: 'boring' },
  { year: '2015', title: '1단 로켓 첫 착륙', note: '12월 21일, 팰컨 9의 1단 로켓이 처음으로 돌아와 땅에 섰어요.', hall: 'spacex' },
  { year: '2016', title: '뉴럴링크·보링 컴퍼니', note: '뇌와 컴퓨터를 잇는 회사와 땅속 터널을 파는 회사를 시작했어요.', hall: 'neuralink' },
  { year: '2022', title: '트위터 인수', note: '10월에 트위터를 인수했어요. 2023년에 이름을 X로 바꿨어요.', hall: 'energy' },
  { year: '2023', title: 'xAI 설립', note: '인공지능 「그록」을 만드는 회사 xAI를 세웠어요.', hall: 'energy' },
  { year: '2024', title: '뉴럴링크 첫 사람 이식', note: '1월에 처음으로 사람의 뇌에 장치를 심었어요. 생각만으로 커서를 움직였어요.', hall: 'neuralink' },
  { year: '2026', title: '옵티머스 초기 생산', note: '프리몬트 공장에서 사람 모양 로봇 옵티머스를 처음 만들기 시작했어요.', hall: 'optimus' },
  { year: '2026', title: '스타링크 약 1만 1천 기', note: '3분기 기준, 약 1만 1천 기의 위성이 지구 가까이를 돌며 인터넷을 이어요.', hall: 'starlink' },
  { year: '2026', title: '스타십 우주선 첫 포획', note: '11월, 발사탑의 젓가락 팔이 돌아온 스타십 우주선을 공중에서 붙잡았어요.', hall: 'spacex' }
];

export const LOBBY_TEXT = {
  name: '로비',
  kicker: '일론 머스크 박물관',
  timelineTitle: '머스크 사업 연표',
  timelineIntro: ['바닥의 빛나는 띠가 1995년부터 2026년까지의 연표예요.', '막대를 움직여 사건을 하나씩 넘겨 보세요. 이어지는 관의 문이 빛나요.'],
  timelineGo: (hall: string) => `「${hall}」 문이 빛나고 있어요`,
  timelineNoHall: '이 사건은 연표에서만 다뤄요',
  sign: {
    kicker: '2026년 12월 기준',
    title: '일론 머스크 박물관',
    body: '둘레의 문 7개가 각 관으로 이어져요. 걸어서 다가가 문 앞에서 E 를 누르면 들어가요. 전시대 앞에서는 E 로 살펴보기!'
  },
  robotName: '안내 로봇',
  robotHello: ['안녕하세요! 저는 박물관 안내 로봇이에요.', '어디부터 볼까요? 관을 고르면 바닥에 길을 비춰 드릴게요.'],
  robotControls: ['걷기: W A S D 또는 방향키 (휴대폰은 왼쪽 아래 막대)', '달리기: Shift', '둘러보기: 화면을 끌기', '살펴보기·들어가기: E (휴대폰은 오른쪽 아래 단추)', '탐험 수첩: 오른쪽 위 — 본 전시와 배지를 확인해요'],
  robotGuide: (hall: string) => `「${hall}」까지 길을 비췄어요. 빛나는 점을 따라가세요!`,
  robotReady: '준비 중',
  exitLabel: '홈으로 나가기',
  exitKicker: 'EXIT'
};

/** 박물관 HUD 단추 글(환경 모드). 단추에는 「누르면 바뀔 모드」를 쓴다 */
export const MUSEUM_UI = {
  toBright: '밝게',
  toDark: '어둡게',
  themeAria: '전시장 밝기 바꾸기(밝은 전시장 / 어두운 전시장)'
};
