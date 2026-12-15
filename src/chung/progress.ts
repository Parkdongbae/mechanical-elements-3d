// 정주영 박물관 진행(localStorage 'chung-progress-v1') — 일론 머스크 박물관 진행과 따로 저장한다.

import { ProgressStore } from '../musk/progress';
import { CHUNG_HALLS } from './registry';

export const CHUNG_PROGRESS = new ProgressStore('chung-progress-v1', () => CHUNG_HALLS);
