// 셋째 구역 전용 낱말·안내 글(체험 조작 안내·까닭 글). 사실 문장은 data.ts 의 TEXT.web 글에서 그대로 가져오고, 여기는 단추 이름·안내·연습용 이름뿐이다.
// 새 사실은 더하지 않는다.

import { TEXT } from '../data';

const W = TEXT.web.web;

/** 문장 나누기(「~요.」 뒤 빈칸에서) */
const sents = (t: string): string[] => t.split(/(?<=요\.)\s+/).filter(Boolean);

const d0 = sents(W.desc[0]!);
const d1 = sents(W.desc[1]!);
const d2 = sents(W.desc[2]!);
const alsoFirst = sents(W.also)[0]!;

export interface Doc {
  id: string;
  title: string;
  addr: string;
  body: string[];
  /** 연결 고리(to 가 null 이면 주소가 없는 끊긴 고리) */
  links: { text: string; to: string | null }[];
}

export const DOCS: Doc[] = [
  {
    id: 'home',
    title: '웹이란',
    addr: 'info.cern.ch',
    body: [d1[0]!, alsoFirst],
    links: [
      { text: '웹의 시작', to: 'start' },
      { text: '브라우저', to: 'browser' }
    ]
  },
  {
    id: 'start',
    title: '웹의 시작',
    addr: '연습.웹/시작',
    body: [d0[0]!, d0[1]!, d0[2]!],
    links: [
      { text: '브라우저', to: 'browser' },
      { text: '모두에게 열린 웹', to: 'open' },
      { text: '처음으로', to: 'home' }
    ]
  },
  {
    id: 'browser',
    title: '브라우저',
    addr: '연습.웹/브라우저',
    body: [d0[2]!, d2[0]!, d2[1]!],
    links: [
      { text: '모두에게 열린 웹', to: 'open' },
      { text: '웹의 시작', to: 'start' }
    ]
  },
  {
    id: 'open',
    title: '모두에게 열린 웹',
    addr: '연습.웹/열린-웹',
    body: [d1[1]!],
    links: [
      { text: '처음으로', to: 'home' },
      { text: '더 알아보기', to: null }
    ]
  }
];

export const T = {
  korea: {
    timeLabel: '시간 띠',
    startEnd: ['1982년 5월', '1994년 6월'] as [string, string],
    notYet: '아직 일반 가입자는 없어요.',
    barsRule: '막대 눈금이 고르지 않아요. 서로 다른 것의 값이에요. 같은 것끼리 견주지 않아요.',
    barPick: '막대를 눌러 봐요',
    barsHint: '막대를 눌러 자세히 봐요.',
    mapHint: '시간 띠를 끌어 보세요. 1982년 5월에는 두 곳만 이어졌어요.',
    spreadNow: '일반 가입자의 집이 선으로 이어지고 있어요.',
    link1982: '서울대와 구미의 한국전자기술연구소가 이어졌어요.',
    homes: '일반 가입자',
    twoSites: ['서울대', '구미'] as [string, string],
    speedLabel: '1초에 보내는 비트',
    ref: '참고'
  },
  web: {
    modes: ['연결 고리 따라가기', '웹일까, 인터넷일까', '전자 우편 주소'] as [string, string, string],
    modeEasy: '쉬움',
    modeNormal: '보통',
    seen: (n: number, m: number): string => `본 문서 ${n} / ${m}`,
    address: '웹 주소',
    practiceAddr: '첫 웹 사이트 주소만 실제 주소예요. 나머지 주소는 연습용이에요.',
    startHint: '문서 안의 연결 고리를 눌러 다른 문서로 건너가 봐요.',
    fetching: '인터넷 길로 조각이 오가며 문서를 가져와요.',
    homeBtn: '처음으로',
    dead: '끊긴 고리',
    sortHint: '카드마다 「웹」이나 「인터넷」 칸을 골라요.',
    sortLeft: (n: number): string => `남은 카드 ${n}장`,
    sortRight: {
      doc: '웹 문서는 인터넷 위에서 문서를 주소와 연결 고리로 잇는 웹의 것이에요.',
      browser: '브라우저는 웹 문서를 열어 보여 주는 프로그램이라 웹 쪽이에요.',
      mail: '전자 우편은 웹이 아니라 인터넷 위의 다른 쓰임이에요.',
      piece: '조각은 인터넷 길을 오가는 것이에요.',
      road: '인터넷 길(선)은 웹 문서를 가져올 때도 쓰는 아래층이에요.'
    },
    sortWrong: {
      doc: '웹 문서는 인터넷 길이 아니라 웹 쪽이에요.',
      browser: '브라우저는 웹 문서를 열어 보여 주는 프로그램이라 웹 쪽이에요.',
      piece: '조각은 웹 문서를 가져올 때 인터넷 길을 오가는 것이라 인터넷 쪽이에요.',
      road: '인터넷 길은 웹이 올라타는 아래층이라 인터넷 쪽이에요.'
    },
    mailTitle: '전자 우편 주소 만들기',
    mailHint: '사람 이름과 컴퓨터 이름을 고르고 「@ 넣기」를 눌러요.',
    mailPerson: '사람 이름(연습용)',
    mailComputer: '컴퓨터 이름(연습용)',
    mailBtn: '@ 넣기',
    mailSend: '보내기',
    mailDone: (a: string): string => `「${a}」 주소로 보냈어요. 전자 우편은 인터넷 길을 지나가요.`,
    mailNeed: '먼저 「@ 넣기」를 눌러 주소를 만들어요.',
    mailMade: (a: string): string => `주소 「${a}」가 만들어졌어요. 사람 이름과 컴퓨터 이름 사이에 @ 기호를 넣는 꼴이에요.`,
    persons: ['지민', '서준', '하은'],
    computers: ['학교', '도서관', '집'],
    webLayer: '웹 층',
    netLayer: '인터넷 층',
    mailBox: '우편함',
    to: '받는 사람'
  },
  fiber: {
    angleLabel: '들어가는 각도',
    fromNormal: '수직선에서 잰 각',
    degree: (v: number): string => `${v}도`,
    shootBtn: '빛 쏘기',
    start: '들어가는 각도를 바꿔 보고 「빛 쏘기」를 눌러요.',
    trapped: '새는 빛이 없어요. 빛이 코어 안에서 계속 되돌아와요.',
    leaking: '경계면에서 빛이 밖으로 빠져나가요.',
    bend: '유리에서 둘레로 나가는 빛은 수직선에서 멀어지는 쪽으로 꺾여요.',
    noCrit: '둘레 굴절률이 코어와 같거나 더 커서 임계각이 없어요.',
    critNow: (d: number): string => `임계각 약 ${d}도`,
    easyFixed: '쉬움: 코어 굴절률 1.5, 둘레(공기) 굴절률 1.0으로 정해져 있어요.',
    normalHint: '보통: 두 굴절률도 바꿀 수 있어요. 둘레 굴절률을 코어보다 크게 하면 임계각이 없어요.',
    coreN: (n: number): string => n.toFixed(2),
    outerN: (n: number): string => n.toFixed(2),
    crossTitle: '유리줄을 세로로 자른 모양',
    inLabel: '들어가는 빛',
    endLabel: '끝',
    endBright: '끝에 닿은 빛',
    modes: ['쉬움', '보통'] as [string, string],
    near: '임계각에 가까워요. 조금 더 키워 봐요.'
  },
  sub: {
    tabs: ['첫 광섬유 케이블', '오늘의 통신량', '지금의 광케이블'] as [string, string, string],
    sendBtn: '빛 보내기',
    lightTip: '케이블 속에서 빛 점이 오가요.',
    tenX: '약 열 배',
    oldCopper: '그 전의 마지막 구리 케이블',
    firstFiber: '1988년 12월 첫 광섬유 케이블',
    calls: '전화 약 4만 통화를 한꺼번에',
    ring99: '약 99퍼센트',
    ringNote: '추정',
    ringLabel: '세계 인터넷 통신량 가운데 바다 밑 케이블이 나르는 몫',
    ny: '뉴욕',
    london: '런던',
    sec007: '약 0.07초',
    rt: '갔다가 돌아오는 데',
    land1: '대륙',
    land2: '대륙',
    section: '케이블 단면(원리 그림)',
    sectionHint: '떼어 보기로 보호 껍질과 광섬유를 나눠 봐요.',
    start: '탭을 눌러 세 가지를 차례로 봐요.',
    seaLabel: '바다'
  },
  quiz: {
    board: '컴퓨터·인터넷관 퀴즈',
    sub: '여섯 문제',
    hint: '가까이 가서 눌러 봐요'
  }
};
