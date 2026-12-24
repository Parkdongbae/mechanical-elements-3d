// 통신기술 박물관 — telegraph 관(준비 중). 관을 만들면 placeholderHall 대신 이 관의 방·전시대를 짓는다
// (관 폴더 꼴: index.ts · room.ts · common.ts · zone.ts · data.ts + 구역 폴더, 글은 모두 data.ts — docs/tech-museum-prd.md 1절).

import type { Hall } from '../../../../musk/types';
import { placeholderHall } from '../../../../musk/kit/placeholder';
import { getCommHall } from '../../registry';
import { PLACEHOLDER } from '../text';

export default function createHall(): Hall {
  return placeholderHall(getCommHall('telegraph')!, PLACEHOLDER.telegraph);
}
