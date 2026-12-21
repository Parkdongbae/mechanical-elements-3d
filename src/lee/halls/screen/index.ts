// 이병철·이건희 박물관 — screen 관(준비 중). 관을 만들면 placeholderHall 대신 이 관의 방·전시대를 짓는다.

import type { Hall } from '../../../musk/types';
import { placeholderHall } from '../../../musk/kit/placeholder';
import { getLeeHall } from '../../registry';
import { PLACEHOLDER } from '../text';

export default function createHall(): Hall {
  return placeholderHall(getLeeHall('screen')!, PLACEHOLDER.screen);
}
