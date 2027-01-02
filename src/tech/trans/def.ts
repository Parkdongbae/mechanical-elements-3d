// 「수송과 물류 박물관」 정의 — 기술 박물관 공용 틀(src/tech/shared/define.ts)을 쓰는 두 번째 박물관(docs/tech-trans-plan.md).
// #/tech/trans(로비), #/tech/trans/<관 id>(wheel · steam · car · sky · space · now). 진행 저장 키 tech-trans-progress-v1.

import { defineTechMuseum } from '../shared/define';
import { TRANS_HALLS, TRANS_LOBBY_COLOR } from './registry';
import { createTransLobby } from './lobby';

export const TRANS_DEF = defineTechMuseum({ key: 'trans', halls: TRANS_HALLS, lobbyColor: TRANS_LOBBY_COLOR, createLobby: createTransLobby, tour: true });
