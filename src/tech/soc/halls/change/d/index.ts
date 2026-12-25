// 넷째 구역 「정보와 지능, 그리고 사슬」 — x 18 ~ 32. 전시대 넷: 정보 사회와 지능 정보 사회(info, 작업자) · ★ 사슬 잇기(chain, 주인 chain/) ·
// 기술이 바뀌는 빠르기와 일자리(time, 작업자) · 퀴즈(quiz, 주인 d/quiz.ts).
// ★ 자리는 이 구역이 건너뛰고 index.ts 가 buildChainShelf 를 부른다(이 줄은 지우지 않는다). 다 지은 전시대는 BUILT 표에 한 줄 넣는다. 검증 훅: window.__cgD.

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as buildInfo } from './info';
import { buildQuiz } from './quiz';
import { build as buildTime } from './time';

const BUILT: Partial<Record<StationId, StationBuilder>> = {
  'change-info': buildInfo,
  'change-time': buildTime,
  'change-quiz': buildQuiz
};

export function buildZoneD(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  const list = slotsOf('D').filter((s) => s.id !== 'change-chain');
  for (const s of list) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[change] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'cg:d:tags');
  return zoneOf(parts, list.length);
}
