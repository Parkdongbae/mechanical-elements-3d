// 통신기술 박물관 진행(localStorage 'tech-comm-progress-v1') — 다른 박물관 진행과 따로 저장한다.

import { techProgress } from '../shared/define';
import { COMM_HALLS } from './registry';

export const COMM_PROGRESS = techProgress('comm', () => COMM_HALLS);
