// 이병철·이건희 박물관 로비의 모든 글(연표·두 사람이 한 말·삼성 회사 지도·안내판·안내 로봇).
//
// ★ 아직 채우지 않은 자리(사실 대조 전): TIMELINE · QUOTES · COMPANY_MAP.groups 는 「준비 중」 자리 표시만 있다.
//   총지휘가 docs/lee-values.md(원문 대조 값 표)의 「채택」 값으로 채운다. 숫자·날짜·인용문·회사 설명을 값 표 밖에서 지어내지 않는다.
//   값 id 를 항목마다 주석으로 붙인다(정주영 박물관 src/chung/lobbyData.ts 와 같은 방식).
//
// 규칙(docs/lee-museum-prd.md 0절): 산업·기술 사실만, PRD 0절의 「넣지 않는 것」 없음(그 해는 건너뛴다), 꾸밈말 없음,
// 「~해요」체, 호칭 「이병철 창업 회장」(짧게 「이병철」)·「이건희 회장」(짧게 「이건희」), 크기·순위를 부풀리는 말 쓰지 않음(순위는 값 표의 기준 시점과 함께만).

import type { MuseumQuote, TimelineEvent, TimelineText } from '../musk/kit/timeline';
import type { TreeData, TreeDataCompany, TreeDataGroup } from '../chung/companyTree';
import type { LeeHallId, MuseumUiText } from '../musk/types';

/** 시기: 창업 세대(이병철 창업 회장, ~1987) · 다음 세대(이건희 회장, 1987~2020) · 지금(2020 뒤) — PRD 1-1절 */
export type LeeEra = 'founder' | 'second' | 'now';

/** 시기 색(연표 창·나선 길 표시). 회사 상징색이 아닌 박물관 색 */
export const ERA_COLOR: Record<LeeEra, number> = {
  founder: 0xe0b25a, // 따뜻한 금색
  second: 0x7fa8e8, // 중간 하늘색
  now: 0xd8f0ff // 밝고 차가운 색
};

export const ERA_NAME: Record<LeeEra, string> = {
  founder: '창업 세대',
  second: '다음 세대',
  now: '지금'
};

/**
 * 연표 사건 하나. 채우는 꼴:
 * {
 *   // 값 id(예: F03)
 *   year: '연도(값 표 그대로)',
 *   title: '짧은 제목',
 *   floor: '나선 길 이름표에 쓸 아주 짧은 이름',
 *   era: 'founder' | 'second' | 'now',
 *   note: '「~해요」 한두 문장',
 *   hall: '이어지는 관 id' 또는 null,
 *   diff: { before?: '그때는…', beforeLabel: '그때는', did: '이렇게 했어요…', after: '그래서…' },   // PRD 3-0 「그때는 → 이렇게 했어요 → 그래서」 세 칸
 *   tale?: { label: '자서전에 남긴 이야기예요', text: '…' },  // 본인 회고에만 근거한 일화(PRD 0절)
 *   also?: '함께 알아 둘 것',
 *   s?: 0~1  // 나선 길 위 자리(0 = 바닥 출발점, 1 = 꼭대기). 없으면 사건 순서대로 고르게 놓는다
 * }
 * 사건은 연도 순서로 넣는다. 「지금」(2020 뒤) 사건은 두 사람이 한 일처럼 쓰지 않는다.
 */
export interface LeeEvent extends TimelineEvent {
  hall: LeeHallId | null;
  era: LeeEra;
  floor: string;
  s?: number;
}

/** 자리 표시 — 값 표가 나오면 통째로 바꾼다(사건이 둘 이상이어야 연도 막대가 움직인다) */
export const TIMELINE: LeeEvent[] = [
  {
    year: '준비 중',
    title: '창업 세대 연표 준비 중',
    floor: '준비 중',
    era: 'founder',
    note: '사실 확인을 마친 뒤 사건을 채워요. 나선 길의 아래쪽이 앞 시기예요.',
    hall: null,
    s: 0.12
  },
  {
    year: '준비 중',
    title: '다음 세대 연표 준비 중',
    floor: '준비 중',
    era: 'second',
    note: '사실 확인을 마친 뒤 사건을 채워요. 나선 길의 위쪽이 뒤 시기예요.',
    hall: null,
    s: 0.8
  }
];

/**
 * 두 사람이 한 말. 채우는 꼴(값 표 「어록」 절의 판정대로 — 원문을 확인한 말만, 글자·띄어쓰기를 바꾸지 않는다):
 * {
 *   // 값 id
 *   who: 'founder'(이병철이 한 말 탭) | 'second'(이건희가 한 말 탭),
 *   ko: '말(실린 그대로)',
 *   en: null,                       // 영어 원문이 없으면 null
 *   when: '언제·어디서(책 이름이면 『…』)',
 *   context?: '오해하지 않게 붙이는 앞뒤 사정',
 *   event?: 연표 사건 번호,
 *   hall: 이어지는 관 id 또는 null
 * }
 * 원문을 확인하지 못한 말은 값 표 판정에 따라 싣지 않거나 when 에 「이렇게 말했다고 전해져요」를 쓴다.
 */
export interface LeeQuote extends MuseumQuote {
  who: 'founder' | 'second';
  hall: LeeHallId | null;
}

export const QUOTES: LeeQuote[] = [
  { who: 'founder', ko: '준비 중이에요', en: null, when: '출처를 확인한 말만 실어요', hall: null },
  { who: 'second', ko: '준비 중이에요', en: null, when: '출처를 확인한 말만 실어요', hall: null }
];

/** 벽 명언 칸에 거는 말(QUOTES 번호). 앞쪽부터 지도 양옆 → 문 사이 순서로 벽에 걸린다(최대 8) */
export const WALL_QUOTES: number[] = [0, 1];

export const LOBBY_TEXT: TimelineText & Record<string, unknown> = {
  timelineIntro: ['가운데 웨이퍼 무대 위 나선 길이 연표예요. 아래에서 위로 올라갈수록 뒤 시기예요. 산업과 기술에 관한 일만 골라요.'],
  tabs: ['연표', '이병철이 한 말', '이건희가 한 말'],
  quoteTabs: [
    { kicker: '이병철이 한 말', intro: '출처를 확인한 말만 실어요. 문장은 실린 그대로 옮기고, 책 이름이나 말한 자리를 적어요.' },
    { kicker: '이건희가 한 말', intro: '출처를 확인한 말만 실어요. 문장은 실린 그대로 옮기고, 책 이름이나 말한 자리를 적어요.' }
  ],
  diffTitle: '그때와 무엇이 달라졌나',
  diffSub: '확인된 사실로 봐요',
  didLabel: '이렇게 했어요',
  afterLabel: '그래서',
  alsoLabel: '함께 알아 둘 것',
  quoteRef: '한 말',
  quoteRefGo: '말 전체 보기',
  yearLabel: '연도',
  prev: '이전',
  next: '다음',
  quoteKicker: '한 말',
  quoteIntro: '출처를 확인한 말만 실어요.',
  quoteTag: '실린 그대로',
  quoteEn: '원문',
  quoteEvent: (year: string, title: string) => `${year} ${title}`,
  quoteEventGo: '연표에서 보기',
  quoteWall: '로비 벽에도 걸려 있어요',
  wallKicker: '두 사람이 한 말'
};

/** 벽 명언 칸 윗글(말한 사람마다) */
export const WALL_KICKER: Record<LeeQuote['who'], string> = {
  founder: '이병철이 한 말',
  second: '이건희가 한 말'
};

export const TEXT = {
  name: '로비',
  museum: '이병철·이건희 박물관',
  timelineTitle: '연표와 두 사람이 한 말',
  timelineGo: (hall: string) => `「${hall}」 문이 빛나고 있어요`,
  timelineNoHall: '이 사건은 연표에서만 다뤄요',
  sign: {
    kicker: '박물관 안내',
    title: '이병철·이건희 박물관',
    body: '작은 것을 크게, 큰 것을 작게 보여 주는 박물관이에요. 반도체·휴대전화·화면·부품·건설·조선·생활 산업의 기술을 걸으며 살펴봐요. 둘레의 문 7개가 각 관으로 이어져요.'
  },
  controls: {
    kicker: '조작법',
    title: '이렇게 움직여요',
    body: '걷기 W A S D(휴대폰은 왼쪽 아래 막대) · 달리기 Shift · 둘러보기 화면 끌기 · 살펴보기와 문 열기 E · 가운데 웨이퍼 무대 앞에서 E 를 누르면 연표가 열려요.'
  },
  robotName: '안내 로봇',
  robotHello: ['안녕하세요! 저는 이병철·이건희 박물관 안내 로봇이에요.', '어느 관부터 볼까요? 관을 고르면 바닥에 길을 비춰 드릴게요.'],
  robotControls: ['걷기: W A S D 또는 방향키 (휴대폰은 왼쪽 아래 막대)', '달리기: Shift', '둘러보기: 화면을 끌기', '살펴보기·들어가기: E (휴대폰은 오른쪽 아래 단추)', '탐험 수첩: 오른쪽 위 — 본 전시와 배지를 확인해요'],
  robotGuide: (hall: string) => `「${hall}」까지 길을 비췄어요. 빛나는 점을 따라가세요!`,
  exitLabel: '홈으로 나가기',
  exitKicker: '출구',
  /** 가운데 조형물 */
  wafer: {
    verb: '연표 살펴보기',
    /** 나선 길 미니어처 이름표(아래에서 위로) */
    minis: ['국수', '설탕', '옷감', '흑백 텔레비전', '메모리 칩', '휴대전화', '접히는 전화'],
    stage: '실리콘 원판(웨이퍼) 꼴 무대'
  }
};

/** 「삼성 회사 지도」 회사 하나(hall = 이 회사의 기술을 다루는 관) */
export interface MapCompany extends TreeDataCompany {
  hall?: LeeHallId;
}

/** 하는 일로 묶은 칸(예: 전자, 건설, 조선 …) */
export interface MapGroup extends TreeDataGroup {
  companies: MapCompany[];
  hall?: LeeHallId;
}

/**
 * 벽의 「삼성 회사 지도」(정주영 박물관 회사 나무와 같은 부품 — 줄기 대신 가운데 마디에 잇는 지도 꼴).
 * 채우는 꼴(docs/lee-values.md 의 회사 표대로 — 이름·세운 해·지금 하는 일만, 갈라진 사정은 쓰지 않음):
 *   groups: [{ group: '하는 일(예: 전자)', color: 0x……, companies: [{ name: '회사 이름', year: '짧은 연도 글', detail: '조금 긴 설명', hall: 'chip' }] }]
 *   이병철이 세웠지만 지금은 다른 그룹인 회사는 detail 에 「지금은 다른 그룹이에요」만 쓴다(PRD 1-1절).
 *   kicker 는 「2026년 12월 기준」처럼 기준 시점, note 는 판 오른쪽 위 한두 문장.
 */
export const COMPANY_MAP: TreeData & { groups: MapGroup[] } & Record<string, unknown> = {
  kicker: '준비 중',
  title: '삼성 회사 지도',
  note: '하는 일로 묶은 회사 이름을 사실 확인을 마친 뒤 채워요. 회사를 누르면 그 기술을 다루는 관의 문에 불이 들어와요.',
  hub: '하는 일로 묶은 회사',
  groups: [
    { group: '준비 중', color: 0xf5cf3a, companies: [{ name: '회사 이름 준비 중', year: '사실 확인 뒤 채워요' }] },
    { group: '준비 중', color: 0x1f78a8, companies: [{ name: '회사 이름 준비 중', year: '사실 확인 뒤 채워요' }] }
  ]
};

export const MAP_TEXT = {
  expTitle: '삼성 회사 지도',
  expIntro: ['하는 일로 묶은 회사 이름을 모은 벽이에요.', '회사를 누르면 그 회사의 기술을 다루는 관의 문에 불이 들어와요.'],
  expNoHall: '이 회사는 박물관 관에서 따로 다루지 않아요',
  expGo: (hall: string) => `「${hall}」 문이 빛나고 있어요`,
  verb: '회사 지도 보기'
};

/** 박물관 HUD 단추 글 */
export const MUSEUM_UI: MuseumUiText = {
  toBright: '밝게',
  toDark: '어둡게',
  themeAria: '전시장 밝기 바꾸기(밝은 전시장 / 어두운 전시장)'
};
