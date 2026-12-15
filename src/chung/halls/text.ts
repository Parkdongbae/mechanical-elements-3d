// 빈 관(「준비 중」) 글 — 관을 만들면 그 관의 data.ts 로 옮긴다.

import type { ChungHallId } from '../../musk/types';
import type { PlaceholderText } from '../../musk/kit/placeholder';

const SOON = '준비 중이에요';
const LOBBY = '박물관 로비';

export const PLACEHOLDER: Record<ChungHallId, PlaceholderText> = {
  build: {
    title: '건설관',
    intro: ['길과 댐, 바다 위 항구를 어떤 기술로 지었는지 살펴보는 관이에요.', '경부고속도로, 소양강댐, 주베일 산업항, 서산 방조제의 유조선 공법을 다룰 거예요.'],
    panel: '도로를 층층이 쌓는 법, 흙과 돌로 쌓는 댐, 바다 건너 나른 철골 탑, 배를 가라앉혀 물살을 막은 방법을 체험으로 꾸미고 있어요.',
    soon: SOON,
    lobby: LOBBY
  },
  ship: {
    title: '조선관',
    intro: ['큰 배를 어떻게 만들고 띄우는지 살펴보는 관이에요.', '울산 조선소의 시작, 블록 공법과 도크, 골리앗 크레인, 그리고 지금의 배를 다룰 거예요.'],
    panel: '철판을 잘라 블록을 만들고, 크레인으로 도크에 올리고, 물을 채워 배를 띄우는 과정을 체험으로 꾸미고 있어요.',
    soon: SOON,
    lobby: LOBBY
  },
  car: {
    title: '자동차관',
    intro: ['자동차 수리 공장에서 고유 모델 자동차까지의 기술을 살펴보는 관이에요.', '포니의 동력 전달, 조립 라인, 지금의 전기차와 수소전기차를 다룰 거예요.'],
    panel: '엔진에서 바퀴까지 힘이 전해지는 길, 컨베이어를 따라 차가 완성되는 순서를 체험으로 꾸미고 있어요.',
    soon: SOON,
    lobby: LOBBY
  },
  steel: {
    title: '제철관',
    intro: ['쇳물에서 자동차 강판이 되기까지를 살펴보는 관이에요.', '고로와 전기로, 연속 주조와 압연, 자동차 강판을 다룰 거예요.'],
    panel: '철광석에서 산소를 떼어 내는 고로, 고철을 녹이는 전기로, 롤 사이를 지나며 얇아지는 강판을 체험으로 꾸미고 있어요.',
    soon: SOON,
    lobby: LOBBY
  },
  robot: {
    title: '로보틱스관',
    intro: ['지금의 현대자동차그룹이 만드는 로봇의 원리를 살펴보는 관이에요.', '모두 정주영 회장이 세상을 떠난(2001) 뒤의 일이에요.'],
    panel: '네 발 로봇이 넘어지지 않고 걷는 원리, 사람형 로봇의 관절, 일하는 사람을 돕는 착용 로봇을 체험으로 꾸미고 있어요.',
    soon: SOON,
    lobby: LOBBY
  },
  more: {
    title: '전자·의료관',
    intro: ['반도체, 엘리베이터, 병원의 기술을 살펴보는 관이에요.', '메모리 칩이 0과 1을 저장하는 방법, 엘리베이터의 균형추를 다룰 거예요.'],
    panel: '글자가 0과 1로 바뀌어 칩에 저장되는 모습, 균형추가 전동기의 일을 덜어 주는 원리를 체험으로 꾸미고 있어요.',
    soon: SOON,
    lobby: LOBBY
  }
};
