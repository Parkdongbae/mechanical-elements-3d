// 「전기·전자 박물관」 정의 — 기술 박물관 공용 틀(src/tech/shared/define.ts)을 쓰는 박물관.
// #/tech/elec(로비), #/tech/elec/<관 id>(spark · semi · parts · bench). 진행 저장 키 tech-elec-progress-v1.

import { defineTechMuseum } from '../shared/define';
import { ELEC_HALLS, ELEC_LOBBY_COLOR } from './registry';
import { createElecLobby } from './lobby';

export const ELEC_DEF = defineTechMuseum({ key: 'elec', halls: ELEC_HALLS, lobbyColor: ELEC_LOBBY_COLOR, createLobby: createElecLobby, tour: true });
