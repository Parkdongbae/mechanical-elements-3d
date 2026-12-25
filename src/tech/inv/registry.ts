// 발명 박물관 관 목록(docs/tech-soc-inv-plan.md, docs/tech-text/inv/lobby.md 4절) — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 순서 = 로비 문 순서 = 줄기 「생각을 꺼내요 → 이어서 고쳐요 → 권리를 지켜요」.
// 문 자리: 1관 발명 기법 = 서쪽 벽, 2관 발명 이야기 = 북쪽 벽 가운데, 3관 지식재산 = 동쪽 벽(lobby.ts).
// 주제색: 박물관 카드는 museums.ts 의 색, 로비는 전구빛 노랑 + 나무색. 관마다: 발명 기법 = 생각의 주황, 발명 이야기 = 청록, 지식재산 = 남보라.
//
// ── 관을 여는 법(관 주인) ──
// 아래 ROWS 에서 자기 관 한 줄의 `hall: null` 을 `hall: () => import('./halls/<관 id>')` 로 바꾸고, 같은 줄의 `stations` 를 전시대 수로 맞춘다.
//   예) { id: 'idea', …, stations: 11, hall: () => import('./halls/idea') },
// 그러면 로비의 그 문이 「준비 중」 닫힌 문에서 들어갈 수 있는 문으로 바뀌고(lobby.ts 가 isInvHallOpen 으로 본다), 홈 카드·수첩 합계에 잡힌다.
// hall 이 null 인 관은 로비에 닫힌 문만 있고 들어가지지 않는다. 주소(#/tech/inv/<관 id>)로 바로 들어오면 「준비 중」 빈 관이 열린다
// (전시대는 진행 집계에서 빠지는 안내 하나뿐 — 진행 숫자에 안 잡힌다). 닫힌 관의 stations 는 집계에 0 으로 들어간다.

import type { HallEntry } from '../../musk/registry';
import type { HallFactory, InvHallId } from '../../musk/types';
import type { Mini } from '../../musk/kit/minis';
import { placeholderHall } from '../../musk/kit/placeholder';
import { miniPatent, miniPencil, miniZipper } from './minis';

interface InvRow {
  id: InvHallId;
  name: string;
  short: string;
  color: number;
  color2: number;
  /** 문 옆 한 줄(lobby.md 4절) */
  blurb: string;
  /** 무엇을(lobby.md 4절) */
  what: string;
  /** 어떻게(lobby.md 4절) */
  how: string;
  /** 기둥 발명품(lobby.md 4절) */
  pillar: string;
  /** 문 옆 미니어처 */
  mini: (color: number) => Mini;
  /** 전시대 수(관 글 초안 2절의 전시대 목록). 관이 닫혀 있으면 집계에는 0 */
  stations: number;
  /** 관 코드(null = 준비 중) */
  hall: (() => Promise<{ default: HallFactory }>) | null;
}

const ROWS: InvRow[] = [
  {
    // N1-001~003, N1-022, N1-063
    id: 'idea',
    name: '발명 기법의 관',
    short: '발명 기법',
    color: 0xe07b39,
    color2: 0xfbe3cf,
    blurb: '발견과 발명을 가리고, 일곱 질문으로 발명품을 읽고, 여섯 걸음으로 문제를 풀어요',
    what: '발견·발명, 일곱 가지 질문, 문제를 푸는 여섯 걸음',
    how: '가려내기, 질문 짝짓기, 붙이고 떼기, 걸음 놓기',
    pillar: '지우개 달린 연필, 찍찍이, 공기 방울 포장재, 주름 빨대(기법의 보기)',
    mini: (c) => miniPencil(c),
    stations: 11,
    hall: () => import('./halls/idea')
  },
  {
    // N1-090, N1-111, N1-135
    id: 'story',
    name: '발명 이야기의 관',
    short: '발명 이야기',
    color: 0x2f9e8f,
    color2: 0xd3efe9,
    blurb: '지퍼·안전핀·전구·찍찍이·붙였다 떼는 쪽지가 생겨 이어진 길을 여섯 물음으로 따라가요',
    what: '금속 활자, 측우기, 안전핀, 지우개 달린 연필, 지퍼, 통조림과 따개, 전구, 주름 빨대, 찍찍이, 붙였다 떼는 쪽지, 한글 타자기, 김치냉장고',
    how: '모형을 만져 보고 단계를 따라가기, 갈림길 고르기',
    pillar: '지퍼, 붙였다 떼는 쪽지',
    mini: (c) => miniZipper(c),
    stations: 11,
    hall: () => import('./halls/story')
  },
  {
    // N2-003, N2-060, N2-087
    id: 'right',
    name: '지식재산의 관',
    short: '지식재산',
    color: 0x5b6fd6,
    color2: 0xe1e5fa,
    blurb: '한 물건에 든 권리를 가려내고, 출원 서류가 지나가는 길을 놓아요',
    what: '특허·실용신안·디자인·상표·저작권, 보호 기간, 특허를 받는 차례',
    how: '깃발 꽂기, 서류 길 놓기, 기간 맞추기',
    pillar: '특허를 받는 길',
    mini: (c) => miniPatent(c),
    stations: 10,
    hall: () => import('./halls/right')
  }
];

/** 「준비 중」 빈 관(주소로 바로 들어왔을 때만 보인다) — 한 줄은 관 글 초안(docs/tech-text/inv/<관>.md) 1절 */
const SOON_INTRO: Record<InvHallId, string> = {
  idea: '발명과 발견이 어떻게 다른지 알아보고, 일곱 가지 질문으로 발명 생각을 꺼내 보고, 문제를 푸는 여섯 걸음을 따라가요.',
  story: '지퍼·안전핀·전구·찍찍이·붙였다 떼는 쪽지가 어떻게 생겨 어떻게 이어졌는지, 여섯 물음으로 따라가요.',
  right: '한 물건에 든 여러 권리를 가려내고, 특허를 받는 길을 따라가고, 남의 권리도 존중하는 법을 배워요.'
};

function soonLoader(id: InvHallId): () => Promise<{ default: HallFactory }> {
  return () =>
    Promise.resolve({
      default: () =>
        placeholderHall(getInvHall(id)!, { title: getInvHall(id)!.name, intro: [SOON_INTRO[id]], panel: getInvHall(id)!.blurb, soon: '준비 중이에요', lobby: '박물관 로비', lobbyKicker: '로비' })
    });
}

export const INV_HALLS: HallEntry[] = ROWS.map((r) => ({
  id: r.id,
  name: r.name,
  short: r.short,
  color: r.color,
  color2: r.color2,
  blurb: r.blurb,
  mini: r.mini,
  stations: r.hall ? r.stations : 0,
  load: r.hall ?? soonLoader(r.id)
}));

export function getInvHall(id: string): HallEntry | undefined {
  return INV_HALLS.find((h) => h.id === id);
}

/** 관이 열렸나(registry 의 hall 이 채워졌나) — 로비가 문을 「들어가기」로 할지 「준비 중」으로 할지 정한다 */
export function isInvHallOpen(id: string): boolean {
  return !!ROWS.find((r) => r.id === id)?.hall;
}

/** 문 옆 요약(무엇을 · 어떻게 · 기둥 발명품 · 전시대 수) */
export function invHallInfo(id: string): { what: string; how: string; pillar: string; stations: number } {
  const r = ROWS.find((x) => x.id === id);
  return { what: r?.what ?? '', how: r?.how ?? '', pillar: r?.pillar ?? '', stations: r?.stations ?? 0 };
}

/** 관마다 전시대 id·제목(관 글 초안 2절의 전시대 목록 표 — 11·11·10). star = 주인공 체험 */
export const INV_STATIONS: Record<InvHallId, { id: string; title: string; star?: boolean }[]> = {
  idea: [
    { id: 'idea-find', title: '발견일까 발명일까' },
    { id: 'idea-effect', title: '서로 돕고, 사회를 바꿔요' },
    { id: 'idea-seven', title: '일곱 가지 질문' },
    { id: 'idea-add', title: '더하기와 빼기' },
    { id: 'idea-swap', title: '바꾸기와 고치기' },
    { id: 'idea-borrow', title: '빌려 오기' },
    { id: 'idea-reuse', title: '다르게 쓰기와 뒤집기' },
    { id: 'idea-match', title: '기법 맞추기와 더하고 빼 보기', star: true },
    { id: 'idea-steps', title: '문제를 푸는 여섯 걸음' },
    { id: 'idea-conflict', title: '생각해 보기: 서로 부딪치는 두 조건' },
    { id: 'idea-quiz', title: '발명 기법의 관 퀴즈' }
  ],
  story: [
    { id: 'story-type', title: '금속 활자와 『직지』' },
    { id: 'story-rain', title: '측우기와 거중기' },
    { id: 'story-small', title: '작은 발명: 안전핀·지우개 달린 연필·종이 클립' },
    { id: 'story-zipper', title: '지퍼' },
    { id: 'story-can', title: '통조림과 따개' },
    { id: 'story-bulb', title: '전구' },
    { id: 'story-straw', title: '주름 빨대' },
    { id: 'story-velcro', title: '찍찍이' },
    { id: 'story-note', title: '실패에서 발명으로: 붙였다 떼는 쪽지', star: true },
    { id: 'story-life', title: '우리 생활 속 발명과 생각해 보기' },
    { id: 'story-quiz', title: '발명 이야기의 관 퀴즈' }
  ],
  right: [
    { id: 'right-what', title: '지식재산과 지식재산권' },
    { id: 'right-types', title: '산업재산권 네 갈래' },
    { id: 'right-copy', title: '저작권은 언제 생길까' },
    { id: 'right-star', title: '한 물건에 든 권리 가려내기와 출원 차례 놓기', star: true },
    { id: 'right-period', title: '보호 기간 맞추기' },
    { id: 'right-need', title: '특허를 받으려면' },
    { id: 'right-find', title: '비슷한 발명이 있는지 찾기' },
    { id: 'right-day', title: '발명의 날 달력' },
    { id: 'right-respect', title: '생각해 보기: 남의 권리를 지켜요' },
    { id: 'right-quiz', title: '지식재산의 관 퀴즈' }
  ]
};

/** 로비 주제색(전구빛 노랑)과 보조색(나무색) */
export const INV_LOBBY_COLOR = 0xf2b33d;
export const INV_WOOD = 0x9a6a3e;
/** 우리나라 사건 표시색(띠 선반 앞 테·꼬리표) */
export const INV_KOREA = 0xc8463a;
