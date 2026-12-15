// 관 목록 — 관 코드는 동적 import 로 관마다 따로 쪼개 받는다.
// 관 작업자가 고칠 수 있는 것은 자기 줄의 `stations`(전시대 수, 홈 카드 「본 전시 n / 전체」용) 하나뿐이다.

import type { HallFactory, HallId } from './types';
import type { Mini } from './kit/minis';

export type HallIcon = 'car' | 'rocket' | 'satellite' | 'robot' | 'brain' | 'borer' | 'battery';

export interface HallEntry {
  id: Exclude<HallId, 'lobby'>;
  /** 관 이름(문 위 글자·수첩) */
  name: string;
  /** 문 위 짧은 이름 */
  short: string;
  /** 주제색 */
  color: number;
  /** 보조색(띠 조명 두 번째 색) */
  color2: number;
  /** 한 줄 소개 */
  blurb: string;
  /** 머스크 박물관 미니어처(kit/minis 의 miniFor). 다른 박물관은 mini 를 준다 */
  icon?: HallIcon;
  /** 미니어처를 직접 만드는 함수(icon 보다 먼저 쓴다) */
  mini?: (color: number) => Mini;
  /** 집계에 들어가는 전시대 수(관을 한 번도 안 열었을 때 홈 카드 분모로 쓴다). 준비 중이면 0 */
  stations: number;
  load: () => Promise<{ default: HallFactory }>;
}

export const HALLS: HallEntry[] = [
  { id: 'tesla', name: '테슬라 관', short: '테슬라', color: 0xe8333a, color2: 0xff8a6a, blurb: '전기차의 배터리·모터·자율주행', icon: 'car', stations: 20, load: () => import('./halls/tesla') },
  { id: 'spacex', name: '스페이스X 관', short: '스페이스X', color: 0x3f6fd8, color2: 0xeaf1ff, blurb: '다시 쓰는 로켓과 스타십', icon: 'rocket', stations: 29, load: () => import('./halls/spacex') },
  { id: 'starlink', name: '스타링크 관', short: '스타링크', color: 0x19c6c0, color2: 0x8ff5ff, blurb: '낮은 궤도 위성으로 잇는 인터넷', icon: 'satellite', stations: 9, load: () => import('./halls/starlink') },
  { id: 'optimus', name: '옵티머스 관', short: '옵티머스', color: 0xb9c3cf, color2: 0xffffff, blurb: '사람처럼 걷고 쥐는 로봇', icon: 'robot', stations: 6, load: () => import('./halls/optimus') },
  { id: 'neuralink', name: '뉴럴링크 관', short: '뉴럴링크', color: 0x9b5cf0, color2: 0xe2b8ff, blurb: '뇌와 컴퓨터를 잇는 장치', icon: 'brain', stations: 7, load: () => import('./halls/neuralink') },
  { id: 'boring', name: '보링 컴퍼니 관', short: '보링 컴퍼니', color: 0xf08a24, color2: 0xffd08a, blurb: '땅속 터널을 파는 굴착기', icon: 'borer', stations: 6, load: () => import('./halls/boring') },
  { id: 'energy', name: 'xAI·테슬라 에너지 관', short: 'xAI·에너지', color: 0x3fcf6a, color2: 0xf5d63d, blurb: '태양광·배터리와 인공지능', icon: 'battery', stations: 7, load: () => import('./halls/energy') }
];

export function getHall(id: string): HallEntry | undefined {
  return HALLS.find((h) => h.id === id);
}

export const LOBBY_COLOR = 0x6ea8ff;
