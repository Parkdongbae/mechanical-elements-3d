// 통신기술 박물관 관 목록(docs/tech-museum-prd.md 3절) — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 작업자가 고칠 수 있는 것은 자기 줄의 `stations`(전시대 수, 홈 카드 「본 전시 n / 전체」용) 하나뿐이다(준비 중이면 0).
// 관 이름·한 줄은 docs/tech-text/comm/lobby.md 6절(처음 여섯 문)과 docs/tech-text/comm/ai.md(일곱째 문). 관 순서 = 로비 문 순서 = 시간 순서.
// 주제색: 박물관은 황동색 + 전신 종이 띠의 크림색(PRD 2절). 관마다 그 시대의 재료와 빛:
//   신호와 글 = 횃불·나무, 전신 = 황동, 전화 = 흑단·구리, 전파 = 진공관 주황, 컴퓨터·인터넷 = 회로 초록, 이동 통신·위성 = 하늘·유리, 인공지능 = 보랏빛 도는 남색.

import type { HallEntry } from '../../musk/registry';
import { miniBongsu, miniComputer, miniNeuron, miniRadio, miniSatellite, miniTelegraph, miniTelephone } from './minis';

export const COMM_HALLS: HallEntry[] = [
  { id: 'signal', name: '신호와 글의 관', short: '신호와 글', color: 0xd9823a, color2: 0xf3e6c4, blurb: '불과 말, 금속 활자와 완목 신호탑 — 전기를 쓰기 전의 소식', mini: (c) => miniBongsu(c), stations: 13, load: () => import('./halls/signal') },
  { id: 'telegraph', name: '전신관', short: '전신', color: 0xc9a24a, color2: 0xf3e6c4, blurb: '유선 전신기의 전건을 눌러 모스 부호를 보내고 해저 케이블(바다 밑 케이블)을 따라가요', mini: (c) => miniTelegraph(c), stations: 16, load: () => import('./halls/telegraph') },
  { id: 'phone', name: '전화관', short: '전화', color: 0xb8653a, color2: 0xf0d2b0, blurb: '유선 전화기에서 목소리가 전류가 되는 길과 교환대로 사람을 잇는 일', mini: (c) => miniTelephone(c), stations: 12, load: () => import('./halls/phone') },
  { id: 'radio', name: '전파관', short: '전파', color: 0xe0903a, color2: 0xffd9a0, blurb: '무선 전신기부터 라디오·텔레비전까지, 선 없이 보내는 소리와 그림', mini: (c) => miniRadio(c), stations: 15, load: () => import('./halls/radio') },
  { id: 'net', name: '컴퓨터·인터넷관', short: '컴퓨터·인터넷', color: 0x3fa877, color2: 0xbff0d8, blurb: '숫자로 바꾸어 조각내 보내는 길', mini: (c) => miniComputer(c), stations: 13, load: () => import('./halls/net') },
  { id: 'mobile', name: '이동 통신·위성관', short: '이동 통신·위성', color: 0x4f9ad8, color2: 0xd4ecff, blurb: '걸어 다니는 전화와 하늘 위의 중계기', mini: (c) => miniSatellite(c), stations: 12, load: () => import('./halls/mobile') },
  { id: 'ai', name: '인공지능 관', short: '인공지능', color: 0x5b54c8, color2: 0xd9d4ff, blurb: '규칙을 받던 기계가 본보기로 배우기까지', mini: (c) => miniNeuron(c), stations: 14, load: () => import('./halls/ai') }
];

export function getCommHall(id: string): HallEntry | undefined {
  return COMM_HALLS.find((h) => h.id === id);
}

/** 로비 주제색(황동색)과 보조색(전신 종이 띠의 크림색) */
export const COMM_LOBBY_COLOR = 0xc9a24a;
export const COMM_CREAM = 0xf3e6c4;
