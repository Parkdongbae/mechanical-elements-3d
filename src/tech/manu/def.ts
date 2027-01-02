// 「재료와 제조 박물관」 정의 — 기술 박물관 공용 틀(src/tech/shared/define.ts)을 쓰는 세 번째 박물관(docs/tech-manu-plan.md).
// #/tech/manu(로비), #/tech/manu/<관 id>(fire · craft · machine · mass · chip · new). 진행 저장 키 tech-manu-progress-v1.

import { defineTechMuseum } from '../shared/define';
import { MANU_HALLS, MANU_LOBBY_COLOR } from './registry';
import { createManuLobby } from './lobby';

export const MANU_DEF = defineTechMuseum({ key: 'manu', halls: MANU_HALLS, lobbyColor: MANU_LOBBY_COLOR, createLobby: createManuLobby, tour: true });
