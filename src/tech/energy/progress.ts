// 에너지 박물관 진행(localStorage 'tech-energy-progress-v1') — 다른 박물관 진행과 따로 저장한다(관 전시대만 센다 — 다른 기술 박물관과 같은 설정).

import { techProgress } from '../shared/define';
import { ENERGY_HALLS } from './registry';

export const ENERGY_PROGRESS = techProgress('energy', () => ENERGY_HALLS);
