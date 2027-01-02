// 「정보통신·인공지능 박물관」 정의 — 기술 박물관 공용 틀(src/tech/shared/define.ts)을 쓰는 첫 박물관(docs/tech-museum-prd.md 3절).
// #/tech/comm(로비), #/tech/comm/<관 id>(signal · telegraph · phone · radio · net · mobile). 진행 저장 키 tech-comm-progress-v1.

import { defineTechMuseum } from '../shared/define';
import { COMM_HALLS, COMM_LOBBY_COLOR } from './registry';
import { createCommLobby } from './lobby';

export const COMM_DEF = defineTechMuseum({ key: 'comm', halls: COMM_HALLS, lobbyColor: COMM_LOBBY_COLOR, createLobby: createCommLobby, tour: true });
