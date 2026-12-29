// 수송기술 박물관 관 목록(docs/tech-trans-plan.md 2절, docs/tech-text/trans/lobby.md 4절) — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 순서 = 로비 문 순서 = 힘이 바뀐 순서(사람·짐승·바람 → 증기 → 내연 기관 → 하늘 → 로켓 → 전기).
// 주제색: 박물관은 철도 초록 + 증기 흰색(PRD 2절). 관마다 그 시대의 재료와 빛:
//   바퀴와 돛 = 나무, 증기와 철도 = 철도 초록, 자동차 = 붉은 칠 강철, 하늘 = 하늘색, 우주 = 밤하늘 보라, 전기와 물류 = 전기 청록.
//
// ── 관을 여는 법(관 주인) ──
// 아래 ROWS 에서 자기 관 한 줄의 `hall: null` 을 `hall: () => import('./halls/<관 id>')` 로 바꾸고, 같은 줄의 `stations` 를 전시대 수로 바꾼다.
//   예) { id: 'steam', …, stations: 14, hall: () => import('./halls/steam') },
// 그러면 로비의 그 문이 「준비 중」 닫힌 문에서 들어갈 수 있는 문으로 바뀌고(lobby.ts 가 isTransHallOpen 으로 본다), 홈 카드·수첩 합계에 잡힌다.
// hall 이 null 인 관은 로비에 닫힌 문만 있고 들어가지지 않는다. 주소(#/tech/trans/<관 id>)로 바로 들어오면 「준비 중」 빈 관이 열린다
// (전시대는 진행 집계에서 빠지는 안내 하나뿐 — 진행 숫자에 안 잡힌다).

import type { HallEntry } from '../../musk/registry';
import type { HallFactory, TransHallId } from '../../musk/types';
import type { Mini } from '../../musk/kit/minis';
import { placeholderHall } from '../../musk/kit/placeholder';
import { miniBenz, miniCart, miniFastTrain, miniRocket, miniSteamLoco, miniWrightFlyer } from './minis';

interface TransRow {
  id: TransHallId;
  name: string;
  short: string;
  color: number;
  color2: number;
  /** 문 옆 한 줄(lobby.md 4절) */
  blurb: string;
  /** 힘이 무엇으로 바뀌었나(lobby.md 4절) */
  power: string;
  /** 기둥 발명품(lobby.md 4절) */
  pillar: string;
  /** 문 옆 미니어처(관의 기둥 발명품) */
  mini: (color: number) => Mini;
  /** 전시대 수(관이 열리면 관 주인이 채운다, 준비 중이면 0) */
  stations: number;
  /** 관 코드(null = 준비 중) */
  hall: (() => Promise<{ default: HallFactory }>) | null;
}

const ROWS: TransRow[] = [
  { id: 'wheel', name: '바퀴와 돛의 관', short: '바퀴와 돛', color: 0xb5803f, color2: 0xf2e6cf, blurb: '굴리고 바람을 받아 나아가요', power: '사람·짐승 → 바람', pillar: '바퀴, 돛', mini: (c) => miniCart(c), stations: 14, hall: () => import('./halls/wheel') },
  { id: 'steam', name: '증기와 철도의 관', short: '증기와 철도', color: 0x2f7d4f, color2: 0xf2f4f2, blurb: '증기의 힘으로 철길 위를 달려요', power: '바람 → 증기', pillar: '증기 기관, 기관차', mini: (c) => miniSteamLoco(c), stations: 14, hall: () => import('./halls/steam') },
  { id: 'car', name: '자동차의 관', short: '자동차', color: 0xc4553a, color2: 0xf6dccf, blurb: '기관 안에서 연료를 태워 바퀴를 굴려요', power: '증기 → 내연 기관', pillar: '4행정 기관, 자동차', mini: (c) => miniBenz(c), stations: 14, hall: () => import('./halls/car') },
  { id: 'sky', name: '하늘의 관', short: '하늘', color: 0x4f9ad8, color2: 0xd4ecff, blurb: '공기에 뜨고 공기를 가르며 날아요', power: '데운 공기 → 날개와 기관', pillar: '열기구, 비행기', mini: (c) => miniWrightFlyer(c), stations: 14, hall: () => import('./halls/sky') },
  { id: 'space', name: '우주의 관', short: '우주', color: 0x7a6ae0, color2: 0xe2dcff, blurb: '가스를 뿜어 공기 없는 곳으로 가요', power: '로켓', pillar: '로켓, 인공위성', mini: (c) => miniRocket(c), stations: 13, hall: () => import('./halls/space') },
  { id: 'now', name: '전기와 물류의 관', short: '전기와 물류', color: 0x2bb39a, color2: 0xcff5ec, blurb: '전기로 달리고 상자로 물건을 날라요', power: '전기', pillar: '전기 자동차, 컨테이너', mini: (c) => miniFastTrain(c), stations: 14, hall: () => import('./halls/now') }
];

/** 「준비 중」 빈 관(주소로 바로 들어왔을 때만 보인다) — 이름·한 줄은 관 글 초안(docs/tech-text/trans/<관>.md) 1절 */
const SOON_INTRO: Record<TransHallId, string> = {
  wheel: '사람과 짐승의 힘, 그리고 바람의 힘으로 짐을 옮긴 길을 따라 걸어요.',
  steam: '불로 물을 끓여 얻은 힘이 수레와 배를 움직이게 된 길을 따라 걸어요.',
  car: '실린더 안에서 연료를 태워 바퀴를 굴려요.',
  sky: '공기에 뜨고 공기를 가르며 나는 길을 따라 걸어요.',
  space: '공기 없는 곳으로 가는 길을 따라 걸어요.',
  now: '전기로, 스스로, 함께 움직이는 지금의 수송을 만나요.'
};

function soonLoader(id: TransHallId): () => Promise<{ default: HallFactory }> {
  return () =>
    Promise.resolve({
      default: () =>
        placeholderHall(getTransHall(id)!, { title: getTransHall(id)!.name, intro: [SOON_INTRO[id]], panel: getTransHall(id)!.blurb, soon: '준비 중이에요', lobby: '박물관 로비', lobbyKicker: '로비' })
    });
}

export const TRANS_HALLS: HallEntry[] = ROWS.map((r) => ({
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

export function getTransHall(id: string): HallEntry | undefined {
  return TRANS_HALLS.find((h) => h.id === id);
}

/** 관이 열렸나(registry 의 hall 이 채워졌나) — 로비가 문을 「들어가기」로 할지 「준비 중」으로 할지 정한다 */
export function isTransHallOpen(id: string): boolean {
  return !!ROWS.find((r) => r.id === id)?.hall;
}

/** 문 옆 요약(힘의 바뀜·기둥 발명품) */
export function transHallInfo(id: string): { power: string; pillar: string } {
  const r = ROWS.find((x) => x.id === id);
  return { power: r?.power ?? '', pillar: r?.pillar ?? '' };
}

/** 관마다 전시대 id·제목(관 글 초안 2절의 전시대 목록 표 + 판정: space-orbit-throw, sky-airport 「활주로와 바람」). star = 주인공 체험 */
export const TRANS_STATIONS: Record<TransHallId, { id: string; title: string; star?: boolean }[]> = {
  wheel: [
    { id: 'wheel-drag-roll', title: '끌기와 굴리기(굴림대·썰매·바퀴 끌어 보기)' },
    { id: 'wheel-oldest', title: '가장 오래된 나무 바퀴를 뜯어 봐요' },
    { id: 'wheel-axle', title: '통바퀴에서 살바퀴로, 굴대에 기름' },
    { id: 'wheel-korea-cart', title: '우리나라의 수레와 가마' },
    { id: 'wheel-road-layers', title: '길의 층 쌓기' },
    { id: 'wheel-station', title: '역참과 마패' },
    { id: 'wheel-boat-why', title: '노를 젓다가 돛을 달다' },
    { id: 'wheel-sail-how', title: '돛과 용골과 키' },
    { id: 'wheel-sail-game', title: '돛 맞추기', star: true },
    { id: 'wheel-panokseon', title: '판옥선의 짜임' },
    { id: 'wheel-joun', title: '곡식을 싣는 배, 조운' },
    { id: 'wheel-navigate', title: '나침반과 별로 길을 찾아요' },
    { id: 'wheel-compare', title: '쓰임이 다른 길들(견줌)' },
    { id: 'wheel-quiz', title: '바퀴와 돛의 관 퀴즈' }
  ],
  steam: [
    { id: 'steam-mine-why', title: '탄광에 물이 차올라요' },
    { id: 'steam-newcomen-build', title: '뉴커먼 기관을 뜯어 봐요' },
    { id: 'steam-watt-why', title: '와트와 식는 실린더' },
    { id: 'steam-watt-build', title: '와트 기관을 뜯어 봐요' },
    { id: 'steam-engine-game', title: '증기 기관 움직이기', star: true },
    { id: 'steam-trevithick', title: '작고 센 기관, 첫 기관차' },
    { id: 'steam-rainhill', title: '레인힐 시험과 로켓호' },
    { id: 'steam-railway', title: '쇠길이 열렸어요' },
    { id: 'steam-flange', title: '바퀴의 턱과 굽은 길' },
    { id: 'steam-ship', title: '증기선의 외륜과 스크루' },
    { id: 'steam-korea', title: '경인선과 서울의 전차' },
    { id: 'steam-time', title: '철도와 시각' },
    { id: 'steam-compare', title: '그때 → 지금(견줌)' },
    { id: 'steam-quiz', title: '증기와 철도의 관 퀴즈' }
  ],
  car: [
    { id: 'car-engine-history', title: '가스 기관에서 4행정 기관으로' },
    { id: 'car-engine-model', title: '4행정 기관을 뜯어 봐요' },
    { id: 'car-four-stroke', title: '4행정 순서 맞추기', star: true },
    { id: 'car-benz', title: '벤츠의 세 바퀴 차와 먼 길' },
    { id: 'car-chassis', title: '자동차의 다섯 부분, 자전거의 동력 전달' },
    { id: 'car-gear', title: '변속과 기어비' },
    { id: 'car-differential', title: '차동 기어, 굽은 길을 돌아요' },
    { id: 'car-steer-brake', title: '조향과 제동' },
    { id: 'car-diesel', title: '디젤 기관, 불꽃 없이 불이 붙어요' },
    { id: 'car-safety', title: '안전띠와 충돌' },
    { id: 'car-korea', title: '우리나라의 자동차' },
    { id: 'car-road', title: '길과 신호' },
    { id: 'car-compare', title: '견줌: 쓰임이 다른 기관과 장치' },
    { id: 'car-quiz', title: '자동차의 관 퀴즈' }
  ],
  sky: [
    { id: 'sky-balloon', title: '몽골피에의 열기구' },
    { id: 'sky-balloon-lift', title: '열기구 띄우기' },
    { id: 'sky-glider', title: '글라이더, 날개로 미끄러져요' },
    { id: 'sky-wright-tunnel', title: '라이트 형제의 바람 굴' },
    { id: 'sky-wright-flyer', title: '1903년의 비행기와 네 번의 비행' },
    { id: 'sky-wing-test', title: '날개 바람 시험', star: true },
    { id: 'sky-control', title: '세 축으로 조종해요' },
    { id: 'sky-engine', title: '프로펠러와 제트 엔진' },
    { id: 'sky-helicopter', title: '헬리콥터, 꼬리에 회전 날개가 있는 까닭' },
    { id: 'sky-airliner', title: '제트 여객기와 소리의 벽' },
    { id: 'sky-airport', title: '활주로와 바람' },
    { id: 'sky-korea', title: '우리나라의 하늘' },
    { id: 'sky-compare', title: '견줌: 뜨는 방법이 달라요' },
    { id: 'sky-quiz', title: '하늘의 관 퀴즈' }
  ],
  space: [
    { id: 'space-singijeon', title: '신기전을 뜯어 봐요' },
    { id: 'space-recoil', title: '뒤로 내뿜으면 앞으로 가요' },
    { id: 'space-nozzle', title: '연료와 산화제, 그리고 노즐' },
    { id: 'space-goddard', title: '액체 연료 로켓을 날렸어요' },
    { id: 'space-orbit-throw', title: '궤도란 무엇일까요' },
    { id: 'space-float', title: '정거장에서 떠 있는 까닭' },
    { id: 'space-sputnik', title: '처음 궤도에 오른 위성' },
    { id: 'space-nuri-table', title: '나로호에서 누리호까지' },
    { id: 'space-stages', title: '단 나누어 궤도 오르기', star: true },
    { id: 'space-nuri-first', title: '3단이 일찍 꺼지면' },
    { id: 'space-people', title: '사람이 우주로, 우주 정거장' },
    { id: 'space-compare', title: '견줌: 위로 올라가기와 옆으로 달리기' },
    { id: 'space-quiz', title: '우주의 관 퀴즈' }
  ],
  now: [
    { id: 'now-ev-history', title: '전기 자동차는 새것이 아니에요' },
    { id: 'now-motor', title: '전동기와 회생 제동' },
    { id: 'now-battery', title: '리튬 이온 전지' },
    { id: 'now-powertrain', title: '동력 발생 장치 고르기' },
    { id: 'now-rail', title: '땅속과 땅 위의 전동차' },
    { id: 'now-maglev', title: '자석으로 떠서 달려요' },
    { id: 'now-lock', title: '갑문 물높이 맞추기' },
    { id: 'now-container-why', title: '컨테이너는 왜, 누가, 어디에 처음' },
    { id: 'now-container-box', title: '크기를 맞춘 상자' },
    { id: 'now-logistics', title: '물류 체제 잇기', star: true },
    { id: 'now-sensors', title: '스스로 길을 보는 자동차' },
    { id: 'now-drone', title: '드론의 네 날개' },
    { id: 'now-future-think', title: '앞으로의 수송 수단과 수송과 환경' },
    { id: 'now-quiz', title: '전기와 물류의 관 퀴즈' }
  ]
};

/** 로비 주제색(철도 초록)과 보조색(증기 흰색) */
export const TRANS_LOBBY_COLOR = 0x2f7d4f;
export const TRANS_STEAM = 0xf2f4f2;
