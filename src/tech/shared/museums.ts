// 기술 박물관 일곱 곳의 목록(docs/tech-museum-prd.md 1절·2절) — 홈 「기술 박물관」 줄의 카드와 main.ts 의 라우트가 함께 읽는다.
// 박물관 하나를 열 때 할 일: ① src/tech/<key>/def.ts 에서 defineTechMuseum(...) 으로 정의 → ② src/tech/defs.ts 의 TECH_DEFS 에 한 줄.
// 그러면 #/tech/<key>(로비)·#/tech/<key>/<관 id> 가 열리고 홈 카드가 「준비 중」에서 열린 카드로 바뀐다. 이 파일은 고치지 않아도 된다
// (카드 그림을 그림 파일로 바꿀 때만 img 를 채운다).
// 주제색은 PRD 2절: 통신 황동+크림, 수송 철도 초록+증기 흰색, 제조 쇠 회색+불꽃 주황, 건설 돌 회색+안전 노랑,
// 생명 잎 초록+실험실 흰색, 로봇 은색+청록, 인공지능 짙은 남색+신호 보라.

import type { TechMuseumKey } from '../../musk/types';

export interface TechMuseumInfo {
  key: TechMuseumKey;
  /** 박물관 이름(홈 카드·HUD 왼쪽 위) */
  name: string;
  /** 홈 카드 한 줄 */
  blurb: string;
  /** 주제색 둘(0xRRGGBB) */
  color: number;
  color2: number;
  /** 홈 카드 그림 파일(public 기준 경로, 예: 'tech/bg/card-comm.webp'). 없으면 선 그림(SVG) */
  img?: string;
}

/** 홈 카드 순서: 통신·수송·제조·건설·생명·로봇·인공지능(PRD 4절 만드는 순서) */
export const TECH_MUSEUMS: TechMuseumInfo[] = [
  { key: 'comm', name: '통신기술 박물관', blurb: '봉수와 전신에서 인터넷·위성까지', color: 0xc9a24a, color2: 0xf3e6c4 },
  { key: 'trans', name: '수송기술 박물관', blurb: '바퀴와 돛에서 로켓·자율 주행까지', color: 0x2f7d4f, color2: 0xf2f4f2 },
  { key: 'manu', name: '제조기술 박물관', blurb: '돌 도구에서 스마트 공장까지', color: 0x7d848c, color2: 0xf08a24 },
  { key: 'build', name: '건설기술 박물관', blurb: '움집과 아치에서 긴 다리까지', color: 0xa3a19b, color2: 0xf2c230 },
  { key: 'bio', name: '생명기술 박물관', blurb: '농사와 발효에서 유전자 가위까지', color: 0x5aa84a, color2: 0xf4f7f2 },
  { key: 'robot', name: '로봇 박물관', blurb: '자격루에서 함께 일하는 로봇까지', color: 0xc0c6cc, color2: 0x1fb5a8 },
  { key: 'ai', name: '인공지능 박물관', blurb: '생각하는 기계라는 물음에서 말을 다루는 모델까지', color: 0x1d2a5a, color2: 0x8a6cf0 }
];

export function techMuseum(key: string): TechMuseumInfo | undefined {
  return TECH_MUSEUMS.find((m) => m.key === key);
}
