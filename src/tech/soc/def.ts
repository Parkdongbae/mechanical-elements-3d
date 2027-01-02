// 「기술과 사회 박물관」 정의 — 기술 박물관 공용 틀(src/tech/shared/define.ts)을 쓰는 박물관(docs/tech-soc-inv-plan.md).
// #/tech/soc(로비), #/tech/soc/<관 id>(meaning · change · standard · solve). 진행 저장 키 tech-soc-progress-v1.

import { defineTechMuseum } from '../shared/define';
import { SOC_HALLS, SOC_LOBBY_COLOR } from './registry';
import { createSocLobby } from './lobby';

export const SOC_DEF = defineTechMuseum({ key: 'soc', halls: SOC_HALLS, lobbyColor: SOC_LOBBY_COLOR, createLobby: createSocLobby, tour: true });
