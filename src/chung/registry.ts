// 정주영 박물관 관 목록 — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 작업자가 고칠 수 있는 것은 자기 줄의 `stations`(전시대 수, 홈 카드 「본 전시 n / 전체」용) 하나뿐이다.

import type { HallEntry } from '../musk/registry';
import { miniChip, miniExcavator, miniLadle, miniPony, miniQuadruped, miniTanker } from './minis';

export const CHUNG_HALLS: HallEntry[] = [
  { id: 'build', name: '건설관', short: '건설관', color: 0xf5c518, color2: 0xa9aeb4, blurb: '고속도로·댐·바다 위 항구·유조선 공법', mini: miniExcavator, stations: 14, load: () => import('./halls/build') },
  { id: 'ship', name: '조선관', short: '조선관', color: 0x2a6fa8, color2: 0xb5532f, blurb: '울산 조선소와 골리앗 크레인, 지금의 배', mini: () => miniTanker(0x2a6fa8), stations: 19, load: () => import('./halls/ship') },
  { id: 'car', name: '자동차관', short: '자동차관', color: 0xf07a28, color2: 0x8cc8ec, blurb: '수리 공장에서 포니까지, 그리고 전기차', mini: miniPony, stations: 15, load: () => import('./halls/car') },
  { id: 'steel', name: '제철관', short: '제철관', color: 0xff4a1c, color2: 0xffb347, blurb: '쇳물에서 자동차 강판까지', mini: miniLadle, stations: 11, load: () => import('./halls/steel') },
  { id: 'robot', name: '로보틱스관', short: '로보틱스관', color: 0x8fb3d9, color2: 0xe6f0fb, blurb: '네 발 로봇·사람형 로봇·착용 로봇', mini: miniQuadruped, stations: 10, load: () => import('./halls/robot') },
  { id: 'more', name: '전자·의료관', short: '전자·의료관', color: 0x14b8a6, color2: 0x9ff5e6, blurb: '반도체·엘리베이터·병원의 기술', mini: miniChip, stations: 8, load: () => import('./halls/more') }
];

export function getChungHall(id: string): HallEntry | undefined {
  return CHUNG_HALLS.find((h) => h.id === id);
}

/** 로비 주제색(옛 산업 현장의 따뜻한 호박색) */
export const CHUNG_LOBBY_COLOR = 0xf0a73a;
