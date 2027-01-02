// 「기계·로봇 박물관」 정의 — 기술 박물관 공용 틀(src/tech/shared/define.ts)을 쓰는 박물관(판정 docs/tech-text/robot/_rulings.md).
// #/tech/robot(로비), #/tech/robot/<관 id>(elem · auto · ctrl · bot). 진행 저장 키 tech-robot-progress-v1.

import { defineTechMuseum } from '../shared/define';
import { ROBOT_HALLS, ROBOT_LOBBY_COLOR } from './registry';
import { createRobotLobby } from './lobby';

export const ROBOT_DEF = defineTechMuseum({ key: 'robot', halls: ROBOT_HALLS, lobbyColor: ROBOT_LOBBY_COLOR, createLobby: createRobotLobby, tour: true });
