// 빈 관(「준비 중」) 글 — 관을 만들면 그 관의 data.ts 로 옮긴다.
// 관 이름은 docs/tech-text/comm/lobby.md 6절(문 이름표), 한 줄 소개는 각 관 글 초안(docs/tech-text/comm/<관>.md)의 관 머리, 벽 패널은 lobby.md 6절의 한 줄.

import type { CommHallId } from '../../../musk/types';
import type { PlaceholderText } from '../../../musk/kit/placeholder';

const SOON = '준비 중이에요';
const LOBBY = '박물관 로비';
const KICKER = '로비';

export const PLACEHOLDER: Record<CommHallId, PlaceholderText> = {
  signal: {
    title: '신호와 글의 관',
    intro: ['전기를 쓰기 전, 사람들은 불과 달리기와 인쇄와 팔 모양으로 소식을 보냈어요.'],
    panel: '불과 말, 금속 활자와 완목 신호탑 — 전기를 쓰기 전의 소식',
    soon: SOON,
    lobby: LOBBY,
    lobbyKicker: KICKER
  },
  telegraph: {
    title: '전신관',
    intro: ['전기로 글을 보내는 길을 따라 걸어요.'],
    panel: '전건을 눌러 모스 부호를 보내고 바다 밑 케이블을 따라가요',
    soon: SOON,
    lobby: LOBBY,
    lobbyKicker: KICKER
  },
  phone: {
    title: '전화관',
    intro: ['소리는 떨림이에요. 그 떨림을 전류로 바꿔 선으로 보내고, 선을 이어 주는 방법이 어떻게 달라졌는지 따라가 봐요.'],
    panel: '목소리가 전류가 되는 길과 교환대로 사람을 잇는 일',
    soon: SOON,
    lobby: LOBBY,
    lobbyKicker: KICKER
  },
  radio: {
    title: '전파관',
    intro: ['눈에 보이지 않는 전파가 선 없이 글을, 소리를, 그림을 실어 나르는 길을 걸어 봐요.'],
    panel: '선 없이 보내는 소리와 그림',
    soon: SOON,
    lobby: LOBBY,
    lobbyKicker: KICKER
  },
  net: {
    title: '컴퓨터·인터넷관',
    intro: ['글자도 소리도 0과 1로 바꾸고, 조각내어 그물로 보내는 길을 따라가요.'],
    panel: '숫자로 바꾸어 조각내 보내는 길',
    soon: SOON,
    lobby: LOBBY,
    lobbyKicker: KICKER
  },
  mobile: {
    title: '이동 통신·위성관',
    intro: ['걸어 다니면서도, 바다 건너에서도 이어지는 길이에요.'],
    panel: '걸어 다니는 전화와 하늘 위의 중계기',
    soon: SOON,
    lobby: LOBBY,
    lobbyKicker: KICKER
  },
  ai: {
    title: '인공지능 관',
    intro: ['규칙을 받던 기계가 본보기로 배우기까지'],
    panel: '규칙을 받던 기계가 본보기로 배우기까지',
    soon: SOON,
    lobby: LOBBY,
    lobbyKicker: KICKER
  }
};
