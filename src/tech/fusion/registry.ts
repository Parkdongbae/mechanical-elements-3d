// 융합 기술 박물관 관 목록(docs/tech-text/fusion/lobby.md 4절, 판정 docs/tech-text/fusion/_rulings.md 1) — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 순서 = 로비 문 순서 = 줄기 「합쳐서 새로워지는 기술 → 똑똑해진 공장·건물·농장 → 이어 가는 지속가능한 기술」.
// 문 자리(lobby.ts): 1관 = 서쪽 벽 가운데, 2관 = 북쪽 벽 가운데, 3관 = 동쪽 벽 가운데.
// 주제색: 박물관 카드는 museums.ts 의 색(올리브 초록), 로비도 같은 색. 관마다: 합쳐서 새로워지는 기술 = 장밋빛, 똑똑해진 공장·건물·농장 = 청록, 이어 가는 지속가능한 기술 = 올리브.
// 로비의 다섯 색 띠(재료와 제조 · 건설 · 수송 · 정보통신 · 생명기술)는 관 색과 따로 FUSION_BANDS 에 둔다.
//
// ── 관을 여는 법(관 주인) ──
// 아래 ROWS 에서 자기 관 한 줄의 `hall: null` 을 `hall: () => import('./halls/<관 id>')` 로 바꾸고, 같은 줄의 `stations` 를 전시대 수로 맞춘다.
//   예) { id: 'blend', …, stations: 10, hall: () => import('./halls/blend') },
// 그러면 로비의 그 문이 「준비 중」 닫힌 문에서 들어갈 수 있는 문으로 바뀌고(lobby.ts 가 isFusionHallOpen 으로 본다), 홈 카드·수첩 합계에 잡힌다.
// hall 이 null 인 관은 로비에 닫힌 문만 있고 들어가지지 않는다. 주소(#/tech/fusion/<관 id>)로 바로 들어오면 「준비 중」 빈 관이 열린다
// (전시대는 진행 집계에서 빠지는 안내 하나뿐 — 진행 숫자에 안 잡힌다). 닫힌 관의 stations 는 집계에 0 으로 들어간다.

import type { HallEntry } from '../../musk/registry';
import type { FusionHallId, HallFactory } from '../../musk/types';
import type { Mini } from '../../musk/kit/minis';
import { placeholderHall } from '../../musk/kit/placeholder';
import { miniCardJoin, miniGreenhouse, miniLoop } from './minis';

interface FusionRow {
  id: FusionHallId;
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
  /** 전시대 수(판정 1 — 10·10·10). 관이 닫혀 있으면 집계에는 0 */
  stations: number;
  /** 관 코드(null = 준비 중) */
  hall: (() => Promise<{ default: HallFactory }>) | null;
}

const ROWS: FusionRow[] = [
  {
    // FV-001
    id: 'blend',
    name: '합쳐서 새로워지는 기술의 관',
    short: '합쳐서 새로워지는 기술',
    color: 0xc8507e,
    color2: 0xf8dfe9,
    blurb: '서로 다른 기술을 합치면 무엇이 더 나아지는지 살펴봐요',
    what: '스마트폰, 드론과 건강 관리, 사물 인터넷, 자연에서 빌려 온 생각, 웨어러블 로봇, 3D 바이오 프린팅, 협력 지능형 교통, 4차 산업 혁명',
    star: '기술 카드 합치기',
    mini: (c) => miniCardJoin(c),
    stations: 11, // 전시대 10 + 퀴즈
    hall: () => import('./halls/blend')
  },
  {
    // FV-033
    id: 'smart',
    name: '똑똑해진 공장·건물·농장의 관',
    short: '똑똑해진 공장·건물·농장',
    color: 0x2a9aa8,
    color2: 0xd6f0f2,
    blurb: '센서로 재고 기준과 견주어 장치를 움직여 봐요',
    what: '스마트 공장, 스마트 빌딩, 건물과 에너지, 풀필먼트 시스템, 스마트 팜, 인공지능으로 작물 살피기',
    star: '스마트 팜 온실 조절',
    mini: (c) => miniGreenhouse(c),
    stations: 11, // 전시대 10 + 퀴즈
    hall: () => import('./halls/smart')
  },
  {
    // FV-050
    id: 'sustain',
    name: '이어 가는 지속가능한 기술의 관',
    short: '이어 가는 지속가능한 기술',
    color: 0x7a9a2e,
    color2: 0xeaf1d6,
    blurb: '자원이 다시 돌아오는 고리를 이어 봐요',
    what: '지속가능한 발전의 뜻, 지속가능발전목표, 줄이기, 다시 쓰기·고쳐 쓰기·재활용, 새활용, 적정 기술, 나의 융합 아이디어',
    star: '되돌려 쓰는 고리 잇기',
    mini: (c) => miniLoop(c),
    stations: 11, // 전시대 10 + 퀴즈
    hall: () => import('./halls/sustain')
  }
];

/** 「준비 중」 빈 관(주소로 바로 들어왔을 때만 보인다) — 한 줄은 관 글 초안(docs/tech-text/fusion/<관>.md) 1절 */
const SOON_INTRO: Record<FusionHallId, string> = {
  blend: '서로 다른 기술을 합치면 무엇이 더 나아지는지 카드로 합쳐 보고 사례로 살펴봐요.',
  smart: '센서로 재고 정해 둔 규칙대로 장치를 움직이는 공장·건물·농장을 살펴봐요.',
  sustain: '쓰고 버리던 길을 되돌려 쓰는 고리로 바꾸는 일을 살펴보고 직접 이어 봐요.'
};

function soonLoader(id: FusionHallId): () => Promise<{ default: HallFactory }> {
  return () =>
    Promise.resolve({
      default: () =>
        placeholderHall(getFusionHall(id)!, { title: getFusionHall(id)!.name, intro: [SOON_INTRO[id]], panel: getFusionHall(id)!.blurb, soon: '준비 중이에요', lobby: '박물관 로비', lobbyKicker: '로비' })
    });
}

export const FUSION_HALLS: HallEntry[] = ROWS.map((r) => ({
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

export function getFusionHall(id: string): HallEntry | undefined {
  return FUSION_HALLS.find((h) => h.id === id);
}

/** 관이 열렸나(registry 의 hall 이 채워졌나) — 로비가 문을 「들어가기」로 할지 「준비 중」으로 할지 정한다 */
export function isFusionHallOpen(id: string): boolean {
  return !!ROWS.find((r) => r.id === id)?.hall;
}

/** 문 옆 요약(무엇을 · 주인공 체험 · 전시대 수) */
export function fusionHallInfo(id: string): { what: string; star: string; stations: number } {
  const r = ROWS.find((x) => x.id === id);
  return { what: r?.what ?? '', star: r?.star ?? '', stations: r?.stations ?? 0 };
}

/** 관마다 전시대 id·제목(관 글 초안 2절의 전시대 목록 표 — 10·10·10). star = 주인공 체험 */
export const FUSION_STATIONS: Record<FusionHallId, { id: string; title: string; star?: boolean }[]> = {
  blend: [
    { id: 'blend-card', title: '융합 기술이란 — 기술 카드 합치기', star: true },
    { id: 'blend-phone', title: '한 기기에 모인 기능: 스마트폰' },
    { id: 'blend-trio', title: '드론, 모바일 건강 관리, 스마트 냉장고, 나노 바이오 센서' },
    { id: 'blend-iot', title: '사물 인터넷' },
    { id: 'blend-nature', title: '자연에서 빌려 온 생각' },
    { id: 'blend-wear', title: '웨어러블 로봇' },
    { id: 'blend-print', title: '3D 바이오 프린팅' },
    { id: 'blend-drive', title: '협력 지능형 교통과 자율 주행' },
    { id: 'blend-fourth', title: '4차 산업 혁명과 융합' },
    { id: 'blend-think', title: '생각해 보기 — 합쳐진 기기와 나' }
  ],
  smart: [
    { id: 'smart-factory', title: '스마트 공장' },
    { id: 'smart-plan', title: '공장에 정보를 합치는 계획' },
    { id: 'smart-building', title: '스마트 빌딩' },
    { id: 'smart-energy', title: '건물과 에너지' },
    { id: 'smart-fulfill', title: '풀필먼트 시스템' },
    { id: 'smart-farm', title: '스마트 팜이란' },
    { id: 'smart-house', title: '스마트 팜 온실 조절', star: true },
    { id: 'smart-model', title: '스마트 팜 모형 만들기' },
    { id: 'smart-ai', title: '인공지능으로 작물 살피기' },
    { id: 'smart-think', title: '생각해 보기 — 줄어드는 일과 새로 생기는 일' }
  ],
  sustain: [
    { id: 'sustain-mean', title: '지속가능한 발전의 뜻' },
    { id: 'sustain-goals', title: '지속가능발전목표 17' },
    { id: 'sustain-reduce', title: '줄이기: 쓰레기 종량제' },
    { id: 'sustain-reuse', title: '다시 쓰기·고쳐 쓰기·재활용' },
    { id: 'sustain-upcycle', title: '새활용' },
    { id: 'sustain-loop', title: '되돌려 쓰는 고리 잇기', star: true },
    { id: 'sustain-revisit', title: '융합 기술로 푸는 지속가능한 문제' },
    { id: 'sustain-appro', title: '적정 기술' },
    { id: 'sustain-build', title: '건물 이음 벽' },
    { id: 'sustain-idea', title: '나의 지속가능한 융합 아이디어와 5년 뒤' }
  ]
};

/** 로비 주제색(올리브 초록 — museums.ts 의 박물관 색)과 보조색(밝은 풀빛 돌) */
export const FUSION_LOBBY_COLOR = 0x6f8f32;
export const FUSION_STONE = 0xdfe3d2;
/** 우리나라 사건 표시색(꼬리표 「우리나라」 띠) */
export const FUSION_KOREA = 0xc8463a;

/** 로비의 다섯 색 띠(판정 13) — 차례 = 벽 위 띠의 위(0) → 아래(4), 바닥에서는 바깥(0) → 안(4) */
export type BandKey = 'make' | 'build' | 'move' | 'info' | 'life';
export const FUSION_BANDS: { key: BandKey; name: string; color: number }[] = [
  { key: 'make', name: '재료와 제조', color: 0xe07b2e },
  { key: 'build', name: '건설', color: 0xd9b23a },
  { key: 'move', name: '수송', color: 0x3a86d4 },
  { key: 'info', name: '정보통신', color: 0x8b5cd6 },
  { key: 'life', name: '생명기술', color: 0x3fb06a }
];
