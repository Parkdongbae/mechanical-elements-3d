// 기술 박물관 열한 곳의 목록(docs/tech-museum-plan-v2.md, 주제색은 docs/tech-museum-prd.md 2절) — 홈 「기술 박물관」 줄의 카드와 main.ts 의 라우트가 함께 읽는다.
// 박물관 하나를 열 때 할 일: ① src/tech/<key>/def.ts 에서 defineTechMuseum(...) 으로 정의 → ② src/tech/defs.ts 의 TECH_DEFS 에 한 줄.
// 그러면 #/tech/<key>(로비)·#/tech/<key>/<관 id> 가 열리고 홈 카드가 「준비 중」에서 열린 카드로 바뀐다. 이 파일은 고치지 않아도 된다
// (카드 그림을 그림 파일로 바꿀 때만 img 를 채운다).
// 주제색은 PRD 2절: 통신 황동+크림, 수송 철도 초록+증기 흰색, 제조 쇠 회색+불꽃 주황, 건설 돌 회색+안전 노랑,
// 생명 잎 초록+실험실 흰색, 로봇 은색+청록. 새 갈래(기술과 사회·발명·에너지·전기·전자·융합)는 가늠 색.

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

/** 홈 카드 순서: 수업 단원 08~18 차례(docs/tech-museum-plan-v2.md). 인공지능은 정보통신과, 로봇은 기계와 한 박물관 */
export const TECH_MUSEUMS: TechMuseumInfo[] = [
  { key: 'soc', name: '기술과 사회 박물관', blurb: '기술의 발달과 사회 변화에서 적정 기술까지', color: 0x9b6b43, color2: 0xf4ece2 },
  { key: 'inv', name: '발명 박물관', blurb: '발명 기법에서 지식재산권까지', color: 0x6a5acd, color2: 0xece8fb },
  { key: 'manu', name: '재료와 제조 박물관', blurb: '돌 도구에서 스마트 공장까지', color: 0x7d848c, color2: 0xf08a24 },
  { key: 'energy', name: '에너지 박물관', blurb: '친환경 에너지 자원에서 에너지 문제 해결까지', color: 0xd99a1e, color2: 0xfff3d0 },
  { key: 'trans', name: '수송과 물류 박물관', blurb: '바퀴와 돛에서 로켓·자율 주행까지', color: 0x2f7d4f, color2: 0xf2f4f2 },
  { key: 'build', name: '건설 박물관', blurb: '움집과 아치에서 긴 다리까지', color: 0xa3a19b, color2: 0xf2c230 },
  { key: 'elec', name: '전기·전자 박물관', blurb: '전기·전자 부품에서 회로 구성까지', color: 0x2f6fd0, color2: 0xe3eefc },
  { key: 'comm', name: '정보통신·인공지능 박물관', blurb: '봉수와 전신에서 인터넷·위성·인공지능까지', color: 0xc9a24a, color2: 0xf3e6c4 },
  { key: 'robot', name: '기계·로봇 박물관', blurb: '기계요소와 동력 전달에서 로봇과 제어까지', color: 0xc0c6cc, color2: 0x1fb5a8 },
  { key: 'bio', name: '생명기술 박물관', blurb: '의료·생명기술에서 생명 윤리까지', color: 0x5aa84a, color2: 0xf4f7f2 },
  { key: 'fusion', name: '융합 기술 박물관', blurb: '융합 기술 사례에서 지속가능한 발전까지', color: 0x6f8f32, color2: 0xeef3e0 }
];

export function techMuseum(key: string): TechMuseumInfo | undefined {
  return TECH_MUSEUMS.find((m) => m.key === key);
}
