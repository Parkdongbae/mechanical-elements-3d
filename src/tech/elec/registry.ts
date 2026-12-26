// 전기·전자 박물관 관 목록(docs/tech-text/elec/_rulings.md 판정 1, 관 글 초안 spark·semi·parts·bench.md 2절) — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 순서 = 로비 문 순서 = 줄기 「전기를 다루기까지 → 전자의 시대 → 부품 도감 → 회로 작업대」.
// 문 자리(lobby.ts): 1관 = 서쪽 벽 남쪽, 2관 = 서쪽 벽 북쪽, 3관 = 동쪽 벽 북쪽, 4관 = 동쪽 벽 남쪽.
// 주제색: 박물관 카드는 museums.ts 의 파랑, 로비는 회로판의 구리빛. 관마다: 전기를 다루기까지 = 호박색, 전자의 시대 = 청록, 부품 도감 = 초록, 회로 작업대 = 보라.
//
// ── 관을 여는 법(관 주인) ──
// 아래 ROWS 에서 자기 관 한 줄의 `hall: null` 을 `hall: () => import('./halls/<관 id>')` 로 바꾸고, 같은 줄의 `stations` 를 전시대 수로 맞춘다.
//   예) { id: 'spark', …, stations: 10, hall: () => import('./halls/spark') },
// 그러면 로비의 그 문이 「준비 중」 닫힌 문에서 들어갈 수 있는 문으로 바뀌고(lobby.ts 가 isElecHallOpen 으로 본다), 홈 카드·수첩 합계에 잡힌다.
// hall 이 null 인 관은 로비에 닫힌 문만 있고 들어가지지 않는다. 주소(#/tech/elec/<관 id>)로 바로 들어오면 「준비 중」 빈 관이 열린다
// (전시대는 진행 집계에서 빠지는 안내 하나뿐 — 진행 숫자에 안 잡힌다). 닫힌 관의 stations 는 집계에 0 으로 들어간다.

import type { HallEntry } from '../../musk/registry';
import type { ElecHallId, HallFactory } from '../../musk/types';
import type { Mini } from '../../musk/kit/minis';
import { placeholderHall } from '../../musk/kit/placeholder';
import { miniBreadboard, miniCrank, miniResistor, miniTube } from './minis';

interface ElecRow {
  id: ElecHallId;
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
  /** 전시대 수(판정 1 — 10·7·9·9). 관이 닫혀 있으면 집계에는 0 */
  stations: number;
  /** 관 코드(null = 준비 중) */
  hall: (() => Promise<{ default: HallFactory }>) | null;
}

const ROWS: ElecRow[] = [
  {
    // E2-030, E2-031
    id: 'spark',
    name: '전기를 다루기까지의 관',
    short: '전기를 다루기까지',
    color: 0xd88a2a,
    color2: 0xf8e5c8,
    blurb: '전기를 모으고, 흘리고, 돌리고, 멀리 보내기까지 이어 온 길을 걸어요',
    what: '라이덴병, 볼타 전지, 전류와 자석, 옴의 법칙, 전동기와 발전기, 전구와 발전소, 교류와 변압기, 우리나라에 온 전기',
    star: '손으로 돌려 불 켜기',
    mini: (c) => miniCrank(c),
    stations: 10,
    hall: () => import('./halls/spark')
  },
  {
    // E2-019
    id: 'semi',
    name: '전자의 시대 관',
    short: '전자의 시대',
    color: 0x2a8fa8,
    color2: 0xd3eef4,
    blurb: '신호를 키우고 한쪽으로만 흘리는 부품이 진공관에서 반도체로 이어진 길을 걸어요',
    what: '진공관, 트랜지스터, 피형과 엔형 반도체, 다이오드, 집적 회로, 발광 다이오드, 우리나라 반도체',
    star: '한쪽으로만 흘러요',
    mini: (c) => miniTube(c),
    stations: 7,
    hall: () => import('./halls/semi')
  },
  {
    // E2-001, E2-040
    id: 'parts',
    name: '부품 도감의 관',
    short: '부품 도감',
    color: 0x3f9a52,
    color2: 0xdaf0de,
    blurb: '회로의 요소와 부품의 기호, 하는 일을 알아봐요',
    what: '회로의 네 요소, 전원과 건전지, 스위치, 저항기, 콘덴서, 다이오드와 트랜지스터, 센서, 전동기와 변압기',
    star: '저항 바꿔 밝기 견주기',
    mini: (c) => miniResistor(c),
    stations: 9,
    hall: () => import('./halls/parts')
  },
  {
    // E2-050
    id: 'bench',
    name: '회로 작업대의 관',
    short: '회로 작업대',
    color: 0x8a58c0,
    color2: 0xebdff7,
    blurb: '회로를 이어 보고 센서로 자동 켜기까지 만들어요',
    what: '회로 기호와 회로도, 실체도, 직렬과 병렬, 브레드보드, 극성 있는 부품, 자동화 여섯 걸음, 전기 안전 수칙',
    star: '회로 잇고 센서로 자동 켜기',
    mini: (c) => miniBreadboard(c),
    stations: 9,
    hall: () => import('./halls/bench')
  }
];

/** 「준비 중」 빈 관(주소로 바로 들어왔을 때만 보인다) — 한 줄은 관 글 초안(docs/tech-text/elec/<관>.md) 1절 */
const SOON_INTRO: Record<ElecHallId, string> = {
  spark: '전기를 모으고, 흘리고, 돌리고, 멀리 보내기까지 이어 온 길을 걸어 봐요.',
  semi: '뜨거운 전극에서 반도체로, 부품이 작아지고 일이 늘어난 길을 걸어 봐요.',
  parts: '회로에 쓰는 부품의 기호와 하는 일을 하나씩 알아보고, 저항을 바꿔 밝기를 견줘 봐요.',
  bench: '회로도를 읽고, 직접 이어 보고, 센서로 불을 켜는 장치까지 만들어 봐요.'
};

function soonLoader(id: ElecHallId): () => Promise<{ default: HallFactory }> {
  return () =>
    Promise.resolve({
      default: () =>
        placeholderHall(getElecHall(id)!, { title: getElecHall(id)!.name, intro: [SOON_INTRO[id]], panel: getElecHall(id)!.blurb, soon: '준비 중이에요', lobby: '박물관 로비', lobbyKicker: '로비' })
    });
}

export const ELEC_HALLS: HallEntry[] = ROWS.map((r) => ({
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

export function getElecHall(id: string): HallEntry | undefined {
  return ELEC_HALLS.find((h) => h.id === id);
}

/** 관이 열렸나(registry 의 hall 이 채워졌나) — 로비가 문을 「들어가기」로 할지 「준비 중」으로 할지 정한다 */
export function isElecHallOpen(id: string): boolean {
  return !!ROWS.find((r) => r.id === id)?.hall;
}

/** 문 옆 요약(무엇을 · 주인공 체험 · 전시대 수) */
export function elecHallInfo(id: string): { what: string; star: string; stations: number } {
  const r = ROWS.find((x) => x.id === id);
  return { what: r?.what ?? '', star: r?.star ?? '', stations: r?.stations ?? 0 };
}

/** 관마다 전시대 id·제목(관 글 초안 2절의 전시대 목록 표 — 10·7·9·9). star = 주인공 체험 */
export const ELEC_STATIONS: Record<ElecHallId, { id: string; title: string; star?: boolean }[]> = {
  spark: [
    { id: 'spark-static', title: '정전기와 라이덴병' },
    { id: 'spark-volta', title: '볼타 전지' },
    { id: 'spark-magnet', title: '전류가 자석을 만들다' },
    { id: 'spark-ohm', title: '옴의 법칙' },
    { id: 'spark-faraday', title: '돌게 하기와 전기 만들기' },
    { id: 'spark-crank', title: '손으로 돌려 불 켜기', star: true },
    { id: 'spark-motor', title: '전동기가 일을 하다' },
    { id: 'spark-lamp', title: '전구와 발전소' },
    { id: 'spark-ac', title: '교류와 변압기' },
    { id: 'spark-korea', title: '전기가 우리나라에 오다' }
  ],
  semi: [
    { id: 'semi-tube', title: '진공관: 뜨거운 전극과 한쪽 흐름' },
    { id: 'semi-transistor', title: '트랜지스터: 작은 스위치' },
    { id: 'semi-pn', title: '반도체: 피형과 엔형' },
    { id: 'semi-diode', title: '한쪽으로만 흘러요', star: true },
    { id: 'semi-ic', title: '집적 회로와 중앙 처리 장치' },
    { id: 'semi-led', title: '발광 다이오드의 길' },
    { id: 'semi-korea', title: '우리나라 반도체' }
  ],
  parts: [
    { id: 'parts-circuit', title: '회로의 네 요소' },
    { id: 'parts-power', title: '전원: 직류와 교류, 건전지' },
    { id: 'parts-switch', title: '스위치' },
    { id: 'parts-resistor', title: '저항기: 고정과 가변' },
    { id: 'parts-dim', title: '저항 바꿔 밝기 견주기', star: true },
    { id: 'parts-cap', title: '콘덴서' },
    { id: 'parts-active', title: '능동 소자: 다이오드·트랜지스터·집적 회로' },
    { id: 'parts-sensor', title: '센서' },
    { id: 'parts-machine', title: '전기 부품: 전동기·발전기·변압기' }
  ],
  bench: [
    { id: 'bench-symbol', title: '회로 기호와 회로도' },
    { id: 'bench-real', title: '실체도' },
    { id: 'bench-series', title: '직렬과 병렬' },
    { id: 'bench-breadboard', title: '브레드보드' },
    { id: 'bench-polarity', title: '극성 있는 부품' },
    { id: 'bench-auto', title: '회로 잇고 센서로 자동 켜기', star: true },
    { id: 'bench-steps', title: '오토마타 자동화 여섯 걸음' },
    { id: 'bench-safety', title: '전기 안전 수칙' },
    { id: 'bench-robot', title: '로봇으로 이어져요' }
  ]
};

/** 로비 주제색(회로판의 구리빛) · 회로판 바탕색(짙은 초록) */
export const ELEC_LOBBY_COLOR = 0xc87533;
export const ELEC_BOARD = 0x1d4a34;
/** 우리나라 사건 표시색(꼬리표 테·「우리나라」 띠) */
export const ELEC_KOREA = 0xc8463a;
