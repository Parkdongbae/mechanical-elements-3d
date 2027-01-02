// 「융합 기술 박물관」 정의 — 기술 박물관 공용 틀(src/tech/shared/define.ts)을 쓰는 박물관(docs/tech-text/fusion/_rulings.md).
// #/tech/fusion(로비), #/tech/fusion/<관 id>(blend · smart · sustain). 진행 저장 키 tech-fusion-progress-v1.

import { defineTechMuseum } from '../shared/define';
import { FUSION_HALLS, FUSION_LOBBY_COLOR } from './registry';
import { createFusionLobby } from './lobby';

export const FUSION_DEF = defineTechMuseum({ key: 'fusion', halls: FUSION_HALLS, lobbyColor: FUSION_LOBBY_COLOR, createLobby: createFusionLobby, tour: true });
