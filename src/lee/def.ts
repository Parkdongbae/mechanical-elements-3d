// 「이병철·이건희 박물관」 정의 — Museum(공용 AppMode, src/musk/Museum.ts)에 넘긴다(docs/lee-museum-prd.md 1절).
// 키트는 src/musk/kit/ 를 그대로 쓰고, 환경 모드 저장 키(musk-theme-v1)는 모든 박물관이 함께 쓴다.

import type { MuseumDef } from '../musk/types';
import { LEE_HALLS, LEE_LOBBY_COLOR } from './registry';
import { createLeeLobby } from './lobby';
import { MUSEUM_UI, TEXT } from './lobbyData';
import { LEE_PROGRESS } from './progress';

export const LEE_DEF: MuseumDef = {
  id: 'lee',
  title: TEXT.museum,
  halls: LEE_HALLS,
  lobbyColor: LEE_LOBBY_COLOR,
  createLobby: createLeeLobby,
  ui: MUSEUM_UI,
  progress: LEE_PROGRESS
};
