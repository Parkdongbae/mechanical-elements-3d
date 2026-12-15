// 「일론 머스크 박물관」 정의 — Museum(공용 AppMode)에 넘긴다. 값은 공용화 전 그대로다.

import type { MuseumDef } from './types';
import { HALLS, LOBBY_COLOR } from './registry';
import { createLobby } from './lobby';
import { MUSEUM_UI } from './lobbyData';
import { MUSK_PROGRESS } from './progress';

export const MUSK_DEF: MuseumDef = {
  id: 'musk',
  title: '일론 머스크 박물관',
  halls: HALLS,
  lobbyColor: LOBBY_COLOR,
  createLobby,
  ui: MUSEUM_UI,
  progress: MUSK_PROGRESS
};
