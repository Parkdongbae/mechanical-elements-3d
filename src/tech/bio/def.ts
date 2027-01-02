// 「생명기술 박물관」 정의 — 기술 박물관 공용 틀(src/tech/shared/define.ts)을 쓰는 박물관(docs/tech-text/bio/).
// #/tech/bio(로비), #/tech/bio/<관 id>(grow · germ · body · gene). 진행 저장 키 tech-bio-progress-v1.

import { defineTechMuseum } from '../shared/define';
import { BIO_HALLS, BIO_LOBBY_COLOR } from './registry';
import { createBioLobby } from './lobby';

export const BIO_DEF = defineTechMuseum({ key: 'bio', halls: BIO_HALLS, lobbyColor: BIO_LOBBY_COLOR, createLobby: createBioLobby, tour: true });
