// 「건설 박물관」 정의 — 기술 박물관 공용 틀(src/tech/shared/define.ts)을 쓰는 네 번째 박물관(docs/tech-build-plan.md).
// #/tech/build(로비), #/tech/build/<관 id>(stone · arch · wood · steel · bridge · city). 진행 저장 키 tech-build-progress-v1.

import { defineTechMuseum } from '../shared/define';
import { BUILD_HALLS, BUILD_LOBBY_COLOR } from './registry';
import { createBuildLobby } from './lobby';

export const BUILD_DEF = defineTechMuseum({ key: 'build', halls: BUILD_HALLS, lobbyColor: BUILD_LOBBY_COLOR, createLobby: createBuildLobby, tour: true });
