// 이병철·이건희 박물관 관 목록(docs/lee-museum-prd.md 1절) — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 작업자가 고칠 수 있는 것은 자기 줄의 `stations`(전시대 수, 홈 카드 「본 전시 n / 전체」용) 하나뿐이다(준비 중이면 0).
// 주제색은 PRD 2절: 생활 산업 밀색·설탕 흰색, 반도체 클린룸 노란 조명 + 흰색, 휴대전화 청록, 화면·가전 삼원색,
// 전기·부품 구리색, 건설 유리·콘크리트 회색, 조선 바다색 + 주황. 회사 상징색은 쓰지 않는다.

import type { HallEntry } from '../musk/registry';
import { miniBarPhone, miniBwTv, miniCapacitor, miniLngShip, miniMemChip, miniNoodles, miniTower } from './minis';

export const LEE_HALLS: HallEntry[] = [
  { id: 'life', name: '생활 산업관', short: '생활 산업관', color: 0xd9b26a, color2: 0xf4f1ea, blurb: '국수·설탕·옷감에서 바이오 의약품까지', mini: (c) => miniNoodles(c), stations: 10, load: () => import('./halls/life') },
  { id: 'chip', name: '반도체관', short: '반도체관', color: 0xf5cf3a, color2: 0xf5f7fa, blurb: '모래에서 메모리 칩까지 만들어 봐요', mini: (c) => miniMemChip(c), stations: 16, load: () => import('./halls/chip') },
  { id: 'phone', name: '휴대전화관', short: '휴대전화관', color: 0x19b7a8, color2: 0x9ff0e6, blurb: '전화가 기지국을 따라 이어지는 길', mini: (c) => miniBarPhone(c), stations: 16, load: () => import('./halls/phone') },
  { id: 'screen', name: '화면·가전관', short: '화면·가전관', color: 0x4f7dff, color2: 0xff5a6e, blurb: '전자빔 한 줄에서 스스로 빛나는 화면까지', mini: (c) => miniBwTv(c), stations: 13, load: () => import('./halls/screen') },
  { id: 'parts', name: '전기·부품관', short: '전기·부품관', color: 0xc87533, color2: 0xf0b27a, blurb: '작은 콘덴서와 전지가 일하는 법', mini: (c) => miniCapacitor(c), stations: 12, load: () => import('./halls/parts') },
  { id: 'build', name: '건설관', short: '건설관', color: 0x9aa8b6, color2: 0xd8dfe6, blurb: '하늘로 오르는 건물과 긴 다리', mini: (c) => miniTower(c), stations: 12, load: () => import('./halls/build') },
  { id: 'ship', name: '조선관', short: '조선관', color: 0x1f78a8, color2: 0xf07c2a, blurb: '차가운 가스를 싣는 배와 바다 위 공장', mini: (c) => miniLngShip(c), stations: 12, load: () => import('./halls/ship') }
];

export function getLeeHall(id: string): HallEntry | undefined {
  return LEE_HALLS.find((h) => h.id === id);
}

/** 로비 주제색(따뜻한 금색). 짙은 남색은 LEE_NAVY */
export const LEE_LOBBY_COLOR = 0xe0b25a;
export const LEE_NAVY = 0x16224a;
