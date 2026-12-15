// 「정주영 박물관」 정의 — Museum(공용 AppMode, src/musk/Museum.ts)에 넘긴다(docs/chung-museum-prd.md 1절).
// 키트는 src/musk/kit/ 를 그대로 쓰고, 환경 모드 저장 키(musk-theme-v1)는 두 박물관이 함께 쓴다.

import type { MuseumDef } from '../musk/types';
import { CHUNG_HALLS, CHUNG_LOBBY_COLOR } from './registry';
import { createChungLobby } from './lobby';
import { MUSEUM_UI, TEXT } from './lobbyData';
import { CHUNG_PROGRESS } from './progress';

export const CHUNG_DEF: MuseumDef = {
  id: 'chung',
  title: TEXT.museum,
  halls: CHUNG_HALLS,
  lobbyColor: CHUNG_LOBBY_COLOR,
  createLobby: createChungLobby,
  ui: MUSEUM_UI,
  progress: CHUNG_PROGRESS
};
