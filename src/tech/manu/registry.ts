// 제조기술 박물관 관 목록(docs/tech-manu-plan.md 2절, docs/tech-text/manu/lobby.md 4절) — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 순서 = 로비 문 순서 = 만드는 방법이 바뀐 순서(손으로 하나씩 → 기계로 똑같이 → 흐름으로 많이 → 스스로 움직이는 공장).
// 주제색: 박물관은 쇠 회색 + 불꽃 주황(PRD 2절). 관마다 그 시대의 재료와 빛:
//   돌과 불 = 불의 붉은 주황, 장인 = 청자 비색, 기계와 공장 = 황동, 대량 생산 = 강철 청회색, 반도체와 자동화 = 실리콘 파랑, 새 제조 = 수지 보라.
//
// ── 관을 여는 법(관 주인) ──
// 아래 ROWS 에서 자기 관 한 줄의 `hall: null` 을 `hall: () => import('./halls/<관 id>')` 로 바꾸고, 같은 줄의 `stations` 를 전시대 수로 바꾼다.
//   예) { id: 'machine', …, stations: 14, hall: () => import('./halls/machine') },
// 그러면 로비의 그 문이 「준비 중」 닫힌 문에서 들어갈 수 있는 문으로 바뀌고(lobby.ts 가 isManuHallOpen 으로 본다), 홈 카드·수첩 합계에 잡힌다.
// hall 이 null 인 관은 로비에 닫힌 문만 있고 들어가지지 않는다. 주소(#/tech/manu/<관 id>)로 바로 들어오면 「준비 중」 빈 관이 열린다
// (전시대는 진행 집계에서 빠지는 안내 하나뿐 — 진행 숫자에 안 잡힌다).

import type { HallEntry } from '../../musk/registry';
import type { HallFactory, ManuHallId } from '../../musk/types';
import type { Mini } from '../../musk/kit/minis';
import { placeholderHall } from '../../musk/kit/placeholder';
import { miniBloomery, miniConverter, miniLathe, miniLoom, miniNC, miniPrinter } from './minis';

interface ManuRow {
  id: ManuHallId;
  name: string;
  short: string;
  color: number;
  color2: number;
  /** 문 옆 한 줄(lobby.md 4절) */
  blurb: string;
  /** 무엇으로(재료, lobby.md 4절) */
  material: string;
  /** 어떻게 만들었나(lobby.md 4절) */
  how: string;
  /** 기둥 발명품(lobby.md 4절) */
  pillar: string;
  /** 문 옆 미니어처(관의 기둥 발명품) */
  mini: (color: number) => Mini;
  /** 전시대 수(관이 열리면 관 주인이 채운다, 준비 중이면 0) */
  stations: number;
  /** 관 코드(null = 준비 중) */
  hall: (() => Promise<{ default: HallFactory }>) | null;
}

const ROWS: ManuRow[] = [
  { id: 'fire', name: '돌과 불의 관', short: '돌과 불', color: 0xd0542c, color2: 0xf8dccd, blurb: '돌을 깨고, 흙을 굽고, 광석에서 쇠를 얻어요', material: '돌, 흙, 구리와 주석, 철광석과 숯', how: '깨고 갈기, 빚어 굽기, 틀에 붓기, 쇠 부리기, 달구어 두드리기', pillar: '토기와 가마, 쇠 부리기', mini: (c) => miniBloomery(c), stations: 13, hall: () => import('./halls/fire') },
  { id: 'craft', name: '장인의 관', short: '장인', color: 0x3f9a84, color2: 0xd6efe6, blurb: '손과 연장으로 실을 잣고 그릇을 빚고 나무를 맞춰요', material: '실, 흙과 유약, 나무, 놋쇠, 닥나무 껍질', how: '짜기, 물레로 빚어 굽기, 깎고 짜 맞추기, 두드리기, 뜨기', pillar: '물레와 베틀, 도자기(청자)', mini: (c) => miniLoom(c), stations: 14, hall: () => import('./halls/craft') },
  { id: 'machine', name: '기계와 공장의 관', short: '기계와 공장', color: 0xb8892e, color2: 0xf4e6c4, blurb: '기계가 같은 일을 되풀이하고 힘을 나눠요', material: '솜과 실, 쇠, 나사', how: '롤러로 늘이고 꼬기, 선반으로 깎기, 수차·벨트로 힘 나누기', pillar: '방적기, 선반과 나사', mini: (c) => miniLathe(c), stations: 14, hall: () => import('./halls/machine') },
  { id: 'mass', name: '대량 생산의 관', short: '대량 생산', color: 0x6a7f96, color2: 0xdde5ee, blurb: '흐름을 만들어 많이 만들어요', material: '강철, 플라스틱', how: '전로, 압연, 틀에 찍기, 용접, 사출 성형, 조립 라인', pillar: '강철(전로), 흐름 작업(조립 라인)', mini: (c) => miniConverter(c), stations: 14, hall: () => import('./halls/mass') },
  { id: 'chip', name: '반도체와 자동화의 관', short: '반도체와 자동화', color: 0x3c7fd6, color2: 0xd6e6fb, blurb: '숫자와 전기가 기계를 움직여요', material: '실리콘 웨이퍼, 금속 막, 감광액', how: '막 입히기·빛 쪼이기·깎기 되풀이하기, 좌표로 깎기, 로봇 팔', pillar: '트랜지스터와 집적 회로, 수치 제어', mini: (c) => miniNC(c), stations: 14, hall: () => import('./halls/chip') },
  { id: 'new', name: '새 제조의 관', short: '새 제조', color: 0x8a5fd2, color2: 0xe6dcfa, blurb: '층층이 쌓고 새 재료를 섞어요', material: '플라스틱 수지, 탄소 섬유', how: '한 층씩 쌓기, 복합재 겹쌓기, 제품 개발 과정', pillar: '3차원 프린터, 새 재료', mini: (c) => miniPrinter(c), stations: 14, hall: () => import('./halls/new') }
];

/** 「준비 중」 빈 관(주소로 바로 들어왔을 때만 보인다) — 한 줄은 관 글 초안(docs/tech-text/manu/<관>.md) 1절 */
const SOON_INTRO: Record<ManuHallId, string> = {
  fire: '돌을 깨고, 흙을 굽고, 광석에서 쇠를 얻기까지 불과 함께 걸어요.',
  craft: '손과 연장으로 실을 잣고, 그릇을 빚고, 나무를 짜 맞추던 솜씨를 따라가요.',
  machine: '손으로 하나씩 하던 일이 기계와 공장으로 옮겨 가고, 부품이 규격에 맞춰지는 길을 따라 걸어요.',
  mass: '강철을 싸게 많이 만들고, 일을 잘게 나누어 흐르듯 만들어 가는 길을 따라 걸어요.',
  chip: '작은 스위치 하나에서 시작해, 칩을 새기고 숫자로 기계를 움직이는 길을 따라 걸어요.',
  new: '한 층씩 쌓아 만들고, 가볍고 센 재료를 섞고, 만들기 전에 시제품으로 시험하는 길을 걸어요.'
};

function soonLoader(id: ManuHallId): () => Promise<{ default: HallFactory }> {
  return () =>
    Promise.resolve({
      default: () =>
        placeholderHall(getManuHall(id)!, { title: getManuHall(id)!.name, intro: [SOON_INTRO[id]], panel: getManuHall(id)!.blurb, soon: '준비 중이에요', lobby: '박물관 로비', lobbyKicker: '로비' })
    });
}

export const MANU_HALLS: HallEntry[] = ROWS.map((r) => ({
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

export function getManuHall(id: string): HallEntry | undefined {
  return MANU_HALLS.find((h) => h.id === id);
}

/** 관이 열렸나(registry 의 hall 이 채워졌나) — 로비가 문을 「들어가기」로 할지 「준비 중」으로 할지 정한다 */
export function isManuHallOpen(id: string): boolean {
  return !!ROWS.find((r) => r.id === id)?.hall;
}

/** 문 옆 요약(무엇으로 · 어떻게 만들었나 · 기둥 발명품) */
export function manuHallInfo(id: string): { material: string; how: string; pillar: string } {
  const r = ROWS.find((x) => x.id === id);
  return { material: r?.material ?? '', how: r?.how ?? '', pillar: r?.pillar ?? '' };
}

/** 관마다 전시대 id·제목(관 글 초안 2절의 전시대 목록 표). star = 주인공 체험 */
export const MANU_STATIONS: Record<ManuHallId, { id: string; title: string; star?: boolean }[]> = {
  fire: [
    { id: 'fire-stone', title: '돌을 깨고 갈아요' },
    { id: 'fire-pot-why', title: '흙 그릇은 왜 생겼을까' },
    { id: 'fire-pot-build', title: '토기와 가마를 뜯어 봐요' },
    { id: 'fire-clay-game', title: '흙 빚어 굽기' },
    { id: 'fire-bronze-mix', title: '구리에 주석을 섞어요' },
    { id: 'fire-bronze-cast', title: '거푸집에 부어요' },
    { id: 'fire-iron-why', title: '쇠는 왜 필요했을까' },
    { id: 'fire-bellows', title: '풀무와 쇠 부리는 노' },
    { id: 'fire-iron-game', title: '쇠 부리기', star: true },
    { id: 'fire-ingot', title: '덩이쇠와 우리나라의 쇠' },
    { id: 'fire-forge', title: '대장간에서 두드려요' },
    { id: 'fire-compare', title: '그때 → 지금(견줌)' },
    { id: 'fire-quiz', title: '돌과 불의 관 퀴즈' }
  ],
  craft: [
    { id: 'craft-spin', title: '가락바퀴에서 물레로' },
    { id: 'craft-loom-build', title: '베틀을 뜯어 봐요' },
    { id: 'craft-loom-game', title: '베틀로 옷감 짜기', star: true },
    { id: 'craft-wheel', title: '물레로 그릇 빚기' },
    { id: 'craft-celadon-why', title: '청자는 왜, 누가' },
    { id: 'craft-celadon-build', title: '청자를 구워요' },
    { id: 'craft-inlay', title: '상감 무늬' },
    { id: 'craft-ruler', title: '치수와 자' },
    { id: 'craft-wood', title: '톱·대패·끌' },
    { id: 'craft-joint', title: '못 없이 짜 맞춰요' },
    { id: 'craft-bangjja', title: '방짜를 두드려요' },
    { id: 'craft-hanji', title: '한지를 떠요' },
    { id: 'craft-compare', title: '그때 → 지금(견줌)' },
    { id: 'craft-quiz', title: '장인의 관 퀴즈' }
  ],
  machine: [
    { id: 'machine-spin-why', title: '물레는 한 번에 한 가닥' },
    { id: 'machine-jenny', title: '제니 방적기: 뽑기·꼬기·감기' },
    { id: 'machine-waterframe', title: '롤러로 늘이는 수력 방적기' },
    { id: 'machine-cromford', title: '크럼퍼드 공장과 뮬' },
    { id: 'machine-shaft', title: '물의 힘을 층마다 나눠요' },
    { id: 'machine-belt', title: '벨트와 풀리' },
    { id: 'machine-moudslay', title: '모즐리의 나사 깎는 선반' },
    { id: 'machine-interchange', title: '바꿔 끼우는 부품' },
    { id: 'machine-measure', title: '재는 도구 읽기' },
    { id: 'machine-lathe-game', title: '선반으로 깎기', star: true },
    { id: 'machine-screw-standard', title: '나사의 표준' },
    { id: 'machine-korea', title: '우리나라의 방직 공장과 규격' },
    { id: 'machine-compare', title: '그때 → 지금(견줌)' },
    { id: 'machine-quiz', title: '기계와 공장의 관 퀴즈' }
  ],
  mass: [
    { id: 'mass-steel-why', title: '선철과 강철은 달라요' },
    { id: 'mass-bessemer', title: '베서머의 전로를 뜯어 봐요' },
    { id: 'mass-bessemer-blow', title: '전로에 공기 불어 넣기' },
    { id: 'mass-steel-after', title: '한계를 넘은 강철' },
    { id: 'mass-shape', title: '눌러 펴고 찍어요' },
    { id: 'mass-weld', title: '용접' },
    { id: 'mass-plastic', title: '플라스틱과 사출 성형' },
    { id: 'mass-line-why', title: '한 대에 12시간 30분' },
    { id: 'mass-line-build', title: '줄을 손봐 나갔어요' },
    { id: 'mass-line-game', title: '조립 라인 맞추기', star: true },
    { id: 'mass-quality', title: '많이 만들면 달라진 것과 품질 검사' },
    { id: 'mass-korea-steel', title: '우리나라의 제철소' },
    { id: 'mass-compare', title: '그때 → 지금(견줌)' },
    { id: 'mass-quiz', title: '대량 생산의 관 퀴즈' }
  ],
  chip: [
    { id: 'chip-tube-why', title: '진공관은 커요' },
    { id: 'chip-transistor-who', title: '트랜지스터가 태어났어요' },
    { id: 'chip-transistor-how', title: '반도체와 트랜지스터를 뜯어 봐요' },
    { id: 'chip-ic-who', title: '한 조각 안에 소자를 모아요' },
    { id: 'chip-wafer-game', title: '회로 새기기', star: true },
    { id: 'chip-cleanroom', title: '깨끗한 방' },
    { id: 'chip-smaller', title: '더 작게, 더 많이' },
    { id: 'chip-nc-who', title: '좌표를 사람이 맞추던 때' },
    { id: 'chip-nc-coord', title: '좌표로 깎기' },
    { id: 'chip-robot-arm', title: '로봇 팔의 관절과 자유도' },
    { id: 'chip-feedback', title: '감지기와 되먹임' },
    { id: 'chip-warehouse', title: '자동 창고와 운반 차량' },
    { id: 'chip-compare', title: '그때 → 지금(견줌)' },
    { id: 'chip-quiz', title: '반도체와 자동화의 관 퀴즈' }
  ],
  new: [
    { id: 'new-add-vs-cut', title: '깎을까, 쌓을까' },
    { id: 'new-resin', title: '빛으로 굳혀 쌓기' },
    { id: 'new-melt', title: '녹여 쌓기' },
    { id: 'new-layer', title: '층 두께와 받침' },
    { id: 'new-cad', title: '설계 도면에서 3차원 모형으로' },
    { id: 'new-product-game', title: '제품 개발 과정', star: true },
    { id: 'new-fiber-why', title: '플라스틱에 섬유를 넣어요' },
    { id: 'new-fiber-lab', title: '가볍고 센 까닭' },
    { id: 'new-fiber-use', title: '어디에 쓰고 무엇이 남았나' },
    { id: 'new-smart', title: '스마트 공장과 가상 공장' },
    { id: 'new-recycle', title: '재활용과 다시 쓰기' },
    { id: 'new-think', title: '생각 카드' },
    { id: 'new-compare', title: '그때 → 지금(견줌)' },
    { id: 'new-quiz', title: '새 제조의 관 퀴즈' }
  ]
};

/** 로비 주제색(쇠 회색)과 보조색(불꽃 주황) */
export const MANU_LOBBY_COLOR = 0x7d848c;
export const MANU_SPARK = 0xf08a24;
