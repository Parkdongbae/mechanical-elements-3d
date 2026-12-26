// 기계·로봇 박물관 관 목록(판정 docs/tech-text/robot/_rulings.md 1, 글 docs/tech-text/robot/lobby.md 4절) — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 순서 = 로비 문 순서 = 줄기 「힘을 옮겨요 → 스스로 움직이는 것처럼 보여요 → 재서 고쳐요 → 일을 대신해요」.
// 문 자리(lobby.ts): 1관 기계요소 = 서쪽 벽 남쪽, 2관 스스로 움직이는 장치 = 서쪽 벽 북쪽, 3관 되먹임과 제어 = 동쪽 벽 북쪽, 4관 로봇 = 동쪽 벽 남쪽.
// 주제색: 박물관 카드는 museums.ts 의 색(쇠빛 회색), 로비는 공장 바닥의 주황빛. 관마다: 기계요소 = 황동 갈색, 스스로 움직이는 장치 = 청록, 되먹임과 제어 = 파랑, 로봇 = 주황.
//
// ── 관을 여는 법(관 주인) ──
// 아래 ROWS 에서 자기 관 한 줄의 `hall: null` 을 `hall: () => import('./halls/<관 id>')` 로 바꾸고, 같은 줄의 `stations` 를 전시대 수로 맞춘다.
//   예) { id: 'elem', …, stations: 10, hall: () => import('./halls/elem') },
// 그러면 로비의 그 문이 「준비 중」 닫힌 문에서 들어갈 수 있는 문으로 바뀌고(lobby.ts 가 isRobotHallOpen 으로 본다), 홈 카드·수첩 합계에 잡힌다.
// hall 이 null 인 관은 로비에 닫힌 문만 있고 들어가지지 않는다. 주소(#/tech/robot/<관 id>)로 바로 들어오면 「준비 중」 빈 관이 열린다
// (전시대는 진행 집계에서 빠지는 안내 하나뿐 — 진행 숫자에 안 잡힌다). 닫힌 관의 stations 는 집계에 0 으로 들어간다.

import type { HallEntry } from '../../musk/registry';
import type { HallFactory, RobotHallId } from '../../musk/types';
import type { Mini } from '../../musk/kit/minis';
import { placeholderHall } from '../../musk/kit/placeholder';
import { miniArmDoor, miniCamDoll, miniGearPair, miniGovernor } from './minis';

interface RobotRow {
  id: RobotHallId;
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
  /** 전시대 수(판정 1 — 10·10·8·10). 관이 닫혀 있으면 집계에는 0 */
  stations: number;
  /** 관 코드(null = 준비 중) */
  hall: (() => Promise<{ default: HallFactory }>) | null;
}

const ROWS: RobotRow[] = [
  {
    // RV2-003, RV2-020
    id: 'elem',
    name: '힘을 옮기는 기계요소의 관',
    short: '기계요소',
    color: 0xb8862e,
    color2: 0xf6e6c4,
    blurb: '지레와 나사에서 톱니바퀴와 벨트까지 힘을 옮기는 부품을 만나요',
    what: '지레, 도르래, 나사, 축과 베어링, 스프링과 브레이크, 바다에서 건진 톱니바퀴, 벨트와 체인, 동력 전달 장치 고르기',
    star: '톱니바퀴로 빠르기와 힘 맞추기',
    mini: (c) => miniGearPair(c),
    stations: 11,
    hall: () => import('./halls/elem')
  },
  {
    // RV1-022, RV2-039
    id: 'auto',
    name: '스스로 움직이는 장치의 관',
    short: '스스로 움직이는 장치',
    color: 0x1f9a8a,
    color2: 0xcff0ea,
    blurb: '캠과 크랭크와 링크로 자격루 인형과 오토마타를 만나요',
    what: '물레바퀴로 켜는 톱, 캠으로 움직이는 물시계 인형, 자격루, 글 쓰는 인형, 기계 오리, 구멍 카드로 짜는 무늬',
    star: '캠과 링크로 오토마타 움직이기',
    mini: (c) => miniCamDoll(c),
    stations: 11,
    hall: () => import('./halls/auto')
  },
  {
    // RV2-042, RV2-044
    id: 'ctrl',
    name: '되먹임과 제어의 관',
    short: '되먹임과 제어',
    color: 0x3f6fd0,
    color2: 0xdbe5fb,
    blurb: '재서 고치는 제어를 쇠공 조속기에서 운반 차량까지 따라가요',
    what: '쇠공 조속기, 조속기가 흔들리는 까닭, 전기 모터, 센서, 순서대로 움직이기, 인식에서 피드백까지의 흐름',
    star: '선 따라가는 운반 차량 되먹임 맞추기',
    mini: (c) => miniGovernor(c),
    stations: 9,
    hall: () => import('./halls/ctrl')
  },
  {
    // RV2-052, RV2-053
    id: 'bot',
    name: '로봇의 관',
    short: '로봇',
    color: 0xe0702a,
    color2: 0xfbe2cf,
    blurb: '「로봇」이라는 말에서 공장의 팔과 탐사 로봇까지 걸어요',
    what: '「로봇」이라는 말, 로봇의 몸, 공장의 로봇 팔, 운반 로봇, 집과 가게의 로봇, 화성 탐사 로봇, 의사를 돕는 로봇 팔, 두 발로 걷는 로봇, 함께 일하는 로봇',
    star: '로봇 팔 관절로 상자 옮기기',
    mini: (c) => miniArmDoor(c),
    stations: 11,
    hall: () => import('./halls/bot')
  }
];

/** 「준비 중」 빈 관(주소로 바로 들어왔을 때만 보인다) — 한 줄은 관 글 초안(docs/tech-text/robot/<관>.md) 1절 */
const SOON_INTRO: Record<RobotHallId, string> = {
  elem: '지레와 나사에서 톱니바퀴와 벨트까지, 힘과 움직임을 옮기는 부품이 걸어온 길을 따라가요.',
  auto: '캠과 크랭크로 움직이는 물시계 인형과 자동 인형이 걸어온 길을 따라가요.',
  ctrl: '쇠공 조속기에서 선 따라가는 차량까지, 기계가 스스로 재서 고치는 길을 따라가요.',
  bot: '「로봇」이라는 말이 나온 때부터 공장의 팔, 화성의 바퀴, 두 발로 걷는 로봇까지 따라가요.'
};

function soonLoader(id: RobotHallId): () => Promise<{ default: HallFactory }> {
  return () =>
    Promise.resolve({
      default: () =>
        placeholderHall(getRobotHall(id)!, { title: getRobotHall(id)!.name, intro: [SOON_INTRO[id]], panel: getRobotHall(id)!.blurb, soon: '준비 중이에요', lobby: '박물관 로비', lobbyKicker: '로비' })
    });
}

export const ROBOT_HALLS: HallEntry[] = ROWS.map((r) => ({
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

export function getRobotHall(id: string): HallEntry | undefined {
  return ROBOT_HALLS.find((h) => h.id === id);
}

/** 관이 열렸나(registry 의 hall 이 채워졌나) — 로비가 문을 「들어가기」로 할지 「준비 중」으로 할지 정한다 */
export function isRobotHallOpen(id: string): boolean {
  return !!ROWS.find((r) => r.id === id)?.hall;
}

/** 문 옆 요약(무엇을 · 주인공 체험 · 전시대 수) */
export function robotHallInfo(id: string): { what: string; star: string; stations: number } {
  const r = ROWS.find((x) => x.id === id);
  return { what: r?.what ?? '', star: r?.star ?? '', stations: r?.stations ?? 0 };
}

/** 관마다 전시대 id·제목(관 글 초안 2절의 전시대 목록 표 — 10·10·8·10, 판정 1). star = 주인공 체험(R-01~R-04) */
export const ROBOT_STATIONS: Record<RobotHallId, { id: string; title: string; star?: boolean }[]> = {
  elem: [
    { id: 'elem-machine', title: '기계는 무엇으로 이루어졌나' },
    { id: 'elem-lever', title: '지레' },
    { id: 'elem-pulley', title: '도르래와 거중기' },
    { id: 'elem-screw', title: '나사' },
    { id: 'elem-shaft', title: '축과 베어링' },
    { id: 'elem-spring', title: '스프링과 브레이크' },
    { id: 'elem-antikythera', title: '바다에서 건진 톱니바퀴' },
    { id: 'elem-gear', title: '톱니바퀴로 빠르기와 힘 맞추기', star: true },
    { id: 'elem-belt-chain', title: '벨트와 체인' },
    { id: 'elem-choose', title: '어떤 동력 전달 장치를 고를까' }
  ],
  auto: [
    { id: 'auto-intro', title: '스스로 움직인다는 말' },
    { id: 'auto-crank', title: '돌을 켜는 물레바퀴' },
    { id: 'auto-jazari', title: '캠으로 움직이는 물시계 인형' },
    { id: 'auto-jagyeong-why', title: '자격루 ① 밤의 시각을 누가 알리나' },
    { id: 'auto-jagyeong-how', title: '자격루 ② 물이 차면 인형이 친다' },
    { id: 'auto-jagyeong-now', title: '자격루 ③ 지금 남은 것' },
    { id: 'auto-writer', title: '글 쓰는 인형' },
    { id: 'auto-duck', title: '먹는 것처럼 보인 오리' },
    { id: 'auto-card', title: '구멍 카드로 짜는 무늬' },
    { id: 'auto-lab', title: '캠과 링크로 오토마타 움직이기', star: true }
  ],
  ctrl: [
    { id: 'ctrl-intro', title: '스스로 맞추는 기계' },
    { id: 'ctrl-governor', title: '빨라지면 늦추는 쇠공' },
    { id: 'ctrl-maxwell', title: '왜 어떤 조속기는 흔들릴까' },
    { id: 'ctrl-motor', title: '전기로 돌리는 힘' },
    { id: 'ctrl-sensor', title: '기계의 감각' },
    { id: 'ctrl-sequence', title: '순서대로 움직이기' },
    { id: 'ctrl-line', title: '선 따라가는 운반 차량', star: true },
    { id: 'ctrl-flow', title: '인식 → 제어 → 구동 → 피드백' }
  ],
  bot: [
    { id: 'bot-word', title: '「로봇」이라는 말' },
    { id: 'bot-parts', title: '로봇은 무엇으로 이루어졌나' },
    { id: 'bot-arm', title: '공장에서 일한 로봇 팔' },
    { id: 'bot-arm-lab', title: '로봇 팔 관절로 상자 옮기기', star: true },
    { id: 'bot-agv', title: '길을 따라 짐을 나르는 로봇' },
    { id: 'bot-service', title: '집과 가게의 로봇' },
    { id: 'bot-space', title: '화성을 달린 로봇' },
    { id: 'bot-medical', title: '의사를 돕는 로봇 팔' },
    { id: 'bot-hubo', title: '두 발로 걷는 로봇' },
    { id: 'bot-together', title: '사람과 함께 일하는 로봇' }
  ]
};

/** 로비 주제색(공장 바닥의 주황빛)과 보조색(밝은 쇠빛) */
export const ROBOT_LOBBY_COLOR = 0xe08a2c;
export const ROBOT_STEEL = 0xc9ced4;
/** 우리나라 사건 표시색(꼬리표 테·「우리나라」 띠) */
export const ROBOT_KOREA = 0xc8463a;
