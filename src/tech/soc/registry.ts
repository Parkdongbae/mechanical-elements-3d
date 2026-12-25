// 기술과 사회 박물관 관 목록(docs/tech-soc-inv-plan.md, docs/tech-text/soc/lobby.md 4절) — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 순서 = 로비 문 순서 = 줄기 「기술이란 → 기술과 사회 → 표준과 적정 기술 → 문제 해결」.
// 문 자리(lobby.ts): 1관 기술이란 = 서쪽 벽 북쪽, 2관 기술과 사회 = 서쪽 벽 남쪽, 3관 표준과 적정 기술 = 동쪽 벽 북쪽, 4관 문제 해결 = 동쪽 벽 남쪽.
// 주제색: 박물관 카드는 museums.ts 의 색(나무 갈색), 로비는 광장의 황동빛. 관마다: 기술이란 = 주황 갈색, 기술과 사회 = 청록, 표준과 적정 기술 = 파랑, 문제 해결 = 보라.
//
// ── 관을 여는 법(관 주인) ──
// 아래 ROWS 에서 자기 관 한 줄의 `hall: null` 을 `hall: () => import('./halls/<관 id>')` 로 바꾸고, 같은 줄의 `stations` 를 전시대 수로 맞춘다.
//   예) { id: 'meaning', …, stations: 9, hall: () => import('./halls/meaning') },
// 그러면 로비의 그 문이 「준비 중」 닫힌 문에서 들어갈 수 있는 문으로 바뀌고(lobby.ts 가 isSocHallOpen 으로 본다), 홈 카드·수첩 합계에 잡힌다.
// hall 이 null 인 관은 로비에 닫힌 문만 있고 들어가지지 않는다. 주소(#/tech/soc/<관 id>)로 바로 들어오면 「준비 중」 빈 관이 열린다
// (전시대는 진행 집계에서 빠지는 안내 하나뿐 — 진행 숫자에 안 잡힌다). 닫힌 관의 stations 는 집계에 0 으로 들어간다.

import type { HallEntry } from '../../musk/registry';
import type { HallFactory, SocHallId } from '../../musk/types';
import type { Mini } from '../../musk/kit/minis';
import { placeholderHall } from '../../musk/kit/placeholder';
import { miniBolt, miniPaperBridge, miniScope, miniSteamEngine } from './minis';

interface SocRow {
  id: SocHallId;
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
  /** 전시대 수(관 글 초안 2절의 전시대 목록 — 9·11·10·10). 관이 닫혀 있으면 집계에는 0 */
  stations: number;
  /** 관 코드(null = 준비 중) */
  hall: (() => Promise<{ default: HallFactory }>) | null;
}

const ROWS: SocRow[] = [
  {
    // V1-001, V1-024~027, V1-057
    id: 'meaning',
    name: '기술이란 관',
    short: '기술이란',
    color: 0xc8733a,
    color2: 0xf7e0cc,
    blurb: '기술이 무엇이고, 과학과 어떻게 다른지, 좋은 영향과 나쁜 영향이 무엇인지 알아봐요',
    what: '기술의 뜻과 다섯 갈래와 특성, 과학과 기술, 한 기술이 바뀌어 온 길(카메라), 좋은 영향과 나쁜 영향',
    star: '과학일까 기술일까 가려내기',
    mini: (c) => miniScope(c),
    stations: 9,
    hall: () => import('./halls/meaning')
  },
  {
    // V1-074, V1-170
    id: 'change',
    name: '기술과 사회의 관',
    short: '기술과 사회',
    color: 0x2a8a76,
    color2: 0xd3efe7,
    blurb: '기술 하나가 일과 생활과 마을과 도시를 바꾼 길을 따라가요',
    what: '돌과 불과 토기, 농사와 마을, 금속 활자와 인쇄, 증기 기관과 철도, 전기, 정보 사회와 지능 정보 사회',
    star: '기술이 바꾼 사회 사슬 잇기',
    mini: (c) => miniSteamEngine(c),
    stations: 11,
    hall: () => import('./halls/change')
  },
  {
    // V2-001, V2-096
    id: 'standard',
    name: '표준과 적정 기술의 관',
    short: '표준과 적정 기술',
    color: 0x4a6fcc,
    color2: 0xdde6fb,
    blurb: '하나로 맞춰 끼워 보고, 그 마을에 맞는 기술을 골라요',
    what: '나사와 단자, 종이 크기, 철도 궤간과 컨테이너, 표준을 정하는 곳, 그 지역에 맞춘 적정 기술',
    star: '그 마을에 맞는 기술 고르기',
    mini: (c) => miniBolt(c),
    stations: 10,
    hall: () => import('./halls/standard')
  },
  {
    // V2-147, V2-149
    id: 'solve',
    name: '문제 해결의 관',
    short: '문제 해결',
    color: 0x8a58c0,
    color2: 0xebdff7,
    blurb: '문제를 여섯 단계로 풀고 종이 다리를 만들어요',
    what: '문제 확인과 정보 수집, 생각 넓히기와 좁히기, 그려서 나타내기, 만들고 시험하기, 돌아보고 평가하기',
    star: '문제 해결 과정 따라 만들기: 종이 다리',
    mini: (c) => miniPaperBridge(c),
    stations: 10,
    hall: () => import('./halls/solve')
  }
];

/** 「준비 중」 빈 관(주소로 바로 들어왔을 때만 보인다) — 한 줄은 관 글 초안(docs/tech-text/soc/<관>.md) 1절 */
const SOON_INTRO: Record<SocHallId, string> = {
  meaning: '기술이 무엇인지, 과학과 어떻게 다른지, 생활에 어떤 영향을 주는지 직접 해 보며 알아봐요.',
  change: '기술 하나가 생기면 일이 바뀌고, 이어서 생활과 마을과 도시가 바뀌는 길을 사슬로 이어 봐요.',
  standard: '하나로 맞춰 끼워 보고, 마을에 맞춰 골라 보며 「맞춘다」는 두 가지 뜻을 만나요.',
  solve: '불편을 알아내고, 생각을 넓혔다 좁히고, 그리고 만들고, 돌아보며 고치는 길을 걸어요.'
};

function soonLoader(id: SocHallId): () => Promise<{ default: HallFactory }> {
  return () =>
    Promise.resolve({
      default: () =>
        placeholderHall(getSocHall(id)!, { title: getSocHall(id)!.name, intro: [SOON_INTRO[id]], panel: getSocHall(id)!.blurb, soon: '준비 중이에요', lobby: '박물관 로비', lobbyKicker: '로비' })
    });
}

export const SOC_HALLS: HallEntry[] = ROWS.map((r) => ({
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

export function getSocHall(id: string): HallEntry | undefined {
  return SOC_HALLS.find((h) => h.id === id);
}

/** 관이 열렸나(registry 의 hall 이 채워졌나) — 로비가 문을 「들어가기」로 할지 「준비 중」으로 할지 정한다 */
export function isSocHallOpen(id: string): boolean {
  return !!ROWS.find((r) => r.id === id)?.hall;
}

/** 문 옆 요약(무엇을 · 주인공 체험 · 전시대 수) */
export function socHallInfo(id: string): { what: string; star: string; stations: number } {
  const r = ROWS.find((x) => x.id === id);
  return { what: r?.what ?? '', star: r?.star ?? '', stations: r?.stations ?? 0 };
}

/** 관마다 전시대 id·제목(관 글 초안 2절의 전시대 목록 표 — 9·11·10·10). star = 주인공 체험 */
export const SOC_STATIONS: Record<SocHallId, { id: string; title: string; star?: boolean }[]> = {
  meaning: [
    { id: 'meaning-what', title: '기술이란 무엇일까요' },
    { id: 'meaning-fields', title: '기술의 다섯 갈래와 합쳐지는 기술' },
    { id: 'meaning-traits', title: '기술의 다섯 가지 특성' },
    { id: 'meaning-sort', title: '과학일까 기술일까 가려내기', star: true },
    { id: 'meaning-camera', title: '한 기술이 바뀌어 온 길: 카메라' },
    { id: 'meaning-good', title: '기술의 좋은 영향' },
    { id: 'meaning-bad', title: '기술의 나쁜 영향과 고친 일' },
    { id: 'meaning-think', title: '생각해 보기: 영향을 미리 내다봐요' },
    { id: 'meaning-quiz', title: '기술이란 관 퀴즈' }
  ],
  change: [
    { id: 'change-tool', title: '돌과 불과 토기' },
    { id: 'change-farm', title: '농사와 마을' },
    { id: 'change-print', title: '금속 활자와 인쇄' },
    { id: 'change-steam', title: '증기 기관과 공장' },
    { id: 'change-rail', title: '철도와 조립 줄' },
    { id: 'change-power', title: '전구와 전기' },
    { id: 'change-near', title: '먼 곳이 가까워져요' },
    { id: 'change-info', title: '정보 사회와 지능 정보 사회' },
    { id: 'change-chain', title: '기술이 바꾼 사회 사슬 잇기', star: true },
    { id: 'change-time', title: '기술이 바뀌는 빠르기와 일자리' },
    { id: 'change-quiz', title: '기술과 사회의 관 퀴즈' }
  ],
  standard: [
    { id: 'standard-what', title: '표준이란 무엇일까요' },
    { id: 'standard-fit', title: '나사와 단자·플러그 끼워 보기' },
    { id: 'standard-paper', title: '종이는 반으로 접어도 같은 모양' },
    { id: 'standard-move', title: '이어 달리고 한 번에 옮겨요: 궤간과 컨테이너' },
    { id: 'standard-appro', title: '적정 기술이란' },
    { id: 'standard-cool', title: '전기 없이 시원하게, 걸러서 마시게' },
    { id: 'standard-carry', title: '물을 나르고, 빛을 들이고, 물을 끌어올려요' },
    { id: 'standard-village', title: '그 마을에 맞는 기술 고르기', star: true },
    { id: 'standard-compare', title: '정하는 곳과 견줌, 생각해 보기' },
    { id: 'standard-quiz', title: '표준과 적정 기술의 관 퀴즈' }
  ],
  solve: [
    { id: 'solve-flow', title: '여섯 걸음의 길' },
    { id: 'solve-find', title: '문제 확인과 정보 수집' },
    { id: 'solve-diverge', title: '생각 넓히기' },
    { id: 'solve-converge', title: '생각 좁히기' },
    { id: 'solve-draw', title: '그려서 나타내요' },
    { id: 'solve-make', title: '만들고 시험해요' },
    { id: 'solve-judge', title: '돌아보고 평가해요' },
    { id: 'solve-bridge', title: '문제 해결 과정 따라 만들기: 종이 다리', star: true },
    { id: 'solve-think', title: '내 문제를 같은 차례로 풀어 보기' },
    { id: 'solve-quiz', title: '문제 해결의 관 퀴즈' }
  ]
};

/** 로비 주제색(광장의 황동빛)과 보조색(밝은 돌) */
export const SOC_LOBBY_COLOR = 0xc98a3c;
export const SOC_STONE = 0xd9d1c3;
/** 우리나라 사건 표시색(톱니 꼬리표 테·「우리나라」 띠) */
export const SOC_KOREA = 0xc8463a;
