// 생명기술 박물관 관 목록(docs/tech-text/bio/_rulings.md 판정 1, 관 글 초안 grow·germ·body·gene.md 2절) — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 순서 = 로비 문 순서 = 줄기 「기르고 발효해요 → 작은 생명을 알아요 → 몸속을 보고 도와요 → 유전자를 읽고 고쳐요」.
// 문 자리(lobby.ts): 1관 = 서쪽 벽 남쪽, 2관 = 서쪽 벽 북쪽, 3관 = 동쪽 벽 북쪽, 4관 = 동쪽 벽 남쪽.
// 주제색: 박물관 카드는 museums.ts 의 색(잎 초록), 로비도 잎 초록. 관마다: 기르고 발효 = 곡식 금빛, 작은 생명 = 청록, 몸속 = 파랑, 유전자 = 보라.
//
// ── 관을 여는 법(관 주인) ──
// 아래 ROWS 에서 자기 관 한 줄의 `hall: null` 을 `hall: () => import('./halls/<관 id>')` 로 바꾸고, 같은 줄의 `stations` 를 전시대 수로 맞춘다.
//   예) { id: 'grow', …, stations: 7, hall: () => import('./halls/grow') },
// 그러면 로비의 그 문이 「준비 중」 닫힌 문에서 들어갈 수 있는 문으로 바뀌고(lobby.ts 가 isBioHallOpen 으로 본다), 홈 카드·수첩 합계에 잡힌다.
// hall 이 null 인 관은 로비에 닫힌 문만 있고 들어가지지 않는다. 주소(#/tech/bio/<관 id>)로 바로 들어오면 「준비 중」 빈 관이 열린다.
// 닫힌 관의 stations 는 집계에 0 으로 들어간다.
// 전시대 수 7·10·11·9 는 판정 1 의 수(관마다 퀴즈 하나는 따로 — BIO_STATIONS 에도 퀴즈는 넣지 않았다).

import type { HallEntry } from '../../musk/registry';
import type { BioHallId, HallFactory } from '../../musk/types';
import type { Mini } from '../../musk/kit/minis';
import { placeholderHall } from '../../musk/kit/placeholder';
import { miniPea, miniScope, miniSteth, miniScissors } from './minis';

interface BioRow {
  id: BioHallId;
  name: string;
  short: string;
  color: number;
  color2: number;
  /** 문 옆 한 줄(lobby.md 4절) */
  blurb: string;
  /** 무엇을(관 글 초안 2절의 전시대 목록을 묶은 것) */
  what: string;
  /** 주인공 체험(lobby.md 4절 「무엇을 하나요」) */
  star: string;
  /** 문 옆 미니어처 */
  mini: (color: number) => Mini;
  /** 전시대 수(판정 1 — 7·10·11·9). 관이 닫혀 있으면 집계에는 0 */
  stations: number;
  /** 관 코드(null = 준비 중) */
  hall: (() => Promise<{ default: HallFactory }>) | null;
}

const ROWS: BioRow[] = [
  {
    // BV1-001, BV1-049
    id: 'grow',
    name: '기르고 발효하는 관',
    short: '기르고 발효',
    color: 0xc08a2e,
    color2: 0xf6ead2,
    blurb: '농사와 발효에서 시작한 생명 기술이 유전의 규칙까지 이어진 길을 걸어요',
    what: '농사와 품종 고르기, 김치와 장, 파스퇴르의 발효, 우장춘과 채소 씨앗, 유전자 변형 농산물, 생물로 에너지 얻기',
    star: '멘델의 완두 교배',
    mini: (c) => miniPea(c),
    stations: 8,
    hall: () => import('./halls/grow')
  },
  {
    // BV1-012, BV2-019
    id: 'germ',
    name: '작은 생명과 감염병의 관',
    short: '작은 생명',
    color: 0x2a9a86,
    color2: 0xd4efe8,
    blurb: '작은 생명을 알게 되고 병을 막고 찾는 방법이 생긴 길을 걸어요',
    what: '현미경, 병을 일으키는 세균, 소독, 종두법 세 묶음, 『동의보감』, 곰팡이에서 찾은 항생 물질, 백신의 세 종류',
    star: '유전자 증폭 검사(피시아르) 진단',
    mini: (c) => miniScope(c),
    stations: 11,
    hall: () => import('./halls/germ')
  },
  {
    // BV2-022, BV2-031
    id: 'body',
    name: '몸속을 보고 돕는 관',
    short: '몸속을 보고',
    color: 0x4a7fcc,
    color2: 0xdde7f8,
    blurb: '몸속을 보고, 피를 맞추고, 몸의 일부를 대신하는 기술을 알아봐요',
    what: '청진기, 엑스선 두 묶음, 영상 진단 넷 견주기, 인슐린, 인공 신장, 인공 장기, 인공 심장 모형, 수술 로봇과 의수·의족, 수명 연장',
    star: '혈액형과 수혈',
    mini: (c) => miniSteth(c),
    stations: 12,
    hall: () => import('./halls/body')
  },
  {
    // BV1-054, BV2-044
    id: 'gene',
    name: '유전자와 생명 윤리의 관',
    short: '유전자와 윤리',
    color: 0x8a5ac0,
    color2: 0xece0f8,
    blurb: '유전자를 읽고 고치는 기술과 함께 윤리 물음을 생각해 봐요',
    what: '디엔에이 이중 나선, 미생물이 만드는 약, 세포 기르기와 줄기세포, 복제 양, 인간 유전체 프로젝트, 유전자 가위, 유전자 치료, 생명 윤리 쟁점 카드',
    star: '유전자 재조합 — 자르고 잇기',
    mini: (c) => miniScissors(c),
    stations: 10,
    hall: () => import('./halls/gene')
  }
];

/** 「준비 중」 빈 관(주소로 바로 들어왔을 때만 보인다) — 한 줄은 관 글 초안(docs/tech-text/bio/<관>.md) 1절 */
const SOON_INTRO: Record<BioHallId, string> = {
  grow: '농사와 발효에서 시작한 생명 기술이 유전의 규칙과 유전자 변형까지 이어진 길을 걸어요.',
  germ: '눈에 보이지 않던 작은 생명을 알게 되고, 감염병을 막고 찾는 방법이 생긴 길을 걸어요.',
  body: '몸속을 보고, 피를 맞추고, 몸의 일부를 대신하는 기술이 이어 온 길을 걸어요.',
  gene: '유전자를 읽고 이어 붙이고 고치는 기술을 알아보고, 그 기술이 던지는 물음을 함께 생각해 봐요.'
};

function soonLoader(id: BioHallId): () => Promise<{ default: HallFactory }> {
  return () =>
    Promise.resolve({
      default: () =>
        placeholderHall(getBioHall(id)!, { title: getBioHall(id)!.name, intro: [SOON_INTRO[id]], panel: getBioHall(id)!.blurb, soon: '준비 중이에요', lobby: '박물관 로비', lobbyKicker: '로비' })
    });
}

export const BIO_HALLS: HallEntry[] = ROWS.map((r) => ({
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

export function getBioHall(id: string): HallEntry | undefined {
  return BIO_HALLS.find((h) => h.id === id);
}

/** 관이 열렸나(registry 의 hall 이 채워졌나) — 로비가 문을 「들어가기」로 할지 「준비 중」으로 할지 정한다 */
export function isBioHallOpen(id: string): boolean {
  return !!ROWS.find((r) => r.id === id)?.hall;
}

/** 문 옆 요약(무엇을 · 주인공 체험 · 전시대 수) */
export function bioHallInfo(id: string): { what: string; star: string; stations: number } {
  const r = ROWS.find((x) => x.id === id);
  return { what: r?.what ?? '', star: r?.star ?? '', stations: r?.stations ?? 0 };
}

/** 관마다 전시대 id·제목(관 글 초안 2절의 전시대 목록 표 — 퀴즈 뺀 7·10·11·9). star = 주인공 체험 ★ */
export const BIO_STATIONS: Record<BioHallId, { id: string; title: string; star?: boolean }[]> = {
  grow: [
    { id: 'grow-farm', title: '농사와 품종 고르기' },
    { id: 'grow-kimchi', title: '김치와 장 — 경험으로 쓴 미생물' },
    { id: 'grow-pasteur', title: '파스퇴르의 발효와 약하게 데우기' },
    { id: 'grow-pea', title: '멘델의 완두 교배', star: true },
    { id: 'grow-woo', title: '우장춘과 채소 씨앗' },
    { id: 'grow-gmo', title: '유전자 변형 농산물' },
    { id: 'grow-eco', title: '생물로 에너지 얻고 땅·물 깨끗이 하기' }
  ],
  germ: [
    { id: 'germ-scope', title: '현미경 — 작은 생명을 보다' },
    { id: 'germ-bacteria', title: '병을 일으키는 세균' },
    { id: 'germ-clean', title: '손과 기구를 깨끗이 — 소독' },
    { id: 'germ-pox-why', title: '종두법 ① 왜 — 천연두와 인두법' },
    { id: 'germ-pox-who', title: '종두법 ② 누가·언제 — 제스티와 제너' },
    { id: 'germ-pox-kr', title: '종두법 ③ 우리나라 — 지석영과 『마과회통』' },
    { id: 'germ-donguibogam', title: '『동의보감』 — 우리나라 의학 책' },
    { id: 'germ-mold', title: '곰팡이에서 찾은 항생 물질' },
    { id: 'germ-vaccine', title: '백신의 세 종류와 면역' },
    { id: 'germ-pcr', title: '유전자 증폭 검사(피시아르) 진단', star: true }
  ],
  body: [
    { id: 'body-steth', title: '청진기' },
    { id: 'body-xray-find', title: '엑스선 ① 발견과 쓰임' },
    { id: 'body-xray-how', title: '엑스선 ② 몸속 사진의 원리' },
    { id: 'body-imaging', title: '영상 진단 넷 견주기' },
    { id: 'body-blood', title: '혈액형과 수혈', star: true },
    { id: 'body-insulin', title: '인슐린 — 여러 사람이 이어서' },
    { id: 'body-kidney', title: '인공 신장' },
    { id: 'body-organ', title: '인공 장기와 재생 의료' },
    { id: 'body-heart', title: '인공 심장 모형 만들기' },
    { id: 'body-robot', title: '수술 로봇과 의수·의족' },
    { id: 'body-longevity', title: '수명 연장 기술의 발전 방향 제안' }
  ],
  gene: [
    { id: 'gene-dna', title: '디엔에이 이중 나선' },
    { id: 'gene-recomb', title: '유전자 재조합 — 자르고 잇기', star: true },
    { id: 'gene-medicine', title: '미생물이 만드는 약' },
    { id: 'gene-cell', title: '몸 밖에서 세포 기르기와 줄기세포' },
    { id: 'gene-dolly', title: '복제 양 돌리' },
    { id: 'gene-genome', title: '인간 유전체 프로젝트' },
    { id: 'gene-scissors', title: '유전자 가위' },
    { id: 'gene-therapy', title: '유전자 치료와 맞춤형 의료' },
    { id: 'gene-ethics', title: '생명 윤리 쟁점 카드 벽' }
  ]
};

/** 로비 주제색(잎 초록)과 보조색(밝은 바닥) */
export const BIO_LOBBY_COLOR = 0x5aa84a;
export const BIO_STONE = 0xe4e8de;
/** 우리나라 사건 표시색(꼬리표 테·「우리나라」 띠) */
export const BIO_KOREA = 0xc8463a;
