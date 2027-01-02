// 「발명 박물관」 정의 — 기술 박물관 공용 틀(src/tech/shared/define.ts)을 쓰는 박물관(docs/tech-soc-inv-plan.md).
// #/tech/inv(로비), #/tech/inv/<관 id>(idea · story · right). 진행 저장 키 tech-inv-progress-v1.

import { defineTechMuseum } from '../shared/define';
import { INV_HALLS, INV_LOBBY_COLOR } from './registry';
import { createInvLobby } from './lobby';

export const INV_DEF = defineTechMuseum({ key: 'inv', halls: INV_HALLS, lobbyColor: INV_LOBBY_COLOR, createLobby: createInvLobby, tour: true });
