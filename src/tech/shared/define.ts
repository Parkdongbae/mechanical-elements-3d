// 기술 박물관 하나를 정의하는 공용 틀 — Museum(공용 AppMode, src/musk/Museum.ts)에 넘길 MuseumDef 를 만든다.
// 쓰는 법(src/tech/<key>/def.ts):
//   export const COMM_DEF = defineTechMuseum({ key: 'comm', halls: COMM_HALLS, lobbyColor: COMM_LOBBY_COLOR, createLobby: createCommLobby });
//   → src/tech/defs.ts 의 TECH_DEFS 에 한 줄 더하면 #/tech/comm(로비), #/tech/comm/<관 id> 가 열린다.
// 정해지는 것: HUD data-museum·검증 훅 state().museum = 'tech-<key>', 라우트 앞머리 'tech/<key>',
// 진행 저장 키 'tech-<key>-progress-v1'(다른 박물관 진행과 따로), 박물관 이름은 museums.ts 의 name.
// 환경 모드 저장 키(musk-theme-v1)는 모든 박물관이 함께 쓴다. 검증 훅은 window.__museum 그대로.

import type { Hall, MuseumDef, MuseumUiText, TechMuseumKey } from '../../musk/types';
import type { HallEntry } from '../../musk/registry';
import { ProgressStore } from '../../musk/progress';
import { techMuseum } from './museums';

/** 기술 박물관 HUD 단추 글(열한 곳 같음) */
export const TECH_UI: MuseumUiText = {
  toBright: '밝게',
  toDark: '어둡게',
  themeAria: '전시장 밝기 바꾸기(밝은 전시장 / 어두운 전시장)'
};

export interface TechMuseumSpec {
  key: TechMuseumKey;
  halls: HallEntry[];
  lobbyColor: number;
  createLobby(): Hall;
  /** 박물관 이름을 museums.ts 와 다르게 쓸 때만 */
  title?: string;
  /** 자동 관람(해설)이 준비된 박물관 — 대본·소리는 public/tech/narr/<key>/ */
  tour?: boolean;
}

/** 진행 저장소(박물관마다 하나). 같은 key 로 두 번 부르면 같은 저장소를 돌려준다(홈 카드와 박물관이 함께 쓴다) */
const stores = new Map<string, ProgressStore>();
export function techProgress(key: TechMuseumKey, halls: () => { id: string; stations: number }[]): ProgressStore {
  let s = stores.get(key);
  if (!s) {
    // 홈 카드·수첩 합계 = 관 전시대 합계(로비 제외, 통신은 95)
    s = new ProgressStore(`tech-${key}-progress-v1`, halls, { hallsOnly: true });
    stores.set(key, s);
  }
  return s;
}

export function defineTechMuseum(spec: TechMuseumSpec): MuseumDef {
  const info = techMuseum(spec.key);
  return {
    id: `tech-${spec.key}`,
    route: `tech/${spec.key}`,
    title: spec.title ?? info?.name ?? spec.key,
    halls: spec.halls,
    lobbyColor: spec.lobbyColor,
    createLobby: spec.createLobby,
    ui: TECH_UI,
    progress: techProgress(spec.key, () => spec.halls),
    tour: spec.tour ? `${import.meta.env.BASE_URL}tech/narr/${spec.key}/` : undefined
  };
}
