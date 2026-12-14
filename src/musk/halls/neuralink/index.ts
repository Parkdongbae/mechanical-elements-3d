// 뉴럴링크 관 — 지금은 「준비 중」 빈 관. 관 작업자가 이 파일과 data.ts 를 채운다(docs/musk-kit-guide.md).

import type { Hall } from '../../types';
import { placeholderHall } from '../../kit/placeholder';
import { TEXT } from './data';

export default function createHall(): Hall {
  return placeholderHall('neuralink', TEXT);
}
