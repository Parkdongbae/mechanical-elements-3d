// 「에너지 박물관」 정의 — 기술 박물관 공용 틀(src/tech/shared/define.ts)을 쓰는 박물관.
// #/tech/energy(로비), #/tech/energy/<관 id>(fire · renew · future · lab). 진행 저장 키 tech-energy-progress-v1.

import { defineTechMuseum } from '../shared/define';
import { ENERGY_HALLS, ENERGY_LOBBY_COLOR } from './registry';
import { createEnergyLobby } from './lobby';

export const ENERGY_DEF = defineTechMuseum({ key: 'energy', halls: ENERGY_HALLS, lobbyColor: ENERGY_LOBBY_COLOR, createLobby: createEnergyLobby, tour: true });
