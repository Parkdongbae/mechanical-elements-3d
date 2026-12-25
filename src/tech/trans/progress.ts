// 수송기술 박물관 진행(localStorage 'tech-trans-progress-v1') — 다른 박물관 진행과 따로 저장한다(관 전시대만 센다 — 통신과 같은 설정).

import { techProgress } from '../shared/define';
import { TRANS_HALLS } from './registry';

export const TRANS_PROGRESS = techProgress('trans', () => TRANS_HALLS);
