// 이병철·이건희 박물관 진행(localStorage 'lee-progress-v1') — 다른 박물관 진행과 따로 저장한다.

import { ProgressStore } from '../musk/progress';
import { LEE_HALLS } from './registry';

export const LEE_PROGRESS = new ProgressStore('lee-progress-v1', () => LEE_HALLS);
