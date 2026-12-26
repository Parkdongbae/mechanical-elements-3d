// 에너지 박물관 관 목록(docs/tech-text/energy/_rulings.md 판정 1, 관 글 초안 fire·renew·future·lab.md 2절) — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 순서 = 로비 문 순서 = 줄기 「불에서 전기까지 → 땅·물·바람·햇빛 → 새 에너지와 저장 → 문제 해결 작업실」.
// 문 자리(lobby.ts): 1관 = 서쪽 벽 남쪽, 2관 = 서쪽 벽 북쪽, 3관 = 동쪽 벽 북쪽, 4관 = 동쪽 벽 남쪽.
// 주제색: 박물관 카드는 museums.ts 의 색(호박빛), 로비도 호박빛. 관마다: 불에서 전기까지 = 주황, 땅·물·바람·햇빛 = 초록, 새 에너지와 저장 = 파랑, 작업실 = 보라.
//
// ── 관을 여는 법(관 주인) ──
// 아래 ROWS 에서 자기 관 한 줄의 `hall: null` 을 `hall: () => import('./halls/<관 id>')` 로 바꾸고, 같은 줄의 `stations` 를 전시대 수로 맞춘다.
//   예) { id: 'fire', …, stations: 10, hall: () => import('./halls/fire') },
// 그러면 로비의 그 문이 「준비 중」 닫힌 문에서 들어갈 수 있는 문으로 바뀌고(lobby.ts 가 isEnergyHallOpen 으로 본다), 홈 카드·수첩 합계에 잡힌다.
// hall 이 null 인 관은 로비에 닫힌 문만 있고 들어가지지 않는다. 주소(#/tech/energy/<관 id>)로 바로 들어오면 「준비 중」 빈 관이 열린다.
// 닫힌 관의 stations 는 집계에 0 으로 들어간다.

import type { HallEntry } from '../../musk/registry';
import type { EnergyHallId, HallFactory } from '../../musk/types';
import type { Mini } from '../../musk/kit/minis';
import { placeholderHall } from '../../musk/kit/placeholder';
import { miniBattery, miniCircuit, miniHandGen, miniSolarPanel } from './minis';

interface EnergyRow {
  id: EnergyHallId;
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
  /** 전시대 수(판정 1 — 10·10·9·8). 관이 닫혀 있으면 집계에는 0 */
  stations: number;
  /** 관 코드(null = 준비 중) */
  hall: (() => Promise<{ default: HallFactory }>) | null;
}

const ROWS: EnergyRow[] = [
  {
    // EV1-017, EV2-020
    id: 'fire',
    name: '불에서 전기까지의 관',
    short: '불에서 전기까지',
    color: 0xd0642a,
    color2: 0xfbe2d2,
    blurb: '불과 물과 바람이 증기와 발전기를 거쳐 전기가 되기까지 따라가요',
    what: '에너지와 1차·2차 에너지, 불, 물방아, 풍차, 증기, 석탄과 석유, 발전기, 전기를 나누어 주기, 우리나라의 전기, 화석 에너지의 문제',
    star: '손으로 돌리는 발전기',
    mini: (c) => miniHandGen(c),
    stations: 11,
    hall: () => import('./halls/fire')
  },
  {
    // EV2-003, EV2-012
    id: 'renew',
    name: '땅·물·바람·햇빛의 관',
    short: '땅·물·바람·햇빛',
    color: 0x3f9a4c,
    color2: 0xdcf1dc,
    blurb: '다시 얻을 수 있는 에너지로 전기를 만드는 길을 살펴봐요',
    what: '재생 에너지, 태양광, 태양열, 수력과 다목적 댐, 풍력, 바다의 에너지, 지열, 바이오와 폐기물, 우리나라의 신·재생 에너지',
    star: '태양 전지판 맞추기',
    mini: (c) => miniSolarPanel(c),
    stations: 11,
    hall: () => import('./halls/renew')
  },
  {
    // EV2-011, EV1-065
    id: 'future',
    name: '새 에너지와 저장의 관',
    short: '새 에너지와 저장',
    color: 0x3a78c4,
    color2: 0xdce8fa,
    blurb: '수소와 원자력을 알아보고 남는 전기를 모아 마을의 하루를 맞춰요',
    what: '신에너지와 재생 에너지, 수소, 연료 전지, 원자력 발전, 에너지 모아 두기, 양수 발전, 전지, 효율, 아끼는 기술',
    star: '마을의 하루 전기 맞추기',
    mini: (c) => miniBattery(c),
    stations: 10,
    hall: () => import('./halls/future')
  },
  {
    // EV2-019, EV2-024
    id: 'lab',
    name: '에너지 문제 해결 작업실',
    short: '문제 해결 작업실',
    color: 0x8a58c0,
    color2: 0xebdff7,
    blurb: '여섯 걸음으로 낮과 밤에 일하는 발전 장치를 이어요',
    what: '문제 확인, 정보 수집, 해결 방안 고르기, 회로 잇기, 만들기와 작업 안전, 평가, 절약 카드 뉴스, 내일의 에너지',
    star: '낮·밤 발전 장치 회로 잇기',
    mini: (c) => miniCircuit(c),
    stations: 9,
    hall: () => import('./halls/lab')
  }
];

/** 「준비 중」 빈 관(주소로 바로 들어왔을 때만 보인다) — 한 줄은 관 글 초안 1절 */
const SOON_INTRO: Record<EnergyHallId, string> = {
  fire: '불과 물과 바람의 힘이 증기 기관을 거쳐 전기가 되기까지, 에너지가 꼴을 바꾸는 길을 따라가요.',
  renew: '태양·물·바람·땅속 열처럼 다시 얻을 수 있는 에너지로 전기를 만드는 길을 살펴봐요.',
  future: '수소 에너지와 원자력 발전을 알아보고, 남는 전기를 모아 두는 방법으로 마을의 하루를 맞춰 봐요.',
  lab: '「전기를 우리 손으로 만들 수 있을까?」라는 문제를 여섯 걸음으로 풀어 낮과 밤에 일하는 발전 장치를 만들어요.'
};

function soonLoader(id: EnergyHallId): () => Promise<{ default: HallFactory }> {
  return () =>
    Promise.resolve({
      default: () =>
        placeholderHall(getEnergyHall(id)!, { title: getEnergyHall(id)!.name, intro: [SOON_INTRO[id]], panel: getEnergyHall(id)!.blurb, soon: '준비 중이에요', lobby: '박물관 로비', lobbyKicker: '로비' })
    });
}

export const ENERGY_HALLS: HallEntry[] = ROWS.map((r) => ({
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

export function getEnergyHall(id: string): HallEntry | undefined {
  return ENERGY_HALLS.find((h) => h.id === id);
}

/** 관이 열렸나(registry 의 hall 이 채워졌나) — 로비가 문을 「들어가기」로 할지 「준비 중」으로 할지 정한다 */
export function isEnergyHallOpen(id: string): boolean {
  return !!ROWS.find((r) => r.id === id)?.hall;
}

/** 문 옆 요약(무엇을 · 주인공 체험 · 전시대 수) */
export function energyHallInfo(id: string): { what: string; star: string; stations: number } {
  const r = ROWS.find((x) => x.id === id);
  return { what: r?.what ?? '', star: r?.star ?? '', stations: r?.stations ?? 0 };
}

/** 관마다 전시대 id·제목(관 글 초안 2절의 전시대 목록 표 — 10·10·9·8). star = 주인공 체험(판정 1의 ★ 넷) */
export const ENERGY_STATIONS: Record<EnergyHallId, { id: string; title: string; star?: boolean }[]> = {
  fire: [
    { id: 'fire-what', title: '에너지란? 1차·2차 에너지' },
    { id: 'fire-flame', title: '불' },
    { id: 'fire-water', title: '물방아' },
    { id: 'fire-wind', title: '풍차' },
    { id: 'fire-steam', title: '증기' },
    { id: 'fire-fossil', title: '석탄과 석유' },
    { id: 'fire-gen', title: '손으로 돌리는 발전기', star: true },
    { id: 'fire-grid', title: '전기를 나누어 주다' },
    { id: 'fire-korea', title: '우리나라에 전기가 켜지다' },
    { id: 'fire-problem', title: '화석 에너지의 네 가지 문제' }
  ],
  renew: [
    { id: 'renew-what', title: '친환경 에너지와 재생 에너지' },
    { id: 'renew-pv', title: '태양광: 태양 전지판 맞추기', star: true },
    { id: 'renew-thermal', title: '태양열' },
    { id: 'renew-hydro', title: '수력 발전과 다목적 댐' },
    { id: 'renew-windpower', title: '풍력 발전' },
    { id: 'renew-ocean', title: '바다의 에너지' },
    { id: 'renew-geo', title: '지열' },
    { id: 'renew-bio', title: '바이오와 폐기물 에너지' },
    { id: 'renew-korea', title: '우리나라의 신·재생 에너지' },
    { id: 'renew-limit', title: '해가 지고 바람이 멎으면?' }
  ],
  future: [
    { id: 'future-new', title: '신·재생 에너지 = 신에너지 + 재생 에너지' },
    { id: 'future-h2', title: '수소 에너지' },
    { id: 'future-fc', title: '연료 전지' },
    { id: 'future-nuclear', title: '원자력 발전' },
    { id: 'future-store', title: '에너지를 모아 두기' },
    { id: 'future-pumped', title: '양수 발전: 마을의 하루 전기 맞추기', star: true },
    { id: 'future-battery', title: '전지에 모아 두기' },
    { id: 'future-convert', title: '에너지는 꼴만 바뀌어요: 효율' },
    { id: 'future-save', title: '아끼는 것도 에너지 기술' }
  ],
  lab: [
    { id: 'lab-problem', title: '① 문제 확인' },
    { id: 'lab-info', title: '② 정보 수집' },
    { id: 'lab-choose', title: '③ 해결 방안 탐색 및 선정' },
    { id: 'lab-design', title: '④ 구체화: 낮·밤 발전 장치 회로 잇기', star: true },
    { id: 'lab-make', title: '⑤ 실행: 만들기와 작업 안전' },
    { id: 'lab-eval', title: '⑥ 평가' },
    { id: 'lab-card', title: '에너지 절약 카드 뉴스' },
    { id: 'lab-tomorrow', title: '내일의 에너지는?' }
  ]
};

/** 로비 주제색(호박빛)과 보조색 */
export const ENERGY_LOBBY_COLOR = 0xd99a1e;
export const ENERGY_STONE = 0xd9d1c3;
/** 우리나라 사건 표시색(꼬리표 테·「우리나라」 띠) */
export const ENERGY_KOREA = 0xc8463a;
