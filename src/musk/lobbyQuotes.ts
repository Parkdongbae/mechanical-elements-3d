// 로비 둥근 벽 「머스크가 한 말」 글 패널 — 공용 부품(kit/quoteWall.ts)에 머스크 박물관 글을 넘긴다.

import { HALLS } from './registry';
import { QUOTES, LOBBY_TEXT, type MuskQuote } from './lobbyData';
import { QUOTE_GOLD, quoteWall as buildQuoteWall, type QuoteWall } from './kit/quoteWall';

export { QUOTE_GOLD, type QuoteWall };

export function quoteColor(q: MuskQuote): number {
  return HALLS.find((h) => h.id === q.hall)?.color ?? QUOTE_GOLD;
}

/** 둥근 벽 글 패널. angles = 칸 가운데 각도, quotes = QUOTES 번호 */
export function quoteWall(angles: number[], quotes: number[], r: number, bright: boolean): QuoteWall {
  return buildQuoteWall(angles, quotes, r, bright, QUOTES, LOBBY_TEXT, (q) => quoteColor(q as MuskQuote));
}
