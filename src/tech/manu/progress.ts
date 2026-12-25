// 제조기술 박물관 진행(localStorage 'tech-manu-progress-v1') — 다른 박물관 진행과 따로 저장한다(관 전시대만 센다 — 통신·수송과 같은 설정).

import { techProgress } from '../shared/define';
import { MANU_HALLS } from './registry';

export const MANU_PROGRESS = techProgress('manu', () => MANU_HALLS);
