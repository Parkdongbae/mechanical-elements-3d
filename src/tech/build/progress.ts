// 건설기술 박물관 진행(localStorage 'tech-build-progress-v1') — 다른 박물관 진행과 따로 저장한다(관 전시대만 센다 — 통신·수송·제조와 같은 설정).

import { techProgress } from '../shared/define';
import { BUILD_HALLS } from './registry';

export const BUILD_PROGRESS = techProgress('build', () => BUILD_HALLS);
