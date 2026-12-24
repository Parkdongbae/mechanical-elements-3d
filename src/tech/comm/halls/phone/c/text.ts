// 전화관 구역 C 전용 낱말·안내 글(tone 체험 조작·낱말). 사실은 data.ts 의 TEXT.tone 글 그대로이고, 여기는 조작 안내와 짧은 낱말뿐이다.

import { TEXT } from '../data';

const S = TEXT.tone;

export const T = {
  tone: {
    modeFree: '자유롭게 누르기',
    modeGuess: '소리 맞히기',
    startFree: '단추를 눌러 봐요. 두 소리가 함께 나가고, 아래 물결이 섞여요.',
    startGuess: '두 소리를 듣고 어느 단추인지 눌러 봐요.',
    again: '다시 듣기',
    next: '다음 문제',
    refLow: '기준 소리: 낮은 소리',
    refHigh: '기준 소리: 높은 소리',
    halfHigh: '높은 소리는 맞았어요. 낮은 소리를 다시 들어 봐요.',
    bothWrong: '낮은 소리도 높은 소리도 달라요. 기준 소리를 들어 보며 다시 해 봐요.',
    soundOff: '소리가 꺼져 있어요. 막대의 높이로 비교해 봐요.',
    hearHint: '소리를 듣고 높이를 비교해 봐요. 낮은 소리 네 가지, 높은 소리 세 가지가 있어요.',
    lowName: '낮은 소리',
    highName: '높은 소리',
    mixName: '섞인 소리',
    rowHead: '줄(낮은 소리)',
    colHead: '칸(높은 소리)',
    prompt: '단추를 눌러 봐요',
    guessPrompt: '소리를 듣고 단추를 맞혀 봐요',
    rowN: (i: number): string => `${i}번째 줄`,
    colN: (i: number): string => `${i}번째 칸`,
    keypad: '누름 단추',
    six: {
      use: '누름 단추 하나를 누르면 낮은 무리의 소리 하나와 높은 무리의 소리 하나가 동시에 나가요.',
      first: '미국 벨 시스템이 1963년 11월에 「터치톤」이라는 이름으로 누름 단추 전화를 내놓았어요.',
      build: '줄(낮은 소리) 697Hz는 1·2·3, 770Hz는 4·5·6, 852Hz는 7·8·9, 941Hz는 *·0·#이에요. 칸(높은 소리) 1209Hz는 1·4·7·*, 1336Hz는 2·5·8·0, 1477Hz는 3·6·9·#이에요.',
      next: '컴퓨터·인터넷관'
    }
  },
  quiz: {
    board: '전화관 퀴즈',
    sub: '여섯 문제',
    hint: '가까이 가서 눌러 봐요'
  },
  /** data.ts 글을 그대로 다시 쓰는 곳 */
  model: S.model
};
