// 전기·전자 박물관 진행(localStorage 'tech-elec-progress-v1') — 다른 박물관 진행과 따로 저장한다(관 전시대만 센다 — 다른 기술 박물관과 같은 설정).

import { techProgress } from '../shared/define';
import { ELEC_HALLS } from './registry';

export const ELEC_PROGRESS = techProgress('elec', () => ELEC_HALLS);
