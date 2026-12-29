// 건설기술 박물관 관 목록(docs/tech-build-plan.md 2절, docs/tech-text/build/lobby.md 4절) — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 순서 = 로비 문 순서 = 줄기 「쌓기 → 걸치기(아치·돔) → 짜 맞추기(나무) → 철과 콘크리트 → 더 길게·더 높이 → 안전하고 오래가게」.
// 주제색: 박물관은 돌 회색 + 안전 노랑(PRD 2절). 관마다 그 재료의 빛:
//   흙과 돌 = 흙빛, 아치와 돔 = 사암 주황, 나무 집 = 소나무 초록, 철과 콘크리트 = 강철 회색, 다리와 터널 = 물빛 청록, 도시와 미래 = 보라.
//   힘의 색(누르는 힘 = 붉은 계열, 당기는 힘 = 푸른 계열, 판정 공통)과 헷갈리지 않게 관 색에는 순한 빨강·파랑을 쓰지 않는다.
//
// ── 관을 여는 법(관 주인) ──
// 아래 ROWS 에서 자기 관 한 줄의 `hall: null` 을 `hall: () => import('./halls/<관 id>')` 로 바꾸고, 같은 줄의 `stations` 를 전시대 수로 바꾼다.
//   예) { id: 'arch', …, stations: 14, hall: () => import('./halls/arch') },
// 그러면 로비의 그 문이 「준비 중」 닫힌 문에서 들어갈 수 있는 문으로 바뀌고(lobby.ts 가 isBuildHallOpen 으로 본다), 홈 카드·수첩 합계에 잡힌다.
// hall 이 null 인 관은 로비에 닫힌 문만 있고 들어가지지 않는다. 주소(#/tech/build/<관 id>)로 바로 들어오면 「준비 중」 빈 관이 열린다
// (전시대는 진행 집계에서 빠지는 안내 하나뿐 — 진행 숫자에 안 잡힌다).

import type { HallEntry } from '../../musk/registry';
import type { BuildHallId, HallFactory } from '../../musk/types';
import type { Mini } from '../../musk/kit/minis';
import { placeholderHall } from '../../musk/kit/placeholder';
import { miniCheomseongdae, miniCableStayed, miniDolmen, miniHanokFrame, miniIsolated, miniSteelFrame } from './minis';

interface BuildRow {
  id: BuildHallId;
  name: string;
  short: string;
  color: number;
  color2: number;
  /** 문 옆 한 줄(lobby.md 4절) */
  blurb: string;
  /** 어떤 힘을 어떻게 견디나(lobby.md 4절) */
  force: string;
  /** 기둥(lobby.md 4절) */
  pillar: string;
  /** 문 옆 미니어처 */
  mini: (color: number) => Mini;
  /** 전시대 수(관이 열리면 관 주인이 채운다, 준비 중이면 0) */
  stations: number;
  /** 관 코드(null = 준비 중) */
  hall: (() => Promise<{ default: HallFactory }>) | null;
}

const ROWS: BuildRow[] = [
  // B1-001, B1-006~008, B1-068, B1-071, B1-022
  { id: 'stone', name: '흙과 돌의 관', short: '흙과 돌', color: 0x9b7b55, color2: 0xeee2d0, blurb: '땅을 파고 흙과 돌을 쌓아 집과 큰 구조물을 지어요', force: '돌은 누르는 힘에는 강하지만 당기는 힘에는 약해서, 돌 보는 짧게 걸치고 기둥을 촘촘히 세워요', pillar: '움집, 큰 돌 쌓기', mini: (c) => miniDolmen(c), stations: 14, hall: () => import('./halls/stone') },
  // B1-105~107, B1-122, B1-125, B1-159, B1-168
  { id: 'arch', name: '아치와 돔의 관', short: '아치와 돔', color: 0xd08a3a, color2: 0xf8e4cc, blurb: '쐐기 꼴 돌을 둥글게 쌓아 넓게 걸쳐요', force: '아치는 짐을 누르는 힘으로 바꿔 양쪽 받침에 전하고, 받침과 버팀벽은 옆으로 미는 힘을 받쳐요', pillar: '아치(홍예), 로마 콘크리트와 돔', mini: (c) => miniCheomseongdae(c), stations: 14, hall: () => import('./halls/arch') },
  // B2-005, B2-011, B2-048, B2-081, B2-107
  { id: 'wood', name: '나무 집의 관', short: '나무 집', color: 0x5e8c46, color2: 0xdcebd2, blurb: '나무를 짜 맞추고 줄로 힘을 덜어요', force: '기둥과 보가 지붕의 무게를 받아 주춧돌과 땅으로 내려보내고, 줄 가닥이 많을수록 드는 힘이 줄어요', pillar: '온돌(구들), 거중기', mini: (c) => miniHanokFrame(c), stations: 14, hall: () => import('./halls/wood') },
  // B2-110, B2-144, B2-160, B2-163, B2-172
  { id: 'steel', name: '철과 콘크리트의 관', short: '철과 콘크리트', color: 0x7d8894, color2: 0xe2e6ea, blurb: '가루를 돌처럼 굳히고 쇠로 당기는 힘을 맡겨요', force: '콘크리트는 누르는 힘을, 철근은 당기는 힘을 나눠 맡고, 철골은 기둥과 보가 건물 무게를 받아요', pillar: '포틀랜드 시멘트와 철근 콘크리트, 엘리베이터 안전 장치와 철골 건물', mini: (c) => miniSteelFrame(c), stations: 14, hall: () => import('./halls/steel') },
  // B3-004, B3-012, B3-015, B3-016, B3-067, B3-078
  { id: 'bridge', name: '다리와 터널의 관', short: '다리와 터널', color: 0x2a9d8f, color2: 0xd2efeb, blurb: '더 멀리 건너고 땅속을 뚫어요', force: '보 다리는 위가 눌리고 아래가 당겨지고, 아치는 누르는 힘으로, 현수교는 케이블이 당기는 힘으로 건너요. 터널은 쇠틀과 터널 벽 조각이 땅을 받쳐요', pillar: '현수교(줄로 매단 다리), 터널', mini: (c) => miniCableStayed(c), stations: 14, hall: () => import('./halls/bridge') },
  // B3-123, B3-165, B3-166, B3-172, B3-177
  { id: 'city', name: '도시와 미래 건설의 관', short: '도시와 미래 건설', color: 0x8a6fd0, color2: 0xe6defa, blurb: '물길을 잇고, 흔들려도 무너지지 않게 짓고, 새 방법을 써요', force: '내진은 버티기, 면진은 땅과 건물을 떼어 놓기, 제진은 흔들림을 줄이기예요. 정수와 하수는 더러운 물과 마시는 물이 섞이지 않게 길을 나눠요', pillar: '상하수도, 지진에 견디는 구조', mini: (c) => miniIsolated(c), stations: 14, hall: () => import('./halls/city') }
];

/** 「준비 중」 빈 관(주소로 바로 들어왔을 때만 보인다) — 한 줄은 관 글 초안(docs/tech-text/build/<관>.md) 1절 */
const SOON_INTRO: Record<BuildHallId, string> = {
  stone: '땅을 파서 집을 짓고, 큰 돌을 옮겨 올리고, 돌을 쌓는 방법을 따라 걸어요.',
  arch: '쐐기 꼴 돌을 둥글게 쌓아 넓게 걸치는 방법을 따라 걸어요.',
  wood: '나무를 짜 맞춰 뼈대를 세우고, 바닥을 데우고, 도르래로 돌을 들어 올리는 길을 걸어요.',
  steel: '가루를 물로 반죽해 돌처럼 굳히고, 쇠로 당기는 힘을 맡기고, 뼈대로 높이 올리는 길을 걸어요.',
  bridge: '강과 바다를 건너고 산을 뚫는 길에서, 누르는 힘과 당기는 힘이 어디로 흐르는지 봐요.',
  city: '도시의 물길과 흔들리는 땅을 견디는 구조, 그리고 앞으로 짓는 방법을 걸어 보아요.'
};

function soonLoader(id: BuildHallId): () => Promise<{ default: HallFactory }> {
  return () =>
    Promise.resolve({
      default: () =>
        placeholderHall(getBuildHall(id)!, { title: getBuildHall(id)!.name, intro: [SOON_INTRO[id]], panel: getBuildHall(id)!.blurb, soon: '준비 중이에요', lobby: '박물관 로비', lobbyKicker: '로비' })
    });
}

export const BUILD_HALLS: HallEntry[] = ROWS.map((r) => ({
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

export function getBuildHall(id: string): HallEntry | undefined {
  return BUILD_HALLS.find((h) => h.id === id);
}

/** 관이 열렸나(registry 의 hall 이 채워졌나) — 로비가 문을 「들어가기」로 할지 「준비 중」으로 할지 정한다 */
export function isBuildHallOpen(id: string): boolean {
  return !!ROWS.find((r) => r.id === id)?.hall;
}

/** 문 옆 요약(어떤 힘을 어떻게 견디나 · 기둥) */
export function buildHallInfo(id: string): { force: string; pillar: string } {
  const r = ROWS.find((x) => x.id === id);
  return { force: r?.force ?? '', pillar: r?.pillar ?? '' };
}

/** 관마다 전시대 id·제목(관 글 초안 2절의 전시대 목록 표). star = 주인공 체험 */
export const BUILD_STATIONS: Record<BuildHallId, { id: string; title: string; star?: boolean }[]> = {
  stone: [
    { id: 'stone-pit-house', title: '움집은 어떤 집일까' },
    { id: 'stone-pit-build', title: '움집을 지어 봐요' },
    { id: 'stone-brick', title: '흙벽돌 말리기' },
    { id: 'stone-megalith', title: '고인돌은 어떤 돌일까' },
    { id: 'stone-quarry', title: '바위에서 돌을 떼요' },
    { id: 'stone-move', title: '큰 돌 옮기기', star: true },
    { id: 'stone-pyramid', title: '피라미드의 돌' },
    { id: 'stone-beam', title: '돌 보는 길게 걸칠 수 없어요' },
    { id: 'stone-henge', title: '스톤헨지 돌 맞추기' },
    { id: 'stone-wall', title: '돌 쌓는 법' },
    { id: 'stone-fortress', title: '성 쌓기의 구조' },
    { id: 'stone-level', title: '수평과 수직 재기' },
    { id: 'stone-compare', title: '그때 → 지금(견줌)' },
    { id: 'stone-quiz', title: '흙과 돌의 관 퀴즈' }
  ],
  arch: [
    { id: 'arch-why', title: '보 다음에 아치가 나왔어요' },
    { id: 'arch-vs-beam', title: '보와 아치 견줌' },
    { id: 'arch-chain', title: '줄을 거꾸로 세우면 아치' },
    { id: 'arch-build', title: '아치 쌓기', star: true },
    { id: 'arch-thrust', title: '옆으로 미는 힘과 받침' },
    { id: 'arch-buttress', title: '버팀벽' },
    { id: 'arch-aqueduct', title: '수도교' },
    { id: 'arch-concrete', title: '로마 콘크리트' },
    { id: 'arch-dome', title: '판테온 돔' },
    { id: 'arch-korea-bridge', title: '우리나라의 홍예다리' },
    { id: 'arch-icehouse', title: '석빙고의 홍예 천장' },
    { id: 'arch-cheomseongdae', title: '첨성대의 쌓은 구조' },
    { id: 'arch-compare', title: '그때 → 지금(견줌)' },
    { id: 'arch-quiz', title: '아치와 돔의 관 퀴즈' }
  ],
  wood: [
    { id: 'wood-gudeul-why', title: '움집의 화덕에서 구들까지' },
    { id: 'wood-gudeul-build', title: '구들을 뜯어 봐요' },
    { id: 'wood-gudeul-game', title: '구들의 불길과 연기 길' },
    { id: 'wood-gudeul-now', title: '앉아 지내는 방' },
    { id: 'wood-frame', title: '한옥의 뼈대와 짓는 차례' },
    { id: 'wood-gongpo', title: '공포 — 처마를 받치는 짜임' },
    { id: 'wood-eaves', title: '처마와 햇빛' },
    { id: 'wood-roof', title: '기와와 지붕 물매' },
    { id: 'wood-geojung-why', title: '무거운 돌을 어떻게 들까' },
    { id: 'wood-geojung-build', title: '거중기를 뜯어 봐요' },
    { id: 'wood-geojung-game', title: '거중기로 돌 들기', star: true },
    { id: 'wood-hwaseong', title: '수원 화성의 연장들' },
    { id: 'wood-compare', title: '그때 → 지금(견줌)' },
    { id: 'wood-quiz', title: '나무 집의 관 퀴즈' }
  ],
  steel: [
    { id: 'steel-cement-why', title: '로마의 화산재에서 포틀랜드 시멘트까지' },
    { id: 'steel-cement-build', title: '시멘트 가마를 뜯어 봐요' },
    { id: 'steel-mix', title: '시멘트·모래·자갈·물 섞기' },
    { id: 'steel-formwork', title: '거푸집과 굳히기' },
    { id: 'steel-rebar-why', title: '쇠를 넣은 콘크리트' },
    { id: 'steel-beam', title: '철근 콘크리트 보 만들기', star: true },
    { id: 'steel-truss', title: '세모의 힘 — 트러스' },
    { id: 'steel-elevator', title: '줄이 끊어져도 멈추는 승강대' },
    { id: 'steel-frame', title: '철골 뼈대 세우기' },
    { id: 'steel-curtain', title: '유리와 커튼월' },
    { id: 'steel-crane', title: '타워 크레인의 균형' },
    { id: 'steel-korea', title: '우리나라의 시멘트와 아파트' },
    { id: 'steel-compare', title: '그때 → 지금(견줌)' },
    { id: 'steel-quiz', title: '철과 콘크리트의 관 퀴즈' }
  ],
  bridge: [
    { id: 'bridge-force', title: '누르는 힘과 당기는 힘, 거더와 트러스' },
    { id: 'bridge-arch', title: '아치 다리의 두 발' },
    { id: 'bridge-cable-types', title: '줄로 잡는 다리: 현수교와 사장교' },
    { id: 'bridge-build', title: '다리 놓기', star: true },
    { id: 'bridge-susp-why', title: '강과 바다를 줄로 건너요' },
    { id: 'bridge-susp-cable', title: '케이블을 한 올씩 감아요' },
    { id: 'bridge-susp-nam', title: '남해대교와 물속 기초' },
    { id: 'bridge-tunnel-why', title: '강 밑을 지나는 길과 방패' },
    { id: 'bridge-tunnel-dig', title: '터널 뚫는 차례' },
    { id: 'bridge-tunnel-today', title: '바다 밑과 산을 지나는 길' },
    { id: 'bridge-dam', title: '댐의 꼴' },
    { id: 'bridge-korea', title: '우리나라의 다리·터널·댐' },
    { id: 'bridge-compare', title: '그때 → 지금(견줌)' },
    { id: 'bridge-quiz', title: '다리와 터널의 관 퀴즈' }
  ],
  city: [
    { id: 'city-water-why', title: '물을 깨끗하게 만들어 보내요' },
    { id: 'city-water-treat', title: '정수 차례와 느린 모래 거름' },
    { id: 'city-sewage', title: '쓴 물을 처리해 돌려보내요' },
    { id: 'city-quake-why', title: '건물의 흔들리는 시간' },
    { id: 'city-quake-three', title: '내진·면진·제진을 뜯어 봐요' },
    { id: 'city-quake-game', title: '지진에 견디는 건물', star: true },
    { id: 'city-quake-today', title: '면진과 우리나라의 내진 설계' },
    { id: 'city-process', title: '건설 과정 네 단계' },
    { id: 'city-bim', title: '컴퓨터 속에 먼저 지어 봐요' },
    { id: 'city-future-build', title: '공장에서 만들어 조립하기와 건설용 3차원 프린터' },
    { id: 'city-energy', title: '에너지를 아끼는 집' },
    { id: 'city-infra-map', title: '도시 기반 시설 지도' },
    { id: 'city-think', title: '생각 카드' },
    { id: 'city-quiz', title: '도시와 미래 건설의 관 퀴즈' }
  ]
};

/** 로비 주제색(돌 회색)과 보조색(안전 노랑) */
export const BUILD_LOBBY_COLOR = 0xa3a19b;
export const BUILD_SAFETY = 0xf2c230;
/** 힘의 색(판정 공통 — 이 박물관 모든 관이 같게): 누르는 힘 = 붉은 계열, 당기는 힘 = 푸른 계열 */
export const FORCE_PUSH = 0xd8452e;
export const FORCE_PULL = 0x2f74d0;
